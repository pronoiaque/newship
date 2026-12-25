import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { PETITS } from '../config/valeurs';
import type { Rappel } from '../monde/mondes/bobine';
import type { Anneau } from '../monde/mondes/fanal';
import type { CrevasseLanternes } from '../monde/mondes/pelote';
import {
  type Corde,
  type PetitCorps,
  type Veilleuses,
  barre,
  cercle,
} from '../monde/mondes/petitsCorps';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../physics/vec3';
import { matieresCorde } from './materiaux/cuivre';
import { LAMPES_MAX, PluginLampes } from './materiaux/lampes';
import { dessinerOuvrages, tubes } from './structures';

const vtmp = new Vector3();

interface Vue {
  mettreAJour(cam: Vec3, t: number): void;
}

/** Ce que Bobine, Pelote et Fanal ont en plus de leur sol (EVO-12). */
export class VuePetit {
  private readonly vue: Vue;

  constructor(scene: Scene, p: PetitCorps, racine: TransformNode, lampes: Float32Array) {
    if (p.genre === 'bobine') this.vue = new VueBobine(scene, p, racine, lampes);
    else if (p.genre === 'pelote')
      this.vue = new VuePelote(scene, p.crevasse, new Lampes(racine, lampes, p.veilleuses), racine);
    else {
      const fixes = dessinerOuvrages(scene, p.fixes.ouvrages.filter((o) => !o.nom.startsWith('anneau')), racine); // prettier-ignore
      const mat = fixes.find((m) => m.name.endsWith('-mat'))!.material as StandardMaterial;
      // Les barres se lisent même à contre-jour : c'est là qu'il faut poser la main.
      mat.emissiveColor = new Color3(0.28, 0.24, 0.18);
      new PluginLampes(mat, lampes);
      this.vue = new VueAnneaux(scene, p.ecole.anneaux, new Lampes(racine, lampes), p.lampes, racine); // prettier-ignore
    }
  }

  mettreAJour(cam: Vec3, t: number): void {
    this.vue.mettreAJour(cam, t);
  }
}

/** Remplit la liste partagée des lampes : les plus proches de la caméra, en repère de scène. */
class Lampes {
  private fondu = 0;
  private avant = NaN;

  constructor(
    private readonly racine: TransformNode,
    private readonly liste: Float32Array,
    private readonly sous: Veilleuses | null = null,
  ) {}

  /** `force` : celle des `lampes` à l'air libre ; sous terre, les veilleuses prennent le relais. */
  poser(cam: Vec3, t: number, lampes: readonly Vec3[], force: number): void {
    const but = this.sous?.dessous(cam) ? 1 : 0;
    const dt = Math.min(0.1, Math.abs(t - this.avant)) || 0;
    this.avant = t;
    // Les yeux s'habituent en une seconde.
    this.fondu += Math.max(-dt, Math.min(dt, but - this.fondu));
    const d = (p: Vec3): number => length(sub(p, cam));
    const tout = [
      ...(force > 0.001 ? lampes.map((p) => ({ p, k: force })) : []),
      ...(this.sous?.lampes ?? []).map((p) => ({ p, k: 0.55 * this.fondu })),
    ]
      .filter((l) => l.k > 0)
      .sort((a, b) => d(a.p) - d(b.p));
    const monde = this.racine.getWorldMatrix();
    this.liste.fill(0);
    tout.slice(0, LAMPES_MAX).forEach(({ p, k }, i) => {
      Vector3.TransformCoordinatesFromFloatsToRef(p.x, p.y, p.z, monde, vtmp);
      this.liste.set([vtmp.x, vtmp.y, vtmp.z, k * (0.93 + 0.07 * Math.sin(t * 5 + p.x))], i * 4);
    });
  }
}

