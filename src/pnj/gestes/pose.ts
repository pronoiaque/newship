import { GESTES } from '../../config/valeurs';
import {
  type Quat,
  qAxeAngle,
  qConj,
  qIdentite,
  qMul,
  qRegard,
  qRot,
  qSlerp,
} from '../../physics/quat';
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
import type { Profil } from '../habitants';
import type { Outil } from './outils';
import { type Pose, type Repere, compose, inverse, melange } from './squelette';
import type { Cle, Cote, Geste, OsPose, PriseMain, XYZ } from './types';

const RAD = Math.PI / 180;
const vec = (a: XYZ): Vec3 => v3(a[0], a[1], a[2]);
export const lisse = (x: number): number => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

/** Angles [flexion, lacet, roulis] en degrés, autour des axes de l'habitant. */
export const angles = (a: XYZ): Quat =>
  qMul(
    qAxeAngle(v3(0, 1, 0), a[1] * RAD),
    qMul(qAxeAngle(v3(1, 0, 0), a[0] * RAD), qAxeAngle(v3(0, 0, 1), a[2] * RAD)),
  );

/** Un geste en cours : `t` secondes après son début, `reste` secondes avant sa fin. */
export interface Couche {
  geste: Geste;
  t: number;
  reste: number;
  outil?: Outil | undefined;
  /** Où l'objet attend avant d'être pris, et après, dans le repère de l'habitant. */
  avant?: Repere | undefined;
  apres?: Repere | undefined;
}

/** Avancement d'une couche : tout se déduit de l'heure, rien n'est gardé d'une image à l'autre. */
export interface Avancement {
  /** Poids du geste sur le corps, et des mains sur leurs cibles (0 à 1). */
  corps: number;
  mains: number;
  /** Se baisser vers l'objet, et part du chemin entre le sol et la place tenue (0 = au sol). */
  saisie: number;
  leve: number;
  /** L'objet est accroché à la main. */
  tenu: boolean;
}

/** Temps qu'il faut pour s'installer et prendre l'objet, puis pour le ramener à soi (s). */
export const delaiPrise = (g: Geste): number =>
  (g.corps === 'entier' ? g.fondu : 0) + GESTES.prise_s;
export const delaiLeve = (g: Geste): number => delaiPrise(g) + GESTES.leve_s;

export function avancement(c: Couche): Avancement {
  const g = c.geste;
  const bord = (x: number): number => lisse(x / g.fondu);
  const corps = Math.min(bord(c.t), bord(c.reste));
  if (!c.outil || !g.saisie) return { corps, mains: corps, saisie: 0, leve: 1, tenu: false };
  const s = Math.min(c.t, c.reste);
  const pris = delaiPrise(g);
  const mains = lisse((s - (pris - GESTES.prise_s)) / GESTES.prise_s);
  const leve = lisse((s - pris) / GESTES.leve_s);
  return { corps, mains, saisie: mains * (1 - leve), leve, tenu: s >= pris };
}

/** Clés qui encadrent l'instant du cycle, et part de la seconde. */
function encadrer(g: Geste, t: number): [Cle, Cle, number] {
  const n = g.cles.length;
  const u = g.boucle ? ((t % g.duree) + g.duree) % g.duree : Math.min(Math.max(0, t), g.duree);
  let k = 0;
  while (k + 1 < n && g.cles[k + 1]!.t <= u) k++;
  const a = g.cles[k]!;
  const b = g.cles[k + 1] ?? (g.boucle ? g.cles[0]! : a);
  const fin = k + 1 < n ? b.t : g.duree;
  return [a, b, fin > a.t ? lisse((u - a.t) / (fin - a.t)) : 0];
}

const mix = (a: XYZ, b: XYZ, k: number): XYZ => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];

