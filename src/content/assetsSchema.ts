import { z } from 'zod';

/**
 * Registre des assets (EVO-06 §8) : chaque fichier de `public/assets/` y a une entrée, avec sa
 * provenance et sa licence. Vérifié en CI par `tools/assets/verifier.ts` ; `CREDITS.md` en est
 * généré. N'est utilisé que par les outils et les tests (zod n'est pas embarqué dans le jeu).
 */
export const LICENCES_AUTORISEES = ['CC0-1.0', 'MIT', 'CC-BY-4.0'] as const;

export const CATEGORIES = [
  'prop',
  'maison',
  'batiment',
  'personnage',
  'arbre',
  'decor',
  'texture',
  'animation',
  'son',
] as const;

export const EntreeAssetSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/, 'id en minuscules, chiffres et _'),
  /** Chemin relatif à `public/assets/`. */
  chemin: z.string().regex(/^[a-z0-9_/.-]+$/, 'chemin en minuscules, sans espace'),
  categorie: z.enum(CATEGORIES),
  titre: z.string().min(1),
  source: z.string().min(1),
  url: z.url().optional(),
  auteur: z.string().min(1),
  licence: z.string().min(1),
  /** Ce qui a été changé (remodelage, palette, tressage, LOD…) ; « aucune » sinon. */
  modifications: z.string().min(1),
  /** Machine ou personne qui a produit le fichier livré (pcob, actob, Olivier). */
  produitPar: z.string().min(1),
  /** Dérogation de budget, justifiée (sinon budgets de VALEURS.md [assets]). */
  derogation: z
    .object({ triangles: z.number().int().positive().optional(), raison: z.string().min(10) })
    .optional(),
});

export const RegistreSchema = z.object({
  version: z.literal(1),
  assets: z.array(EntreeAssetSchema),
});

export type EntreeAsset = z.infer<typeof EntreeAssetSchema>;
export type Registre = z.infer<typeof RegistreSchema>;
