/**
 * Les bêtes des autres mondes (EVO-19), faites par le code comme les objets des astres. Museau vers +z,
 * base à y = 0, mètres. Ce qui bouge est à part : tête et pattes sont posées sur leur articulation.
 */
import { Etabli } from './objets/kit';

const TEINTES = {
  laine: '#d8cbb0', laine_ombre: '#a89a80', lichen: '#a7b8a6', cuir: '#5a463a', corne: '#8a6b45', oeil: '#e0a13c', noir: '#1d1a1c',
  lichen_clair: '#cfdccb', lichen_sombre: '#74897c',
  plume: '#3a3340', ventre: '#8d7a94', bec: '#d8a24a', lueur: '#4f9c8c', lueur_vive: '#c9ffe6',
  ecaille: '#c98a4e', nageoire: '#f0d9a6', etoffe: '#a07c4c', couture: '#b0574a',
  poil: '#cfe6ef', poil_ombre: '#8fb0c8', rose: '#d9b3ec',
} as const; // prettier-ignore
export type Teinte = keyof typeof TEINTES;
export const teinte = (t: Teinte): string => TEINTES[t];

type Fabrique = (e: Etabli<Teinte>) => void;

/** Ailes relevées : en changeant le signe de la hauteur, elles battent. */
function etourneau(e: Etabli<Teinte>, plume: Teinte, ventre: Teinte): void {
  e.boule(plume, [0, 0, 0], [0.075, 0.07, 0.2], 4);
  e.boule(ventre, [0, -0.02, 0.03], [0.062, 0.062, 0.14], 3);
  e.tour(
    'bec',
    [0, 0, 0.19],
    [
      [0.022, 0],
      [0.002, 0.085],
    ],
    4,
    [0, 0, 1],
  );
  e.m.nappe(plume, 1, 2, (u, v) => ({
    x: (v - 0.5) * (0.06 + 0.12 * u),
    y: 0.01,
    z: -0.15 - 0.2 * u,
  }));
  for (const s of [-1, 1])
    e.m.nappe(plume, 3, 1, (u, v) => ({
      x: s * (0.04 + 0.42 * u),
      y: 0.02 + 0.2 * u * u + 0.08 * u,
      z: 0.1 - 0.16 * u * u - v * (0.17 - 0.13 * u),
    }));
}

