import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ESCARBILLE } from '../config/valeurs';
import type { Jets } from '../monde/mondes/escarbille';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Matiere, Ouvrage, Segment } from '../monde/mondes/structures';
import { type Vec3, add, cross, normalize, scale, sub } from '../physics/vec3';

const COULEURS: Record<Matiere, string> = {
  fil: '#d8c69a',
  mat: '#8a6a4a',
  pierre: '#6b5a62',
  lueur: '#ffc47a',
  quartz: '#ded8ee',
  prisme: '#ffffff',
  craie: '#cfd0cc',
};

/** Dessin des ouvrages tisserands (EVO-07) : un maillage par ouvrage, un autre pour ses lueurs. */
export function dessinerOuvrages(
  scene: Scene,
  ouvrages: readonly Ouvrage[],
  parent: TransformNode,
): Mesh[] {
  const mat = new StandardMaterial(`mat-ouvrages-${parent.name}`, scene);
  mat.specularColor = Color3.Black();
  const lueur = new StandardMaterial(`mat-ouvrages-lueur-${parent.name}`, scene);
  lueur.disableLighting = true;
  lueur.emissiveColor = Color3.White();
  const quartz = new StandardMaterial(`mat-ouvrages-quartz-${parent.name}`, scene);
  quartz.specularColor = new Color3(0.55, 0.55, 0.65);
  quartz.specularPower = 48;
  // Le cristal garde un peu de clarté en lui : lisible même du côté nuit.
  quartz.emissiveColor = new Color3(0.13, 0.13, 0.2);
  const genre = (s: Segment): 'lueur' | 'quartz' | 'mat' =>
    s.matiere === 'lueur' || s.matiere === 'quartz' ? s.matiere : 'mat';
  const out: Mesh[] = [];
  for (const o of ouvrages)
    for (const g of ['mat', 'quartz', 'lueur'] as const) {
      const segs = o.segments.filter((s) => genre(s) === g);
      if (!segs.length) continue;
      const brille = g === 'lueur';
      // « balises- » : ce qui luit ne porte pas d'ombre (lumiere.ts).
      const m = new Mesh(`${brille ? 'balises-' : ''}ouvrage-${o.nom}-${g}`, scene);
      tubes(segs, o.centre).applyToMesh(m);
      m.position.set(o.centre.x, o.centre.y, o.centre.z);
      m.material = { mat, quartz, lueur }[g];
      m.parent = parent;
      m.isPickable = false;
      out.push(m);
    }
  return out;
}

/** Colonnes de gaz d'Escarbille : une lueur qui monte avant le jet, puis la colonne. */
export class VueJets {
  private readonly colonnes: Mesh[] = [];
  private readonly fonds: Mesh[] = [];
  private readonly gaz: StandardMaterial;
  private readonly braise: StandardMaterial;

  constructor(
    scene: Scene,
    private readonly jets: Jets,
    parent: TransformNode,
  ) {
    const matiere = (nom: string, couleur: string, alpha: number): StandardMaterial => {
      const m = new StandardMaterial(nom, scene);
      m.disableLighting = true;
      m.emissiveColor = Color3.FromHexString(couleur);
      m.alpha = alpha;
      m.backFaceCulling = false;
      m.disableDepthWrite = true;
      return m;
    };
    this.gaz = matiere('mat-jet', '#ffe2c0', 0.45);
    this.braise = matiere('mat-jet-fond', '#ff6a2a', 0.9);
    for (const s of jets.sources) {
      const n = normalize(s);
      const q = Quaternion.FromUnitVectorsToRef(
        Vector3.Up(),
        new Vector3(n.x, n.y, n.z),
        new Quaternion(),
      );
      const poser = (m: Mesh, h: number): Mesh => {
        m.position.set(s.x + n.x * h, s.y + n.y * h, s.z + n.z * h);
        m.rotationQuaternion = q.clone();
        m.parent = parent;
        m.isPickable = false;
        return m;
      };
      const R = ESCARBILLE.rayonBouche_m;
      for (const [k, l] of [
        [0.55, 1],
        [0.95, 0.8],
      ] as const) {
        const H = ESCARBILLE.colonne_m * 1.6 * l;
        const c = CreateCylinder(
          'jet-gaz',
          { height: H, diameterBottom: R * k, diameterTop: R * k * 3.2, tessellation: 14, cap: 0 },
          scene,
        );
        // Origine au pied : la colonne grandit depuis la bouche.
        c.bakeTransformIntoVertices(Matrix.Translation(0, H / 2, 0));
        c.material = this.gaz;
        this.colonnes.push(poser(c, 0));
      }
      const f = CreateDisc('jet-fond', { radius: R * 0.8, tessellation: 20 }, scene);
      f.bakeTransformIntoVertices(Matrix.RotationX(Math.PI / 2));
      f.material = this.braise;
      this.fonds.push(poser(f, 0.12));
    }
  }

