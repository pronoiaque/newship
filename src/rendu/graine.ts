import type { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { GRAINE } from '../config/valeurs';
import type { Cercle, OuvragesGraine } from '../monde/mondes/ouvragesGraine';
import type { Sangle } from '../monde/mondes/graine';
import type { Segment } from '../monde/mondes/structures';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';
import { tubes } from './structures';

/**
 * La Graine à l'écran (EVO-14) : le dessin des pièces d'`OuvragesGraine`, en instances fines. Un
 * anneau plat est une chaîne de tronçons droits ; quand il glisse, seules les matrices changent, aucun
 * maillage n'est refait.
 */

const IVOIRE = Color3.FromHexString('#efe4c8');
const VIOLET = Color3.FromHexString('#a45cff');
const OR = Color3.FromHexString('#ffc65a');
const VERT = Color3.FromHexString('#3dff86');
/** Longueur visée d'un tronçon (m), et tronçons d'un petit anneau. */
const TRONCON_M = 3.6;
const TRONCONS_MIN = 48;
/** Au-delà (m), les sangles perdent leurs brins. */
const LOIN_M = 260;
/** Hors des grands gestes, le cocon ne respire que lentement : on le replace deux fois par seconde. */
const RESPIRE_S = 0.5;
const BRINS = 5;
/** Fils de trame par tronçon : un tous les 0,6 m. */
const TRAME = 6;

/** Taille moyenne d'une demi-section : redresse les normales, que l'instance étire. */
const [E0, W0] = [0.52, 1.75];

/** Section d'une sangle, de −1 à 1 : ses faces (1 : vers le centre) en brins tressés ; flancs à part. */
function troncon(brins: number, faces: readonly number[] = [1, -1]): VertexData {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const n = brins > 1 ? brins * 2 : 1;
  for (const face of faces) {
    const b = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const creux = brins > 1 && i % 2 === 0;
      const z = -1 + (2 * i) / n;
      // Au creux, la normale reste droite : la couleur suffit à l'ombrer.
      const bord = brins > 1 && (i === 0 || i === n) ? 0.6 * Math.sign(z) : 0;
      for (const x of [-0.5, 0.5]) {
        pos.push(x, face * (creux ? 0.86 : 1), z);
        nor.push(0, face / E0, bord / W0);
        const c = creux ? 0.5 : brins > 1 ? 1 : 0.8;
        col.push(c, c, c, 1);
        uvs.push(x + 0.5, i / 2);
      }
      if (i < n) {
        const a = b + 2 * i;
        if (face > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  return donnees(pos, nor, idx, col, uvs);
}

/** Fils de trame : ils enjambent la fente jusqu'à la sangle suivante, au ras d'une face. */
function trame(y: number): VertexData {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < TRAME; i++) {
    const x = (i + 0.5) / TRAME - 0.5;
    const d = 0.03 / TRONCON_M;
    const b = pos.length / 3;
    for (const [u, z] of [
      [x - d, 0.95],
      [x + d, 0.95],
      [x - d, 1.24],
      [x + d, 1.24],
    ] as const) {
      pos.push(u, y, z);
      nor.push(0, Math.sign(y) / E0, 0);
    }
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  return donnees(pos, nor, idx);
}

/** Les deux flancs d'une sangle : c'est par eux que la lueur passe entre les brins. */
function flancs(): VertexData {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (const c of [1, -1]) {
    const b = pos.length / 3;
    for (const [x, y] of [
      [-0.5, -0.87],
      [0.5, -0.87],
      [-0.5, 0.87],
      [0.5, 0.87],
    ] as const) {
      // prettier-ignore
      pos.push(x, y, c);
      nor.push(0, 0, c);
    }
    if (c > 0) idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    else idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  return donnees(pos, nor, idx);
}

/** Fil de longueur 1 et de rayon 1, à `cotes` pans, le long de x. */
function filUnite(cotes = 4): VertexData {
  const s: Segment = { a: v3(-0.5), b: v3(0.5), ra: 1, rb: 1, matiere: 'fil' };
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < cotes; i++) {
    const a = (i * 2 * Math.PI) / cotes;
    for (const p of [s.a, s.b]) {
      pos.push(p.x, Math.cos(a), Math.sin(a));
      nor.push(0, Math.cos(a), Math.sin(a));
    }
    const [q, r] = [2 * i, 2 * ((i + 1) % cotes)];
    idx.push(q, q + 1, r, r, q + 1, r + 1);
  }
  return donnees(pos, nor, idx);
}

function donnees(
  pos: number[],
  nor: number[],
  idx: number[],
  col?: number[],
  uvs?: number[],
): VertexData {
  // prettier-ignore
  // Sens de Babylon : vu de face, le produit des côtés s'oppose à la normale.
  const s = (i: number): Vec3 => v3(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]);
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i]!, idx[i + 1]!, idx[i + 2]!];
    const n = v3(nor[3 * a], nor[3 * a + 1], nor[3 * a + 2]);
    if (dot(cross(sub(s(b), s(a)), sub(s(c), s(a))), n) > 0) [idx[i + 1], idx[i + 2]] = [c, b];
  }
  const d = new VertexData();
  d.positions = pos;
  d.normals = nor;
  d.indices = idx;
  if (col) d.colors = col;
  if (uvs) d.uvs = uvs;
  return d;
}

