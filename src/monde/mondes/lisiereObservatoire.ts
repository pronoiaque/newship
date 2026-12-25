/**
 * L'Observatoire du terminateur (li9, EVO-17c) : une coupole en deux moitiés que rien ne relie, l'une
 * pour le jour, l'autre pour la nuit. Une seule porte, percée dans un anneau qui tourne autour d'elles.
 *
 * L'anneau n'a pas d'horaire : son angle est la part du disque de la Veilleuse passée sous l'horizon.
 * Astre entier dans le ciel, la porte est du côté du jour ; astre couché, du côté de la nuit ; entre
 * les deux, pendant le crépuscule, elle glisse devant un mur plein. C'est l'aiguille de l'horloge.
 */
import { LISIERE_CITE } from '../../config/valeurs';
import { qAxeAngle, qRot } from '../../physics/quat';
import { type Vec3, add, dot, normalize, scale, sub, v3 } from '../../physics/vec3';
import { Bati, Batis } from '../batir/batis';
import type { Element, Plan, XYZ } from '../batir/types';
import type { SolLisiere } from './lisiere';
import { autour } from './lisiereTour';

const L = LISIERE_CITE.observatoire;
const O = [0, 0] as const;
/** Pour passer d'un côté à l'autre, on fait le tour par dehors. */
const TOUR = [30, 60, 90, 120, 150];

/** La coupole : +x est le côté du jour, là où la Veilleuse se couche. */
export function planObservatoire(): Plan {
  const pan = (nom: string, a: number): Element => ({ genre: 'murCourbe', nom: `tambour-${nom}`, c: O, r: L.rayon_m, a0: a - 90, a1: a + 90, y: 0, h: L.tambour_m, e: 0.3, matiere: nom === 'jour' ? 'ivoire' : 'nacre', ouvertures: [{ nom: `baie-${nom}`, a, bas: 0, l: 2, h: 2.8, forme: 'arche' }] }); // prettier-ignore
  const demi = (nom: string, a: number): Element => ({ genre: 'toit', nom: `voute-${nom}`, forme: 'voute', c: O, r: L.rayon_m + 0.12, y: L.tambour_m, h: L.voute_m, a0: a - 90, a1: a + 90, matiere: nom === 'jour' ? 'ivoire' : 'cyan' }); // prettier-ignore
  // Vingt-deux heures au sol, une par minute de la boucle : la dernière luit d'une autre couleur.
  const heures = Array.from({ length: 22 }, (_, i): Element => {
    const a = -80 + (i * 160) / 21;
    const long = i % 5 === 0 ? 1.1 : 0.55;
    return { genre: 'tige', nom: `heure-${i}`, a: autour(6.4 - long, a, 0.03), b: autour(6.4, a, 0.03), r: 0.035, matiere: i === 21 ? 'resine' : 'cyan' }; // prettier-ignore
  });
  const demiDisque = (a: number) => ({ forme: 'secteur' as const, c: O, r0: 0.17, r1: L.rayon_m, a0: a - 89, a1: a + 89 }); // prettier-ignore
  const meuble = (nom: string, type: string, p: XYZ, cap: number): Element => ({ genre: 'meuble', nom, type, p, cap }); // prettier-ignore
  return {
    id: 'observatoire',
    nom: 'L’Observatoire du terminateur',
    famille: 'tisserand',
    pieces: [
      { id: 'jour', nom: 'La moitié du jour', contour: demiDisque(0), y0: -0.1, y1: 9 },
      { id: 'nuit', nom: 'La moitié de la nuit', contour: demiDisque(180), y0: -0.1, y1: 9 },
    ],
    elements: [
      { genre: 'plancher', nom: 'sol', contour: { forme: 'disque', c: O, r: L.anneau_m + 0.5 }, y: 0.03, e: 0.4 },
      pan('jour', 0),
      pan('nuit', 180),
      demi('jour', 0),
      demi('nuit', 180),
      // Le rail gradué : une encoche par heure, que la porte passe l'une après l'autre.
      ...Array.from({ length: 13 }, (_, i): Element => ({ genre: 'tige', nom: `encoche-${i}`, a: autour(L.anneau_m + 0.18, i * 15, 0.03), b: autour(L.anneau_m + 0.44, i * 15, 0.03), r: 0.035, matiere: 'cyan' })),
      // Le mur du terminateur : aucune porte, un seul œil au-dessus des têtes.
      { genre: 'mur', nom: 'terminateur', de: [0, -L.rayon_m], a: [0, L.rayon_m], y: 0, h: L.tambour_m + L.voute_m, e: 0.3, sommet: 'arche', epaule: L.tambour_m,
        ouvertures: [{ nom: 'oeil', u: L.rayon_m, bas: 3.4, l: 1.6, h: 1.6, forme: 'ronde', croisillons: true }],
      },
      // --- Le jour : un cadran, et de quoi s'asseoir pour le lire ---
      ...heures,
      { genre: 'tige', nom: 'gnomon', a: [0.9, 0.1, 0], b: [0.35, 2.3, 0], r: 0.06, matiere: 'ivoire' },
      meuble('jour-pupitre', 'pupitre', autour(3.4, 48, 0.03), 228),
      meuble('jour-siege-a', 'siege_haut', autour(5, -42, 0.03), 138),
      meuble('jour-siege-b', 'siege_haut', autour(5.2, -62, 0.03), 118),
      meuble('jour-rayons', 'rayonnage', autour(6.6, 68, 0.03), 248),
      meuble('jour-lampe', 'lampe_fil', autour(6.6, -80, 0.03), 0),
      // --- La nuit : on s'y couche, la tête au mur, pour regarder la voûte ---
      ...[128, 156, 204, 232].map((a, i) => meuble(`nuit-couche-${i}`, 'couche', autour(5.4, a, 0.03), a + 180)),
      meuble('nuit-pupitre', 'pupitre', autour(2.2, 128, 0.03), 308),
      meuble('nuit-lampe', 'lampe_fil', autour(6.7, 105, 0.03), 0),
    ], // prettier-ignore
    noeuds: [
      { id: 'dehors-jour', p: [L.anneau_m + 1.6, 0.03, 0] },
      { id: 'dehors-nuit', p: [-L.anneau_m - 1.6, 0.03, 0] },
      { id: 'jour', p: [3.5, 0.03, 0] },
      { id: 'nuit', p: [-3, 0.03, 0] },
      ...TOUR.map((a) => ({ id: `tour-${a}`, p: autour(L.anneau_m + 1.6, a, 0.03) })),
    ],
    // Comme si l'anneau n'y était pas : lui seul dit quand l'un ou l'autre est vrai.
    passages: [
      { de: 'dehors-jour', vers: 'jour' },
      { de: 'dehors-nuit', vers: 'nuit' },
      { de: 'dehors-jour', vers: 'tour-30' },
      ...TOUR.slice(1).map((a) => ({ de: `tour-${a - 30}`, vers: `tour-${a}` })),
      { de: 'tour-150', vers: 'dehors-nuit' },
    ],
  };
}