  mettreAJour(t: number, pres: boolean): void {
    const d = this.jets.depuis(t);
    const actif = pres && d < this.jets.duree;
    const monte = Math.min(1, d / 0.6);
    this.gaz.alpha =
      0.45 * Math.min(1, (this.jets.duree - d) / 1.5) * (0.85 + 0.15 * Math.sin(t * 23));
    for (const c of this.colonnes) {
      c.setEnabled(actif);
      c.scaling.set(1, Math.max(0.02, monte), 1);
    }
    // L'annonce : le fond rougeoie de plus en plus fort, puis retombe après le jet.
    const avant = 1 - Math.min(1, (this.jets.periode - d) / ESCARBILLE.annonce_s);
    const apres = 1 - Math.min(1, Math.max(0, d - this.jets.duree) / 6);
    const chaud = Math.max(avant, apres);
    this.braise.alpha = 0.9 * chaud;
    for (const f of this.fonds) f.setEnabled(pres && chaud > 0.02);
  }
}

const COTES = 6;

export function tubes(segs: readonly Segment[], centre: Vec3): VertexData {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (const s of segs) {
    const axe = normalize(sub(s.b, s.a));
    const u = normalize(
      cross(Math.abs(axe.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }, axe),
    );
    const v = cross(axe, u);
    const c = Color3.FromHexString(COULEURS[s.matiere]);
    const sommet = (p: Vec3, n: Vec3): void => {
      pos.push(p.x - centre.x, p.y - centre.y, p.z - centre.z);
      nor.push(n.x, n.y, n.z);
      col.push(c.r, c.g, c.b, 1);
    };
    const b0 = pos.length / 3;
    for (const [p, r] of [
      [s.a, s.ra],
      [s.b, s.rb],
    ] as const)
      for (let i = 0; i < COTES; i++) {
        const a = (i / COTES) * 2 * Math.PI;
        const n = add(scale(u, Math.cos(a)), scale(v, Math.sin(a)));
        sommet(add(p, scale(n, r)), n);
      }
    // Bouts en pointe : le contact y est une demi-sphère.
    if (s.matiere === 'quartz' || s.matiere === 'prisme') {
      // Un cristal a des faces planes : chacune ses sommets.
      pos.length = nor.length = b0 * 3;
      col.length = b0 * 4;
      const rond = (p: Vec3, r: number, i: number): Vec3 => {
        const a = (i / COTES) * 2 * Math.PI;
        return add(p, scale(add(scale(u, Math.cos(a)), scale(v, Math.sin(a))), r));
      };
      const face = (...ps: Vec3[]): void => {
        const n = normalize(cross(sub(ps[2]!, ps[0]!), sub(ps[1]!, ps[0]!)));
        const b = pos.length / 3;
        for (const p of ps) sommet(p, n);
        for (let k = 1; k + 1 < ps.length; k++) idx.push(b, b + k, b + k + 1);
      };
      const [bas, haut] = [sub(s.a, scale(axe, s.ra * 0.8)), add(s.b, scale(axe, s.rb * 0.8))];
      for (let i = 0; i < COTES; i++) {
        const [p, q] = [rond(s.a, s.ra, i), rond(s.a, s.ra, i + 1)];
        const [r, w] = [rond(s.b, s.rb, i), rond(s.b, s.rb, i + 1)];
        face(p, r, w, q);
        face(bas, p, q);
        face(haut, w, r);
      }
      continue;
    }
    sommet(sub(s.a, scale(axe, s.ra * 0.8)), scale(axe, -1));
    sommet(add(s.b, scale(axe, s.rb * 0.8)), axe);
    for (let i = 0; i < COTES; i++) {
      const j = (i + 1) % COTES;
      const [p, q, r, t] = [b0 + i, b0 + j, b0 + COTES + i, b0 + COTES + j];
      idx.push(p, r, q, q, r, t, b0 + 2 * COTES, p, q, b0 + 2 * COTES + 1, t, r);
    }
  }
  const vd = new VertexData();
  vd.positions = pos;
  vd.normals = nor;
  vd.colors = col;
  vd.indices = idx;
  return vd;
}
