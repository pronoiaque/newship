import { type Quat, qConj, qEntre, qIdentite, qMul, qNorm, qRot, qSlerp } from '../../physics/quat';
import {
  type Vec3,
  add,
  cross,
  dot,
  length,
  lerp,
  normalize,
  scale,
  sub,
  v3,
} from '../../physics/vec3';

/** Os lus et écrits par les gestes, parents d'abord. */
export const OS_GESTE: readonly string[] = [
  'root',
  'pelvis',
  'spine_01',
  'spine_02',
  'spine_03',
  'neck_01',
  'Head',
  ...['l', 'r'].flatMap((c) => [
    ...['clavicle', 'upperarm', 'lowerarm', 'hand'].map((n) => `${n}_${c}`),
    ...['thigh', 'calf', 'foot'].map((n) => `${n}_${c}`),
  ]),
  // Les doigts en dernier : personne n'en dépend, on ne calcule leur place que si on la demande.
  ...['l', 'r'].flatMap((c) =>
    ['index', 'middle', 'ring', 'pinky'].flatMap((d) => [`${d}_01_${c}`, `${d}_02_${c}`]),
  ),
];
const SANS_DOIGTS = OS_GESTE.length - 16;

/** Place d'un os par rapport à son parent, telle que l'écrit le glTF. */
export interface Local {
  p: Vec3;
  q: Quat;
}
export interface Repere {
  p: Vec3;
  q: Quat;
}

export const compose = (a: Repere, b: Repere): Repere => ({
  p: add(a.p, qRot(a.q, b.p)),
  q: qMul(a.q, b.q),
});
export const inverse = (a: Repere): Repere => {
  const q = qConj(a.q);
  return { p: scale(qRot(q, a.p), -1), q };
};
export const melange = (a: Repere, b: Repere, k: number): Repere => ({
  p: lerp(a.p, b.p, k),
  q: qSlerp(a.q, b.q, k),
});

/**
 * Le glTF met la gauche de l'habitant vers +x, le jeu vers −x : on passe de l'un à l'autre par un
 * miroir de chaque os. L'opération est sa propre inverse.
 */
export const miroir = (l: Local): Local => ({
  p: { x: -l.p.x, y: l.p.y, z: l.p.z },
  q: { x: l.q.x, y: -l.q.y, z: -l.q.z, w: l.q.w },
});

/** Ossature commune à tous les habitants, en pose de repos. */
export class Squelette {
  readonly parent: readonly number[];
  readonly repos: readonly Local[];
  readonly mondeRepos: readonly Repere[];
  private readonly rang = new Map<string, number>();
  /** Rotation de repos du parent de chaque os, et son inverse. */
  private readonly axes: (readonly [Quat, Quat] | null)[];

  /** `lire` donne le parent et la place d'un os (repère du glTF). */
  constructor(lire: (os: string) => { parent: string | null; local: Local }) {
    const parent: number[] = [];
    const repos: Local[] = [];
    const monde: Repere[] = [];
    OS_GESTE.forEach((nom, i) => {
      const o = lire(nom);
      this.rang.set(nom, i);
      const p = o.parent === null ? -1 : (this.rang.get(o.parent) ?? -1);
      const l = miroir(o.local);
      parent.push(p);
      repos.push(l);
      monde.push(p < 0 ? l : compose(monde[p]!, l));
    });
    this.parent = parent;
    this.repos = repos;
    this.mondeRepos = monde;
    this.axes = parent.map((p) => (p < 0 ? null : [monde[p]!.q, qConj(monde[p]!.q)]));
  }

  i(nom: string): number {
    const i = this.rang.get(nom);
    if (i === undefined) throw new Error(`os inconnu des gestes : ${nom}`);
    return i;
  }

  /** Rotation donnée dans les axes de l'habitant → rotation à appliquer avant celle de l'os. */
  enAxes(i: number, r: Quat): Quat {
    const a = this.axes[i];
    return a ? qMul(a[1], qMul(r, a[0])) : r;
  }
}

/** Pose courante : places locales, puis places dans le repère de l'habitant après `calculer`. */
export class Pose {
  readonly l: Local[];
  readonly m: Repere[];

  constructor(readonly s: Squelette) {
    this.l = s.repos.map((x) => ({ p: x.p, q: x.q }));
    this.m = s.mondeRepos.map((x) => ({ p: x.p, q: x.q }));
  }

  /** Place chaque os dans le repère de l'habitant ; les doigts seulement sur demande. */
  calculer(doigts = false): void {
    for (let i = 0; i < (doigts ? this.l.length : SANS_DOIGTS); i++) {
      const p = this.s.parent[i]!;
      this.m[i] = p < 0 ? this.l[i]! : compose(this.m[p]!, this.l[i]!);
    }
  }

  /** Donne à un os son orientation dans le repère de l'habitant ; sa place suit son parent. */
  orienter(i: number, q: Quat): void {
    const par = this.m[this.s.parent[i]!]!;
    this.l[i] = { p: this.l[i]!.p, q: qNorm(qMul(qConj(par.q), q)) };
    this.m[i] = compose(par, this.l[i]!);
  }

  /**
   * Cinématique inverse à deux os : amène le bout `c` de la chaîne a → b → c en `cible`, ou au plus
   * près si le membre est trop court. `pole` : côté où plie le coude ou le genou.
   */
  viser(a: number, b: number, c: number, cible: Vec3, pole: Vec3): void {
    const [A, B, C] = [this.m[a]!.p, this.m[b]!.p, this.m[c]!.p];
    const [l1, l2] = [length(sub(B, A)), length(sub(C, B))];
    const v = sub(cible, A);
    const d = Math.min((l1 + l2) * 0.9995, Math.max(Math.abs(l1 - l2) * 1.001 + 1e-4, length(v)));
    const u = length(v) > 1e-6 ? normalize(v) : v3(0, -1, 0);
    let n = sub(pole, scale(u, dot(pole, u)));
    if (length(n) < 1e-4) n = cross(u, v3(1, 0, 0));
    n = normalize(n);
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const coude = add(A, add(scale(u, x), scale(n, h)));
    const bout = add(A, scale(u, d));
    this.orienter(a, qMul(qEntre(sub(B, A), sub(coude, A)), this.m[a]!.q));
    this.m[b] = compose(this.m[a]!, this.l[b]!);
    const C2 = add(this.m[b]!.p, qRot(this.m[b]!.q, this.l[c]!.p));
    this.orienter(b, qMul(qEntre(sub(C2, this.m[b]!.p), sub(bout, this.m[b]!.p)), this.m[b]!.q));
    this.m[c] = compose(this.m[b]!, this.l[c]!);
  }

  /** Fait porter à l'os `b` la moitié de la torsion de son enfant `c` : le poignet ne vrille pas. */
  partagerTorsion(b: number, c: number): void {
    const monde = this.m[c]!.q;
    const axe = normalize(this.l[c]!.p);
    const rel = qMul(this.l[c]!.q, qConj(this.s.repos[c]!.q));
    const k = rel.x * axe.x + rel.y * axe.y + rel.z * axe.z;
    if (Math.hypot(k, rel.w) < 1e-5) return;
    const twist = qNorm({ x: axe.x * k, y: axe.y * k, z: axe.z * k, w: rel.w });
    this.l[b] = { p: this.l[b]!.p, q: qMul(this.l[b]!.q, qSlerp(qIdentite(), twist, 0.5)) };
    this.m[b] = compose(this.m[this.s.parent[b]!]!, this.l[b]!);
    this.orienter(c, monde);
  }
}
