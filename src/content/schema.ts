import { z } from 'zod';

/**
 * Schéma de content/universe.json (M0). Le jeu n'en importe que les types (`import type`),
 * pour ne pas embarquer zod ; la validation complète tourne dans tools/ et en CI.
 */
export const ID = z.string().min(1);

export const CorpsSchema = z.object({
  id: ID,
  nom: z.string().min(1),
  type: z.string().min(1),
  parent: z.union([ID, z.array(ID).length(2), z.null()]),
  gravite: z.enum(['1/r', '1/r2', 'aucune']),
  taille: z.enum(['geante', 'grande', 'moyenne', 'petite', 'minuscule']),
  arc: ID,
  mecanique: z.object({ nom: z.string().min(1) }).loose(),
  palette: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).min(1),
  nb_lieux: z.number().int().nonnegative(),
});

export const ConnaissanceSchema = z.object({
  id: ID,
  type: z.enum(['fait', 'rumeur', 'revelation', 'accord']),
  texte: z.string().min(1),
  source: z.string().min(1),
});

export const LieuSchema = z.object({
  id: ID,
  arc: ID,
  corps: ID,
  nom: z.string().min(1),
  indice: z.string().min(1),
  position: z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) }).nullable(),
  interieur: z.boolean(),
  requis: z.array(ID),
  revele: z.array(ID),
  critique: z.boolean(),
});

export const FinSchema = z.object({
  id: ID,
  nom: z.string().min(1),
  requis: z.array(ID).min(1),
  resume: z.string().min(1),
  secrete: z.boolean().optional(),
});

export const UniverseSchema = z
  .object({
    meta: z.object({ version: z.string(), statut: z.string() }).loose(),
    boucle: z.object({
      duree_s: z.number().positive(),
      avertissement_s: z.number().positive(),
      reveil: z.object({ corps: ID, lieu: ID }),
    }),
    arcs: z.array(z.object({ id: ID, nom: z.string(), resume: z.string() })),
    corps: z.array(CorpsSchema),
    personnages: z.array(z.object({ id: ID, nom: z.string(), lieu: ID, donne: z.array(ID) }).loose()),
    connaissances: z.array(ConnaissanceSchema),
    lieux: z.array(LieuSchema),
    fins: z.array(FinSchema),
  })
  .loose();

export type Corps = z.infer<typeof CorpsSchema>;
export type Lieu = z.infer<typeof LieuSchema>;
export type Universe = z.infer<typeof UniverseSchema>;