/** Tube d'un seul tenant, au fil des points ; la torsade suit la corde. */
function tube(c: Corde, cotes: number): VertexData {
  const n = c.points.length;
  const tours = c.ferme ? n : n - 1;
  const at = (i: number): Vec3 =>
    c.ferme ? c.points[((i % n) + n) % n]! : c.points[Math.max(0, Math.min(n - 1, i))]!;
  const [pos, nor, uv, idx]: number[][] = [[], [], [], []] as number[][];
  const tour = 2 * Math.PI * c.rayon;
  let long = 0;
  let u: Vec3 | null = null;
  for (let i = 0; i <= tours; i++) {
    const axe = normalize(sub(at(i + 1), at(i - 1)));
    if (!u) u = normalize(cross(axe, Math.abs(axe.y) < 0.8 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 })); // prettier-ignore
    // Repère transporté : la corde ne vrille pas là où elle tourne.
    u = normalize(sub(u, scale(axe, dot(u, axe))));
    const v = cross(axe, u);
    if (i) long += length(sub(at(i), at(i - 1)));
    for (let k = 0; k <= cotes; k++) {
      const a = (k / cotes) * 2 * Math.PI;
      const d = add(scale(u, Math.cos(a)), scale(v, Math.sin(a)));
      const p = add(at(i), scale(d, c.rayon));
      pos!.push(p.x, p.y, p.z);
      nor!.push(d.x, d.y, d.z);
      uv!.push((k / cotes) * 3, (long / tour) * 1.5);
      if (i < tours && k < cotes) {
        const b = i * (cotes + 1) + k;
        idx!.push(b, b + cotes + 1, b + 1, b + 1, b + cotes + 1, b + cotes + 2);
      }
    }
  }
  return Object.assign(new VertexData(), { positions: pos, normals: nor, uvs: uv, indices: idx });
}

class VueBobine implements Vue {
  private readonly fil: Mesh;
  private readonly pos: Float32Array;
  private static readonly N = 28;

  private readonly rappel: Rappel;
  private readonly lampes: Lampes;

  constructor(
    scene: Scene,
    p: Extract<PetitCorps, { genre: 'bobine' }>,
    racine: TransformNode,
    lampes: Float32Array,
  ) {
    this.rappel = p.rappel;
    this.lampes = new Lampes(racine, lampes, p.veilleuses);
    const { cuivre, ancien } = matieresCorde(scene, lampes);
    for (const c of p.cordes) {
      const m = new Mesh(`corde-${c.nom}`, scene);
      tube(c, c.rayon > 2 ? 20 : 14).applyToMesh(m);
      m.material = c.ancienne ? ancien : cuivre;
      m.parent = racine;
      m.isPickable = false;
    }
    const droit = { nom: 'rappel', rayon: 0.12, ferme: false };
    const vd = tube({ ...droit, points: Array.from({ length: VueBobine.N + 1 }, (_, i) => ({ x: 0, y: i, z: 0 })) }, 6); // prettier-ignore
    this.fil = new Mesh('corde-rappel', scene);
    vd.applyToMesh(this.fil, true);
    this.pos = new Float32Array(vd.positions!);
    this.fil.material = cuivre;
    this.fil.parent = racine;
    this.fil.isPickable = false;
    this.fil.alwaysSelectAsActiveMesh = true;
  }

  mettreAJour(cam: Vec3, t: number): void {
    this.lampes.poser(cam, t, [], 0);
    const B = PETITS.bobine;
    const o = this.rappel.tete;
    this.fil.setEnabled(length(sub(cam, o)) < 400);
    if (!this.fil.isEnabled()) return;
    const axe = this.rappel.vers(t);
    const u = normalize(cross(axe, Math.abs(axe.y) < 0.8 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 })); // prettier-ignore
    const v = cross(axe, u);
    let k = 0;
    for (let i = 0; i <= VueBobine.N; i++) {
      const x = i / VueBobine.N;
      const w = 2 * Math.PI * B.vibration_hz * t;
      const b = B.battement_m * (0.7 * Math.sin(Math.PI * x) * Math.sin(w) + 0.3 * Math.sin(3 * Math.PI * x) * Math.sin(3 * w)); // prettier-ignore
      const c = add(o, add(scale(axe, x * B.rappel_m), scale(u, b)));
      for (let j = 0; j <= 6; j++) {
        const a = (j / 6) * 2 * Math.PI;
        const r = 0.12 * (1 - 0.6 * x);
        const p = add(c, add(scale(u, r * Math.cos(a)), scale(v, r * Math.sin(a))));
        this.pos[k++] = p.x;
        this.pos[k++] = p.y;
        this.pos[k++] = p.z;
      }
    }
    this.fil.updateVerticesData('position', this.pos);
  }
}