/** La lumière vient du Métier : ce qui regarde le centre est clair, le revers sombre. */
function modeler(d: VertexData): void {
  const [p, n] = [d.positions!, d.normals!];
  const couleurs: number[] = [];
  for (let i = 0; i < p.length; i += 3) {
    const l = 0.95 - 0.55 * dot(normalize(v3(p[i], p[i + 1], p[i + 2])), v3(n[i], n[i + 1], n[i + 2])); // prettier-ignore
    couleurs.push(l, l * 0.97, l * 0.9, 1);
  }
  d.colors = couleurs;
}

/** Laine tordue : des fibres en biais, un brin par tour de texture. */
function laine(scene: Scene): DynamicTexture {
  const n = 128;
  const tex = new DynamicTexture('tex-graine', { width: n, height: n }, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  const img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (4 * x + y) / n;
      const toron = Math.sin(Math.PI * ((2 * u) % 1)) ** 0.5;
      const fibre =
        0.5 + 0.5 * Math.sin(2 * Math.PI * 14 * u + 2 * Math.sin((2 * Math.PI * y) / n));
      const v = 255 * (0.62 + 0.26 * toron + 0.12 * fibre);
      img.data.set([v, v, v, 255], (y * n + x) * 4);
    }
  ctx.putImageData(img, 0, 0);
  tex.update();
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 8;
  return tex;
}

/** Écrit une instance : axes x, y, z déjà à la bonne taille, puis le centre. */
function ecrire(m: Float32Array, i: number, x: Vec3, y: Vec3, z: Vec3, c: Vec3): void {
  const o = i * 16;
  m[o] = x.x; m[o + 1] = x.y; m[o + 2] = x.z; m[o + 3] = 0;
  m[o + 4] = y.x; m[o + 5] = y.y; m[o + 6] = y.z; m[o + 7] = 0;
  m[o + 8] = z.x; m[o + 9] = z.y; m[o + 10] = z.z; m[o + 11] = 0;
  m[o + 12] = c.x; m[o + 13] = c.y; m[o + 14] = c.z; m[o + 15] = 1;
} // prettier-ignore

function ecrireFil(m: Float32Array, i: number, a: Vec3, b: Vec3, r: number): void {
  const d = sub(b, a);
  const L = length(d);
  const x = L > 1e-6 ? scale(d, 1 / L) : v3(1);
  const y = normalize(cross(Math.abs(x.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), x));
  const z = cross(x, y);
  ecrire(m, i, scale(x, Math.max(L, 1e-4) + r), scale(y, r), scale(z, r), scale(add(a, b), 0.5));
}

/** Tronçons d'un anneau plat, écrits à partir de l'instance `i` ; rend la suivante. */
function ecrireAnneau(m: Float32Array, i: number, s: Sangle, n: number): number {
  const pas = (2 * Math.PI) / n;
  // À la mesure du bord le plus large : ailleurs, les bouts se recouvrent.
  const large = s.rho + Math.abs(s.ux) * s.w + Math.abs(s.uy) * s.e;
  const L = 2 * large * Math.tan(pas / 2) + 0.01;
  const o = i * 16;
  for (let k = 0; k < n; k++) {
    const [ca, sa] = [COS(k * pas), SIN(k * pas)];
    const q = o + k * 16;
    m[q] = -sa * L; m[q + 1] = 0; m[q + 2] = ca * L; m[q + 3] = 0;
    m[q + 4] = s.uy * ca * s.e; m[q + 5] = -s.ux * s.e; m[q + 6] = s.uy * sa * s.e; m[q + 7] = 0;
    m[q + 8] = s.ux * ca * s.w; m[q + 9] = s.uy * s.w; m[q + 10] = s.ux * sa * s.w; m[q + 11] = 0;
    m[q + 12] = s.rho * ca; m[q + 13] = s.y; m[q + 14] = s.rho * sa; m[q + 15] = 1;
  }
  return i + n;
} // prettier-ignore
const COS = Math.cos;
const SIN = Math.sin;