/** Angle moyen de chaque os sur le cycle : l'ampleur de chacun joue autour de lui. */
const moyennes = new WeakMap<Geste, Partial<Record<OsPose, XYZ>>>();
function moyenne(g: Geste): Partial<Record<OsPose, XYZ>> {
  let m = moyennes.get(g);
  if (!m) {
    m = {};
    for (const os of Object.keys(g.cles[0]!.os ?? {}) as OsPose[])
      m[os] = [0, 1, 2].map(
        (i) => g.cles.reduce((s, c) => s + (c.os?.[os]?.[i] ?? 0), 0) / g.cles.length,
      ) as unknown as XYZ;
    moyennes.set(g, m);
  }
  return m;
}

/** Place du creux de la paume dans le repère de l'os de la main ; la paume regarde ±x, les doigts +y. */
const sens = (c: Cote): number => (c === 'd' ? 1 : -1);
const creux = (c: Cote): Vec3 => v3(sens(c) * GESTES.paumeEpaisseur_m, GESTES.paume_m, 0);

/** Orientation de l'os de la main pour une prise. */
function orientationMain(c: Cote, doigts: Vec3, paume: Vec3): Quat {
  const y = normalize(doigts);
  const n = normalize(sub(paume, scale(y, dot(paume, y))));
  return qRegard(cross(scale(n, sens(c)), y), y);
}
export const repereMain = (c: Cote, p: PriseMain): Repere => {
  const q = orientationMain(c, vec(p.doigts), vec(p.paume));
  return { p: sub(vec(p.p), qRot(q, creux(c))), q };
};
/** Creux de la paume, dans le repère de l'habitant. */
export const paume = (pose: Pose, c: Cote): Vec3 => {
  const m = pose.m[pose.s.i(c === 'd' ? 'hand_r' : 'hand_l')]!;
  return add(m.p, qRot(m.q, creux(c)));
};

export interface Retouches {
  profil: Pick<Profil, 'tempo' | 'amplitude' | 'voute'>;
  /** Regard : lacet et site (rad). */
  regard: readonly [number, number];
}

const JAMBES = ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'];
const COTES: readonly (readonly [Cote, 'l' | 'r'])[] = [
  ['g', 'l'],
  ['d', 'r'],
];

/**
 * Pose un geste par-dessus l'animation de fond, déjà écrite dans `pose`. Rend la place de l'objet
 * accroché à la main (repère de l'habitant), ou null s'il est posé. Seuls les os locaux sont à jour :
 * qui veut leur place appelle `pose.calculer(true)`. Fonction pure : mêmes entrées,
 * même pose.
 */
