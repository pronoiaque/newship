/** Lieux bâtis de Lisière (EVO-07) : la Cité givrée, la Chambre des plis, les Tours de fil… */
import type { Vec3 } from '../../physics/vec3';
import { add, normalize, scale } from '../../physics/vec3';
import { Chantier, type Ouvrage, Structures } from './structures';

/**
 * x (m), z (m), hauteur, rayon au pied, rayon au sommet. Seule la première dépasse de la glace : c'est
 * la tour habitée (`lisiereTour.ts`), ses fils s'arrêtent au bord de son balcon.
 */
export const TOURS: [number, number, number, number, number][] = [
  [24, 13, 24, 8.6, 8.15],
  [2, 27, 21, 4.6, 3.8],
  [-23, 15, 19, 4.2, 3.4],
  [-21, -18, 22, 4.8, 3.6],
  [5, -27, 18, 4.2, 3.6],
  [52, -14, 15, 4, 3],
  [-8, 54, 16, 4.2, 3.2],
  [-54, -4, 14, 3.8, 3],
  [16, -53, 15, 4, 3.2],
];

export function ouvragesLisiere(
  rayon: number,
  sol: (d: Vec3) => number,
  lieux: ReadonlyMap<string, Vec3>,
  /** Place laissée libre (portes, passerelle) : un fil qui y passerait n'est pas tendu. */
  libre: (a: Vec3, b: Vec3) => boolean = () => true,
): Structures {
  const out: Ouvrage[] = [];
  const chantier = (id: string, nom: string, faire: (c: Chantier) => void, vers?: Vec3): void => {
    const d = lieux.get(id);
    if (!d) return;
    const c = new Chantier(nom, d, rayon, sol, vers);
    faire(c);
    out.push(c.finir());
  };
  const li3 = lieux.get('li3');

  // Cité givrée : neuf tours, une rue par tour, et la dalle dont le grand rayon montre li3.
  TOURS.forEach(([x, z, h, bas, haut], i) =>
    chantier(
      'li2',
      `cite-tour-${i}`,
      (c) => c.tour(x, z, h, bas, haut, 13, i ? 2.2 : 1, libre),
      li3,
    ),
  );
  chantier(
    'li2',
    'cite-rues',
    (c) => {
      for (const [x, z, , bas] of TOURS) {
        const l = Math.hypot(x, z);
        const k = 1 - (bas + 1.5) / l;
        c.cordon((x / l) * 6, (z / l) * 6, x * k, z * k, 0.16);
      }
      for (let i = 0; i < 24; i++) {
        const [a, b] = [(i / 24) * 2 * Math.PI, ((i + 1) / 24) * 2 * Math.PI];
        c.cordon(5 * Math.cos(a), 5 * Math.sin(a), 5 * Math.cos(b), 5 * Math.sin(b), 0.2, 'mat');
      }
      c.cordon(0.6, 0, 13, 0, 0.2, 'lueur');
      c.cordon(13, 0, 10.6, 1.8, 0.2, 'lueur');
      c.cordon(13, 0, 10.6, -1.8, 0.2, 'lueur');
    },
    li3,
  );

  // Cité basse, vingt mètres sous les rues : les racines des tours, tressées en piliers.
  chantier('li2', 'cite-basse', (c) => {
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * 2 * Math.PI + 0.3;
      const [x, z] = [8.5 * Math.cos(a), 7.5 * Math.sin(a)];
      for (let i = 0; i < 6; i++) {
        const b = (i / 6) * 2 * Math.PI;
        const q = (an: number, h: number): Vec3 =>
          c.pt(x + 0.9 * Math.cos(an), z + 0.9 * Math.sin(an), h);
        c.fil(q(b, -27), q(b + 2.6, -9), 0.11);
      }
      c.fil(c.pt(x, z, -16.6), c.pt(x, z, -16), 0.22, 'lueur');
    }
  });

  // Crevasse chaude : deux mâts montrent où descendre.
  chantier(
    'li10',
    'crevasse-mats',
    (c) => {
      for (const z of [-4.5, 4.5]) {
        c.fil(c.pt(-52, z, -0.4), c.pt(-52, z, 3.4), 0.12, 'mat', 0.07);
        c.fil(c.pt(-52, z, 3.3), c.pt(-52, z, 3.7), 0.2, 'lueur');
      }
    },
    lieux.get('li2'),
  );

  // Chambre des plis : quatorze mètres, douze pierres, une aiguille décalée pour laisser le centre.
  chantier('li3', 'chambre-des-plis', (c) => {
    const tete = (i: number): Vec3 => {
      const a = (i / 12) * 2 * Math.PI;
      return c.pt(7 * Math.cos(a), 7 * Math.sin(a), 3.4);
    };
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI;
      // Entrée : une pierre manque.
      if (i !== 3)
        c.fil(c.pt(7 * Math.cos(a), 7 * Math.sin(a), -0.5), tete(i), 0.55, 'pierre', 0.4);
      c.fil(tete(i), tete(i + 1), 0.3, 'pierre');
      // Toit percé : les fils s'arrêtent sur un anneau.
      c.fil(tete(i), c.pt(2.6 * Math.cos(a + 0.9), 2.6 * Math.sin(a + 0.9), 5), 0.07);
      const b = a + Math.PI / 6;
      c.fil(
        c.pt(2.6 * Math.cos(a + 0.9), 2.6 * Math.sin(a + 0.9), 5),
        c.pt(2.6 * Math.cos(b + 0.9), 2.6 * Math.sin(b + 0.9), 5),
        0.12,
        'mat',
      );
    }
    c.fil(c.pt(3.6, 0, -0.5), c.pt(3.6, 0, 7.5), 0.45, 'pierre', 0.06);
    // L'ombre dessinée au sol avant l'heure : elle part de l'aiguille, à l'envers du soleil.
    c.cordon(3, 0, -4.6, 0, 0.09, 'lueur');
  });

  // Tours de fil : cinq harpes de quarante mètres, en éventail.
  for (let k = 0; k < 5; k++)
    chantier('li7', `harpe-${k}`, (c) => {
      const a = -1 + k * 0.5;
      const [ux, uz] = [Math.cos(a), Math.sin(a)];
      const [x, z] = [22 * ux, 22 * uz];
      const au = (s: number, h: number): Vec3 => c.pt(x - uz * s, z + ux * s, h);
      c.fil(au(-4.5, -1), au(-3, 40), 0.55, 'mat', 0.25);
      c.fil(au(4.5, -1), au(3, 34), 0.55, 'mat', 0.25);
      c.fil(au(-3, 40), au(3, 34), 0.3, 'mat');
      c.fil(au(-4.4, 1.2), au(4.4, 1.2), 0.3, 'mat');
      for (let i = 1; i < 9; i++) {
        const s = i / 9;
        c.fil(au(-4.4 + 8.8 * s, 1.2), au(-3 + 6 * s, 40 - 6 * s), 0.045, i % 3 ? 'fil' : 'lueur');
      }
    });

  // Observatoire du terminateur : demi-coupole de seize mètres sur son rail, ouverte au soir.
  chantier('li9', 'observatoire', (c) => {
    const q = (a: number, e: number): Vec3 => {
      const r = 8 * Math.cos(e);
      return c.pt(r * Math.cos(a), r * Math.sin(a), 0.6 + 8 * Math.sin(e));
    };
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI;
      for (let j = 0; j < 5; j++)
        c.fil(q(a, (j / 5) * 1.5), q(a, ((j + 1) / 5) * 1.5), 0.14, i % 5 ? 'fil' : 'mat');
      if (i < 10) for (const e of [0.35, 0.8, 1.2]) c.fil(q(a, e), q(a + Math.PI / 10, e), 0.1);
    }
    for (let i = 0; i < 32; i++) {
      const [a, b] = [(i / 32) * 2 * Math.PI, ((i + 1) / 32) * 2 * Math.PI];
      c.cordon(10 * Math.cos(a), 10 * Math.sin(a), 10 * Math.cos(b), 10 * Math.sin(b), 0.22, 'mat');
    }
  });

  // Camp de Vime : la tente a cédé, sa corde mène au traîneau.
  chantier('li1', 'camp-de-vime', (c) => {
    const faite = c.pt(4.2, 1, 1.9);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 2 * Math.PI;
      const pied = c.pt(4 + 2.6 * Math.cos(a), 2 * Math.sin(a), -0.2);
      c.fil(pied, faite, 0.07, 'mat');
      const b = ((i + 1) / 9) * 2 * Math.PI;
      for (const k of [0.3, 0.6]) {
        const m = (p: Vec3): Vec3 => add(scale(p, 1 - k), scale(faite, k));
        c.fil(m(pied), m(c.pt(4 + 2.6 * Math.cos(b), 2 * Math.sin(b), -0.2)), 0.045);
      }
    }
    c.cordon(1.4, 0, -6, 3, 0.05);
    for (const z of [2.5, 3.5]) c.fil(c.pt(-6, z, 0.1), c.pt(-8.4, z, 0.1), 0.08, 'mat');
    for (let i = 0; i < 5; i++)
      c.fil(c.pt(-6.2 - i * 0.5, 2.5, 0.35), c.pt(-6.2 - i * 0.5, 3.5, 0.35), 0.06, 'mat');
    c.fil(c.pt(-7, 3, 0.55), c.pt(-7.6, 3, 0.55), 0.25, 'lueur');
  });

  // Mausolée de verre : ceux qui ont refusé la Graine, debout, tournés vers le même point.
  chantier('li12', 'mausolee', (c) => {
    for (let i = 0; i < 9; i++) {
      const a = 0.5 + (i / 9) * 4.6;
      const r = 5 + (i % 2) * 1.6;
      const [x, z] = [r * Math.cos(a), r * Math.sin(a)];
      const p = (dx: number, dz: number, h: number): Vec3 => c.pt(x + dx, z + dz, h);
      const t = 0.85 + 0.12 * (i % 3);
      for (const s of [-1, 1]) {
        c.fil(p(0.12 * s, 0, 0), p(0.08 * s, 0, 0.75 * t), 0.06);
        c.fil(p(0, 0, 1.35 * t), p(0.3 * s, 0, 0.85 * t), 0.05);
      }
      c.fil(p(0, 0, 0.75 * t), p(0, 0, 1.4 * t), 0.14);
      c.fil(p(0, 0, 1.6 * t), p(0, 0, 1.68 * t), 0.14, i === 4 ? 'lueur' : 'fil');
    }
  });

  // Dernière borne : un mât, une pile vide.
  chantier('li13', 'derniere-borne', (c) => {
    c.fil(c.pt(2.5, 0, -0.4), c.pt(2.5, 0, 3.6), 0.14, 'mat', 0.08);
    c.cercle(c.pt(2.5, 0, 3.1), normalize(c.pt(2.5, 0, 0)), 0.55, 0.05, 10);
    c.fil(c.pt(2.5, 0, 0.5), c.pt(2.5, 0, 0.9), 0.3, 'pierre');
  });
  return new Structures(out, rayon);
}
