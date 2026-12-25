/**
 * Les ruines de Reflux à l'écran (EVO-10) : un dessin par chantier et par matière, une instance par
 * pierre. Seules celles qui bougent sont réécrites. Avant un départ, l'ombre se resserre et la
 * poussière revient vers la pierre. Logique : `monde/mobiles.ts`, `monde/mondes/ouvragesReflux.ts`.
 */
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Scene } from '@babylonjs/core/scene';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { REFLUX } from '../config/valeurs';
import { alea, hachage } from '../monde/forme/bruit';
import { type MatierePiece, type Piece, bouge, poseEn } from '../monde/mobiles';
import type { Lampe, OuvragesReflux } from '../monde/mondes/ouvragesReflux';
import { type Quat, qRot } from '../physics/quat';
import { LAMPES_MAX, PluginLampes } from './materiaux/lampes';
import { FORMES } from './refluxFormes';
import { choisirLampes, lampesDemeures } from './refluxDemeures';
import { VueGravure } from './refluxGravure';
import { VueTorrent } from './refluxTorrent';
import { VueTraces } from './refluxTraces';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';

export const TEINTES: Record<MatierePiece, string> = { craie: '#dcdcd6', dalle: '#c3b79f', sombre: '#3c4048', bois: '#a5835a', gravee: '#c3b79f', rouleaux: '#efeadb', bol: '#cfe4e2' }; // prettier-ignore
/** Chantier dont le centre sert de repère au dessin d'un groupe de pièces. */
const REPERES: Record<string, 'cite' | 'pont' | 'cirque' | 'horloge'> = { champ: 'cirque', gravure: 'cirque', echafaud: 'pont', biblio: 'cite', repas: 'cite' }; // prettier-ignore
/** Joints gris-bleu, sur le chanfrein. */
const JOINT = Color3.FromHexString('#66707e');
const BRUN = new Color3(0.13, 0.045, 0.02);
const ORANGE = new Color3(0.85, 0.3, 0.07);

/** Bloc de demi-côté 1, chanfreiné : faces claires, arêtes de la couleur du joint. */
export function bloc(teinte: Color3, grave: boolean): VertexData {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const b = 0.94;
  const face = (c: Color3, ps: Vec3[]): void => {
    const m = normalize(ps.reduce((s, p) => add(s, p), v3()));
    const [u, w] = [sub(ps[1]!, ps[0]!), sub(ps[2]!, ps[0]!)];
    const sens = (u.y * w.z - u.z * w.y) * m.x + (u.z * w.x - u.x * w.z) * m.y + (u.x * w.y - u.y * w.x) * m.z; // prettier-ignore
    const l = sens > 0 ? [...ps].reverse() : ps;
    const k = pos.length / 3;
    for (const p of l) {
      pos.push(p.x, p.y, p.z);
      nor.push(m.x, m.y, m.z);
      col.push(c.r, c.g, c.b, 1);
    }
    for (let i = 1; i + 1 < l.length; i++) idx.push(k, k + i, k + i + 1);
  };
  const axes = ['x', 'y', 'z'] as const;
  const pt = (o: Partial<Vec3>): Vec3 => ({ x: 0, y: 0, z: 0, ...o });
  for (let a = 0; a < 3; a++) {
    const [i, j, k] = [axes[a]!, axes[(a + 1) % 3]!, axes[(a + 2) % 3]!];
    for (const s of [-1, 1]) {
      const carre = (d: number, h: number): Vec3[] => [[-d, -d], [d, -d], [d, d], [-d, d]].map(([u, w]) => pt({ [i]: s * h, [j]: u, [k]: w })); // prettier-ignore
      face(teinte, carre(b, 1));
      // Dalle : un cadre gravé, on la distingue d'un pavé.
      if (grave && i === 'y') {
        const [grand, petit] = [carre(0.8, 1.004), carre(0.7, 1.004)];
        for (let q = 0; q < 4; q++) face(JOINT, [grand[q]!, grand[(q + 1) % 4]!, petit[(q + 1) % 4]!, petit[q]!]); // prettier-ignore
      }
      for (const r of [-1, 1])
        face(JOINT, [pt({ [i]: s, [j]: r * b, [k]: -b }), pt({ [i]: s, [j]: r * b, [k]: b }), pt({ [i]: s * b, [j]: r, [k]: b }), pt({ [i]: s * b, [j]: r, [k]: -b })]); // prettier-ignore
    }
  }
  for (const x of [-1, 1])
    for (const y of [-1, 1])
      for (const z of [-1, 1])
        face(JOINT, [v3(x, y * b, z * b), v3(x * b, y, z * b), v3(x * b, y * b, z)]);
  const vd = new VertexData();
  vd.positions = pos;
  vd.normals = nor;
  vd.colors = col;
  vd.indices = idx;
  return vd;
}

