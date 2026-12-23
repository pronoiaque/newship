import { type Vec3, add, scale, sub, v3 } from '../physics/vec3';
import { sdBoite, sdCapsule, sdCylindre } from '../monde/forme/sdf';
import { NASSE as N, PASSERELLE } from '../modeles/nasse';

/**
 * Solide de la Nasse posée, dans son repère : coque creuse, porte ouverte, plancher, passerelle et
 * meubles. Le joueur marche dessus et dedans avec la même physique que sur le relief.
 */
const F = (p: Vec3): number => {
  const s = Math.max(-0.999, Math.min(0.999, p.z / N.demiLongueur));
  const k = Math.abs(s);
  const r = Math.sqrt(1 - k ** 2.5) * (s < 0 ? 1 - 0.1 * k : 1);
  return Math.hypot(p.x / N.demiLargeur, (p.y - 0.12 * s * s) / N.demiHauteur) - r;
};

/** Distance (premier ordre) à la surface de la coque : < 0 dedans. */
export function distanceCoque(p: Vec3): number {
  const au_dela = Math.abs(p.z) - N.demiLongueur;
  if (au_dela > 0) return Math.max(au_dela, 0.02);
  const e = 0.01;
  const f = F(p);
  const g = Math.hypot(
    F(v3(p.x + e, p.y, p.z)) - f,
    F(v3(p.x, p.y + e, p.z)) - f,
    F(v3(p.x, p.y, p.z + e)) - f,
  );
  return f / Math.max(g / e, 0.3);
}

const pente = Math.asin((N.plancher - N.sol) / PASSERELLE.longueur);
const axe = v3(Math.cos(pente), -Math.sin(pente), 0);
const normale = v3(Math.sin(pente), Math.cos(pente), 0);
/** Pente de la passerelle baissée (rad). */
export const PENTE_PASSERELLE = pente;

const PAS_LAME = 0.4;
/** Tranches du plancher : (z, demi-largeur). */
const LAMES: [number, number][] = Array.from({ length: 13 }, (_, i): [number, number] => {
  const z = (i - 6) * PAS_LAME;
  let l = 0;
  while (l < N.demiLargeur && distanceCoque(v3(l, N.plancher, z)) < -0.03) l += 0.02;
  return [z, l];
}).filter(([, l]) => l > 0.1);

/** Champ de la Nasse ; `ouverte` : porte et passerelle ouvertes (posée), sinon coque close. */
export function sdNasse(p: Vec3, ouverte = true): number {
  // Loin : une borne suffit (le champ reste 1-lipschitzien à peu près).
  const loin = Math.hypot(p.x, p.y, p.z) - 6.2;
  if (loin > 1) return loin;
  const d = distanceCoque(p);
  // Coque creuse, percée par la porte.
  let coque = Math.abs(d + N.epaisseur / 2) - N.epaisseur / 2;
  if (ouverte && p.x > 0) {
    // Le percement descend sous le seuil : la passerelle et le plancher y font le sol, sans marche.
    const porte = sdBoite(
      v3(0, p.y - N.porte.y + 0.25, p.z - N.porte.z),
      v3(3, N.porte.h + 0.25, N.porte.l - 0.04),
    );
    coque = Math.max(coque, -porte);
  }
  let s = coque;
  // Plancher : tranches à la largeur de la coque (une intersection fausserait la distance dehors).
  for (const [z, l] of LAMES)
    s = Math.min(s, sdBoite(v3(p.x, p.y - N.plancher + 0.1, p.z - z), v3(l, 0.1, PAS_LAME / 2)));
  // Passerelle (dalle dont le dessus passe par la charnière).
  const q = sub(p, add(PASSERELLE.pivot, scale(axe, PASSERELLE.longueur / 2)));
  if (ouverte)
    s = Math.min(
      s,
      sdBoite(
        v3(q.x * axe.x + q.y * axe.y, q.x * normale.x + q.y * normale.y + 0.06, q.z),
        v3(PASSERELLE.longueur / 2 + 0.1, 0.06, 0.44),
      ),
    );
  // Meubles : siège, pupitre, nid, poêle, coffre.
  const cyl = (x: number, z: number, r: number, h: number): number =>
    sdCylindre(v3(p.x - x, p.y - N.plancher - h / 2, p.z - z), r, h / 2);
  s = Math.min(
    s,
    cyl(0, 0.95, 0.34, 0.95),
    cyl(-1.12, -1.02, 0.27, 0.6),
    sdBoite(sub(p, v3(0, N.plancher + 0.4, 2.1)), v3(1.1, 0.4, 0.45)),
    sdBoite(sub(p, v3(0, N.plancher + 0.25, -2.02)), v3(0.7, 0.25, 0.45)),
    sdBoite(sub(p, v3(1.0, N.plancher + 0.2, 0.42)), v3(0.24, 0.2, 0.34)),
  );
  // Pieds et réacteurs.
  for (const [x, z] of [
    [-1.55, -1.5],
    [1.55, -1.5],
    [0, 1.9],
  ] as const)
    s = Math.min(
      s,
      sdCapsule(p, v3(x * 0.62, -1.18, z * 0.8), v3(x * 1.12, N.sol, z * 1.12), 0.12),
    );
  for (const c of [-1, 1])
    s = Math.min(s, sdCapsule(p, v3(c * 2.35, 0.35, -2.5), v3(c * 2.35, 0.35, -1.1), 0.44));
  return s;
}

/** Le point est-il à bord (derrière la porte, au-dessus du plancher) ? */
export const aBord = (p: Vec3): boolean =>
  Math.abs(p.z) < N.demiLongueur && distanceCoque(p) < -0.02 && p.y > N.plancher - 0.2;