class VuePelote implements Vue {
  private readonly mat: StandardMaterial;

  constructor(
    scene: Scene,
    private readonly crevasse: CrevasseLanternes,
    private readonly lampes: Lampes,
    racine: TransformNode,
  ) {
    this.mat = new StandardMaterial('mat-lanternes-crevasse', scene);
    this.mat.disableLighting = true;
    this.mat.specularColor = Color3.Black();
    const c = scale(crevasse.lanternes.reduce(add), 1 / crevasse.lanternes.length);
    const m = new Mesh('balises-lanternes-crevasse', scene);
    const n = crevasse.dir;
    const vd = tubes(
      crevasse.lanternes.flatMap((l) => [
        barre(add(l, scale(n, 0.24)), l, 0.14, 'lueur', 0.27),
        barre(l, add(l, scale(n, -0.26)), 0.27, 'lueur', 0.12),
      ]),
      c,
    );
    vd.colors = null;
    vd.applyToMesh(m);
    m.position.set(c.x, c.y, c.z);
    m.material = this.mat;
    m.parent = racine;
    m.isPickable = false;
  }

  mettreAJour(cam: Vec3, t: number): void {
    const k = this.crevasse.clarte(t);
    this.mat.emissiveColor.set(0.1 + 0.9 * k, 0.085 + 0.62 * k, 0.06 + 0.24 * k);
    this.lampes.poser(cam, t, this.crevasse.lanternes, 0.5 * k);
  }
}

/** Un éclat court d'anneau en anneau, dans le bon sens ; ceux que l'on a passés restent verts. */
class VueAnneaux implements Vue {
  private readonly mats: StandardMaterial[];
  private readonly passes = new Set<number>();
  private avant: Vec3 | null = null;
  private t0 = 0;

  constructor(
    scene: Scene,
    private readonly anneaux: readonly Anneau[],
    private readonly lampes: Lampes,
    private readonly feux: readonly Vec3[],
    racine: TransformNode,
  ) {
    this.mats = anneaux.map((a, i) => {
      const m = new Mesh(`balises-anneau-${i}`, scene);
      const vd = tubes(cercle(a.p, a.axe, PETITS.fanal.anneau_m, 0.11, 24, 'lueur'), a.p);
      vd.colors = null;
      vd.applyToMesh(m);
      m.position.set(a.p.x, a.p.y, a.p.z);
      m.parent = racine;
      m.isPickable = false;
      const mat = new StandardMaterial(`mat-anneau-${i}`, scene);
      mat.disableLighting = true;
      m.material = mat;
      return mat;
    });
  }

  mettreAJour(cam: Vec3, t: number): void {
    this.lampes.poser(cam, t, this.feux, 0.5);
    // Nouvelle boucle : l'école est à refaire.
    if (t < this.t0) this.passes.clear();
    this.t0 = t;
    const { anneau_m, chenillard_s } = PETITS.fanal;
    const n = this.anneaux.length;
    this.anneaux.forEach((a, i) => {
      const d = dot(sub(cam, a.p), a.axe);
      const b = this.avant && dot(sub(this.avant, a.p), a.axe);
      if (b !== null && b < 0 !== d < 0 && length(sub(cam, a.p)) < anneau_m) this.passes.add(i);
      const phase = ((((t / chenillard_s) * 1.3 - i / n) % 1.3) + 1.3) % 1.3;
      const k = 0.3 + 0.7 * Math.exp(-(((phase - 0.1) / 0.07) ** 2));
      const e = this.mats[i]!.emissiveColor;
      if (this.passes.has(i)) e.set(0.3 * k + 0.12, 0.85 * k + 0.1, 0.35 * k + 0.1);
      else e.set(k, 0.72 * k, 0.36 * k);
    });
    this.avant = cam;
  }
}