interface Lot {
  mesh: Mesh;
  mat: StandardMaterial;
  pieces: Piece[];
  centre: Vec3;
  tampon: Float32Array;
}

/** Une instance : échelle, orientation, place. */
export function ecrire(t: Float32Array, i: number, s: Vec3, q: Quat, p: Vec3): void {
  Matrix.ComposeToRef(
    new Vector3(s.x, s.y, s.z),
    new Quaternion(q.x, q.y, q.z, q.w),
    new Vector3(p.x, p.y, p.z),
    tmp,
  );
  tmp.copyToArray(t, i * 16);
}
const tmp = new Matrix();
const vtmp = new Vector3();
/** Sous terre, les lampes sont serrées : chacune brille moins. */
const BAS = 0.16;
/** Sinus de la hauteur d'étoile sous laquelle même le haut d'une tour est à l'ombre de l'astre. */
export const NUIT_SIN = -0.36;

const GRAINS = 480;
const PAR_DEPART = 26;
const OMBRES = 24;

export class VueReflux {
  private readonly lots: Lot[] = [];
  private readonly grains: Mesh;
  private readonly ombres: Mesh;
  private readonly sable: Mesh;
  private readonly tGrains = new Float32Array(GRAINS * 16);
  private readonly tOmbres = new Float32Array(OMBRES * 16);
  private readonly hasard: number[];
  private readonly torrent: VueTorrent;
  private readonly gravure: VueGravure;
  private readonly traces: VueTraces;
  private readonly dehors: Lampe[];
  private readonly dessous: Lampe[];
  private readonly dedans: Lampe[];
  private avant = NaN;
  private allume = true;

  constructor(
    scene: Scene,
    private readonly o: OuvragesReflux,
    private readonly parent: TransformNode,
    /** Lampes (repère de la scène), lues par `PluginLampes` : le sol les partage. */
    private readonly lampes: Float32Array,
    ouvrages: readonly Mesh[],
  ) {
    const cles = new Map<string, Piece[]>();
    for (const x of o.mobiles.pieces) {
      const c = `${x.site}-${x.matiere}`;
      cles.set(c, [...(cles.get(c) ?? []), x]);
    }
    const poser = (m: Mesh, centre: Vec3): Mesh => {
      m.position.set(centre.x, centre.y, centre.z);
      m.parent = parent;
      m.isPickable = false;
      return m;
    };
    for (const [nom, pieces] of cles) {
      const { site, matiere } = pieces[0]!;
      const centre = site === 'pilier' ? o.pilier.pied : o.sol[REPERES[site] ?? (site as 'cite' | 'pont' | 'horloge')].pt(0, 0); // prettier-ignore
      const mat = new StandardMaterial(`mat-reflux-${nom}`, scene);
      mat.specularColor = Color3.Black();
      const mesh = poser(new Mesh(`reflux-${nom}`, scene), centre);
      (FORMES[matiere] ?? bloc)(
        Color3.FromHexString(TEINTES[matiere]),
        matiere === 'dalle',
      ).applyToMesh(mesh);
      mesh.material = mat;
      new PluginLampes(mat, lampes);
      // Un chantier toujours du côté nuit : l'astre cache l'étoile à ses pierres.
      if (dot(normalize(centre), o.versSoleil) < NUIT_SIN) dansLaNuit(mesh);
      const tampon = new Float32Array(pieces.length * 16);
      const lot = { mesh, mat, pieces, centre, tampon };
      this.ecrireLot(lot, 0, null);
      mesh.thinInstanceSetBuffer('matrix', tampon, 16, false);
      const r = Math.max(...pieces.flatMap((x) => [x.depart, ...x.trajets.map((j) => j.a)].map((q) => length(sub(q.p, centre))))) + 12; // prettier-ignore
      mesh.setBoundingInfo(new BoundingInfo(new Vector3(-r, -r, -r), new Vector3(r, r, r)));
      this.lots.push(lot);
    }
    for (const m of ouvrages) {
      if (!/ouvrage-(cite|pont|torrent)-mat$/.test(m.name)) continue;
      const mat = m.material as StandardMaterial;
      if (!mat.pluginManager?.getPlugin('Lampes')) new PluginLampes(mat, lampes);
      mat.emissiveColor.copyFrom(NUIT);
      dansLaNuit(m);
    }
    this.dehors = o.lampes(false);
    this.dessous = o.lampes(true);
    this.dedans = lampesDemeures(o.demeures);
    const r = alea(hachage('reflux-poussiere'));
    this.hasard = Array.from({ length: PAR_DEPART * 3 }, r);
    const c = o.sol.cite.pt(0, 0);
    const matGrain = new StandardMaterial('mat-reflux-grain', scene);
    matGrain.specularColor = Color3.Black();
    matGrain.diffuseColor = Color3.FromHexString('#cfc8b8');
    matGrain.emissiveColor = new Color3(0.13, 0.125, 0.12);
    this.grains = poser(CreateCylinder('balises-reflux-grains', { height: 1, diameterTop: 0, diameterBottom: 1, tessellation: 4 }, scene), c); // prettier-ignore
    this.grains.material = matGrain;
    this.grains.thinInstanceSetBuffer('matrix', this.tGrains, 16, false);
    this.grains.alwaysSelectAsActiveMesh = true;
    const matOmbre = new StandardMaterial('mat-reflux-ombre', scene);
    matOmbre.disableLighting = true;
    matOmbre.emissiveColor = new Color3(0.02, 0.022, 0.03);
    matOmbre.alpha = 0.5;
    matOmbre.disableDepthWrite = true;
    this.ombres = poser(CreateCylinder('balises-reflux-ombres', { height: 0.02, diameter: 2, tessellation: 28 }, scene), c); // prettier-ignore
    this.ombres.material = matOmbre;
    this.ombres.thinInstanceSetBuffer('matrix', this.tOmbres, 16, false);
    this.ombres.alwaysSelectAsActiveMesh = true;

    // Le tas de sable de la vasque : il grandit du rebord à un cône plein à 22:00.
    const { horloge } = o.sol;
    const matSable = new StandardMaterial('mat-reflux-sable', scene);
    matSable.specularColor = Color3.Black();
    matSable.diffuseColor = Color3.FromHexString('#d9b878');
    matSable.emissiveColor = new Color3(0.1, 0.075, 0.035);
    this.sable = poser(CreateCylinder('reflux-sable', { height: 1, diameterTop: 0, diameterBottom: 2, tessellation: 24 }, scene), horloge.pt(0, 0, 4.2)); // prettier-ignore
    const q = horloge.aplomb(0, 0);
    this.sable.rotationQuaternion = new Quaternion(q.x, q.y, q.z, q.w);
    this.sable.bakeTransformIntoVertices(Matrix.Translation(0, 0.5, 0));
    this.sable.material = matSable;

    const { torrent, pont } = o.sol;
    this.torrent = new VueTorrent(scene, torrent, parent, lampes, (x, z) => o.altitude(pont.dir(x, z)) - pont.h); // prettier-ignore
    for (const m of this.torrent.meshes) dansLaNuit(m);
    this.traces = new VueTraces(scene, o.traces, o.traces.centre, parent);
    this.gravure = new VueGravure(scene, o.mobiles.pieces.find((x) => x.matiere === 'gravee')!, parent); // prettier-ignore
  }