const troncons = (rho: number): number =>
  Math.max(TRONCONS_MIN, Math.round((2 * Math.PI * rho) / TRONCON_M));

/** Un cercle en tronçons ronds, pour le maillage des fils fixes. */
const enSegments = (c: Cercle, n = 72): Segment[] =>
  Array.from({ length: n }, (_, i) => {
    const p = (k: number): Vec3 => {
      const a = (k / n) * 2 * Math.PI;
      return v3(c.rayon_m * Math.cos(a), c.y, c.rayon_m * Math.sin(a));
    };
    return { a: p(i), b: p(i + 1), ra: c.r, rb: c.r, matiere: 'fil' };
  });

export class VueGraine {
  private readonly meshes: Mesh[] = [];
  /** Cocon : de près, de loin, et sa lueur. */
  private readonly cocon: Mesh;
  private readonly coconLoin: Mesh;
  private readonly ombre: Mesh;
  private readonly paroi: Mesh;
  /** Trame de la face interne, puis du dos : une seule se voit à la fois. */
  private readonly trames: Mesh[];
  private readonly flancs: Mesh;
  private readonly voile: Mesh;
  private readonly cordes: Mesh;
  private readonly peigne: Mesh;
  private readonly tissu: Mesh;
  private readonly pointes: Mesh;
  private readonly perles: Mesh;
  private readonly fil: Mesh;
  private readonly motifs: { mesh: Mesh; couleurs: Float32Array };
  private readonly brins: { mesh: Mesh; couleurs: Float32Array };
  /** Tronçons de chaque sangle : leur nombre ne change jamais. */
  private readonly nb: number[];
  private readonly nbVoile: number[];
  private readonly mats: Float32Array;
  private readonly matsVoile: Float32Array;
  private readonly matsCordes: Float32Array;
  private readonly lueurs: Float32Array;
  private readonly lueursVoile: Float32Array;
  private readonly matsPointes: Float32Array;
  private readonly matsPerles: Float32Array;
  private readonly colPerles: Float32Array;
  private readonly matsFil = new Float32Array(1321 * 16);
  private pose = NaN;
  private traces = -1;
  private readonly teintes = new Map<string, Color3>();