/** L'anneau, sa porte à l'angle 0 : un plan à lui, que l'on fait tourner tout entier. */
function planAnneau(): Plan {
  return {
    id: 'observatoire-anneau',
    nom: 'La porte de l’heure',
    famille: 'tisserand',
    pieces: [],
    elements: [
      { genre: 'murCourbe', nom: 'anneau', c: O, r: L.anneau_m, a0: -180, a1: 180, y: 0.05, h: L.tambour_m + 0.25, e: 0.18, matiere: 'treillis',
        ouvertures: [{ nom: 'porte', a: 0, bas: 0, l: 1.7, h: 2.9, forme: 'arche' }],
      },
      // Deux fils la montrent de loin : on lit l'heure d'en bas de la pente.
      ...[-9, 9].map((a, i): Element => ({ genre: 'tige', nom: `repere-${i}`, a: autour(L.anneau_m + 0.12, a, 0.2), b: autour(L.anneau_m + 0.12, a, 3.2), r: 0.07, matiere: 'cyan' })),
      { genre: 'tige', nom: 'aiguille', a: autour(L.anneau_m, 0, L.tambour_m + 0.3), b: autour(L.anneau_m + 0.2, 0, L.tambour_m + 3), r: 0.12, matiere: 'cyan' },
    ], // prettier-ignore
    noeuds: [],
    passages: [],
  };
}

export class Observatoire {
  /** L'anneau, vu à l'angle 0. */
  readonly anneau: Batis;
  constructor(
    readonly n: Vec3,
    private readonly sol: SolLisiere,
    coupole: Bati['pose'],
    rayon: number,
  ) {
    this.anneau = new Batis([new Bati(planAnneau(), coupole)], rayon);
  }

  /** Angle de la porte (rad) : 0 du côté du jour, π du côté de la nuit. */
  angle(t: number): number {
    const { lon, sinus } = this.sol.ciel(t);
    const elevation = dot(this.n, v3(Math.cos(lon), 0, Math.sin(lon)));
    return Math.PI * Math.min(1, Math.max(0, (sinus - elevation) / (2 * sinus)));
  }

  /** L'anneau tourne autour de la verticale, qui passe par le centre de l'astre. */
  versAnneau(p: Vec3, t: number): Vec3 {
    return qRot(qAxeAngle(this.n, this.angle(t)), p);
  }

  sdf(p: Vec3, t: number): number {
    const b = this.anneau.tous[0]!;
    const loin = b.loin(p);
    return loin > 2 ? loin : this.anneau.sdf(this.versAnneau(p, t), t);
  }
}

/** Direction du soleil couchant vue du lieu : l'horizon où le disque disparaît. */
export function versCouchant(n: Vec3, sol: SolLisiere, rayon: number): Vec3 {
  let t = 0;
  const plan = (): Vec3 => {
    const { lon } = sol.ciel(t);
    return v3(Math.cos(lon), 0, Math.sin(lon));
  };
  while (dot(plan(), n) > 0 && t < 1320) t += 5;
  const s = plan();
  return add(scale(n, rayon), scale(normalize(sub(s, scale(n, dot(s, n)))), 100));
}