export function appliquer(
  pose: Pose,
  c: Couche | null,
  r: Retouches,
  mainsPrises = false,
): Repere | null {
  const s = pose.s;
  if (!c) {
    regarder(pose, r);
    return null;
  }
  const g = c.geste;
  const w = avancement(c);
  const [a, b, k] = encadrer(g, c.t * (g.ensemble ? 1 : r.profil.tempo));
  pose.calculer();

  // Les chevilles restent où l'animation de fond les met, même si le bassin descend.
  const chevilles = COTES.map(([, l]) => pose.m[s.i(`foot_${l}`)]!);

  if (g.corps === 'entier')
    for (const nom of JAMBES) {
      const i = s.i(nom);
      pose.l[i] = melange(pose.l[i]!, s.repos[i]!, w.corps);
    }
  const moy = moyenne(g);
  const amp = r.profil.amplitude;
  const os = new Map<OsPose, [XYZ, number]>();
  for (const nom of Object.keys(a.os ?? {}) as OsPose[]) {
    const v = mix(a.os![nom]!, b.os![nom]!, k);
    const m = moy[nom]!;
    os.set(nom, [mix(m, v, amp), w.corps]);
  }
  for (const [nom, v] of Object.entries(g.saisie?.os ?? {}) as [OsPose, XYZ][]) {
    const x = os.get(nom);
    os.set(nom, x ? [mix(x[0], v, w.saisie), Math.max(x[1], w.saisie)] : [v, w.saisie]);
  }
  for (const [nom, [v, poids]] of os) {
    const i = s.i(nom);
    const cible = qMul(s.enAxes(i, angles(v)), s.repos[i]!.q);
    pose.l[i] = { p: pose.l[i]!.p, q: qSlerp(pose.l[i]!.q, cible, poids) };
  }
  // Le bassin se déplace dans les axes de l'habitant.
  let dp = scale(vec(mix(a.bassin ?? [0, 0, 0], b.bassin ?? [0, 0, 0], k)), w.corps);
  if (g.saisie) dp = add(dp, scale(sub(vec(g.saisie.bassin), dp), w.saisie));
  const [iR, iB] = [s.i('root'), s.i('pelvis')];
  pose.l[iB] = { p: add(pose.l[iB]!.p, qRot(qConj(pose.l[iR]!.q), dp)), q: pose.l[iB]!.q };
  regarder(pose, r);
  pose.calculer();

  COTES.forEach(([cote, l], n) => {
    const fond = chevilles[n]!;
    let p = fond.p;
    let q = fond.q;
    if (a.pieds) {
      p = lerp(p, vec(mix(a.pieds[cote], b.pieds![cote], k)), w.corps);
      q = qSlerp(q, s.mondeRepos[s.i(`foot_${l}`)]!.q, w.corps);
    } else if (g.corps === 'bras' && w.saisie === 0) return;
    const [ia, ib, ic] = [s.i(`thigh_${l}`), s.i(`calf_${l}`), s.i(`foot_${l}`)];
    pose.viser(ia, ib, ic, p, v3(cote === 'd' ? 0.35 : -0.35, 0.25, 1));
    pose.orienter(ic, q);
  });

  // L'objet : au sol, puis ramené devant soi.
  let vise: Repere | null = null;
  if (c.outil && a.tenu) {
    let place: Repere = {
      p: vec(mix(a.tenu.p, b.tenu!.p, k)),
      q: qSlerp(angles(a.tenu.angles ?? [0, 0, 0]), angles(b.tenu!.angles ?? [0, 0, 0]), k),
    };
    if (g.suitLeBuste) {
      // Il suit le balancement du buste, mais reste d'aplomb.
      const i = s.i('spine_03');
      place = { p: add(place.p, sub(pose.m[i]!.p, s.mondeRepos[i]!.p)), q: place.q };
    }
    const sol = (c.t < c.reste ? c.avant : c.apres) ?? { p: vec(g.saisie!.repos), q: qIdentite() };
    vise = melange(sol, place, w.leve);
  }

  const porteuse = g.porteuse ?? 'd';
  let objet: Repere | null = null;
  const ordre = porteuse === 'd' ? [COTES[1]!, COTES[0]!] : COTES;
  for (const [cote, l] of ordre) {
    const prise = c.outil?.prises[cote];
    const ma = a.mains?.[cote];
    const libre = ma ? melange(repereMain(cote, ma), repereMain(cote, b.mains![cote]!), k) : null;
    const ref = objet ?? vise;
    let cible: Repere | null = null;
    if (vise && ref && prise) {
      const tient = compose(ref, repereMain(cote, prise));
      // La main qui porte ne lâche pas ; l'autre va travailler une fois l'objet ramené.
      cible =
        libre && cote !== porteuse
          ? melange(tient, compose(ref, libre), lisse(w.leve * 2 - 1))
          : tient;
    } else if (libre && !(mainsPrises && !c.outil)) cible = ref ? compose(ref, libre) : libre;
    if (!cible) continue;
    const [ia, ib, ic] = [s.i(`upperarm_${l}`), s.i(`lowerarm_${l}`), s.i(`hand_${l}`)];
    const ici = pose.m[ic]!;
    const but = melange(ici, cible, w.mains);
    const dehors = cote === 'd' ? 1 : -1;
    const coude = sub(pose.m[ib]!.p, pose.m[ia]!.p);
    const pole = lerp(coude, v3(dehors * 0.55, -0.7, -0.45), w.mains);
    pose.viser(ia, ib, ic, but.p, pole);
    pose.orienter(ic, but.q);
    pose.partagerTorsion(ib, ic);
    if (cote === porteuse && w.tenu && prise)
      objet = compose(pose.m[ic]!, inverse(repereMain(cote, prise)));
    const ferme = prise && (cote === porteuse || !libre) ? prise.ferme : 0;
    const f = a.doigts?.[cote] ?? ferme;
    const f2 = b.doigts?.[cote] ?? ferme;
    fermer(pose, l, (f + (f2 - f) * k) * w.mains, dehors);
  }
  return objet;
}