  /** Réécrit les instances ; `avant` : ne touche que celles qui ont bougé depuis. */
  private ecrireLot(l: Lot, t: number, avant: number | null): boolean {
    let change = false;
    l.pieces.forEach((x, i) => {
      if (avant !== null && !bouge(x, Math.min(avant, t), Math.max(avant, t))) return;
      const { p, q } = poseEn(x, t);
      ecrire(l.tampon, i, x.demi, q, sub(p, l.centre));
      change = true;
    });
    return change;
  }

  /** `cam` : caméra (repère du corps) ; `sousTerre` : seules les lampes d'en bas brillent. */
  mettreAJour(t: number, visible: boolean, cam: Vec3, sousTerre: boolean): void {
    if (visible !== this.allume) {
      this.allume = visible;
      for (const m of [
        ...this.lots.map((l) => l.mesh),
        this.grains,
        this.ombres,
        this.sable,
        this.gravure.mesh,
        this.traces.mesh,
      ])
        // prettier-ignore
        m.setEnabled(visible);
      this.torrent.montrer(visible);
      this.avant = NaN;
    }
    const monde = this.parent.getWorldMatrix();
    // Dehors, il y en a moins que le maximum ; dessous, on garde les plus proches.
    const lampes = sousTerre
      ? [...this.dessous].sort((a, b) => length(sub(a.p, cam)) - length(sub(b.p, cam)))
      : choisirLampes(this.dehors, this.dedans, cam);
    this.lampes.fill(0);
    lampes.slice(0, LAMPES_MAX).forEach(({ p, force }, i) => {
      Vector3.TransformCoordinatesFromFloatsToRef(p.x, p.y, p.z, monde, vtmp);
      this.lampes.set([vtmp.x, vtmp.y, vtmp.z, visible ? force * (sousTerre ? BAS : 1) : 0], i * 4);
    });
    if (!visible || t === this.avant) return;
    const avant = Number.isNaN(this.avant) ? null : this.avant;
    for (const l of this.lots) {
      if (this.ecrireLot(l, t, avant)) l.mesh.thinInstanceBufferUpdated('matrix');
      // Les pierres gardent un peu de clarté la nuit ; après 20:00, elles rougeoient avec le sol.
      const k = this.o.chaleur(normalize(l.centre), t);
      const e = l.mat.emissiveColor;
      Color3.LerpToRef(BRUN, ORANGE, k, e);
      e.scaleToRef(k * 0.6, e);
      e.addToRef(NUIT, e);
    }
    this.annoncer(t);
    this.torrent.mettreAJour(t);
    this.gravure.mettreAJour(t);
    this.traces.mettreAJour(t);
    this.avant = t;
  }

