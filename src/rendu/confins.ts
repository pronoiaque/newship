import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Constants } from '@babylonjs/core/Engines/constants';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { BALISE, GRESIL } from '../config/valeurs';
import type { Emetteur } from '../monde/mondes/balise';
import { type Fresques, SCENES } from '../monde/mondes/gresil';
import { type Vec3, add, scale } from '../physics/vec3';
import { Facettes } from './facettes';

const lueur = (nom: string, scene: Scene): StandardMaterial => {
  const m = new StandardMaterial(nom, scene);
  m.disableLighting = true;
  m.emissiveColor = Color3.Black();
  m.alphaMode = Constants.ALPHA_ADD;
  m.alpha = 0.999;
  m.disableDepthWrite = true;
  m.backFaceCulling = false;
  m.fogEnabled = false;
  return m;
};

/** Fresques de Grésil : la pierre, toujours là ; les traits, quand la lumière la rase. */
export class VueGresil {
  private readonly traits: { mesh: Mesh; mat: StandardMaterial }[] = [];
  private readonly pierres: Mesh[] = [];

  constructor(
    scene: Scene,
    private readonly fresques: Fresques,
    racine: TransformNode,
  ) {
    const pierre = new StandardMaterial('mat-gresil-stele', scene);
    pierre.specularColor = new Color3(0.3, 0.36, 0.45);
    pierre.specularPower = 40;
    pierre.emissiveColor = new Color3(0.012, 0.017, 0.028);
    fresques.steles.forEach((s, i) => {
      const [l, h, e] = [GRESIL.large_m / 2, GRESIL.haut_m, GRESIL.epais_m / 2];
      const pt = (x: number, y: number, z: number): Vec3 =>
        add(s.pied, add(scale(s.u, x), add(scale(s.n, y), scale(s.f, z))));
      const f = new Facettes(s.pied);
      const noir = [0.1, 0.13, 0.19] as const;
      for (const k of [1, -1]) {
        f.face([pt(-l, -1, k * e), pt(l, -1, k * e), pt(l, h, k * e), pt(-l, h, k * e)], scale(s.f, k), noir); // prettier-ignore
        f.face([pt(k * l, -1, -e), pt(k * l, -1, e), pt(k * l, h, e), pt(k * l, h, -e)], scale(s.u, k), noir); // prettier-ignore
      }
      f.face([pt(-l, h, -e), pt(l, h, -e), pt(l, h, e), pt(-l, h, e)], s.n, [0.16, 0.2, 0.28]);
      this.pierres.push(f.mesh(`gresil-stele-${i}`, scene, pierre, racine));

      // Un trait gravé : un ruban de quatre centimètres, à un centimètre de la face.
      const g = new Facettes(s.pied);
      const w = 0.022;
      for (const t of SCENES[i]!)
        for (let k = 0; k + 1 < t.length; k++) {
          const [[x0, y0], [x1, y1]] = [t[k]!, t[k + 1]!];
          const d = Math.max(1e-6, Math.hypot(x1 - x0, y1 - y0));
          const [a, b] = [((y0 - y1) / d) * w, ((x1 - x0) / d) * w];
          const z = e + 0.012;
          g.face([pt(x0 + a, y0 + b, z), pt(x1 + a, y1 + b, z), pt(x1 - a, y1 - b, z), pt(x0 - a, y0 - b, z)], s.f, [1, 1, 1]); // prettier-ignore
        }
      const mat = lueur(`mat-gresil-traits-${i}`, scene);
      this.traits.push({ mesh: g.mesh(`balises-gresil-traits-${i}`, scene, mat, racine), mat });
    });
  }

  mettreAJour(t: number, pres: boolean): void {
    for (const p of this.pierres) p.setEnabled(pres);
    this.traits.forEach(({ mesh, mat }, i) => {
      const k = pres ? this.fresques.eclat(i, t) : 0;
      mesh.setEnabled(k > 0.01);
      mat.emissiveColor.set(1.0 * k, 0.86 * k, 0.6 * k);
    });
  }
}

/** Bouche de la Balise, qui rougeoie, puis son faisceau vers les étoiles. */
export class VueBalise {
  private readonly bouche: Mesh;
  private readonly faisceau: Mesh;
  private readonly braise: StandardMaterial;
  private readonly rayon: StandardMaterial;

  constructor(
    scene: Scene,
    private readonly emetteur: Emetteur,
    racine: TransformNode,
  ) {
    const { R } = emetteur;
    this.braise = lueur('mat-balise-bouche', scene);
    this.rayon = lueur('mat-balise-faisceau', scene);
    const r = BALISE.creux * R * 0.96;
    const z = -BALISE.demi * R;
    /** Tube d'axe Z : chaque rang a sa place, son rayon et son éclat. */
    const tube = (nom: string, rangs: [number, number, number][], mat: StandardMaterial): Mesh => {
      const [pos, col, idx]: [number[], number[], number[]] = [[], [], []];
      const N = 32;
      rangs.forEach(([zz, rr, k], j) => {
        for (let i = 0; i <= N; i++) {
          const a = (i / N) * 2 * Math.PI;
          pos.push(rr * Math.cos(a), rr * Math.sin(a), zz);
          col.push(k, k, k, 1);
          if (j + 1 === rangs.length || i === N) continue;
          const o = j * (N + 1) + i;
          idx.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1);
        }
      });
      const m = new Mesh(nom, scene);
      const vd = new VertexData();
      vd.positions = pos;
      vd.colors = col;
      vd.indices = idx;
      vd.applyToMesh(m);
      m.material = mat;
      m.parent = racine;
      m.isPickable = false;
      return m;
    };
    this.bouche = tube('balises-balise-bouche', [[z, r, 1], [z + 0.3 * R, r, 0.35], [z + 0.7 * R, r, 0]], this.braise); // prettier-ignore
    const L = BALISE.faisceau_m;
    this.faisceau = tube('balises-balise-faisceau', [[z + 0.6 * R, r * 0.5, 0], [z, r * 0.7, 1], [z - L * 0.3, r * 0.8, 0.45], [z - L, r, 0]], this.rayon); // prettier-ignore
    this.mettreAJour(0);
  }

  mettreAJour(t: number): void {
    const [a, e] = [this.emetteur.annonce(t), this.emetteur.emission(t)];
    this.bouche.setEnabled(a > 0);
    this.faisceau.setEnabled(e > 0);
    this.braise.emissiveColor.set(a, 0.62 * a, 0.28 * a);
    const b = e * (0.8 + 0.08 * Math.sin(t * 5));
    this.rayon.emissiveColor.set(b, 0.82 * b, 0.5 * b);
  }
}
