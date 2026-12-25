/**
 * Le manteau de Quenouille (EVO-12) : une nappe de laine sur le bois, et des milliers de brins, d'un
 * seul dessin. Le feu les couche dans le shader. Épaisseurs : `Feu` (monde/mondes/bourre/quenouille.ts).
 */
import type { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { BOURRE } from '../config/valeurs';
import { Bruit, alea, hachage } from '../monde/forme/bruit';
import { type Feu, surLaMasse } from '../monde/mondes/bourre/quenouille';
import { type Vec3, add, cross, normalize, scale, v3 } from '../physics/vec3';
import { PluginFibres } from './materiaux/fibres';

/** La nappe s'arrête aux genoux ; les brins montent plus haut que la taille (m). */
const NAPPE_M = BOURRE.quenouille.manteau_m - 0.45;
const TOUFFES = 9000;
const RANGS = 84;
const COLONNES = 132;

export class VueFibres {
  private readonly plugin: PluginFibres;
  private readonly materiau: StandardMaterial;
  private mesh: Mesh | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly feu: Feu,
    private readonly parent: TransformNode,
  ) {
    this.materiau = new StandardMaterial('mat-fibres', scene);
    this.materiau.specularColor = Color3.Black();
    this.materiau.emissiveColor = new Color3(0.12, 0.12, 0.14);
    this.materiau.backFaceCulling = false;
    this.plugin = new PluginFibres(this.materiau);
  }

  mettreAJour(t: number, visible: boolean): void {
    if (visible) this.mesh ??= this.tisser();
    this.mesh?.setEnabled(visible);
    if (!visible) return;
    const d = this.feu.depart?.d ?? v3(0, 1, 0);
    this.plugin.feu = [d.x, d.y, d.z, this.feu.depart ? Math.max(-1e4, this.feu.front(t)) : -1e4];
    this.plugin.heure = t;
  }

  private tisser(): Mesh {
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const loc: number[] = [];
    const idx: number[] = [];
    const h = alea(hachage('quenouille-fibres'));
    const B = new Bruit(hachage('quenouille-nappe'));
    const sommet = (p: Vec3, n: Vec3, racine: Vec3, bout: number, clair: number): void => {
      pos.push(p.x, p.y, p.z);
      nor.push(n.x, n.y, n.z);
      col.push(0.82 * clair, 0.7 * clair, 0.48 * clair, 1);
      loc.push(racine.x, racine.y, racine.z, bout);
    };
    // --- La nappe : bosselée, elle rentre sous le bois au bord des clairières.
    for (let i = 0; i <= RANGS; i++)
      for (let j = 0; j <= COLONNES; j++) {
        const a = (Math.PI * (i + 0.02)) / (RANGS + 0.04);
        const b = (2 * Math.PI * j) / COLONNES;
        const d = v3(Math.sin(a) * Math.cos(b), -Math.cos(a), Math.sin(a) * Math.sin(b));
        const r = surLaMasse(d);
        const bosse = 0.3 * B.fbm(d.x * 7, d.y * 3.5, d.z * 7, 3);
        const e = (NAPPE_M + bosse) * this.feu.garni(d);
        sommet(scale(d, r + e - 0.12), d, scale(d, r), 0, 0.62 + bosse);
        if (i < RANGS && j < COLONNES) {
          const k = i * (COLONNES + 1) + j;
          idx.push(k, k + 1, k + COLONNES + 1, k + 1, k + COLONNES + 2, k + COLONNES + 1);
        }
      }
    // --- Les brins, peignés autour du bâton et retombant vers sa pointe.
    for (let k = 0; k < TOUFFES; k++) {
      const y = 1 - (2 * (k + h())) / TOUFFES;
      const b = k * 2.399963 + h() * 0.05;
      const s = Math.sqrt(Math.max(0, 1 - y * y));
      const d = v3(s * Math.cos(b), y, s * Math.sin(b));
      const g = this.feu.garni(d);
      if (g < 0.25 || s < 0.06) continue;
      const racine = scale(d, surLaMasse(d));
      const autour = normalize(cross(v3(0, 1, 0), d));
      const bas = cross(autour, d);
      for (let q = 0; q < 3; q++) {
        const l = (0.7 + 0.9 * h()) * g;
        const vers = normalize(add(scale(autour, 0.9 + 0.5 * h()), scale(bas, (h() - 0.35) * 1.2)));
        const cote = scale(cross(d, vers), 0.045 + 0.04 * h());
        const pied = add(racine, scale(d, (NAPPE_M - 0.35) * g));
        const o = add(pied, add(scale(autour, (h() - 0.5) * 1.1), scale(bas, (h() - 0.5) * 1.1)));
        const clair = 0.75 + 0.45 * h();
        const base = pos.length / 3;
        // Le brin monte, puis se couche.
        for (const [u, haut, loin, large] of [
          [0, 0, 0, 1],
          [0.5, 0.55, 0.45, 0.8],
          [1, 0.72, 1.25, 0],
        ] as const) {
          // prettier-ignore
          const c = add(o, add(scale(d, haut * l), scale(vers, loin * l)));
          const n = normalize(add(d, scale(vers, -0.4 * u)));
          sommet(add(c, scale(cote, large)), n, racine, u, clair * (0.7 + 0.3 * u));
          if (large) sommet(add(c, scale(cote, -large)), n, racine, u, clair * (0.7 + 0.3 * u));
        }
        idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4); // prettier-ignore
      }
    }
    // « veg- » : elles reçoivent les ombres sans en porter, le feu les coucherait dans la lumière.
    const m = new Mesh('veg-fibres-quenouille', this.scene);
    const vd = new VertexData();
    vd.positions = pos;
    vd.normals = nor;
    vd.colors = col;
    vd.indices = idx;
    vd.applyToMesh(m);
    m.setVerticesData('fibreLocal', loc, false, 4);
    m.parent = this.parent;
    m.material = this.materiau;
    m.isPickable = false;
    return m;
  }
}