export const BETES = {
  /** Une grosse meule de laine, où le lichen a pris racine. */
  trouvh_corps: (e) => {
    e.boule('laine', [0, 1.2, 0], [0.62, 0.58, 1.05], 8, 0.12);
    e.boule('laine', [0, 1.42, 0.62], [0.48, 0.45, 0.5], 6, 0.14);
    e.boule('laine_ombre', [0, 0.92, 0], [0.5, 0.36, 0.9], 6, 0.1);
    for (const [x, y, z, r] of [[0.12, 1.77, -0.1, 0.24], [-0.2, 1.7, 0.35, 0.19], [-0.1, 1.68, -0.55, 0.2], [0.28, 1.64, -0.48, 0.14]] as const)
      e.boule('lichen', [x, y, z], [r, r * 0.45, r * 1.2], 4, 0.2);
    // La queue fait une boucle, comme un nœud mal serré.
    e.tige('cuir', [[0, 1.35, -1], [0.05, 1.3, -1.25], [0.2, 1.12, -1.32], [0.1, 0.98, -1.22], [-0.02, 1.12, -1.2]], [0.05, 0.03], 5, 2);
    e.boule('laine', [-0.04, 1.18, -1.2], 0.11, 4, 0.2);
  },
  /** Origine : la nuque. */
  trouvh_tete: (e) => {
    e.boule('laine', [0, 0.02, 0.05], [0.32, 0.34, 0.36], 6, 0.12);
    e.boule('cuir', [0, -0.1, 0.42], [0.2, 0.21, 0.36], 6);
    e.boule('cuir', [0, -0.19, 0.72], [0.17, 0.14, 0.14], 5);
    for (const s of [-1, 1]) {
      e.boule('noir', [s * 0.07, -0.15, 0.85], 0.025, 3);
      e.boule('oeil', [s * 0.175, 0, 0.5], 0.05, 4);
      e.boule('noir', [s * 0.205, 0, 0.525], [0.02, 0.018, 0.034], 3);
      e.tige('corne', [[s * 0.16, 0.2, 0.2], [s * 0.4, 0.38, 0.1], [s * 0.56, 0.2, 0.2], [s * 0.46, 0.02, 0.36], [s * 0.38, 0.12, 0.42]], [0.075, 0.025], 6, 3);
      e.feuille('laine_ombre', [s * 0.22, 0.05, 0.16], s > 0 ? -0.2 : Math.PI + 0.2, 0.36, 0.17, 0, 0.5);
    }
  },
  /** Origine : la hanche, à 0,8 m du sol. */
  trouvh_patte: (e) => {
    e.boule('laine_ombre', [0, -0.05, 0], [0.17, 0.24, 0.2], 5, 0.08);
    e.tige('cuir', [[0, -0.1, 0], [0, -0.42, 0.03], [0, -0.72, 0]], [0.09, 0.065], 6);
    e.tour('noir', [0, -0.8, 0.01], [[0.1, 0], [0.085, 0.12], [0.01, 0.13]], 7);
  },
  /** Rosette de lichen argenté, aux bouts pâles. */
  mpoutochj: (e) => {
    e.tour('lichen_sombre', [0, 0, 0], [[0.2, 0], [0.1, 0.07], [0.01, 0.08]], 6);
    e.ronde(6, (a, i) =>
      e.feuille(i % 2 ? 'lichen' : 'lichen_clair', [0, 0.02, 0], a + e.entre(-0.2, 0.2), e.entre(0.26, 0.4), 0.2, e.entre(0.7, 1.1), 0.7, 2),
    );
  },
  sansonnet: (e) => etourneau(e, 'plume', 'ventre'),
  /** Celui de Soufflet, où la gorge est dans la nuit : la brume lui a laissé sa lueur. */
  sansonnet_lueur: (e) => etourneau(e, 'lueur', 'lueur_vive'),
  /** Corps fuselé, dos cousu, grandes nageoires qui planent. */
  poisson: (e) => {
    e.boule('ecaille', [0, 0, 0.05], [0.13, 0.17, 0.5], 7);
    e.boule('nageoire', [0, -0.05, 0.08], [0.115, 0.135, 0.42], 5);
    for (const s of [-1, 1]) {
      e.feuille('nageoire', [s * 0.09, 0.02, 0.2], s > 0 ? -0.7 : Math.PI + 0.7, 0.55, 0.3, 0.35, 0.3, 4);
      e.boule('noir', [s * 0.1, 0.05, 0.38], 0.028, 4);
      e.m.nappe('nageoire', 2, 1, (u, v) => ({ x: 0.01 * s, y: s * (0.03 + 0.27 * u) - 0.05 * v, z: -0.42 - 0.26 * u - 0.13 * v }));
    }
    e.m.nappe('couture', 5, 1, (u, v) => ({ x: 0, y: 0.13 + 0.15 * v * Math.sin(Math.PI * (0.15 + 0.75 * u)), z: 0.28 - 0.55 * u - 0.08 * v }));
    for (let i = 0; i < 4; i++) e.boite('couture', [0, 0.166 - 0.012 * i * i * 0.5, 0.2 - 0.14 * i], [0.12, 0.012, 0.025]);
  },
  /** L'étoffe soulevée au-dessus d'un poisson : une goutte lisse, plus longue derrière. */
  bosse: (e) => {
    e.m.nappe('etoffe', 9, 16, (u, v) => {
      const b = v * 2 * Math.PI;
      const z = Math.cos(b);
      return { x: Math.sin(b) * u * 0.62, y: 0.36 * Math.cos((Math.PI / 2) * u) ** 2 - 0.05, z: z * u * (z > 0 ? 0.75 : 1.7) };
    }, { boucleV: true });
  },
  /** Une boule de poil sur deux longs pieds, qui se tient droite. */
  curieux_corps: (e) => {
    e.boule('poil', [0, 0.2, 0], [0.19, 0.19, 0.2], 6, 0.1);
    e.boule('poil', [0, 0.33, 0], [0.12, 0.13, 0.12], 5, 0.06);
    e.boule('rose', [0, 0.2, 0.075], [0.115, 0.13, 0.135], 5);
    // Une collerette de poils raides, comme des cordes pincées.
    e.ronde(9, (a) => e.feuille('poil_ombre', [0.07 * Math.cos(a), 0.4, 0.07 * Math.sin(a)], a, 0.2, 0.09, 0.15, 0.5, 2));
    // Une queue en ressort : elle les tient droits.
    e.tige('poil_ombre', Array.from({ length: 13 }, (_, i): [number, number, number] => [0.055 * Math.cos(i * 1.1), 0.12 + 0.012 * i, -0.17 - 0.016 * i]), [0.02, 0.012], 4);
    for (const s of [-1, 1]) {
      e.boule('poil_ombre', [s * 0.11, 0.03, 0.09], [0.055, 0.032, 0.15], 4);
      e.boule('poil_ombre', [s * 0.09, 0.25, 0.17], [0.03, 0.06, 0.035], 3);
    }
  },
  /** Origine : le cou. */
  curieux_tete: (e) => {
    e.boule('poil', [0, 0.1, 0.02], [0.17, 0.125, 0.15], 6);
    e.tour('poil_ombre', [0, 0.07, 0.13], [[0.06, 0], [0.042, 0.06], [0.03, 0.12], [0.036, 0.14], [0.005, 0.145]], 7, [0, -0.15, 1]);
    // De très grands yeux : il fait sombre dans les creux du cristal.
    for (const s of [-1, 1]) {
      e.boule('noir', [s * 0.1, 0.135, 0.1], [0.062, 0.07, 0.055], 6);
      e.boule('lueur_vive', [s * 0.105, 0.16, 0.148], 0.016, 3);
    }
  },
  /** Des oreilles en diapason : un pied, deux branches parallèles. Origine : le cou. */
  curieux_oreilles: (e) => {
    e.tige('rose', [[0, 0.2, 0], [0, 0.32, -0.02]], [0.028, 0.022], 6);
    e.tige('rose', [[-0.085, 0.68, -0.05], [-0.085, 0.42, -0.03], [-0.06, 0.345, -0.02], [0, 0.32, -0.02], [0.06, 0.345, -0.02], [0.085, 0.42, -0.03], [0.085, 0.68, -0.05]], 0.021, 6, 2);
    for (const s of [-1, 1]) e.boule('poil', [s * 0.085, 0.69, -0.05], 0.03, 4);
  },
} satisfies Record<string, Fabrique>; // prettier-ignore

export type NomBete = keyof typeof BETES;

export interface MaillageBete {
  positions: number[];
  normales: number[];
  indices: number[];
  /** Teinte de chaque sommet. */
  teintes: Teinte[];
}

export function maillageBete(nom: NomBete): MaillageBete {
  const e = new Etabli<Teinte>(19);
  (BETES[nom] as Fabrique)(e);
  const g: MaillageBete = { positions: [], normales: [], indices: [], teintes: [] };
  for (const [t, d] of e.m.parts) {
    const base = g.teintes.length;
    for (const x of d.positions) g.positions.push(x);
    for (const x of d.normales) g.normales.push(x);
    for (const i of d.indices) g.indices.push(base + i);
    for (let i = 0; i < d.positions.length; i += 3) g.teintes.push(t);
  }
  // Le lichen prend la lumière comme le sol qu'il couvre : pas de facettes sombres sous les feuilles.
  if (nom === 'mpoutochj')
    for (let i = 0; i < g.positions.length; i += 3) {
      const [x, z] = [g.positions[i]!, g.positions[i + 2]!];
      const l = Math.hypot(x, 0.45, z);
      g.normales.splice(i, 3, x / l, 0.45 / l, z / l);
    }
  return g;
}
