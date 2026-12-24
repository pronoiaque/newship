/**
 * Logique pure de la Graine et du Métier (A-42, `docs/mondes/graine.md`) :
 * - éclairement réel reçu en multiples d'Osier au réveil ;
 * - ouverture continue des 60 anneaux du cocon entre 19:00 et 21:30, puis fermeture volontaire ;
 * - pesanteur interne dirigée vers la paroi (≤ 2,5 m/s², nulle au centre) ;
 * - projection des 30 astres de `Rails` dans le cadre du Métier.
 * Sans dépendance Babylon, testable sous Node.
 */
import type { Rails } from '../rails';
import { type Vec3, length, scale, v3 } from '../../physics/vec3';

export const GRAINE_SPEC = {
  rayon_m: 60,
  rayonParoiInterne_m: 55,
  nbAnneaux: 60,
  ouverture_s: 1140,
  fermeture_s: 1290,
  passageFerme_m: 0.4,
  passageOuvert_m: 8,
  graviteInterne_ms2: 2,
  rayonMetier_m: 20,
  avanceTissu_ms: 0.01,
} as const;

export interface AnneauCocon {
  index: number;
  rayon_m: number;
  ecart_m: number;
  inclinaison_rad: number;
  azimut_rad: number;
}

const ANGLE_OR = Math.PI * (3 - Math.sqrt(5));
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const lisse = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

/** Éclairement reçu par la Graine à l'instant `t`, en multiples de celui d'Osier à `t = 0`. */
export function eclairementGraine(rails: Rails, t: number): number {
  const dOsier0 = length(rails.position('osier', 0));
  const dGraine = Math.max(1, length(rails.position('graine', t)));
  const rEtoile = rails.rayon('veilleuse', t);
  const r0 = Math.max(1, rails.R0);
  return (dOsier0 / dGraine) ** 2 * (rEtoile / r0) ** 2;
}

/**
 * Facteur d'ouverture du cocon ∈ [0, 1] :
 * fermé avant 19:00 (`1140 s`), ouvert et modulé par la chaleur jusqu'au périastre (`1215 s`),
 * puis refermé volontairement entre `1280 s` et `1290 s` malgré l'éclairement encore élevé.
 */
export function ouvertureCocon(rails: Rails, t: number): number {
  const { ouverture_s, fermeture_s } = GRAINE_SPEC;
  if (t <= ouverture_s || t >= fermeture_s) return 0;
  const montee = lisse((t - ouverture_s) / 15);
  const fermeture = 1 - lisse((t - (fermeture_s - 10)) / 10);
  const e = eclairementGraine(rails, t);
  const eOuv = eclairementGraine(rails, ouverture_s);
  const eMax = Math.max(eOuv + 0.5, eclairementGraine(rails, 0.5 * (ouverture_s + fermeture_s)));
  const partChaleur = 0.78 + 0.22 * clamp01((e - eOuv) / (eMax - eOuv));
  return clamp01(montee * fermeture * partChaleur);
}

/** Largeur (m) du passage au Seuil : `< 1 m` fermé, `6 à 8 m` ouvert. */
export function largeurPassageSeuil(rails: Rails, t: number): number {
  const k = ouvertureCocon(rails, t);
  return (
    GRAINE_SPEC.passageFerme_m + k * (GRAINE_SPEC.passageOuvert_m - GRAINE_SPEC.passageFerme_m)
  );
}

/** Pose déterministe des 60 anneaux de fil composant le cocon. */
export function anneauxCocon(rails: Rails, t: number): AnneauCocon[] {
  const k = ouvertureCocon(rails, t);
  const out: AnneauCocon[] = [];
  for (let i = 0; i < GRAINE_SPEC.nbAnneaux; i++) {
    const f = (i + 0.5) / GRAINE_SPEC.nbAnneaux;
    out.push({
      index: i,
      rayon_m: GRAINE_SPEC.rayonParoiInterne_m + (f - 0.5) * 6 + k * 5,
      ecart_m: k * (0.6 + 1.4 * Math.sin(f * Math.PI)),
      inclinaison_rad: Math.acos(1 - 2 * f),
      azimut_rad: (i * ANGLE_OR) % (2 * Math.PI),
    });
  }
  return out;
}

/**
 * Pesanteur interne de la Graine : dirigée vers la paroi interne (`normalize(p)`),
 * nulle au centre et bornée à `GRAINE_SPEC.graviteInterne_ms2` (= 2 m/s²).
 */
export function graviteInterneGraine(p: Vec3): Vec3 {
  const r = length(p);
  if (r < 1e-6) return v3();
  const k = clamp01(r / GRAINE_SPEC.rayonParoiInterne_m);
  return scale(p, (GRAINE_SPEC.graviteInterne_ms2 * k) / r);
}

/**
 * Projette une position monde issue de `Rails` dans le cadre du Métier (`rayonMetier_m = 20 m`),
 * en conservant l'azimut et l'ordre radial.
 */
export function projeterSurMetier(posMonde: Vec3, rayonMaxSysteme_m = 46000): Vec3 {
  const r = Math.hypot(posMonde.x, posMonde.z);
  if (r < 1e-6) return v3(0, 0, 0);
  const u = clamp01(r / Math.max(1, rayonMaxSysteme_m));
  const rm = u * GRAINE_SPEC.rayonMetier_m;
  return {
    x: (posMonde.x / r) * rm,
    y: (posMonde.y / Math.max(1, rayonMaxSysteme_m)) * GRAINE_SPEC.rayonMetier_m,
    z: (posMonde.z / r) * rm,
  };
}

/**
 * Précalcule le tampon de tissage du Métier : un `Float32Array` de triplets `(x, y, z)` par astre,
 * où `x, z` suivent exactement `Rails.position(id, t)` projeté et `y` progresse à `0,01 m/s`
 * (13,2 m sur la boucle de 22 min).
 */
export function tamponMetier(
  rails: Rails,
  pas_s = 1,
  rayonMaxSysteme_m = 46000,
): Map<string, Float32Array> {
  const step = Math.max(0.5, pas_s);
  const n = Math.floor(rails.duree / step) + 1;
  const out = new Map<string, Float32Array>();
  for (const id of rails.ids) {
    const buf = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const t = Math.min(rails.duree, i * step);
      const p = projeterSurMetier(rails.position(id, t), rayonMaxSysteme_m);
      buf[i * 3] = p.x;
      buf[i * 3 + 1] = t * GRAINE_SPEC.avanceTissu_ms;
      buf[i * 3 + 2] = p.z;
    }
    out.set(id, buf);
  }
  return out;
}