/** Referme les doigts, d'autant plus que `f` approche 1. */
function fermer(pose: Pose, l: 'l' | 'r', f: number, dehors: number): void {
  const s = pose.s;
  for (const d of ['index', 'middle', 'ring', 'pinky'])
    for (const [n, a] of [
      ['01', 62],
      ['02', 70],
    ] as const) {
      // prettier-ignore
      const i = s.i(`${d}_${n}_${l}`);
      const cible = qMul(s.enAxes(i, angles([0, 0, -dehors * a * f])), s.repos[i]!.q);
      pose.l[i] = { p: pose.l[i]!.p, q: qSlerp(pose.l[i]!.q, cible, Math.min(1, f * 3)) };
    }
}

/** Port de tête, regard et dos voûté de chacun, par-dessus le reste. */
function regarder(pose: Pose, r: Retouches): void {
  const tourner = (nom: string, lacet: number, site: number): void => {
    const i = pose.s.i(nom);
    const q = pose.s.enAxes(i, qMul(qAxeAngle(v3(0, 1, 0), lacet), qAxeAngle(v3(1, 0, 0), -site)));
    pose.l[i] = { p: pose.l[i]!.p, q: qMul(q, pose.l[i]!.q) };
  };
  tourner('Head', r.regard[0] * 0.75, r.regard[1] + r.profil.voute * 0.8);
  tourner('spine_02', r.regard[0] * 0.2, -r.profil.voute);
}

/** Défauts d'un geste, en français ; vide si tout va bien. */
export function verifierGeste(g: Geste, outils: Readonly<Record<string, Outil>>): string[] {
  const out: string[] = [];
  const dire = (m: string): number => out.push(`${g.id} : ${m}`);
  const c0 = g.cles[0];
  if (!c0) return [`${g.id} : aucune pose clé`];
  if (c0.t !== 0) dire('la première clé doit être à 0');
  if (g.fondu <= 0) dire('fondu nul');
  if (g.siege && !outils[g.siege]) dire(`siège inconnu, ${g.siege}`);
  if (g.siege && g.corps !== 'entier') dire('un geste assis décide de tout le corps');
  const canaux = (c: Cle): string =>
    [
      ...Object.keys(c).filter((x) => x !== 't'),
      ...(['os', 'mains', 'doigts'] as const).flatMap((x) => Object.keys(c[x] ?? {}).map((y) => `${x}.${y}`)),
    ].sort().join(' '); // prettier-ignore
  g.cles.forEach((c, i) => {
    if (i && c.t <= g.cles[i - 1]!.t) dire(`clé ${i} : les instants doivent croître`);
    if (c.t > g.duree) dire(`clé ${i} : après la fin du cycle`);
    if (canaux(c) !== canaux(c0)) dire(`clé ${i} : pas les mêmes canaux que la première`);
    for (const m of Object.values(c.mains ?? {}))
      if (length(cross(vec(m.doigts), vec(m.paume))) < 0.1)
        dire(`clé ${i} : doigts et paume alignés`);
  });
  if (c0.tenu && !g.saisie) dire('un geste qui tient un objet doit dire comment on le prend');
  return out;
}