  /** Quatre secondes avant chaque départ : l'ombre se resserre, la poussière revient. */
  private annoncer(t: number): void {
    const c = this.o.sol.cite.pt(0, 0);
    this.tGrains.fill(0);
    this.tOmbres.fill(0);
    let g = 0;
    let s = 0;
    for (const x of this.o.mobiles.pieces) {
      const j = x.trajets[0];
      if (
        !j ||
        (j.genre !== 'chute' && j.genre !== 'hisse') ||
        t < j.t0 - REFLUX.annonce_s ||
        t > j.t0 + 0.25
      )
        continue;
      const k = Math.min(1, 1 - (j.t0 - t) / REFLUX.annonce_s);
      const haut = normalize(j.de.p);
      const q = this.o.sol.cite.aplomb(0, 0);
      const base = repere(haut);
      const pied = scale(haut, length(j.de.p) - Math.min(x.demi.x, x.demi.y, x.demi.z) + 0.32);
      const gros = Math.hypot(x.demi.x, x.demi.z);
      if (s < OMBRES && t < j.t0) {
        const r = gros * (1.05 + 1.6 * (1 - k));
        ecrire(this.tOmbres, s++, v3(r, 1, r), base, sub(pied, c));
      }
      for (let i = 0; i < PAR_DEPART && g < GRAINS - 60; i++) {
        const [a, b, d] = [this.hasard[i * 3]!, this.hasard[i * 3 + 1]!, this.hasard[i * 3 + 2]!];
        // Une poussière projetée, lue à l'envers : elle accélère vers la pierre.
        const debut = 0.55 * b;
        if (k < debut) continue;
        const u = (k - debut) / (1 - debut);
        const r = gros * 0.9 + (2.5 + 4 * d) * (1 - u * u);
        const an = a * 2 * Math.PI;
        const h = 0.1 + 1.1 * d * u * (1 - u) * 4;
        const place = add(pied, qRot(base, v3(r * Math.cos(an), h, r * Math.sin(an))));
        const taille = 0.05 + 0.09 * b;
        ecrire(this.tGrains, g++, v3(taille, taille, taille), q, sub(place, c));
      }
    }
    // Trois filets de sable montent du cadran à la vasque de l'Horloge.
    const { horloge } = this.o.sol;
    const q = horloge.aplomb(0, 0);
    for (let i = 0; i < 54 && g < GRAINS; i++) {
      const u = (t * 0.45 + i / 18) % 1;
      const an = (Math.floor(i / 18) / 3) * 2 * Math.PI + 0.4;
      const r = 3.4 - 0.5 * u;
      const place = horloge.pt(0, 0, 0);
      const l = qRot(q, v3(r * Math.cos(an), 0.1 + 6.4 * u * u, r * Math.sin(an)));
      ecrire(this.tGrains, g++, v3(0.07, 0.12, 0.07), q, sub(add(place, l), c));
    }
    this.grains.thinInstanceBufferUpdated('matrix');
    this.ombres.thinInstanceBufferUpdated('matrix');
    const plein = Math.max(0.02, t / 1320);
    this.sable.scaling.set(0.5 + 2.2 * plein, 0.4 + 3.2 * plein, 0.5 + 2.2 * plein);
  }
}

/** Clarté propre de la craie : on devine le sol et les tours, même sans étoile. */
export const NUIT = new Color3(0.2, 0.215, 0.265);

/** L'étoile, cachée par l'astre, n'éclaire pas ce dessin. */
export function dansLaNuit(m: Mesh): void {
  for (const nom of ['soleil-proche', 'veilleuse-lumiere'])
    m.getScene().getLightByName(nom)?.excludedMeshes.push(m);
}

/** Orientation dont le haut est `n`. */
function repere(n: Vec3): Quat {
  const q = Quaternion.FromUnitVectorsToRef(Vector3.Up(), new Vector3(n.x, n.y, n.z), new Quaternion()); // prettier-ignore
  return { x: q.x, y: q.y, z: q.z, w: q.w };
}
