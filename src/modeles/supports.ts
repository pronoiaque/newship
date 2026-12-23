import { type Vec3, add, scale, v3 } from '../physics/vec3';
import type { TypeSupport } from '../monde/supports';
import { Modele, anneau, courbe } from './maillage';

/**
 * Les cinq supports de secret (EVO-06 S5), modelés par le code. Repère : appui à l'origine, y vers
 * le haut, z vers le lecteur. La matière « signe » luit (fil, trait gravé) : c'est elle qui change
 * de couleur quand le secret est lu.
 */
export type MatiereSupport = 'osier' | 'bois' | 'argile' | 'pierre' | 'papier' | 'cuivre' | 'signe';

export const COULEURS_SUPPORT: Record<Exclude<MatiereSupport, 'signe'>, string> = {
  osier: '#8a6236',
  bois: '#5e4027',
  argile: '#a8623c',
  pierre: '#7d776c',
  papier: '#d9c9a3',
  cuivre: '#a86a3a',
};

/** Spirale à trois brins, le motif commun à tous les signes (croisements d'un nœud). */
function motif(t: number, r: number): [number, number] {
  const a = t * Math.PI * 2;
  return [
    r * (Math.sin(a) + 1.1 * Math.sin(2 * a)) * 0.45,
    r * (Math.cos(a) - 1.1 * Math.cos(2 * a)) * 0.45,
  ];
}

function trait(
  m: Modele<MatiereSupport>,
  f: (x: number, y: number) => Vec3,
  r: number,
  e: number,
): void {
  const n = 56;
  m.tube(
    'signe',
    Array.from({ length: n }, (_, i) => f(...motif(i / n, r))),
    e,
    5,
    true,
  );
}

