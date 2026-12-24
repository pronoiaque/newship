/**
 * Deuxième génération d'objets : ceux des autres astres. Chaque monde choisit ses recettes, ses
 * poids et ses couleurs ; `variantes` tirages différents en sortent. Rien n'est téléchargé : les
 * maillages naissent dans le jeu, à l'approche de l'astre. Aucune dépendance à Babylon.
 */
import { DECOR } from '../../config/valeurs';
import { hachage } from '../../monde/forme/bruit';
import { Etabli } from '../objets/kit';
import { ASTRES, type NomAstre, type RecetteAstre, type Role } from './recettes';

export type { NomAstre, RecetteAstre, Role } from './recettes';
export { ASTRES } from './recettes';

export type Couleurs = Record<Role, string>;

export interface MondeDecor {
  couleurs: Couleurs;
  /** Recette → poids de tirage. */
  objets: Partial<Record<NomAstre, number>>;
}

const c = (roche: string, sombre: string, clair: string, accent: string, lueur: string, metal = '#8f8a80', fil = '#d8c69a'): Couleurs =>
  ({ roche, sombre, clair, accent, lueur, metal, fil }); // prettier-ignore

/** Traces de voyageurs et de Tisserands, rares et présentes presque partout. */
const TRACES = { stele_noeuds: 0.25, borne_fil: 0.25, cairn_voyageur: 0.25 } as const;
const EPAVE = { panneau_arrache: 2, caisse_station: 2, faisceau_cables: 2, balise_veille: 0.7, poutrelles: 1.5, siege_ejecte: 0.7, hublot_perdu: 1 } as const; // prettier-ignore