  constructor(
    private readonly scene: Scene,
    private readonly o: OuvragesGraine,
    private readonly racine: TransformNode,
  ) {
    const tex = laine(scene);
    const deLaine = (nom: string, lueur: Color3): StandardMaterial => {
      const m = new StandardMaterial(`mat-graine-${nom}`, scene);
      m.diffuseTexture = tex;
      m.diffuseColor = IVOIRE;
      m.specularColor = Color3.Black();
      m.emissiveColor = lueur;
      return m;
    };
    const mat = deLaine('cocon', new Color3(0.09, 0.065, 0.13));
    // Dedans, la lumière vient des fils eux-mêmes : la paroi se lit sans lampe.
    const dedans = deLaine('dedans', new Color3(0.25, 0.185, 0.3));
    const ouvrage = deLaine('ouvrage', new Color3(0.42, 0.34, 0.36));
    const luit = new StandardMaterial('mat-graine-lueur', scene);
    luit.disableLighting = true;
    luit.emissiveColor = Color3.White();
    const luitLaine = luit.clone('mat-graine-voile');
    luitLaine.diffuseTexture = tex;

    const p0 = o.pieces(0);
    this.nb = p0.sangles.map((s) => troncons(s.rho));
    this.nbVoile = p0.voile.map(() => TRONCONS_MIN);
    const total = this.nb.reduce((a, b) => a + b, 0);
    this.mats = new Float32Array(total * 16);
    const teinte = new Float32Array(total * 4);
    let k = 0;
    this.nb.forEach((n, i) => {
      // Chaque sangle a son ivoire ; de loin, on les compte.
      const c = 0.84 + 0.16 * Math.sin(i * 2.4) ** 2;
      for (let j = 0; j < n; j++, k++) teinte.set([c, c * (0.97 + 0.03 * Math.sin(i)), c * 0.96, 1], k * 4); // prettier-ignore
    });
    this.lueurs = new Float32Array(total * 4).fill(1);
    this.cocon = this.creer('cocon', troncon(BRINS, [-1]), mat, this.mats, teinte);
    this.coconLoin = this.creer('cocon-loin', troncon(1), mat, this.mats, teinte);
    this.ombre = this.creer('cocon-ombre', troncon(1, [-1]), mat, this.mats, teinte);
    this.paroi = this.creer('paroi', troncon(BRINS, [1]), dedans, this.mats, teinte);
    const tendue = deLaine('trame', ouvrage.emissiveColor);
    tendue.backFaceCulling = false;
    this.trames = [0.93, -0.93].map((y, k) =>
      this.creer(`trame-${k ? 'dehors' : 'dedans'}`, trame(y), tendue, this.mats, teinte),
    );
    this.flancs = this.creer('flancs', flancs(), luit, this.mats, this.lueurs, true);

    const nv = this.nbVoile.reduce((a, b) => a + b, 0);
    this.matsVoile = new Float32Array(nv * 16);
    this.lueursVoile = new Float32Array(nv * 4).fill(1);
    this.voile = this.creer('voile', troncon(3), luitLaine, this.matsVoile, this.lueursVoile, true);

    this.matsCordes = new Float32Array(p0.cordes.length * 16);
    const corde = { rayon_m: 1, y: 0, r: GRAINE.corde_m / GRAINE.paroi_m };
    this.cordes = this.creer('cordes', tubes(enSegments(corde, 96), v3()), mat, this.matsCordes);

    // Pièces fixes : balcon et passerelles en sangles, tout le reste en fils tendus.
    const nbal = troncons(o.balcon.rho) * 2;
    const fixes = new Float32Array((nbal + o.passerelles.length) * 16);
    ecrireAnneau(fixes, 0, o.balcon, nbal);
    o.passerelles.forEach(
      (b, i) =>
      ecrire(fixes, nbal + i, scale(b.x, 2 * b.demi.x), scale(b.y, b.demi.y), scale(b.z, b.demi.z), b.c), // prettier-ignore
    );
    this.creer('planches', troncon(BRINS), ouvrage, fixes);
    this.creer('planches-bords', flancs(), ouvrage, fixes);
    const tendus = tubes([...o.fils, ...o.chambres.fils, ...o.cercles.flatMap((c) => enSegments(c))], v3()); // prettier-ignore
    modeler(tendus);
    this.creer('fils', tendus, ouvrage);

    const laiton = new StandardMaterial('mat-graine-peigne', scene);
    laiton.diffuseColor = Color3.FromHexString('#c9a05a');
    laiton.specularColor = new Color3(0.3, 0.25, 0.15);
    laiton.emissiveColor = new Color3(0.2, 0.13, 0.05);
    this.peigne = this.creer('peigne', tubes(enSegments({ ...o.peigne(0), y: 0 }), v3()), laiton);

    // Chambre des témoins et Cocon intérieur : ce qui y luit change de couleur, jamais de place.
    const lumineux = (nom: string, listes: Segment[][]): { mesh: Mesh; couleurs: Float32Array } => {
      const segments = listes.flat();
      const m = new Float32Array(segments.length * 16);
      segments.forEach((x, i) => ecrireFil(m, i, x.a, x.b, x.ra));
      const couleurs = new Float32Array(segments.length * 4).fill(1);
      return { mesh: this.creer(nom, filUnite(8), luit, m, couleurs, true), couleurs };
    };
    this.motifs = lumineux('motifs', o.chambres.motifs);
    this.brins = lumineux('brins', o.chambres.brins);

    // Le tissu : tous les brins de la boucle, rangés par heure. On n'en montre que le début.
    const { brins } = o.tissu;
    const mt = new Float32Array(brins.length * 16);
    const ct = new Float32Array(brins.length * 4);
    brins.forEach((b, i) => {
      ecrireFil(mt, i, b.a, b.b, b.id === 'trame' ? 0.6 * F : F);
      const c = this.couleur(b.id);
      // Un nœud plus clair chaque minute : le tissu se compte.
      const l = b.t % 60 === 0 ? 1.25 : 0.78;
      ct.set([c.r * l, c.g * l, c.b * l, 1], i * 4);
    });
    this.tissu = this.creer('tissu', filUnite(), luit, mt, ct, true);
    const ids = o.tissu.perles(0).length;
    this.matsPointes = new Float32Array(ids * 16);
    this.matsPerles = new Float32Array(ids * 16);
    this.colPerles = new Float32Array(ids * 4);
    this.pointes = this.creer('pointes', filUnite(), luit, this.matsPointes, this.colPerles, true); // prettier-ignore
    const bille = CreateSphere('t', { diameter: 2, segments: 4 }, scene);
    this.perles = this.creer('perles', VertexData.ExtractFromMesh(bille), luit, this.matsPerles, this.colPerles, true); // prettier-ignore
    bille.dispose();
    const vert = luit.clone('mat-graine-temoin');
    vert.emissiveColor = VERT;
    this.fil = this.creer('temoin', filUnite(), vert, this.matsFil, undefined, true);
  }

