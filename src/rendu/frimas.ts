import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Constants } from '@babylonjs/core/Engines/constants';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { FRIMAS } from '../config/valeurs';
import type { Banquise } from '../monde/mondes/frimas';
import { type Cristal, EPAIS_ILE_M, EPAIS_M } from '../monde/mondes/ouvragesFrimas';
import { type Vec3, add, cross, normalize, scale, sub } from '../physics/vec3';
import { dessinerOuvrages } from './structures';

const F = FRIMAS;
const TOUR = 2 * Math.PI;
type Teinte = readonly [number, number, number];

/** Triangles à facettes franches, une couleur par face. */
class Facettes {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly idx: number[] = [];

  constructor(private readonly o: Vec3) {}

  /** Face convexe, tournée du côté de `dehors`. */
  face(ps: readonly Vec3[], dehors: Vec3, c: Teinte): void {
    let n = normalize(cross(sub(ps[1]!, ps[0]!), sub(ps[2]!, ps[0]!)));
    const endroit = n.x * dehors.x + n.y * dehors.y + n.z * dehors.z > 0;
    if (!endroit) n = scale(n, -1);
    const b = this.pos.length / 3;
    for (const p of ps) {
      this.pos.push(p.x - this.o.x, p.y - this.o.y, p.z - this.o.z);
      this.nor.push(n.x, n.y, n.z);
      this.col.push(...c, 1);
    }
    // Babylon : la face avant tourne dans le sens opposé à sa normale.
    for (let k = 1; k + 1 < ps.length; k++)
      this.idx.push(b, b + (endroit ? k + 1 : k), b + (endroit ? k : k + 1));
  }

  mesh(nom: string, scene: Scene, mat: StandardMaterial, parent: TransformNode): Mesh {
    const m = new Mesh(nom, scene);
    const vd = new VertexData();
    vd.positions = this.pos;
    vd.normals = this.nor;
    vd.colors = this.col;
    vd.indices = this.idx;
    vd.applyToMesh(m);
    m.position.set(this.o.x, this.o.y, this.o.z);
    m.material = mat;
    m.parent = parent;
    m.isPickable = false;
    return m;
  }
}

/** Ce qui vit sur Frimas (EVO-16) : les rideaux d'aurore, l'Île de cristal, la coupole de givre. */
export class VueFrimas {
  private readonly rideaux: TransformNode;
  private readonly ile: TransformNode;
  private readonly noeud: TransformNode;
  private readonly pres: TransformNode;
  private readonly pole: Vector3;

  constructor(
    private readonly scene: Scene,
    private readonly b: Banquise,
    racine: TransformNode,
  ) {
    const noeud = (nom: string, parent = racine): TransformNode => {
      const n = new TransformNode(`frimas-${nom}`, scene);
      n.parent = parent;
      return n;
    };
    const { pole } = b.aurores;
    this.pole = new Vector3(pole.x, pole.y, pole.z);
    this.rideaux = noeud('rideaux');
    this.rideaux.rotationQuaternion = Quaternion.Identity();
    this.pres = noeud('pres');
    this.ile = noeud('ile', this.pres);
    this.noeud = noeud('noeud', this.pres);
    this.tendre();
    this.batir();
  }

  mettreAJour(t: number, pres: boolean): void {
    const { aurores, ouvrages } = this.b;
    Quaternion.RotationAxisToRef(this.pole, aurores.rideau(t), this.rideaux.rotationQuaternion!);
    this.pres.setEnabled(pres);
    const placer = (n: TransformNode, axe: Vec3, dy: number): void => {
      n.position.set(axe.x * dy, axe.y * dy, axe.z * dy);
    };
    placer(this.ile, ouvrages.axeIle, ouvrages.enfoncement(t));
    const dy = ouvrages.descenteNoeud(t);
    placer(this.noeud, ouvrages.axeNoeud, dy);
    this.noeud.setEnabled(dy > -F.noeud.haut_m - 35.9);
  }

