/**
 * La soirée d'un foyer (EVO-18e), la même pour tous et jamais à la même seconde : l'un cuisine, les
 * autres rentrent un à un, on allume la lanterne, on mange, on couche les petits, puis on se couche.
 */
import foyersJson from '../../../content/pnj/foyers.json';
import { FOYERS } from '../../config/valeurs';
import { DEHORS_LE_SOIR } from './dehors';
import type { EtapeGeste, FichierFoyers, MembreFoyer, ObjetEtape, Role } from '../gestes/types';

export type Foyer = FichierFoyers['foyers'][number];
export const FOYERS_ECRITS = (foyersJson as unknown as FichierFoyers).foyers;

/** Fin de la boucle (s). */
export const FIN_S = 1320;

/** Où l'on fait chaque chose, selon la maison. */
const PLACES: Readonly<Record<string, Partial<Record<Role, string>>>> = {
  panier: {
    cuisine: 'brasero.poste',
    ranger: 'tablette.devant',
    lanterne: 'table.devant',
    fenetre: 'fenetre.devant',
  },
  'maison-cinq-bols': { ranger: 'etagere-salle.devant', fenetre: 'fenetre-cuisine.devant' },
  'maison-temoin': { ranger: 'etagere-salle.devant' },
};
const enPanier = (f: Foyer): boolean => f.maison.startsWith('panier-');
const placeDe = (f: Foyer, r: Role): string =>
  PLACES[enPanier(f) ? 'panier' : f.maison]?.[r] ?? 'fourneau.poste';

/**
 * Ceux qui dînent chez eux, une fois partis ceux que le dernier soir retient dehors. Si le cuisinier
 * n'est pas là, un autre prend la louche ; on ne borde pas un enfant absent.
 */
export function presents(f: Foyer): MembreFoyer[] {
  const l = f.membres.filter((m) => !DEHORS_LE_SOIR.has(m.habitant));
  const cuisine = l.find((m) => m.role === 'cuisine') ?? l[0];
  return l.map(({ borde, ...m }) => ({
    ...m,
    ...(m.habitant === cuisine?.habitant ? { role: 'cuisine' as const } : {}),
    ...(borde && !DEHORS_LE_SOIR.has(borde) ? { borde } : {}),
  }));
}

/**
 * Qui se couche, dans l'ordre. Dans une maison-panier le lit de côté sert de banc : on attend que l'autre
 * s'en lève. Ailleurs, les enfants d'abord, et ceux qui les bordent à la fin.
 */
export function ordreDuCoucher(f: Foyer): MembreFoyer[] {
  const bordes = new Set(f.membres.map((m) => m.borde));
  const LITS = ['lit-fond.lit2', 'cote-g.lit', 'lit-fond.lit', 'cote-d.lit'];
  const rang = (m: MembreFoyer): number =>
    enPanier(f) ? LITS.indexOf(m.lit!) : bordes.has(m.habitant) ? 0 : m.borde ? 2 : 1;
  return [...f.membres].sort((a, b) => rang(a) - rang(b));
}

/** Qui rentre, dans l'ordre : ceux du fond de la pièce avant celui qui cuisine près de la porte. */
const RETOURS: readonly Role[] = ['lire', 'veiller', 'fenetre', 'cuisine', 'ranger', 'lanterne'];

/** Le repas : bol pris à côté de soi, bol sur la table, ou cuiller quand les bols y sont déjà. */
const repas = (f: Foyer): string =>
  enPanier(f)
    ? 'manger'
    : /cinq-bols|trouvailles|hune/.test(f.maison)
      ? 'manger_cuiller'
      : 'manger_table';

/** Dans une maison-panier, la lanterne est sur la table : quelqu'un l'allume avant le repas. */
export const allumeurDe = (f: Foyer): MembreFoyer | null =>
  enPanier(f)
    ? (presents(f).find((m) => m.role === 'lanterne') ??
      presents(f).find((m) => m.role === 'cuisine') ??
      null)
    : null;

