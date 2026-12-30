import type { Cle, Geste, PriseMain, XYZ } from '../gestes/types';

/** Une main ouverte : doigts vers le haut, paume vers l'avant, sauf mention contraire. */
const main = (p: XYZ, doigts: XYZ = [0, 1, 0.1], paume: XYZ = [0, 0, 1]): PriseMain => ({
  p,
  doigts,
  paume,
});
const miroir = (m: PriseMain): PriseMain => {
  const x = (a: XYZ): XYZ => [-a[0], a[1], a[2]];
  return { p: x(m.p), doigts: x(m.doigts), paume: x(m.paume) };
};
const deux = (d: PriseMain): Cle['mains'] => ({ d, g: miroir(d) });

/** Réactions brèves : le haut du corps seulement. Une main qui tient un outil ne le lâche pas. */
const bras = (id: string, duree: number, fondu: number, cles: Cle[]): Geste => ({
  id,
  duree,
  boucle: true,
  fondu,
  corps: 'bras',
  cles,
});

export const GESTES_REACTIONS: Readonly<Record<string, Geste>> = {
  /** Le bras levé haut, la main qui va et vient. */
  saluer_haut: bras('saluer_haut', 0.9, 0.35, [
    { t: 0, mains: { d: main([0.32, 1.16, 0.08], [0.35, 1, 0]) }, doigts: { d: 0.05 } },
    { t: 0.45, mains: { d: main([0.17, 1.2, 0.1], [-0.3, 1, 0]) }, doigts: { d: 0.05 } },
  ]),
  /** Les deux bras en l'air : les enfants, et les plus vifs. */
  bras_au_ciel: bras('bras_au_ciel', 0.8, 0.3, [
    { t: 0, mains: deux(main([0.28, 1.14, 0.1], [0.3, 1, 0])), doigts: { d: 0.1, g: 0.1 } },
    { t: 0.4, mains: deux(main([0.22, 1.21, 0.1], [0, 1, 0])), doigts: { d: 0.1, g: 0.1 } },
  ]),
  /** La main en visière, pour regarder au loin. */
  visiere: bras('visiere', 4, 0.5, [
    { t: 0, mains: { d: main([0.05, 1.07, 0.19], [-1, 0.12, 0.05], [0, -1, -0.15]) }, doigts: { d: 0.1 } }, // prettier-ignore
    { t: 2, mains: { d: main([0.06, 1.075, 0.19], [-1, 0.16, 0.05], [0, -1, -0.15]) }, doigts: { d: 0.1 } }, // prettier-ignore
  ]),
  /** Ébloui : l'avant-bras devant les yeux, la tête qui se détourne. */
  ebloui: bras('ebloui', 1.6, 0.25, [
    { t: 0, os: { spine_02: [-5, -8, 0], Head: [12, -30, -4] }, mains: { d: main([0.02, 1.02, 0.25], [-0.7, 0.7, 0]) }, doigts: { d: 0.1 } }, // prettier-ignore
    { t: 0.8, os: { spine_02: [-6, -10, 0], Head: [15, -34, -5] }, mains: { d: main([0.03, 1.0, 0.27], [-0.6, 0.8, 0]) }, doigts: { d: 0.1 } }, // prettier-ignore
  ]),
  /** Les deux mains ouvertes, qui repoussent l'air : « pas ici ! » */
  protester: bras('protester', 0.8, 0.3, [
    { t: 0, os: { spine_02: [4, 0, 0] }, mains: deux(main([0.2, 0.92, 0.3], [0.1, 1, 0.1])), doigts: { d: 0.1, g: 0.1 } }, // prettier-ignore
    { t: 0.4, os: { spine_02: [-3, 0, 0] }, mains: deux(main([0.24, 0.98, 0.18], [0.1, 1, -0.1])), doigts: { d: 0.1, g: 0.1 } }, // prettier-ignore
  ]),
  /** L'index qui gronde. */
  gronder: bras('gronder', 0.7, 0.35, [
    { t: 0, mains: { d: main([0.2, 0.96, 0.27], [0.25, 1, 0.1], [-1, 0.2, 0]) }, doigts: { d: 0.75 } }, // prettier-ignore
    { t: 0.35, mains: { d: main([0.16, 0.92, 0.32], [0, 0.8, 0.6], [-1, 0, 0]) }, doigts: { d: 0.75 } }, // prettier-ignore
  ]),
  /** La main à plat sur la poitrine : une frayeur qui passe. */
  coeur: bras('coeur', 2.4, 0.3, [
    { t: 0, os: { spine_02: [-4, 0, 0] }, mains: { d: main([0.02, 0.76, 0.15], [-1, 0.25, 0], [0, 0, -1]) }, doigts: { d: 0.05 } }, // prettier-ignore
    { t: 1.2, os: { spine_02: [3, 0, 0] }, mains: { d: main([0.02, 0.74, 0.165], [-1, 0.25, 0], [0, 0, -1]) }, doigts: { d: 0.05 } }, // prettier-ignore
  ]),
  /** Rire, les mains sur le ventre. */
  rire: bras('rire', 0.55, 0.3, [
    { t: 0, os: { spine_02: [8, 0, 0], Head: [-6, 0, 0] }, mains: deux(main([0.07, 0.6, 0.18], [-1, 0.1, 0], [0, 0, -1])), doigts: { d: 0.2, g: 0.2 } }, // prettier-ignore
    { t: 0.27, os: { spine_02: [13, 0, 0], Head: [-2, 0, 0] }, mains: deux(main([0.07, 0.59, 0.2], [-1, 0.1, 0], [0, 0, -1])), doigts: { d: 0.2, g: 0.2 } }, // prettier-ignore
  ]),
  /** La main en cornet derrière l'oreille. */
  ecouter: bras('ecouter', 3, 0.5, [
    { t: 0, os: { Head: [2, -14, 8] }, mains: { d: main([0.17, 1.0, 0.06], [0.1, 1, -0.1]) }, doigts: { d: 0.25 } }, // prettier-ignore
    { t: 1.5, os: { Head: [4, -17, 11] }, mains: { d: main([0.18, 0.99, 0.07], [0.1, 1, -0.1]) }, doigts: { d: 0.25 } }, // prettier-ignore
  ]),
  /** Se balancer sur la musique. */
  bercer: bras('bercer', 2.6, 0.7, [
    { t: 0, os: { spine_01: [0, 0, 4], spine_02: [0, 4, 4], Head: [2, 0, 6] } },
    { t: 1.3, os: { spine_01: [0, 0, -4], spine_02: [0, -4, -4], Head: [2, 0, -6] } },
  ]),
  /** Battre des mains, en mesure. */
  battre_des_mains: bras('battre_des_mains', 0.6, 0.35, [
    { t: 0, mains: deux(main([0.02, 0.82, 0.29], [0, 0.6, 0.8], [-1, 0, 0])), doigts: { d: 0, g: 0 } }, // prettier-ignore
    { t: 0.3, mains: deux(main([0.13, 0.84, 0.27], [0.1, 0.6, 0.8], [-1, 0, 0])), doigts: { d: 0, g: 0 } }, // prettier-ignore
  ]),
  /** Hocher la tête, sans rien lâcher : l'ouvrage reste en main. */
  hocher: bras('hocher', 0.9, 0.35, [
    { t: 0, os: { Head: [-4, 0, 0] } },
    { t: 0.45, os: { Head: [12, 0, 0] } },
  ]),
  /** Non de la tête : on n'aime pas être regardé travailler. */
  secouer_la_tete: bras('secouer_la_tete', 0.9, 0.35, [
    { t: 0, os: { Head: [6, -20, 0] } },
    { t: 0.45, os: { Head: [6, 20, 0] } },
  ]),
  /** Le dos de la main sur le front. Il fait chaud. */
  essuyer_le_front: bras('essuyer_le_front', 2, 0.5, [
    { t: 0, os: { Head: [4, 6, 0] }, mains: { d: main([0.12, 1.06, 0.15], [-1, 0.3, 0.1], [0, 0.15, 1]) }, doigts: { d: 0.3 } }, // prettier-ignore
    { t: 1, os: { Head: [-3, -6, 0] }, mains: { d: main([-0.02, 1.06, 0.17], [-1, 0.2, 0], [0, 0.15, 1]) }, doigts: { d: 0.3 } }, // prettier-ignore
  ]),
};

/**
 * Tenir la main du voisin. `p` : où les deux paumes se touchent, dans le repère de l'habitant et à
 * son échelle ; `cote` : la main qui se tend. Chacun a le sien, selon sa taille.
 */
export function tenirLaMain(cote: 'g' | 'd', p: XYZ): Geste {
  const dehors = cote === 'd' ? 1 : -1;
  const m = main(p, [dehors * 0.35, -1, 0.15], [dehors * 0.9, 0.3, 0]);
  const cle = (t: number, dos: number): Cle => ({
    t,
    os: { spine_02: [dos, 0, dehors * -1.5] },
    mains: { [cote]: m },
    doigts: { [cote]: 0.55 },
  });
  return bras(`tenir_la_main_${cote}`, 4, 1.2, [cle(0, 0), cle(2, 1.5)]);
}
