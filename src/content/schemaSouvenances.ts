import { z } from 'zod';
import { GESTES_SOUVENANCE } from '../monde/souvenances/gestes';
import { type FichierSouvenances, VOIX_SOUVENANCE } from '../monde/souvenances/types';

/** Schéma de `content/souvenances.json` (tests seulement : zod n'est pas embarqué dans le jeu). */
const nom = z.string().min(1);
const geste = z.enum(GESTES_SOUVENANCE);
const voix = z.enum(VOIX_SOUVENANCE);
const m = z.number().min(-30).max(30);

const etape = z.strictObject({
  t: z.number().min(0),
  p: z.tuple([m, m]),
  cap: z.number().optional(),
  geste,
  tourne: z.number().min(-90).max(90).optional(),
});

const figure = z
  .strictObject({
    id: nom,
    taille_m: z.number().min(1.4).max(3),
    voix: voix.optional(),
    ancre: z.tuple([m, m, m]),
    avec: nom.optional(),
    etapes: z.array(etape).min(1),
  })
  .refine((f) => f.etapes[0]!.t === 0, { message: 'la première étape commence à 0' })
  .refine((f) => f.etapes.every((e, i) => i === 0 || e.t > f.etapes[i - 1]!.t), {
    message: 'les étapes se suivent',
  })
  .refine((f) => f.etapes.at(-1)!.geste !== 'marcher', { message: 'une marche mène quelque part' });

const scene = z
  .strictObject({
    id: nom,
    nom,
    lieu: nom,
    corps: nom,
    bati: nom.optional(),
    sol_m: z.number(),
    etat: z.enum(['jouée', 'en attente']),
    raison: nom.optional(),
    debut_s: z.number().min(0).max(1320),
    // Quinze à quarante secondes ; une minute pour la rue de la Cité enfouie.
    duree_s: z.number().min(15).max(60),
    figures: z.array(figure).min(1),
  })
  .refine((s) => s.etat === 'jouée' || !!s.raison, { message: 'une scène en attente dit pourquoi' })
  .refine((s) => s.debut_s + s.duree_s <= 1320, { message: 'elle finit avant la boucle' })
  .refine((s) => s.figures.every((f) => f.etapes.every((e) => e.t < s.duree_s)), {
    message: 'une étape commence avant la fin de la scène',
  });

const fichier = z.strictObject({
  noeuds: z.array(
    z.strictObject({ lieu: nom, voix, geste, exception: z.boolean().optional() }),
  ),
  scenes: z.array(scene),
});

export const lireSouvenances = (json: unknown): FichierSouvenances => fichier.parse(json);