  /** Trois bandes de pôle à pôle, plissées, faites de rayons verticaux ; un seul maillage. */
  private tendre(): void {
    const { pole, u, v } = this.b.aurores;
    const R = this.b.R;
    const [bas, haut] = [F.rideauBas_m, F.rideauHaut_m];
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const N = 420;
    // Rangs : opacité et couleur, du vert vif au violet qui s'éteint.
    const rangs: readonly [number, number, Teinte][] = [
      [0, 0, [0.35, 1, 0.6]],
      [0.05, 0.6, [0.35, 1, 0.6]],
      [0.28, 0.34, [0.2, 0.95, 0.62]],
      [0.6, 0.12, [0.25, 0.6, 0.75]],
      [1, 0, [0.45, 0.25, 0.7]],
    ];
    for (let q = 0; q < F.rideaux; q++)
      for (let i = 0; i <= N; i++) {
        const k = i / N;
        const phi = 0.05 + (Math.PI - 0.1) * k;
        // Les plis (m) : larges et lents, puis serrés ; ils s'annulent aux pôles.
        const pli =
          9 * Math.sin(k * 37 + q * 2) + 3.5 * Math.sin(k * 121 + q) + 1.2 * Math.sin(k * 331);
        const lon = (q * TOUR) / F.rideaux + (pli * Math.sin(phi)) / (R * Math.max(0.15, Math.sin(phi))); // prettier-ignore
        const rayon =
          0.55 + 0.45 * Math.sin(k * 640 + 3 * Math.sin(k * 90)) * Math.sin(k * 211 + q);
        const bout = Math.min(1, Math.min(k, 1 - k) * 14);
        const d = add(scale(pole, Math.cos(phi)), scale(add(scale(u, Math.cos(lon)), scale(v, Math.sin(lon))), Math.sin(phi))); // prettier-ignore
        for (const [h, a, c] of rangs) {
          const p = scale(d, R + bas + (haut - bas) * h * (0.75 + 0.25 * rayon));
          pos.push(p.x, p.y, p.z);
          col.push(...c, a * bout * (0.35 + 0.65 * rayon));
        }
        if (i === N) continue;
        const n = rangs.length;
        const o = (q * (N + 1) + i) * n;
        for (let j = 0; j + 1 < n; j++)
          idx.push(o + j, o + j + 1, o + n + j, o + n + j, o + j + 1, o + n + j + 1);
      }
    const m = new Mesh('balises-aurore-frimas', this.scene);
    const vd = new VertexData();
    vd.positions = pos;
    vd.colors = col;
    vd.indices = idx;
    vd.applyToMesh(m);
    const mat = new StandardMaterial('mat-aurore-frimas', this.scene);
    mat.disableLighting = true;
    mat.emissiveColor = Color3.White();
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    mat.alphaMode = Constants.ALPHA_ADD;
    mat.fogEnabled = false;
    m.hasVertexAlpha = true;
    m.material = mat;
    m.parent = this.rideaux;
    m.isPickable = false;
  }

  private batir(): void {
    const { scene, b } = this;
    const o = b.ouvrages;
    const glace = new StandardMaterial('mat-frimas-cristal', scene);
    glace.specularColor = new Color3(0.5, 0.6, 0.7);
    glace.specularPower = 60;
    glace.emissiveColor = new Color3(0.08, 0.13, 0.19);
    const mate = new StandardMaterial('mat-frimas-mat', scene);
    mate.specularColor = Color3.Black();
    mate.emissiveColor = new Color3(0.05, 0.07, 0.1);

    const cristal = (c: Cristal, i: number, parent: TransformNode): void => {
      const f = new Facettes(c.base);
      const e = c.long - c.pointe;
      const bout = c.coin(0, c.long, 0);
      for (let k = 0; k < 6; k++) {
        // Un pan sur deux plus sombre : l'arête se lit même sans soleil.
        const g = 0.78 + 0.22 * ((k * 5 + i) % 3) * 0.5;
        const n = c.pan(k);
        const rang = [0, 0.35, 0.7, 1].map((y) => y * e);
        for (let j = 0; j < 3; j++) {
          const y = 0.55 + 0.17 * j;
          f.face([c.coin(k - 1, rang[j]!), c.coin(k, rang[j]!), c.coin(k, rang[j + 1]!), c.coin(k - 1, rang[j + 1]!)], n, [0.42 * g * y, 0.72 * g * y, 0.95 * g * y]); // prettier-ignore
        }
        f.face([c.coin(k - 1, e), c.coin(k, e), bout], n, [0.72 * g, 0.9 * g, g]);
      }
      f.mesh(`frimas-cristal-${i}`, scene, glace, parent);
    };
    o.blocs.forEach((c, i) => cristal(c, 10 + i, this.pres));
    o.ile.forEach((c, i) => cristal(c, i, this.ile));

    // L'Île : le morceau de banquise qui porte le grand bloc, et le puits où il descendra.
    const c = o.cale('fr3');
    const [r, N] = [F.ile.rayon_m, 72];
    const rond = (s: number, i: number, y: number): Vec3 =>
      c.pt(s * Math.cos((i / N) * TOUR), s * Math.sin((i / N) * TOUR), y);
    const n = c.rep.n;
    const plaque = new Facettes(c.pt(0, 0, 0));
    const puits = new Facettes(c.pt(0, 0, 0));
    const large = r + F.ile.jeu_m;
    const neige = (k: number): Teinte => [0.5 + 0.16 * k, 0.62 + 0.14 * k, 0.76 + 0.12 * k];
    const pas = [0, 5, 10, 15, 20, 25, r];
    for (let i = 0; i < N; i++) {
      for (let j = 0; j + 1 < pas.length; j++) {
        const [a, z] = [pas[j]!, pas[j + 1]!];
        const teinte = neige(
          0.5 + 0.5 * Math.sin(i * 0.9 + j * 2.3) * Math.sin(j * 1.7 + i * 0.35),
        );
        const coins = [rond(a, i, 0), rond(z, i, 0), rond(z, i + 1, 0), rond(a, i + 1, 0)];
        plaque.face(a === 0 ? coins.slice(0, 3) : coins, n, teinte);
      }
      const bord = sub(rond(r, i + 0.5, 0), c.pt(0, 0, 0));
      plaque.face([rond(r, i, 0), rond(r, i + 1, 0), rond(r, i + 1, -EPAIS_ILE_M), rond(r, i, -EPAIS_ILE_M)], bord, [0.12, 0.42, 0.72]); // prettier-ignore
      for (let j = 0; j < 5; j++) {
        const [y0, y1] = [-(j / 5) * F.ile.puits_m, -((j + 1) / 5) * F.ile.puits_m];
        const k = 1 - j / 5;
        puits.face([rond(large, i, y0), rond(large, i + 1, y0), rond(large, i + 1, y1), rond(large, i, y1)], scale(bord, -1), [0.05 + 0.1 * k, 0.12 + 0.36 * k * k, 0.24 + 0.54 * k]); // prettier-ignore
      }
      puits.face([c.pt(0, 0, -F.ile.puits_m), rond(large, i, -F.ile.puits_m), rond(large, i + 1, -F.ile.puits_m)], n, [0.02, 0.05, 0.1]); // prettier-ignore
    }
    plaque.mesh('frimas-ile', scene, mate, this.ile);
    puits.mesh('frimas-puits', scene, mate, this.pres);

    this.planchers(mate);

    // Le Cimetière : des sphères sombres, un œil éteint sur chacune.
    const sombre = new StandardMaterial('mat-frimas-graine', scene);
    sombre.diffuseColor = new Color3(0.07, 0.06, 0.09);
    sombre.specularColor = new Color3(0.35, 0.4, 0.5);
    sombre.specularPower = 24;
    sombre.emissiveColor = new Color3(0.012, 0.014, 0.022);
    const spheres = o.graines.map((g, i) => {
      const s = CreateSphere(`frimas-graine-${i}`, { diameter: 2 * g.r, segments: 10 }, scene);
      s.position.set(g.c.x, g.c.y, g.c.z);
      return s;
    });
    const graines = Mesh.MergeMeshes(spheres, true)!;
    graines.name = 'frimas-graines';
    graines.material = sombre;
    graines.parent = this.pres;
    graines.isPickable = false;

    dessinerOuvrages(scene, o.noeud.ouvrages, this.noeud);
  }

