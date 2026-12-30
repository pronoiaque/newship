import { z } from 'zod';
import { ACTES } from '../pnj/habitants';
import type {
  FichierFoyers,
  FichierMetiers,
  FichierReactions,
  FichierScenes,
} from '../pnj/gestes/types';

/** Schémas de `content/pnj/*.json` (outils et tests seulement : zod n'est pas embarqué dans le jeu). */
const heure = z.number().min(0).max(1320);
const nom = z.string().min(1);
const objet = z.strictObject({ id: nom, outil: nom });

const poste = z
  .strictObject({
    type: z.literal('poste'),
    habitant: nom,
    lieu: nom,
    de: heure,
    a: heure,
    geste: nom,
    objet: objet.optional(),
    vers: nom.optional(),
  })
  .refine((e) => e.a > e.de, { message: 'une étape finit après avoir commencé' });
const portage = z.strictObject({
  type: z.literal('portage'),
  habitant: nom,
  depuis: nom,
  vers: nom,
  de: heure,
  geste: nom,
  objet,
});
const etapes = z.array(z.union([poste, portage]));

const ici = z.tuple([z.number(), z.number()]);
const replique = z.strictObject({
  habitant: nom,
  t: heure,
  texte: nom,
  a: nom.optional(),
  ton: nom.optional(),
  reagit: z.record(nom, nom).optional(),
  apprend: nom.optional(),
});

const metiers = z.strictObject({ etapes });
const scenes = z.strictObject({
  scenes: z.array(
    z.strictObject({
      id: nom,
      titre: nom,
      etapes: etapes.min(1),
      repliques: z.array(replique).optional(),
      cercle: z
        .strictObject({
          pres: nom,
          centre: ici,
          places: z.record(nom, ici),
          ouvert: z.boolean().optional(),
        })
        .optional(),
      duo: z
        .strictObject({
          porteurs: z.tuple([nom, nom]),
          depuis: nom,
          vers: nom,
          de: heure,
          a: heure,
        })
        .optional(),
      accueil: z
        .strictObject({
          maniere: z.enum(['saluer', 'taire']),
          par: nom.optional(),
          texte: nom.optional(),
        })
        .optional(),
    }),
  ),
});
const reactions = z.strictObject({
  reactions: z.array(
    z
      .strictObject({
        id: nom,
        quand: nom,
        geste: nom.optional(),
        acte: z.enum(ACTES).optional(),
        duree: z.number().positive(),
      })
      .refine((r) => r.geste || r.acte, { message: 'une réaction demande un geste ou un acte' }),
  ),
});
const foyers = z.strictObject({
  foyers: z.array(
    z.strictObject({
      id: nom,
      maison: nom,
      membres: z
        .array(z.strictObject({ habitant: nom, lit: nom.optional(), siege: nom.optional() }))
        .min(1),
      etapes,
    }),
  ),
});

export const lireMetiers = (j: unknown): FichierMetiers => metiers.parse(j) as FichierMetiers;
export const lireScenes = (j: unknown): FichierScenes => scenes.parse(j) as FichierScenes;
export const lireReactions = (j: unknown): FichierReactions =>
  reactions.parse(j) as FichierReactions;
export const lireFoyers = (j: unknown): FichierFoyers => foyers.parse(j) as FichierFoyers;
