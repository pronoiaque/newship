/**
 * Logique pure d'Ourlet : relief plissé d'étoffe (A-27), chutes de lests et ondes de plis (A-29).
 * Conforme à `docs/mondes/ourlet.md` : trois chutes à 6:30, 12:00 et 17:30 (lâchées 15 s avant),
 * puits de 45 m × 60 m, onde de plis à 25 m/s (+5 m). Sans dépendance Babylon.
 */
import { Bruit } from '../forme/bruit';
import { dirLatLon } from '../forme/repereCorps';
import { type Vec3, dot, normalize, scale } from '../../physics/vec3';

export const OURLET_SPEC = {
  rayon_m: 400,
  rayonAnneauChute_m: 886,
  dureeChute_s: 15,
  vitesseImpact_ms: 77,
  vitesseOnde_ms: 25,
  dureeOnde_s: 50,
  amplitudeOnde_m: 5,
  largeurPuits_m: 45,
  profondeurPuits_m: 60,
} as const;

export interface ChuteOurlet {
  id: 'ou4' | 'ou2' | 'ou6';
  tLacher_s: number;
  tImpact_s: number;
  lat: number;
  lon: number;
  dir: Vec3;
}

/** Les trois chutes de l'anneau d'Ourlet (`docs/mondes/ourlet.md`, positions corrigées). */
export const CHUTES_OURLET: readonly ChuteOurlet[] = [
  { id: 'ou4', tLacher_s: 375, tImpact_s: 390, lat: 3.6, lon: -76.6, dir: dirLatLon(3.6, -76.6) },
  { id: 'ou2', tLacher_s: 705, tImpact_s: 720, lat: -5, lon: 88.2, dir: dirLatLon(-5, 88.2) },
  { id: 'ou6', tLacher_s: 1035, tImpact_s: 1050, lat: -6.9, lon: -39, dir: dirLatLon(-6.9, -39) },
];

const bruitPlis = new Bruit(1107);
const clamp = (x: number, min: number, max: number): number => Math.min(max, Math.max(min, x));

/** Distance géodésique (m) entre deux directions unitaires sur Ourlet. */
function distanceGeodesique(a: Vec3, b: Vec3): number {
  return OURLET_SPEC.rayon_m * Math.acos(clamp(dot(normalize(a), normalize(b)), -1, 1));
}

/**
 * Grands plis d'étoffe (6 à 14 m, crête ronde et creux pincé) : somme de deux trains de sinus
 * à phase déformée par `Bruit`. Toujours borné dans `[-14, +14]` m.
 */
export function hauteurPlisOurlet(dir: Vec3): number {
  const d = normalize(dir);
  const warp1 = bruitPlis.fbm(d.x * 2.2, d.y * 2.2, d.z * 2.2, 3) * 3.1;
  const warp2 = bruitPlis.fbm(d.x * 3.1 + 4.3, d.y * 3.1, d.z * 3.1 - 2.7, 2) * 2.4;
  // Pli pincé : `1 - 2 * |sin(φ)|^0.65` donne une crête large et arrondie, un creux vif.
  const pli = (phi: number): number => 1 - 2 * Math.abs(Math.sin(phi)) ** 0.65;
  const p1 = pli((d.x * 0.9 + d.z * 0.44) * 14 + warp1);
  const p2 = pli((d.z * 0.85 - d.y * 0.52) * 22 + warp2);
  return clamp(p1 * 9.5 + p2 * 4.5, -14, 14);
}

export interface EtatLest {
  phase: 'suspendu' | 'chute' | 'impacte';
  altitude_m: number;
  vitesse_ms: number;
  p: Vec3;
}

/**
 * Trajectoire radiale d'un lest détaché 15 s avant son impact :
 * atteint exactement `scale(chute.dir, OURLET_SPEC.rayon_m)` à `tImpact_s`.
 */
export function positionLest(chute: ChuteOurlet, t: number): EtatLest {
  const alt0 = OURLET_SPEC.rayonAnneauChute_m - OURLET_SPEC.rayon_m;
  if (t < chute.tLacher_s) {
    return {
      phase: 'suspendu',
      altitude_m: alt0,
      vitesse_ms: 0,
      p: scale(chute.dir, OURLET_SPEC.rayonAnneauChute_m),
    };
  }
  if (t >= chute.tImpact_s) {
    return {
      phase: 'impacte',
      altitude_m: 0,
      vitesse_ms: 0,
      p: scale(chute.dir, OURLET_SPEC.rayon_m),
    };
  }
  const u = (t - chute.tLacher_s) / OURLET_SPEC.dureeChute_s;
  // Exposant 2.38 → altitude 0 à u = 1 et vitesse finale ≈ 77 m/s (docs/mondes/ourlet.md).
  const expo = (OURLET_SPEC.vitesseImpact_ms * OURLET_SPEC.dureeChute_s) / alt0;
  const altitude_m = alt0 * (1 - u ** expo);
  const vitesse_ms = ((alt0 * expo) / OURLET_SPEC.dureeChute_s) * u ** (expo - 1);
  return {
    phase: 'chute',
    altitude_m,
    vitesse_ms,
    p: scale(chute.dir, OURLET_SPEC.rayon_m + altitude_m),
  };
}

/** Onde de plis (+5 m, 25 m/s, 50 s) déclenchée par chaque impact. */
export function ondePlisOurlet(dir: Vec3, t: number): number {
  let total = 0;
  for (const chute of CHUTES_OURLET) {
    const dt = t - chute.tImpact_s;
    if (dt < 0 || dt > OURLET_SPEC.dureeOnde_s) continue;
    const d = distanceGeodesique(dir, chute.dir);
    const dFront = OURLET_SPEC.vitesseOnde_ms * dt;
    const ecart = (d - dFront) / 18;
    const attenuation = 1 - dt / OURLET_SPEC.dureeOnde_s;
    total += OURLET_SPEC.amplitudeOnde_m * attenuation * Math.exp(-(ecart * ecart));
  }
  return total;
}

export function puitsOuvert(chute: ChuteOurlet, t: number): boolean {
  return t >= chute.tImpact_s;
}

/** Profondeur négative (0 hors puits, jusqu'à -60 m au centre d'un puits ouvert). */
export function profondeurPuits(dir: Vec3, t: number): number {
  const rayonPuits = OURLET_SPEC.largeurPuits_m * 0.5;
  let min = 0;
  for (const chute of CHUTES_OURLET) {
    if (!puitsOuvert(chute, t)) continue;
    const d = distanceGeodesique(dir, chute.dir);
    if (d >= rayonPuits) continue;
    const u = d / rayonPuits;
    const k = 1 - u * u * (3 - 2 * u);
    const prof = -OURLET_SPEC.profondeurPuits_m * k;
    if (prof < min) min = prof;
  }
  return min;
}

/** Hauteur complète d'Ourlet (plis + ondes datées + puits ouverts). */
export function hauteurOurlet(dir: Vec3, t: number): number {
  return hauteurPlisOurlet(dir) + ondePlisOurlet(dir, t) + profondeurPuits(dir, t);
}
