/**
 * Demeures souterraines d'Ourlet (EVO-17e) : la Salle des plans (ou5, sous le puits de 06:30 ou4)
 * et la Cité enfouie (ou7, sous le puits de 17:30 ou6).
 * Les cavités sont creusées d'avance sous les bouchons d'étoffe : rien n'est remaillé à la chute.
 */
import { OURLET_DEMEURES } from '../../config/valeurs';
import { type Vec3, normalize, scale, v3 } from '../../physics/vec3';
import { type Bati, type Terrain, poserBatis } from '../batir/batis';
import type { Cavite, Creusements, P3 } from '../forme/creusements';
import { RepereCombe } from '../village/repere';
import type { PuitsOurlet } from './ouvragesOurlet';
import { planCiteEnfouie } from './ourletCite';
import { planSalleDesPlans } from './ourletPlans';

const D = OURLET_DEMEURES;

export interface DemeuresOurlet {
  plans: Bati;
  cite: Bati;
  /** Étapes du pied de ou4 au parvis de la Salle des plans, et de ou6 à la Cité enfouie. */
  etapes: { plans: Vec3[]; cite: Vec3[] };
}

/**
 * Place les cavités et pose les bâtiments dans le prolongement du palier libre (`a = 0°`, axe `+x`
 * du repère du puits) de ou4 et ou6.
 */
export function poserDemeuresOurlet(
  e: Terrain,
  puits: readonly PuitsOurlet[],
  c: Creusements,
): DemeuresOurlet {
  const R = e.rayon;
  const de = (id: 'ou4' | 'ou6'): PuitsOurlet => puits.find((p) => p.lacher.id === id)!;
  const p4 = de('ou4');
  const p6 = de('ou6');

  // Origine des deux plans : l'entrée (x_plan = 13,4 m) est exactement à D.couloir_m du puits.
  // `RepereCombe.dir` compte les mètres à la surface R : au fond, on convertit en vrais mètres.
  const DIST = D.couloir_m + 13.4;
  const dirDe = (p: PuitsOurlet): Vec3 => p.repere.dir((DIST * R) / (R + p.fond), 0);
  const versDe = (p: PuitsOurlet): Vec3 => scale(p.lacher.dir, R + p.fond);

  const batis = poserBatis(e, [
    { plan: planSalleDesPlans(), dir: dirDe(p4), vers: versDe(p4), h: p4.fond, raccord_m: 0 },
    { plan: planCiteEnfouie(), dir: dirDe(p6), vers: versDe(p6), h: p6.fond, raccord_m: 0 },
  ]);
  const plans = batis.bati('salle-des-plans')!;
  const cite = batis.bati('cite-enfouie')!;

  const ajouterCavite = (
    nom: string,
    p: PuitsOurlet,
    b: Bati,
    centrePlan: Vec3,
    rayonSalle: P3,
  ): void => {
    const rep = new RepereCombe(p.lacher.dir, R);
    const local = (q: Vec3): P3 => {
      const l = rep.local(normalize(q));
      return [l.x, p.fond, l.z];
    };
    const [cx, , cz] = local(b.versCorps(centrePlan));
    const [ex, , ez] = local(b.versCorps(v3(13.4, 0, 0)));
    const cavite: Cavite = {
      type: 'cavite',
      nom,
      centre: p.lacher.dir,
      vides: [
        // Court tunnel dans l'axe du palier libre jusqu'au parvis devant la porte d'entrée.
        { forme: 'tube', a: [16, p.fond, 0], b: [ex + 1.5, p.fond, ez], ra: 3.4, rb: 3.8 },
        { forme: 'salle', c: [cx, p.fond - 0.45, cz], r: rayonSalle },
      ],
      piliers: [],
    };
    c.ajouter(cavite);
    const zone = c.cavites.find((z) => z.nom === nom);
    if (zone) zone.cellule = 1.6;
  };

  ajouterCavite('salle-plans', p4, plans, v3(2.4, 0, 0), [18.5, 14.5, 16]);
  ajouterCavite('cite-enfouie', p6, cite, v3(3.6, 0, -3.6), [22, 14, 22]);

  // Enregistre les emplacements de lecture des deux secrets pour `sitesDuVillage`.
  for (const lieu of ['ou5', 'ou7']) {
    const s = batis.secret(lieu);
    if (s) c.sites.set(lieu, s.p);
  }

  const couloir = (p: PuitsOurlet, b: Bati): Vec3[] => [
    p.point(0, 19.5, p.fond),
    p.point(0, 26, p.fond),
    b.versCorps(v3(14.8, 0.02, 0)),
  ];
  return { plans, cite, etapes: { plans: couloir(p4, plans), cite: couloir(p6, cite) } };
}
