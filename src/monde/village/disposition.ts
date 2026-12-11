import { z } from 'zod';
import reglesJson from '../../../content/disposition-claie.json';
import { alea } from '../forme/bruit';
import { distancePolyligne } from './combe';
import type { Composite } from '../forme/composites';
import { type PrefabDef, prefab } from './prefabs';
import type { Vec3 } from '../../physics/vec3';

/**
 * Disposition des props de Claie par seed (EVO-06 S3). Les règles sont déclarées par quartier dans
 * `content/disposition-claie.json` : densité, familles pondérées, désordre, props de berge, props
 * fixes, alignements (lanternes le long des allées). Tout est **déterministe** (même seed, même
 * village) et pur : le module tourne dans les tests et dans le worker des tuiles.
 *
 * Exclusions : aucun prop sur une allée ni un sentier, devant une porte ou au pied d'une rampe,
 * dans le lit de la rivière (sauf les props de berge), contre un prefab, sur un autre prop, ni sur
 * une pente trop forte. Chaque type listé est placé au moins une fois dans son quartier quand la
 * place le permet, puis le reste est tiré selon les poids.
 */
const xz = z.tuple([z.number(), z.number()]);

const schemaRegles = z.object({
  seed: z.number().int(),
  exclusions: z.object({
    sentier_m: z.number(),
    porte_m: z.number(),
    riviere_m: z.number(),
    prefab_m: z.number(),
    entreProps_m: z.number(),
    pente: z.number(),
    bord_m: z.number(),
    /** Distance minimale d'une lanterne d'allée à toute allée (bord de chaussée). */
    bordAllee_m: z.number(),
  }),
  quartiers: z.array(
    z.object({
      id: z.string(),
      centre: xz,
      rayon: z.number().positive(),
      densite: z.number().nonnegative(),
      desordre: z.number().min(0).max(1),
      familles: z.record(z.string(), z.number().positive()),
      berge: z.record(z.string(), xz).optional(),
      surEau: z.array(z.string()).optional(),
      fixes: z
        .array(z.object({ prop: z.string(), x: z.number(), z: z.number(), rot_deg: z.number() }))
        .optional(),
    }),
  ),
  alignements: z.array(
    z.object({
      prop: z.string(),
      le_long: z.literal('axes'),
      pas_m: z.number().positive(),
      decalage_m: z.number(),
    }),
  ),
});

export type ReglesDisposition = z.infer<typeof schemaRegles>;

let cache: ReglesDisposition | null = null;
export function reglesClaie(): ReglesDisposition {
  cache ??= schemaRegles.parse(reglesJson);
  return cache;
}

/** Identifiant de prefab d'un prop (« banc » → « claie_prop_banc »). */
export const idProp = (nom: string): string => `claie_prop_${nom}`;

/** Ce dont la disposition a besoin du village (évite une dépendance circulaire). */
export interface TerrainVillage {
  /** Hauteur du sol (m au-dessus du rayon nominal) en (x, z). */
  sol(x: number, z: number): number;
  /** Rayon de la combe utilisable (m). */
  rayonCombe: number;
  /** Distance à la rivière et abscisse. */
  riviere(x: number, z: number): { d: number; u: number };
  /** Niveau de l'eau à l'abscisse u. */
  niveauEau(u: number): number;
  /** Allées et sentiers : polylignes (x, z). */
  chemins: [number, number][][];
  /** Points à dégager (portes, pieds de rampe), en (x, z). */
  degager: [number, number][];
  /** Champ des prefabs (repère du corps). */
  composite: Composite;
  /** (x, z, hauteur au-dessus du rayon nominal) → point du corps. */
  point(x: number, z: number, h: number): Vec3;
}

export interface PropPlace {
  id: string;
  prop: string;
  def: PrefabDef;
  quartier: string;
  x: number;
  z: number;
  rot: number;
  /** Hauteur de la base (au-dessus du rayon nominal). */
  base: number;
  echelle: number;
}

/** Rayon d'emprise d'un prop au sol (m) : demi-diagonale de sa boîte en (x, z). */
export function emprise(def: PrefabDef, echelle = 1): number {
  const { min, max } = def.aabb;
  return (Math.hypot(max[0] - min[0], max[2] - min[2]) / 2) * echelle;
}

