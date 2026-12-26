import { z } from 'zod';

/**
 * Schéma de `content/plan-de-jeu.json` (J-5). Comme `src/content/schema.ts`, le jeu n'en a pas
 * besoin au runtime : seuls les tests et outils valident ce fichier avec zod.
 */
const ID = z.string().min(1);
const InstantSchema = z.number().min(0).max(1320);
const FenetreSchema = z.tuple([InstantSchema, InstantSchema]).refine(([a, b]) => a <= b, {
  message: 'début de fenêtre après sa fin',
});

export const LieuCritiquePlanSchema = z.object({
  id: ID,
  corps: ID,
  arc: ID,
  nom: z.string().min(1),
  interieur: z.boolean(),
  requis: z.array(ID),
  revele: z.array(ID),
  /** Fenêtre horaire décrite dans `content/universe.json` ou `docs/LORE.md` (s), si elle existe. */
  fenetre_lore_s: FenetreSchema.nullable(),
  /** Fenêtre horaire réelle mesurée dans le moteur (s), si elle existe. */
  fenetre_reelle_s: FenetreSchema.nullable(),
  /** Contrainte périodique ou horaire notable (ex. « Chant toutes les 90 s »). */
  cadence: z.string().min(1).nullable(),
  /** Comment accéder au lieu et ce qu'il faut respecter. */
  acces: z.string().min(1),
  /** Écart éventuel constaté entre la fiche/lore et le moteur. */
  ecart: z.string().min(1).nullable(),
});

export const EtapePlanSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('reveil'),
    corps: ID,
    lieu: ID,
    note: z.string().min(1),
  }),
  z.object({
    type: z.literal('vol'),
    de: ID,
    vers: ID,
    /** Instant minimal avant de décoller (s), si l'on attend une fenêtre ou une orbite. */
    depart_min_s: InstantSchema.optional(),
    /** Fenêtre d'arrivée souhaitée (s). */
    arrivee_fenetre_s: FenetreSchema.optional(),
    note: z.string().min(1),
  }),
  z.object({
    type: z.literal('visite'),
    corps: ID,
    lieux: z.array(ID).min(1),
    /** Moyen utilisé sur l'astre pour atteindre ces lieux. */
    mode: z.enum(['itineraire', 'pied', 'jetpack', 'catapulte', 'seuil']),
    /** Instant minimal avant d'engager la visite ou le mécanisme (s). */
    attendre_s: InstantSchema.optional(),
    /** Fenêtre horaire (s) à l'intérieur de laquelle le premier/dernier lieu doit être atteint. */
    fenetre_s: FenetreSchema.optional(),
    /** Savoirs que cette étape doit livrer au total (vérifiés après visite). */
    savoirs_attendus: z.array(ID).optional(),
    note: z.string().min(1),
  }),
  z.object({
    type: z.literal('fil'),
    de: ID,
    vers: ID,
    /** Instant minimal de départ (s), ex. 840 s pour Dévidoir → Rouet. */
    attendre_s: InstantSchema.optional(),
    note: z.string().min(1),
  }),
  z.object({
    type: z.literal('fin'),
    id: ID,
    note: z.string().min(1),
  }),
]);

export const BouclePlanSchema = z.object({
  numero: z.number().int().nonnegative(),
  titre: z.string().min(1),
  objectif: z.string().min(1),
  etapes: z.array(EtapePlanSchema).min(2),
});

export const PlanDeFinSchema = z.object({
  fin: ID,
  description: z.string().min(1),
  boucles: z.array(BouclePlanSchema).min(1),
});

export const PlansDeJeuSchema = z.object({
  version: z.literal(1),
  duree_boucle_s: z.number().positive(),
  /** Relevé exact des 43 lieux du chemin critique (`critique: true`). */
  chemin_critique: z.array(LieuCritiquePlanSchema).length(43),
  /** Lieux supplémentaires requis uniquement par la fin secrète `transmettre`. */
  complement_transmettre: z.array(LieuCritiquePlanSchema).min(1),
  /** Un plan propre par fin. */
  plans: z.object({
    semer: PlanDeFinSchema,
    denouer: PlanDeFinSchema,
    transmettre: PlanDeFinSchema,
  }),
});

export type LieuCritiquePlan = z.infer<typeof LieuCritiquePlanSchema>;
export type EtapePlan = z.infer<typeof EtapePlanSchema>;
export type BouclePlan = z.infer<typeof BouclePlanSchema>;
export type PlanDeFin = z.infer<typeof PlanDeFinSchema>;
export type PlansDeJeu = z.infer<typeof PlansDeJeuSchema>;