  private couleur(id: string): Color3 {
    let c = this.teintes.get(id);
    if (!c) this.teintes.set(id, (c = Color3.FromHexString(this.o.tissu.couleur(id))));
    return c;
  }

  /** « balises- » : ce qui luit ne porte ni ne reçoit d'ombre (lumiere.ts). */
  private creer(
    nom: string,
    d: VertexData,
    mat: StandardMaterial,
    m?: Float32Array,
    c?: Float32Array,
    luit = false,
  ): Mesh {
    // prettier-ignore
    const x = new Mesh(`${luit ? 'balises-' : ''}ouvrage-graine-${nom}`, this.scene);
    d.applyToMesh(x);
    x.material = mat;
    x.parent = this.racine;
    x.isPickable = false;
    x.alwaysSelectAsActiveMesh = true;
    if (m) x.thinInstanceSetBuffer('matrix', m, 16, false);
    if (c) x.thinInstanceSetBuffer('color', c, 4, false);
    this.meshes.push(x);
    return x;
  }

  mettreAJour(t: number, camLocal: Vec3, pres: boolean): void {
    for (const m of this.meshes) m.setEnabled(pres);
    if (!pres) {
      this.pose = NaN;
      return;
    }
    const d = length(camLocal);
    // Du dedans, le dos du cocon ne se voit pas ; une version sans brins suffit à arrêter l'étoile.
    const dehors = d > GRAINE.paroi_m - 1;
    this.cocon.setEnabled(d < LOIN_M && dehors);
    this.ombre.setEnabled(!dehors);
    this.paroi.setEnabled(d < LOIN_M);
    this.trames.forEach((m, k) => m.setEnabled(d < LOIN_M / 2 && d > GRAINE.paroi_m === !!k));
    this.coconLoin.setEnabled(d >= LOIN_M);
    if (this.o.geste(t) || !(Math.abs(t - this.pose) < RESPIRE_S)) this.placer(t);
    this.luire(t);
    this.tisser(t);
  }

  private placer(t: number): void {
    this.pose = t;
    const { sangles, voile, cordes } = this.o.pieces(t);
    let i = 0;
    sangles.forEach((s, k) => (i = ecrireAnneau(this.mats, i, s, this.nb[k]!)));
    i = 0;
    voile.forEach((s, k) => (i = ecrireAnneau(this.matsVoile, i, s, this.nbVoile[k]!)));
    cordes.forEach((c, k) => {
      const x = normalize(cross(Math.abs(c.n.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), c.n));
      const R = c.rayon_m;
      ecrire(this.matsCordes, k, scale(x, R), scale(c.n, R), scale(cross(x, c.n), R), v3());
    });
    for (const m of [
      this.cocon,
      this.coconLoin,
      this.ombre,
      this.paroi,
      ...this.trames,
      this.flancs,
      this.voile,
      this.cordes,
    ])
      m.thinInstanceBufferUpdated('matrix');
  }

