/**
 * Mobilier tisserand de Lisière (EVO-17c) : des petits ensembles d'éléments de plan, posés d'un geste.
 * Tout y est à la taille de gens de plus de deux mètres, sauf ce qui est fait pour leurs enfants : c'est
 * à cela, et à cela seulement, que le joueur est à sa taille.
 */
import type { Element, Matiere, XYZ } from '../batir/types';

/** Outils dans le repère d'un meuble : +x devant lui, y vers le haut. */
interface Main {
  pt(x: number, y: number, z: number): XYZ;
  tige(nom: string, a: XYZ, b: XYZ, r: number, matiere: Matiere): void;
  bloc(nom: string, p: XYZ, t: XYZ, matiere: Matiere, arrondi?: number): void;
  /** Disque posé à plat ; `y` : son dessus. */
  disque(nom: string, p: XYZ, r: number, e: number, matiere: Matiere): void;
  bol(nom: string, p: XYZ, r: number, matiere: Matiere): void;
}

function monter(nom: string, [x0, y0, z0]: XYZ, cap: number, faire: (m: Main) => void): Element[] {
  const out: Element[] = [];
  const [c, s] = [Math.cos((cap * Math.PI) / 180), Math.sin((cap * Math.PI) / 180)];
  const pt = (x: number, y: number, z: number): XYZ => [x0 + x * c - z * s, y0 + y, z0 + x * s + z * c]; // prettier-ignore
  faire({
    pt,
    tige: (n, a, b, r, matiere) =>
      out.push({ genre: 'tige', nom: `${nom}-${n}`, a: pt(...a), b: pt(...b), r, matiere }),
    bloc: (n, p, t, matiere, arrondi = 0.03) =>
      out.push({ genre: 'bloc', nom: `${nom}-${n}`, p: pt(...p), t, cap, matiere, arrondi }),
    disque: (n, p, r, e, matiere) => {
      const q = pt(...p);
      out.push({ genre: 'plancher', nom: `${nom}-${n}`, contour: { forme: 'disque', c: [q[0], q[2]], r }, y: q[1], e, matiere }); // prettier-ignore
    },
    bol: (n, p, r, matiere) => {
      const q = pt(...p);
      out.push({ genre: 'toit', nom: `${nom}-${n}`, forme: 'cone', c: [q[0], q[2]], r, y: q[1] + r * 0.6, h: -r * 0.55, e: 0.02, matiere }); // prettier-ignore
    },
  });
  return out;
}

/** Grand métier : deux montants de 2,7 m, l'étoffe à moitié montée, la navette arrêtée dans la chaîne. */
export function metierHaut(nom: string, p: XYZ, cap: number): Element[] {
  return monter(nom, p, cap, (m) => {
    for (const s of [-1, 1]) {
      m.tige(`montant${s}`, [0, 0.08, 1.15 * s], [0, 2.7, 1.05 * s], 0.08, 'ivoire');
      m.tige(`pied${s}`, [-0.45, 0.06, 1.15 * s], [0.45, 0.06, 1.15 * s], 0.06, 'ivoire');
    }
    m.tige('ensouple', [0, 2.6, -1.1], [0, 2.6, 1.1], 0.07, 'ivoire');
    m.tige('rouleau', [0, 0.55, -1.1], [0, 0.55, 1.1], 0.1, 'nacre');
    m.bloc('etoffe', [0, 0.55, 0], [0.035, 0.85, 1.7], 'nacre', 0.012);
    for (let i = 0; i < 5; i++)
      m.bloc(`motif${i}`, [0, 0.72 + i * 0.13, 0], [0.045, 0.04, 1.6 - 0.28 * i], 'cyan', 0.01);
    for (let i = 0; i < 13; i++)
      m.tige(`chaine${i}`, [0, 1.35, -0.78 + i * 0.13], [0, 2.56, -0.78 + i * 0.13], 0.01, 'cyan');
    m.tige('navette', [0.04, 1.43, -0.12], [0.04, 1.43, 0.24], 0.035, 'ivoire');
    // Le fil en cours : il sort de la navette et finit sa course sur la bobine, au sol.
    m.tige('trame', [0.04, 1.43, 0.24], [0.45, 0.24, 0.85], 0.012, 'fil');
    m.tige('bobine', [0.45, 0.1, 0.85], [0.45, 0.24, 0.85], 0.09, 'cyan');
  });
}

/** Un couvert : bol et gobelet, au bord d'une table dont `p` est le dessus. */
export function couvert(nom: string, p: XYZ, cap: number, petit = false): Element[] {
  const k = petit ? 0.62 : 1;
  return monter(nom, p, cap, (m) => {
    m.bol('bol', [0, 0, 0], 0.15 * k, petit ? 'cyan' : 'ivoire');
    m.tige('gobelet', [-0.06, 0.05 * k, 0.24 * k], [-0.06, 0.13 * k, 0.24 * k], 0.045 * k, 'nacre');
    m.tige('cuiller', [-0.1, 0.012, -0.2 * k], [0.12, 0.012, -0.2 * k], 0.012, 'cyan');
  });
}

/** Le plat commun : des pelotes de fil sucré, comme une corbeille de fruits. */
export function platCommun(nom: string, p: XYZ): Element[] {
  return monter(nom, p, 0, (m) => {
    m.bol('plat', [0, 0, 0], 0.3, 'nacre');
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257;
      const q: XYZ = [0.12 * Math.cos(a), 0.15, 0.12 * Math.sin(a)];
      m.tige(`pelote${i}`, q, [q[0], 0.17, q[2]], 0.06, i % 2 ? 'cyan' : 'ivoire');
    }
  });
}