/** Ce que porte chaque astre. La Veilleuse (étoile) n'a rien ; Claie a ses propres objets. */
// prettier-ignore
export const MONDES: Readonly<Record<string, MondeDecor>> = {
  lisiere: { couleurs: c('#8a5a4a', '#4a2a22', '#e4f0f8', '#d79aa8', '#ffd0a0'), objets: { plumes_givre: 4, verre_craquele: 3, bulle_verre: 2, colonne_givre: 1.2, urnes_gelees: 1.2, argile_craquelee: 3, penitents: 2, bloc_rocheux: 1.5, ...TRACES } },
  escarbille: { couleurs: c('#4a3d3a', '#2b2423', '#8a7a70', '#c9a03a', '#ff7a2a'), objets: { orgues_basalte: 3, bombe_volcanique: 3, fumerolle: 2, coulee_cordee: 3, fissure_braise: 2, eboulis: 2, ...TRACES } },
  cendre: { couleurs: c('#6d645c', '#2f2a28', '#a89c90', '#8a6a5a', '#ff8a4a', '#7a5a48'), objets: { ecailles_cendre: 4, arbre_calcine: 2, fulgurite: 2, cloche_fondue: 0.8, fissure_braise: 2.5, eboulis: 2, aiguille_roche: 1, metier_brise: 0.4, ...TRACES } },
  diapason: { couleurs: c('#8fb6c8', '#5a7088', '#dff4fb', '#c9b0f0', '#b8f4ff', '#c0a878'), objets: { bouquet_cristal: 4, grand_diapason: 0.8, figure_poussiere: 3, geode: 2, lames_cristal: 2.5, arche_cristal: 0.8, anneaux_onde: 1, ...TRACES } },
  harmonique: { couleurs: c('#a9c6d4', '#6b6a96', '#e8f8fc', '#b9a6e8', '#d8c8ff', '#c0a878'), objets: { lames_cristal: 3, anneaux_onde: 3, bouquet_cristal: 2, geode: 1, figure_poussiere: 2, borne_fil: 0.3 } },
  soufflet: { couleurs: c('#c08048', '#7a5233', '#ecd6b0', '#b05f3c', '#ffd890', '#a07a4a'), objets: { cheminee_fee: 2.5, strates: 2, event_membrane: 2.5, soufflet_geant: 0.8, conque_vent: 1.2, mat_manche: 0.8, roses_sel: 3, herbes_raides: 4, outre: 1.2, ...TRACES } },
  bulle: { couleurs: c('#d9c39a', '#8a7452', '#f6ecd8', '#a9d4e2', '#d8f4ff', '#b08a50'), objets: { outre: 3, event_membrane: 2, mat_manche: 1, conque_vent: 2, roses_sel: 2, faisceau_cables: 1 } },
  reflux: { couleurs: c('#8b909a', '#5a606c', '#e6e8ea', '#a9b3c2', '#7fd1ff'), objets: { colonne_brisee: 2.5, tambours_remontants: 1.5, escalier_seul: 1.5, arche_craie: 1, cadran_rebours: 1, dalle_fendue: 3, spirale_galets: 1.5, eboulis: 2, ...TRACES } },
  remous: { couleurs: c('#7886a0', '#48526a', '#c4d0e0', '#8fa6cc', '#7fd1ff'), objets: { spirale_galets: 4, cadran_rebours: 1, tambours_remontants: 1.5, bloc_rocheux: 2, dalle_fendue: 2, borne_fil: 0.3 } },
  ourlet: { couleurs: c('#c9b68e', '#7a6a4c', '#f3eee2', '#b0574a', '#ffe0a0', '#b8b4aa', '#d2a04a'), objets: { aiguille_plantee: 1, pli_etoffe: 4, rouleaux_etoffe: 1.5, bouton_geant: 1.5, couture: 4, epingles: 2.5, touffe_fibre: 2, metier_brise: 0.5, ...TRACES } },
  maille: { couleurs: c('#8a939e', '#4c545e', '#d2dae0', '#7fb8c0', '#9fe3e8', '#9aa3ad'), objets: { maille_chaine: 4, treuil: 1.5, faisceau_cables: 2, caisse_station: 1.5, balise_veille: 1, noeud_geant: 1 } },
  ganse: { couleurs: c('#a08f70', '#5c5140', '#efe6d2', '#a8643c', '#ffd890', '#8f8a80'), objets: { treuil: 2, maille_chaine: 3, noeud_geant: 1.5, couture: 2, bloc_rocheux: 2, eboulis: 2, poteau_fil: 1.5 } },
  bobine: { couleurs: c('#574e72', '#332d48', '#eee6d4', '#8a78b8', '#d8c8ff', '#b8693a', '#e6d6a8'), objets: { boucle_fil: 3, canettes: 2, fuseau_plante: 2, bobine_geante: 2.5, poteau_fil: 2.5, noeud_geant: 1.5, touffe_fibre: 2, epingles: 1, eboulis: 2, ...TRACES } },
  pelote: { couleurs: c('#8a8466', '#5a5440', '#dcc88a', '#c9a24e', '#ffe89a', '#9a8a60', '#c9a66b'), objets: { pelote_laine: 3, petit_cadran: 1, lanterne_eteinte: 1.5, coussin_mousse: 5, noeud_geant: 1.5, touffe_fibre: 2, bloc_rocheux: 2, bobine_geante: 1, cairn_voyageur: 0.5 } },
  fuseau: { couleurs: c('#8a7f6a', '#544a3a', '#e0d2b0', '#b08a5a', '#ffd890', '#9a7a4a'), objets: { pignon: 2, bobine_geante: 2, touffe_fibre: 3, poteau_fil: 1, navette_pierre: 1 } },
  devidoir: { couleurs: c('#857a64', '#50483a', '#efe6d2', '#a8643c', '#ffd890', '#9a7a4a'), objets: { bobine_geante: 3, noeud_geant: 2, touffe_fibre: 3, poteau_fil: 2, eboulis: 2 } },
  quenouille: { couleurs: c('#b0935e', '#5a4630', '#ecdcb4', '#d08a4a', '#ff8a3a', '#9a7a4a'), objets: { touffe_fibre: 6, arbre_calcine: 1, fissure_braise: 1, herbes_raides: 4, navette_pierre: 0.7 } },
  rouet: { couleurs: c('#9a8d74', '#574d3c', '#e2d6bc', '#7fb0b4', '#9fe3e8', '#a8743c'), objets: { pignon: 4, treuil: 1, bobine_geante: 2, faisceau_cables: 2, maille_chaine: 1.5 } },
  frimas: { couleurs: c('#7fa8c4', '#1f3044', '#eef7ff', '#9cc7e6', '#b8f0e0'), objets: { lames_glace: 3, glace_bulles: 2, fleurs_givre: 3, congere: 3, stalagmites: 2, mur_aurore: 1.5, ...TRACES } },
  gresil: { couleurs: c('#46546e', '#232b3a', '#d5e6f4', '#8fb0d0', '#a8e8ff'), objets: { glace_bulles: 2, congere: 3, fleurs_givre: 3, stalagmites: 2, bloc_rocheux: 2, balise_veille: 0.4, cairn_voyageur: 0.4 } },
  errante: { couleurs: c('#a8b8c4', '#4a5662', '#eef6fb', '#9fd8de', '#9fe3e8'), objets: { lames_glace: 3, plumes_givre: 3, congere: 2, noeud_geant: 0.8, eboulis: 2, stele_noeuds: 0.4 } },
  derive: { couleurs: c('#46568a', '#262f50', '#fff0d0', '#c86a4a', '#fff4e0', '#8088a0'), objets: { ...EPAVE, bloc_rocheux: 3, eboulis: 3, fulgurite: 1 } },
  carene: { couleurs: c('#6a6674', '#3a3844', '#e6dcc8', '#a8643c', '#ffe0a0', '#7c7a88'), objets: { ...EPAVE } },
  fanal: { couleurs: c('#c9a66b', '#5c4a30', '#efe0bc', '#4f9a4a', '#9be37a', '#a8864e'), objets: { lampion: 4, poignee_ecole: 3, filet_provisions: 2, caisse_station: 2, faisceau_cables: 2, balise_veille: 1, bobine_geante: 0.7 } },
  balise: { couleurs: c('#9aa3ad', '#4a525c', '#f1ead8', '#a8643c', '#ffe0a0'), objets: { caisse_station: 2, faisceau_cables: 3, balise_veille: 2, poutrelles: 1, hublot_perdu: 1 } },
  ombrelle: { couleurs: c('#4a4452', '#2b2730', '#f1ead8', '#a87a3c', '#ffd890', '#6c6676'), objets: { ...EPAVE, metier_brise: 0.5 } },
  navette: { couleurs: c('#d9d4c4', '#8a8676', '#f4f0e4', '#c8a85a', '#ffe9a8', '#b8a878'), objets: { navette_pierre: 2, stele_noeuds: 2, borne_fil: 2, metier_brise: 1, noeud_geant: 1 } },
  graine: { couleurs: c('#1a1420', '#0c0a10', '#f1ead8', '#7a5a98', '#d8a7ff', '#4a4058', '#e8dcf4'), objets: { noeud_geant: 2, borne_fil: 2, epingles: 2 } },
  osier: { couleurs: c('#8c8a80', '#5e5a50', '#c9cfc4', '#b0503a', '#ffd890', '#b8693a'), objets: { bloc_rocheux: 3, eboulis: 3, spirale_galets: 0.6, cairn_voyageur: 1, stele_noeuds: 0.4, borne_fil: 0.4, poteau_fil: 0.6, navette_pierre: 0.3, aiguille_roche: 0.8 } },
};

