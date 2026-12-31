import { z } from 'zod';
import { ACTES } from '../pnj/habitants';
import { CARACTERES, type FichierVivant, QUAND } from '../pnj/reactions/types';
import { type FichierFoyers, type FichierMetiers, type FichierScenes, ROLES } from '../pnj/gestes/types';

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
        quand: z.enum(QUAND),
        qui: z.array(z.enum(CARACTERES)).min(1).optional(),
        geste: nom.optional(),
        acte: z.enum(ACTES).optional(),
        duree: z.number().positive(),
      })
      .refine((r) => r.geste || r.acte, { message: 'une réaction demande un geste ou un acte' }),
  ),
  // Le dernier soir (EVO-18d).
  soir: z.strictObject({
    dehors: z.array(nom),
    etapes: z.array(poste),
    tableaux: z.array(
      z.strictObject({
        habitant: nom,
        lieu: nom,
        ecart: z.tuple([z.number(), z.number()]).optional(),
        vers: nom.optional(),
        acte: z.enum(ACTES).optional(),
      }),
    ),
    mains: z.array(z.tuple([nom, nom])),
    repliques: z.array(z.strictObject({ habitant: nom, t: heure, texte: nom })),
  }),
});
const foyers = z.strictObject({
  foyers: z.array(
    z.strictObject({
      id: nom,
      maison: nom,
      membres: z
        .array(
          z.strictObject({
            habitant: nom,
            lit: nom.optional(),
            siege: nom.optional(),
            role: z.enum(ROLES).optional(),
            borde: nom.optional(),
          }),
        )
        .min(1),
      accueil: z.string().min(1),
      gronde: z.string().min(1),
      etapes,
    }),
  ),
});

export const lireMetiers = (j: unknown): FichierMetiers => metiers.parse(j) as FichierMetiers;
export const lireScenes = (j: unknown): FichierScenes => scenes.parse(j) as FichierScenes;
export const lireReactions = (j: unknown): FichierVivant => reactions.parse(j) as FichierVivant;
export const lireFoyers = (j: unknown): FichierFoyers => foyers.parse(j) as FichierFoyers;
