import { z } from 'zod';
import planJson from '../../../content/village-claie.json';

/** Plan de masse déclaratif de Claie (EVO-06 S2) : `content/village-claie.json`. */
const xz = z.tuple([z.number(), z.number()]);

export const TYPES_EMPLACEMENT = [
  'maison',
  'plateforme',
  'passerelle',
  'pont',
  'saule',
  'nacelle',
  'hune',
  'rampe',
  'moulin',
  'tour',
  'ascenseur',
] as const;

const emplacement = z
  .object({
    id: z.string().regex(/^[a-z0-9_]+$/),
    prefab: z.string(),
    type: z.enum(TYPES_EMPLACEMENT),
    quartier: z.string(),
    /** Position (m) dans le repère de la combe ; ignorée si `de`/`vers` sont donnés. */
    x: z.number().optional(),
    z: z.number().optional(),
    rot_deg: z.number().default(0),
    /** Décalage vertical au-dessus du sol (m) : nacelles, Hune. */
    hauteur_m: z.number().default(0),
    echelle: z.number().positive().default(1),
    /** Aplanir le sol sous le prefab sur ce rayon (m). */
    aplanir_m: z.number().positive().optional(),
    /** Posé sur l'ancrage d'un autre emplacement (« id:ANC_nom ») : la Hune sur son ascenseur. */
    sur: z.string().optional(),
    /** Passerelles et ponts : tendus entre deux emplacements (plateformes). */
    de: z.string().optional(),
    vers: z.string().optional(),
  })
    .refine((e) => (e.de && e.vers) || e.sur || (e.x !== undefined && e.z !== undefined), {
    message: 'un emplacement a (x, z), (de, vers) ou sur',
  });

export const schemaPlan = z.object({
  /** Centre de la combe : la position du lieu du réveil (vérifiée par les tests). */
  centre: z.object({ lieu: z.string(), lat: z.number(), lon: z.number() }),
  quartiers: z.array(
    z.object({ id: z.string(), nom: z.string(), centre: xz, rayon: z.number().positive() }),
  ),
  axes: z.array(z.object({ id: z.string(), nom: z.string(), points: z.array(xz).min(2) })),
  places: z.array(
    z.object({ id: z.string(), nom: z.string(), centre: xz, rayon: z.number().positive() }),
  ),
  riviere: z.object({ points: z.array(xz).min(3), gue: xz }),
  rampe: z.object({ azimut_deg: z.number() }),
  /** Gradins de l'amphithéâtre : anneaux plats [rayon intérieur, rayon extérieur] (m). */
  gradins: z.array(xz).default([]),
  emplacements: z.array(emplacement),
  sentiers: z.object({
    noeuds: z.array(z.object({ id: z.string(), x: z.number(), z: z.number() })),
    aretes: z.array(z.tuple([z.string(), z.string()])),
  }),
  liaisons: z.array(
    z.object({
      type: z.literal('ascenseur'),
      /** « emplacement:ANC_nom » */
      de: z.string(),
      vers: z.string(),
    }),
  ),
  sites: z.array(
    z.object({
      lieu: z.string(),
      emplacement: z.string().optional(),
      ancre: z.string().optional(),
      x: z.number().optional(),
      z: z.number().optional(),
      hauteur_m: z.number().default(0),
    }),
  ),
});

export type PlanVillage = z.infer<typeof schemaPlan>;
export type Emplacement = PlanVillage['emplacements'][number];

let cache: PlanVillage | null = null;

/** Plan de Claie validé (une seule lecture). */
export function planClaie(): PlanVillage {
  cache ??= schemaPlan.parse(planJson);
  return cache;
}