export function disposer(t: TerrainVillage, regles = reglesClaie()): PropPlace[] {
  const ex = regles.exclusions;
  const out: PropPlace[] = [];
  const hash = (s: string) => {
    let h = 2166136261;
    for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return h >>> 0;
  };

  /** Vérifie un emplacement ; renvoie la hauteur de base, ou null s'il est refusé. */
  const essayer = (
    def: PrefabDef,
    x: number,
    zz: number,
    rot: number,
    opts: { berge?: [number, number]; surEau?: boolean; surChemin?: boolean },
  ): number | null => {
    const r = emprise(def);
    if (Math.hypot(x, zz) > t.rayonCombe - ex.bord_m - r) return null;
    const bordChemin = opts.surChemin ? ex.bordAllee_m : ex.sentier_m + r;
    for (const c of t.chemins) if (distancePolyligne(c, x, zz).d < bordChemin) return null;
    for (const [px, pz] of t.degager) if (Math.hypot(px - x, pz - zz) < ex.porte_m + r) return null;
    const riv = t.riviere(x, zz);
    if (opts.berge) {
      if (riv.d < opts.berge[0] || riv.d > opts.berge[1]) return null;
    } else if (riv.d < ex.riviere_m + r) return null;
    for (const o of out) {
      if (Math.hypot(o.x - x, o.z - zz) < r + emprise(o.def, o.echelle) + ex.entreProps_m)
        return null;
    }
    if (opts.surEau) return t.niveauEau(riv.u);
    // Coins de l'emprise : pente et base (au plus bas : rien ne flotte).
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const { min, max } = def.aabb;
    let hMin = Infinity;
    let hMax = -Infinity;
    for (const [lx, lz] of [
      [min[0], min[2]],
      [max[0], min[2]],
      [max[0], max[2]],
      [min[0], max[2]],
      [0, 0],
    ] as const) {
      const h = t.sol(x + lx * c - lz * s, zz + lx * s + lz * c);
      hMin = Math.min(hMin, h);
      hMax = Math.max(hMax, h);
    }
    if (hMax - hMin > ex.pente * Math.max(0.5, 2 * r)) return null;
    // Dégagement des prefabs : au centre et aux coins, à mi-hauteur du prop.
    const haut = Math.max(0.2, (max[1] - min[1]) / 2);
    for (const [lx, lz] of [
      [0, 0],
      [min[0], min[2]],
      [max[0], max[2]],
      [min[0], max[2]],
      [max[0], min[2]],
    ] as const) {
      const p = t.point(x + lx * c - lz * s, zz + lx * s + lz * c, hMin + haut);
      if (t.composite.sdf(p) < ex.prefab_m) return null;
    }
    return hMin - 0.01;
  };

  const poser = (
    nom: string,
    quartier: string,
    x: number,
    zz: number,
    rot: number,
    base: number,
  ): void => {
    out.push({
      id: `prop_${out.length + 1}`,
      prop: nom,
      def: prefab(idProp(nom)),
      quartier,
      x,
      z: zz,
      rot,
      base,
      echelle: 1,
    });
  };

  // 1. Alignements (repères diégétiques : lanternes le long des allées).
  for (const al of regles.alignements) {
    const def = prefab(idProp(al.prop));
    let k = 0;
    for (const c of t.chemins) {
      for (let i = 0; i + 1 < c.length; i++) {
        const [ax, az] = c[i]!;
        const [bx, bz] = c[i + 1]!;
        const L = Math.hypot(bx - ax, bz - az);
        const nx = -(bz - az) / L;
        const nz = (bx - ax) / L;
        for (let d = al.pas_m / 2; d < L; d += al.pas_m) {
          const cote = k++ % 2 ? 1 : -1;
          const x = ax + ((bx - ax) * d) / L + nx * al.decalage_m * cote;
          const zz = az + ((bz - az) * d) / L + nz * al.decalage_m * cote;
          // Le bras de la lanterne penche vers l'allée.
          const rot = Math.atan2(-nz * cote, -nx * cote);
          const b = essayer(def, x, zz, rot, { surChemin: true });
          if (b !== null) poser(al.prop, 'allees', x, zz, rot, b);
        }
      }
    }
  }

  // 2. Quartiers : fixes, un de chaque type, puis tirage pondéré.
  for (const q of regles.quartiers) {
    const rnd = alea(regles.seed ^ hash(q.id));
    const [cx, cz] = q.centre;
    const orienter = (x: number, zz: number) =>
      Math.atan2(cz - zz, cx - x) + (rnd() - 0.5) * 2 * Math.PI * q.desordre;
    for (const f of q.fixes ?? []) {
      // Au plus près de la position voulue (spirale de 0,5 m en 0,5 m, jusqu'à 6 m).
      const rot = (f.rot_deg * Math.PI) / 180;
      for (let k = 0; k < 400; k++) {
        const rr = 0.5 * Math.sqrt(k);
        const a = k * 2.39996;
        const x = f.x + rr * Math.cos(a);
        const zz = f.z + rr * Math.sin(a);
        if (rr > 6) break;
        const b = essayer(prefab(idProp(f.prop)), x, zz, rot, {});
        if (b !== null) {
          poser(f.prop, q.id, x, zz, rot, b);
          break;
        }
      }
    }
    const noms = Object.keys(q.familles);
    const total = noms.reduce((s, n) => s + q.familles[n]!, 0);
    const tirer = () => {
      let r = rnd() * total;
      for (const n of noms) if ((r -= q.familles[n]!) <= 0) return n;
      return noms[noms.length - 1]!;
    };
    const cible = Math.round((q.densite / 100) * Math.PI * q.rayon * q.rayon);
    const ordre = [...noms];
    for (let i = ordre.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [ordre[i], ordre[j]] = [ordre[j]!, ordre[i]!];
    }
    let poses = 0;
    let essais = 0;
    let premier = 0;
    while (poses < Math.max(cible, ordre.length) && essais < cible * 40 + 400) {
      essais++;
      const nom = premier < ordre.length ? ordre[premier]! : tirer();
      const a = rnd() * 2 * Math.PI;
      const rr = q.rayon * Math.sqrt(rnd());
      const x = cx + Math.cos(a) * rr;
      const zz = cz + Math.sin(a) * rr;
      const rot = orienter(x, zz);
      const b = essayer(prefab(idProp(nom)), x, zz, rot, {
        berge: q.berge?.[nom],
        surEau: q.surEau?.includes(nom),
      });
      // Un type introuvable après 60 essais cède la place au tirage.
      if (premier < ordre.length && (b !== null || essais > (premier + 1) * 60)) premier++;
      if (b === null) continue;
      poser(nom, q.id, x, zz, rot, b);
      poses++;
    }
  }
  return out;
}