/** Un modèle prêt à poser : une recette, un tirage, les couleurs d'un astre. */
export interface TypeDecor {
  cle: string;
  nom: NomAstre;
  recette: RecetteAstre;
  poids: number;
  etabli: Etabli<Role>;
  /** Rayon d'encombrement (m). */
  rayon: number;
  hauteur: number;
}

/** Fabrique le modèle `corps/recette/variante`. */
export function typeDecor(corps: string, nom: NomAstre, variante: number): TypeDecor {
  const cle = `${corps}/${nom}/${variante}`;
  const recette: RecetteAstre = ASTRES[nom];
  const etabli = new Etabli<Role>(hachage(cle));
  recette.faire(etabli);
  let rayon = 0;
  let hauteur = 0;
  for (const d of etabli.m.parts.values())
    for (let i = 0; i < d.positions.length; i += 3) {
      rayon = Math.max(rayon, Math.hypot(d.positions[i]!, d.positions[i + 2]!));
      hauteur = Math.max(hauteur, d.positions[i + 1]!);
    }
  const poids = MONDES[corps]!.objets[nom]! / DECOR.variantes;
  return { cle, nom, recette, poids, etabli, rayon, hauteur };
}

/** Modèles d'un astre, à fabriquer un par un (déterministe). */
export function ateliersDecor(corps: string): (() => TypeDecor)[] {
  return (Object.keys(MONDES[corps]?.objets ?? {}) as NomAstre[]).flatMap((nom) =>
    Array.from({ length: DECOR.variantes }, (_, v) => () => typeDecor(corps, nom, v)),
  );
}

export const typesDecor = (corps: string): TypeDecor[] => ateliersDecor(corps).map((f) => f());