/** Table d'enfants : 0,46 m de haut, à la taille du joueur. */
export function petiteTable(nom: string, p: XYZ): Element[] {
  return monter(nom, p, 0, (m) => {
    m.disque('dessus', [0, 0.46, 0], 0.5, 0.06, 'nacre');
    m.tige('pied', [0, 0.05, 0], [0, 0.4, 0], 0.09, 'ivoire');
  });
}

/** Petit siège, à la taille du joueur. */
export function petitSiege(nom: string, p: XYZ): Element[] {
  return monter(nom, p, 0, (m) => {
    m.disque('assise', [0, 0.27, 0], 0.18, 0.06, 'cyan');
    m.tige('pied', [0, 0.05, 0], [0, 0.22, 0], 0.06, 'ivoire');
  });
}

/** Couche d'enfant : 1,3 m, bordée des deux côtés. */
export function petiteCouche(nom: string, p: XYZ, cap: number): Element[] {
  return monter(nom, p, cap, (m) => {
    m.bloc('nid', [0, 0, 0], [1.45, 0.26, 0.76], 'ivoire', 0.1);
    m.bloc('matelas', [0, 0.2, 0], [1.25, 0.12, 0.56], 'nacre', 0.05);
    m.bloc('drap', [0.2, 0.27, 0], [0.75, 0.08, 0.6], 'cyan', 0.035);
    m.bloc('tete', [-0.7, 0, 0], [0.09, 0.62, 0.7], 'ivoire', 0.04);
  });
}

/** Petit métier d'enfant, son ouvrage maladroit, et trois bobines semées par terre. */
export function petitMetier(nom: string, p: XYZ, cap: number): Element[] {
  return monter(nom, p, cap, (m) => {
    for (const s of [-1, 1])
      m.tige(`montant${s}`, [0, 0.04, 0.36 * s], [0, 0.95, 0.34 * s], 0.035, 'ivoire');
    m.tige('haut', [0, 0.92, -0.36], [0, 0.92, 0.36], 0.03, 'ivoire');
    m.tige('bas', [0, 0.18, -0.36], [0, 0.18, 0.36], 0.03, 'ivoire');
    for (let i = 0; i < 6; i++)
      m.tige(`chaine${i}`, [0, 0.2, -0.25 + i * 0.1], [0, 0.9, -0.25 + i * 0.1], 0.008, 'nacre');
    // Les rangs vont de travers : c'est un premier ouvrage.
    for (let i = 0; i < 4; i++)
      m.tige(`rang${i}`, [0.01, 0.25 + i * 0.07, -0.27], [0.01, 0.27 + i * 0.075, 0.1 + 0.05 * i], 0.022, i % 2 ? 'cyan' : 'nacre'); // prettier-ignore
    for (const [i, x, z] of [
      [0, 0.45, 0.3],
      [1, 0.62, -0.1],
      [2, 0.35, -0.42],
    ] as const)
      m.tige(`bobine${i}`, [x, 0.05, z], [x + 0.08, 0.05, z + 0.03], 0.05, i ? 'cyan' : 'ivoire');
  });
}

/** Mobile au-dessus d'un lit : trois mailles qui pendent à des hauteurs d'enfant. */
export function mobile(nom: string, p: XYZ): Element[] {
  return monter(nom, p, 0, (m) => {
    m.tige('corde', [0, 0, 0], [0, -1.1, 0], 0.01, 'nacre');
    m.tige('barre', [-0.4, -1.1, 0], [0.4, -1.1, 0], 0.014, 'ivoire');
    for (const [i, x, y] of [
      [0, -0.4, -1.45],
      [1, 0, -1.6],
      [2, 0.4, -1.4],
    ] as const) {
      m.tige(`fil${i}`, [x, -1.1, 0], [x, y, 0], 0.008, 'nacre');
      m.tige(`perle${i}`, [x, y, 0], [x, y - 0.03, 0], 0.06, i === 1 ? 'fil' : 'cyan');
    }
  });
}

/**
 * La toise : un montant contre le mur, et un trait par année. Les premiers sont à la taille du
 * joueur, les derniers bien au-dessus de sa tête ; deux enfants, deux couleurs.
 */
export function toise(nom: string, p: XYZ, cap: number): Element[] {
  return monter(nom, p, cap, (m) => {
    m.bloc('planche', [0, 0.05, 0], [0.05, 2.4, 0.34], 'ivoire', 0.02);
    [0.62, 0.84, 1.05, 1.24, 1.45, 1.7, 1.96, 2.2].forEach((h, i) =>
      m.tige(`an${i}`, [0.03, h, -0.13], [0.03, h, i % 2 ? 0.02 : 0.1], 0.013, 'cyan'),
    );
    [0.58, 0.78, 0.98].forEach((h, i) =>
      m.tige(`cadet${i}`, [0.035, h, 0], [0.035, h, 0.13], 0.013, 'resine'),
    );
  });
}

/** Coffre de voyage, sanglé et prêt : on partait. */
export function malle(nom: string, p: XYZ, cap: number): Element[] {
  return monter(nom, p, cap, (m) => {
    m.bloc('caisse', [0, 0, 0], [0.8, 0.62, 1.3], 'ivoire', 0.12);
    for (const s of [-1, 1])
      m.bloc(`sangle${s}`, [0, 0, 0.35 * s], [0.84, 0.65, 0.09], 'cyan', 0.03);
  });
}