  private planchers(mat: StandardMaterial): void {
    const { scene, b } = this;
    for (const [i, p] of b.ouvrages.planchers.entries()) {
      const centre = p.forme === 'rond' ? p.c : scale(add(p.a, p.b), 0.5);
      const f = new Facettes(centre);
      const contour: Vec3[] = [];
      if (p.forme === 'rond') {
        const e1 = normalize(cross(p.n, Math.abs(p.n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 })); // prettier-ignore
        const e2 = cross(p.n, e1);
        for (let k = 0; k < 48; k++) {
          const a = (k / 48) * TOUR;
          contour.push(add(p.c, add(scale(e1, p.r * Math.cos(a)), scale(e2, p.r * Math.sin(a)))));
        }
      } else {
        const cote = scale(normalize(cross(p.n, sub(p.b, p.a))), p.demi);
        contour.push(add(p.a, cote), add(p.b, cote), sub(p.b, cote), sub(p.a, cote));
      }
      // Les passerelles entrent dans les coupoles : un centimètre plus bas, elles ne scintillent pas.
      const y = p.forme === 'rond' ? EPAIS_M : EPAIS_M - 0.01;
      const [dessus, dessous] = [scale(p.n, y), scale(p.n, -y)];
      contour.forEach((q, k) => {
        const s = contour[(k + 1) % contour.length]!;
        const g = 0.9 + 0.1 * ((k * 7) % 3);
        const dehors = sub(scale(add(q, s), 0.5), centre);
        if (p.forme === 'rond') {
          f.face([add(centre, dessus), add(q, dessus), add(s, dessus)], p.n, [0.42 * g, 0.36 * g, 0.31 * g]); // prettier-ignore
          f.face([add(centre, dessous), add(q, dessous), add(s, dessous)], scale(p.n, -1), [0.2, 0.18, 0.17]); // prettier-ignore
        }
        f.face([add(q, dessus), add(s, dessus), add(s, dessous), add(q, dessous)], dehors, [0.55, 0.47, 0.38]); // prettier-ignore
      });
      if (p.forme === 'planche') {
        f.face(
          contour.map((q) => add(q, dessus)),
          p.n,
          [0.46, 0.39, 0.33],
        );
        f.face(
          contour.map((q) => add(q, dessous)),
          scale(p.n, -1),
          [0.2, 0.18, 0.17],
        );
      }
      f.mesh(`frimas-plancher-${i}`, scene, mat, this.pres);
    }
  }
}