  /** Lueur violette qui bat entre les brins ; or sur le voile, à mesure que les accords sonnent. */
  private luire(t: number): void {
    const { nb, lueurs } = this;
    const bat = 0.75 + 0.25 * Math.sin(t * 1.1);
    let i = 0;
    nb.forEach((n, k) => {
      const phase = k * 2.1 + t * (k % 2 ? 0.16 : -0.13);
      for (let j = 0; j < n; j++, i++) {
        // Une lueur lente fait le tour de chaque brin.
        const onde = Math.max(0, COS((j / n) * 2 * Math.PI - phase)) ** 24;
        const l = 0.34 * bat + 1.1 * onde;
        lueurs[i * 4] = VIOLET.r * l;
        lueurs[i * 4 + 1] = VIOLET.g * l;
        lueurs[i * 4 + 2] = VIOLET.b * l;
      }
    });
    this.flancs.thinInstanceBufferUpdated('color');
    const { voile } = this.o.pieces(t);
    i = 0;
    voile.forEach((_, k) => {
      const { or, tremble } = this.o.lueurVoile(k);
      const l = 0.2 + 0.05 * SIN(t * 0.9 + k) + tremble;
      for (let j = 0; j < this.nbVoile[k]!; j++, i++) {
        this.lueursVoile[i * 4] = IVOIRE.r * l + OR.r * or;
        this.lueursVoile[i * 4 + 1] = IVOIRE.g * l * 0.9 + OR.g * or;
        this.lueursVoile[i * 4 + 2] = IVOIRE.b * l * 1.35 + OR.b * or;
      }
    });
    this.voile.thinInstanceBufferUpdated('color');
    // Une rosace dorée par boucle vécue ; les autres attendent.
    i = 0;
    this.o.chambres.motifs.forEach((m, k) => {
      const c = k < this.o.boucles ? OR : IVOIRE;
      const l = k < this.o.boucles ? 0.85 + 0.15 * SIN(t * 0.8 + k) : 0.22;
      for (let j = 0; j < m.length; j++)
        this.motifs.couleurs.set([c.r * l, c.g * l, c.b * l, 1], 4 * i++);
    });
    this.motifs.mesh.thinInstanceBufferUpdated('color');
    // Ceux qui dorment respirent : une lueur parcourt chaque brin en vingt secondes.
    i = 0;
    this.o.chambres.brins.forEach((b, k) =>
      b.forEach((_, j) => {
        const u = (((t / 20 + k * 0.37 - j / b.length) % 1) + 1) % 1;
        const l = Math.exp(-((u - 0.5) ** 2) / 0.012);
        const [f, g] = [0.24 * (0.9 + 0.1 * SIN(j * 2.3)), 0.9 * l];
        this.brins.couleurs.set(
          [
            IVOIRE.r * f + VIOLET.r * g,
            0.8 * IVOIRE.g * f + VIOLET.g * g,
            1.4 * IVOIRE.b * f + VIOLET.b * g,
            1,
          ],
          4 * i++,
        );
      }),
    );
    this.brins.mesh.thinInstanceBufferUpdated('color');
  }

  private tisser(t: number): void {
    const { tissu } = this.o;
    const n = tissu.tisses(t);
    this.tissu.thinInstanceCount = n;
    this.tissu.setEnabled(n > 0);
    this.peigne.position.y = this.o.peigne(t).y;
    // Du dernier point noué jusqu'à l'astre lui-même.
    const t0 = Math.floor(t / PAS) * PAS;
    const perles = tissu.perles(t);
    perles.forEach((x, i) => {
      ecrireFil(this.matsPointes, i, tissu.place(x.id, t0), x.p, F);
      ecrire(this.matsPerles, i, v3(x.r), v3(0, x.r), v3(0, 0, x.r), x.p);
      const c = this.couleur(x.id);
      this.colPerles.set([c.r, c.g, c.b, 1], i * 4);
    });
    for (const m of [this.pointes, this.perles]) {
      m.thinInstanceCount = perles.length;
      m.thinInstanceBufferUpdated('matrix');
      m.thinInstanceBufferUpdated('color');
    }
    // Le fil du témoin, une place par seconde, et le bout qui le suit.
    const { trace } = tissu;
    if (trace.length !== this.traces) {
      this.traces = trace.length;
      for (let i = 1; i < trace.length; i++)
        ecrireFil(this.matsFil, i - 1, trace[i - 1]!.p, trace[i]!.p, F * 1.5);
      this.fil.thinInstanceCount = Math.max(0, trace.length - 1);
      this.fil.thinInstanceBufferUpdated('matrix');
    }
    this.fil.setEnabled(trace.length > 1);
  }
}

const { fil_m: F, pas_s: PAS } = GRAINE.metier;