export function soiree(foyer: Foyer, rang: number): EtapeGeste[] {
  const f: Foyer = { ...foyer, membres: presents(foyer) };
  const out: EtapeGeste[] = [];
  const d = (rang * 5) % (FOYERS.decalage_s + 1);
  const poste = (m: MembreFoyer, place: string, de: number, a: number, geste: string, outil?: string): void => {
    const objet: ObjetEtape | undefined = outil ? { id: outil === 'louche' ? `louche-${f.id}` : `${geste}-${m.habitant}`, outil } : undefined;
    out.push({ type: 'poste', habitant: m.habitant, lieu: `${f.maison}/${place}`, de, a, geste, ...(objet ? { objet } : {}) });
  }; // prettier-ignore
  const cuisinier = f.membres.find((m) => m.role === 'cuisine');
  const allumeur = allumeurDe(f);
  const lanterne = FOYERS.lanterne_s + d;
  const table = [...f.membres].sort((a, b) => Number(a === cuisinier) - Number(b === cuisinier));
  const repasA = (m: MembreFoyer): number => FOYERS.repas_s + d + table.indexOf(m) * FOYERS.ecartTable_s; // prettier-ignore
  const retours = [...f.membres].sort((a, b) => RETOURS.indexOf(a.role!) - RETOURS.indexOf(b.role!)); // prettier-ignore
  retours.forEach((m, i) => {
    const de = FOYERS.retour_s + d + i * FOYERS.ecartRetour_s;
    const place = m.role === 'lire' || m.role === 'veiller' ? m.siege! : placeDe(f, m.role!);
    if (m.role === 'cuisine') poste(m, place, de, repasA(m), 'cuisiner', 'louche');
    else if (m.role === 'ranger' && enPanier(f)) {
      // Il refait le lit, puis laisse la place à qui allume la lanterne.
      poste(m, place, de, lanterne - 8, 'border');
      poste(m, m.siege!, lanterne - 8, repasA(m), 'veiller');
    } else if (m.role === 'ranger') poste(m, place, de, repasA(m), 'ranger', 'bol_repas');
    else if (m.role === 'fenetre') poste(m, place, de, repasA(m), 'regarder_dehors');
    else if (m.role === 'lire') poste(m, place, de, repasA(m), 'lire', 'carnet');
    else if (m.role === 'veiller') poste(m, place, de, repasA(m), 'veiller');
  });
  if (allumeur) poste(allumeur, placeDe(f, 'lanterne'), lanterne, repasA(allumeur), 'allumer');

  const coucher = ordreDuCoucher(f);
  const coucheA = (m: MembreFoyer): number => FOYERS.coucher_s + d + coucher.indexOf(m) * FOYERS.ecartLit_s; // prettier-ignore
  const couche = (m: MembreFoyer, borde: number | null): number => borde === null ? coucheA(m) : Math.max(coucheA(m), borde + FOYERS.border_s + 4); // prettier-ignore
  const geste = repas(f);
  const finEnfants = Math.max(0, ...f.membres.filter((m) => f.membres.some((x) => x.borde === m.habitant)).map(coucheA)); // prettier-ignore
  for (const m of f.membres) {
    // Qui borde un enfant se lève quand il est couché.
    const enfant = f.membres.find((x) => x.habitant === m.borde);
    const borde = enfant ? finEnfants + (f.membres.indexOf(m) + 1) * 6 + 12 : null;
    const finRepas = Math.min(borde ?? Infinity, couche(m, borde)) - 6;
    poste(
      m,
      m.siege!,
      repasA(m),
      finRepas,
      geste,
      geste === 'manger_cuiller' ? 'cuiller' : 'bol_repas',
    );
    if (enfant && borde !== null)
      poste(m, chevet(f, enfant), borde, borde + FOYERS.border_s, 'border'); // prettier-ignore
    poste(m, m.lit!, couche(m, borde), FIN_S, 'dormir');
  }
  // Ce que `foyers.json` ajoute à la soirée commune.
  // D'une chose à l'autre, on ne ressort pas : chacune dure jusqu'à ce qu'il faille aller à la suivante.
  // Des copies : la durée change ci-dessous, pas ce qui est écrit.
  out.push(...f.etapes.map((e) => ({ ...e })));
  for (const e of out) {
    const suite = out.filter((x) => x.habitant === e.habitant && x.de > e.de).map((x) => x.de);
    if (e.type === 'poste' && suite.length) e.a = Math.min(...suite);
  }
  return out;
}

/** D'où l'on borde : devant le lit dans une maison-panier, au chevet ailleurs. */
const chevet = (f: Foyer, m: MembreFoyer): string =>
  enPanier(f)
    ? { 'cote-g.lit': 'fenetre.devant', 'cote-d.lit': 'tablette.devant' }[m.lit!]!
    : m.lit!.replace('.lit', '.chevet');

/** Toutes les étapes des foyers. */
export const etapesFoyers = (foyers: readonly Foyer[] = FOYERS_ECRITS): EtapeGeste[] =>
  foyers.flatMap((f, i) => soiree(f, i));

/** Quand la lanterne d'une maison-panier est allumée, elle le reste (s dans la boucle). */
export const heureLanterne = (rang: number): number =>
  FOYERS.lanterne_s + ((rang * 5) % (FOYERS.decalage_s + 1)) + 3.4;
