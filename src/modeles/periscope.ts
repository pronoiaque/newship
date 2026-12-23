import { add, cross, normalize, scale, sub, v3 } from '../physics/vec3';
import { Modele, anneau, courbe } from './maillage';
import { type Matiere, NASSE } from './nasse';

/** Écran rond du périscope, à gauche du pupitre ; objectif sous le ventre de la Nasse. */
export const OCULAIRE = {
  centre: v3(-0.66, 0.14, 1.84),
  rayon: 0.15,
  /** Course de la tige entre replié et sorti (m). */
  course: 0.62,
  objectif: v3(0, -2.02, 0.35),
} as const;

const n = normalize(sub(NASSE.oeil, OCULAIRE.centre));
const haut = normalize(sub(v3(0, 1, 0), scale(n, n.y)));
export const axesOculaire = { n, haut, droite: cross(haut, scale(n, -1)) } as const;

/** Tige, boîtier, bague et réticule gravé (croix et cercles d'approche). */
export function construirePeriscope(): Modele<Matiere> {
  const m = new Modele<Matiere>();
  const { centre: c, rayon: r } = OCULAIRE;
  const { droite } = axesOculaire;
  const dos = scale(n, -1);
  m.tour(
    'cuivre',
    c,
    dos,
    [
      [r + 0.012, -0.004],
      [r + 0.014, 0.03],
      [r * 0.8, 0.075],
      [0.055, 0.11],
      [0.01, 0.115],
    ],
    32,
  );
  m.tour(
    'laiton',
    c,
    n,
    [
      [r, 0.002],
      [r, 0.016],
      [r + 0.016, 0.018],
      [r + 0.02, 0.004],
      [r + 0.02, -0.014],
      [r + 0.01, -0.016],
    ],
    36,
  );
  const coude = add(c, scale(dos, 0.1));
  m.tube(
    'cuivre',
    courbe(
      [
        coude,
        add(coude, v3(-0.01, -0.03, 0.035)),
        v3(coude.x - 0.01, coude.y - 0.12, coude.z + 0.045),
        v3(coude.x - 0.01, NASSE.plancher + 0.05, coude.z + 0.045),
      ],
      6,
    ),
    0.03,
    14,
  );
  for (const y of [-0.1, -0.16])
    m.tube(
      'laiton',
      anneau(v3(coude.x - 0.01, coude.y + y, coude.z + 0.045), v3(0.032), v3(0, 0, 0.032), 16),
      0.007,
      6,
      true,
    );
  const o = add(c, scale(n, 0.004));
  const trait = (x0: number, y0: number, x1: number, y1: number): void => {
    const p = (x: number, y: number) => add(o, add(scale(droite, x * r), scale(haut, y * r)));
    m.tube('fer', [p(x0, y0), p(x1, y1)], 0.0011, 4);
  };
  for (const s of [-1, 1]) {
    trait(s * 0.12, 0, s * 0.97, 0);
    trait(0, s * 0.12, 0, s * 0.97);
  }
  for (const k of [0.33, 0.66])
    m.tube('fer', anneau(o, scale(droite, r * k), scale(haut, r * k), 32), 0.0011, 4, true);
  // Pointe vers l'avant de la Nasse.
  m.tube('tissu_rouge', [add(o, scale(haut, r * 0.86)), add(o, scale(haut, r * 0.99))], 0.004, 5);
  return m;
}