export function modeleSupport(type: TypeSupport): Modele<MatiereSupport> {
  const m = new Modele<MatiereSupport>();
  switch (type) {
    case 'fresque': {
      // Enduit d'argile sur la paroi, bordure de cordage, motif en relief.
      m.bloc('argile', v3(0, 0, 0.02), v3(1.05, 0.72, 0.07), undefined, 0.3, 12);
      m.tube(
        'osier',
        anneau(v3(0, 0, 0.08), v3(0.98), v3(0, 0.66), 40).map((p) =>
          v3(
            Math.sign(p.x) * Math.min(0.94, Math.abs(p.x) * 1.25),
            Math.sign(p.y) * Math.min(0.62, Math.abs(p.y) * 1.25),
            p.z,
          ),
        ),
        0.028,
        6,
        true,
      );
      trait(m, (x, y) => v3(x, y, 0.1), 0.46, 0.017);
      for (const s of [-1, 1])
        for (let k = 0; k < 4; k++)
          m.tour(
            'signe',
            v3(s * 0.72, -0.36 + k * 0.24, 0.085),
            v3(0, 0, 1),
            [
              [0.045, 0],
              [0.03, 0.02],
              [0, 0.025],
            ],
            8,
          );
      break;
    }
    case 'noeud': {
      // Deux perches fichées en terre, un fil tendu, un gros nœud au milieu.
      for (const s of [-1, 1]) {
        m.tube(
          'bois',
          courbe([v3(s * 0.62, -0.25, 0), v3(s * 0.6, 0.6, 0), v3(s * 0.5, 1.42, 0)], 5),
          (k) => 0.05 - 0.018 * k,
          7,
        );
        for (const y of [0.32, 0.98])
          m.tube(
            'osier',
            anneau(v3(s * (0.61 - y * 0.06), y, 0), v3(0.06), v3(0, 0, 0.06), 10),
            0.014,
            5,
            true,
          );
      }
      m.tube(
        'signe',
        courbe(
          [
            v3(-0.52, 1.3, 0),
            v3(-0.22, 1.1, 0),
            v3(0, 1.02, 0),
            v3(0.22, 1.1, 0),
            v3(0.52, 1.3, 0),
          ],
          6,
        ),
        0.011,
        5,
      );
      trait(m, (x, y) => v3(x, 0.98 + y, 0.05 * Math.sin(9 * x)), 0.21, 0.024);
      m.tube(
        'osier',
        courbe([v3(0.05, 0.86, 0), v3(0.09, 0.62, 0.03), v3(0.05, 0.44, 0)], 5),
        (k) => 0.012 * (1 - 0.6 * k),
        5,
      );
      break;
    }
    case 'etagere': {
      for (const s of [-1, 1])
        for (const z of [-0.16, 0.16])
          m.tube('bois', [v3(s * 0.58, -0.2, z), v3(s * 0.55, 1.25, z)], 0.028, 7);
      for (const y of [0.18, 0.62, 1.06]) {
        m.bloc('osier', v3(0, y, 0), v3(0.64, 0.022, 0.21), undefined, 0.3, 6);
        m.tube('osier', [v3(-0.6, y + 0.05, 0.2), v3(0.6, y + 0.05, 0.2)], 0.012, 5);
      }
      // Bocaux, rouleaux et fragments de fil.
      for (const [x, y, r, h] of [
        [-0.4, 0.2, 0.09, 0.24],
        [0.36, 0.2, 0.11, 0.18],
        [0.42, 0.64, 0.07, 0.22],
        [-0.12, 1.08, 0.08, 0.16],
      ] as const)
        m.tour(
          'argile',
          v3(x, y, 0),
          v3(0, 1, 0),
          [
            [0, 0],
            [r, 0.01],
            [r * 1.1, h * 0.5],
            [r * 0.6, h * 0.9],
            [r * 0.7, h],
            [0, h * 0.98],
          ],
          12,
        );
      for (let k = 0; k < 4; k++)
        m.tube(
          'papier',
          [
            v3(-0.42 + k * 0.09, 0.69 + (k % 2) * 0.05, -0.14),
            v3(-0.4 + k * 0.09, 0.69 + (k % 2) * 0.05, 0.15),
          ],
          0.036,
          8,
        );
      trait(m, (x, y) => v3(0.22 + x, 1.22 + y, 0.02), 0.14, 0.014);
      m.tour(
        'cuivre',
        v3(0.22, 1.08, 0.02),
        v3(0, 1, 0),
        [
          [0, 0],
          [0.08, 0],
          [0.07, 0.02],
          [0, 0.03],
        ],
        12,
      );
      break;
    }
    case 'carnet': {
      // Pupitre à trois pieds, carnet ouvert, lanterne éteinte.
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * 2 * Math.PI + 0.5;
        m.tube(
          'bois',
          courbe(
            [
              v3(Math.cos(a) * 0.3, -0.12, Math.sin(a) * 0.3),
              v3(Math.cos(a) * 0.1, 0.4, Math.sin(a) * 0.1),
              v3(0, 0.78, 0),
            ],
            5,
          ),
          0.024,
          6,
        );
      }
      const ax: [Vec3, Vec3, Vec3] = [v3(1), v3(0, 0.86, 0.5), v3(0, -0.5, 0.86)];
      const P = (x: number, y: number, z: number): Vec3 =>
        add(v3(0, 0.84, 0), add(add(scale(ax[0], x), scale(ax[1], y)), scale(ax[2], z)));
      m.bloc('bois', P(0, 0, 0), v3(0.34, 0.022, 0.25), ax, 0.25, 6);
      m.bloc('cuivre', P(0, 0.028, 0), v3(0.27, 0.012, 0.185), ax, 0.2, 6);
      for (const s of [-1, 1])
        m.nappe(
          'papier',
          8,
          1,
          (u, v) =>
            P(
              s * u * 0.25,
              0.045 + 0.045 * Math.sin(Math.min(1, u * 1.25) * Math.PI) * (1 - u * 0.4),
              (v - 0.5) * 0.34,
            ),
          { envers: s > 0 },
        );
      for (const s of [-1, 1])
        for (let k = 0; k < 5; k++) {
          const z = -0.12 + k * 0.055;
          m.tube(
            'signe',
            [P(s * 0.07, 0.093, z), P(s * (0.13 + 0.03 * ((k * 7) % 3)), 0.092, z)],
            0.0045,
            4,
          );
        }
      break;
    }
    case 'inscription': {
      // Stèle d'argile cuite, un peu penchée, calée par des pierres.
      const ax: [Vec3, Vec3, Vec3] = [v3(1), v3(0, 0.985, -0.17), v3(0, 0.17, 0.985)];
      const P = (x: number, y: number, z: number): Vec3 =>
        add(add(scale(ax[0], x), scale(ax[1], y)), scale(ax[2], z));
      m.bloc('argile', P(0, 0.5, 0), v3(0.42, 0.7, 0.09), ax, 0.35, 12);
      trait(m, (x, y) => P(x, 0.82 + y, 0.092), 0.24, 0.013);
      for (let k = 0; k < 4; k++)
        m.tube(
          'signe',
          [
            P(-0.26, 0.46 - k * 0.09, 0.092),
            P(0.26 - ((k * 5) % 3) * 0.08, 0.46 - k * 0.09, 0.092),
          ],
          0.008,
          5,
        );
      for (const [x, z, r] of [
        [-0.42, 0.12, 0.15],
        [0.36, 0.2, 0.12],
        [0.46, -0.1, 0.17],
        [-0.2, 0.24, 0.09],
      ] as const)
        m.bloc('pierre', v3(x, r * 0.35, z), v3(r, r * 0.7, r * 0.85), undefined, 0.7, 6);
      break;
    }
  }
  return m;
}
