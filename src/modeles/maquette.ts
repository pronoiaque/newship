import { MAQUETTE as M } from '../config/valeurs';
import { type Vec3, add, cross, normalize, scale, sub, v3 } from '../physics/vec3';
import { Modele, anneau } from './maillage';
import { type Matiere, NASSE } from './nasse';

/** Cerceau de la carte de bord, à droite du pupitre, tourné vers l'œil du pilote. */
export const CERCEAU = { centre: v3(0.62, 0.2, 1.88) } as const;

const n = normalize(sub(NASSE.oeil, CERCEAU.centre));
const haut = normalize(sub(v3(0, 1, 0), scale(n, n.y)));
/** Axes du cerceau vus du siège : droite (+x du système), haut (+z du système), vers l'œil. */
export const AXES = { droite: cross(haut, scale(n, -1)), haut, normale: n } as const;

/**
 * Place d'un point du système sur la maquette, repère du cerceau (droite, haut, hors du plan).
 * L'angle autour de la Veilleuse est exact ; la distance est resserrée (loi de puissance), ce qui
 * garde l'ordre des orbites et sépare les mondes proches de l'étoile.
 */
export function surMaquette(p: Vec3): Vec3 {
  const r = Math.hypot(p.x, p.z);
  if (r < 1) return v3();
  const k = (M.rayon_m * Math.min(1, r / M.portee_m) ** M.exposant) / r;
  const h = Math.max(-0.02, Math.min(0.02, p.y * k));
  return v3(p.x * k, p.z * k, h);
}

/** Repère du cerceau → repère du vaisseau. */
export const dansCabine = (q: Vec3): Vec3 =>
  add(
    CERCEAU.centre,
    add(add(scale(AXES.droite, q.x), scale(AXES.haut, q.y)), scale(AXES.normale, q.z)),
  );

/** Rayon d'une perle (m) selon le rayon du monde (m). */
export const rayonPerle = (rayon: number): number => 0.0036 + 0.0078 * (rayon / 2000) ** 0.45;

/** Cerceau de laiton, son pied, et un fil par orbite (points dans le repère du système). */
export function construireCerceau(orbites: readonly (readonly Vec3[])[]): Modele<Matiere> {
  const m = new Modele<Matiere>();
  const { droite, haut: h, normale } = AXES;
  const R = M.rayon_m + 0.012;
  const cercle = (r: number, d: number, nb: number): Vec3[] =>
    anneau(add(CERCEAU.centre, scale(normale, d)), scale(droite, r), scale(h, r), nb);
  m.tube('laiton', cercle(R, 0, 56), 0.0085, 8, true);
  // Le bas du cerceau tient au pupitre par une fourche.
  for (const c of [-0.05, 0.05]) {
    const a = add(CERCEAU.centre, add(scale(droite, c), scale(h, -Math.sqrt(R * R - c * c))));
    m.tube('laiton', [a, v3(a.x + c * 0.4, NASSE.plancher + 0.82, a.z - 0.05)], 0.007, 6);
  }
  // Quatre rayons tendus : ils portent les fils.
  for (let k = 0; k < 4; k++) {
    const t = (k / 4) * 2 * Math.PI + Math.PI / 4;
    const d = add(scale(droite, Math.cos(t)), scale(h, Math.sin(t)));
    m.tube(
      'fer',
      [add(CERCEAU.centre, scale(d, 0.016)), add(CERCEAU.centre, scale(d, R))],
      0.0006,
      4,
    );
  }
  for (const o of orbites) {
    const ferme = Math.hypot(o[0]!.x - o[o.length - 1]!.x, o[0]!.z - o[o.length - 1]!.z) < 1500;
    m.tube(
      'laiton',
      (ferme ? o.slice(0, -1) : o).map((p) => dansCabine(surMaquette(p))),
      0.0017,
      3,
      ferme,
    );
  }
  return m;
}
