import { z } from 'zod';
import { ACTES, type DonneesPnj } from '../pnj/habitants';

/** Schéma de `content/pnj.json` (outils et tests seulement : zod n'est pas embarqué dans le jeu). */
const profil = z.object({
  tempo: z.number().min(0.4).max(1.6),
  amplitude: z.number().min(0.4).max(1.6),
  voute: z.number().min(-0.2).max(0.5),
  tete: z.number().min(-0.3).max(0.4),
  curiosite: z.number().min(0).max(1),
  sautille: z.number().min(0).max(1),
});

const point = z.union([
  z.object({ x: z.number(), z: z.number() }).strict(),
  z.object({ ancre: z.string(), porte: z.boolean().optional() }).strict(),
  z.object({ liaison: z.number().int(), cote: z.enum(['de', 'vers']) }).strict(),
]);

const schema = z.object({
  points: z.record(z.string(), point),
  nommes: z.array(
    z.strictObject({
      id: z.string(),
      nom: z.string(),
      echelle: z.number().min(0.6).max(1.2),
      profil,
      routine: z.array(z.tuple([z.number().min(0), z.string(), z.enum(ACTES)])).min(1),
      repliques: z.array(z.string()).min(1),
      paroles: z.record(z.string(), z.string()),
      fixe: z.object({ lieu: z.string() }).optional(),
    }),
  ),
  villageois: z.strictObject({
    nombre: z.number().int(),
    seed: z.number().int(),
    lieux: z.array(z.string()),
    repliques: z.array(z.string()),
    repliquesSoir: z.array(z.string()),
  }),
});

export const lirePnj = (json: unknown): DonneesPnj => schema.parse(json) as DonneesPnj;
