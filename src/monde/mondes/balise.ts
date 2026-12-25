/**
 * La Balise (EVO-16) : une tour creuse, ouverte aux deux bouts, passée dans un anneau. Tout le bâtiment
 * pivote lentement ; à 20:30 seulement, la Graine est dans l'axe de la tour, et l'autre bout émet vers les
 * étoiles. Champ de distance, axe et heure : la même donnée pour le dessin, le contact et les rails.
 */
import { BALISE } from '../../config/valeurs';
import { type Quat, qAxeAngle, qMul, qRegard } from '../../physics/quat';
import { type Vec3, normalize, scale, v3 } from '../../physics/vec3';
import { sdCapsule, sdCylindre, sdTore } from '../forme/sdf';

const B = BALISE;
const UP = v3(0, 1, 0);
const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/**
 * Rotation du bâtiment : +Z, côté Graine, −Z, côté étoiles. Les rails placent la Balise sur la droite
 * qui joint l'étoile à la Graine à l'heure dite : l'axe visé passe donc par l'étoile.
 */
export function rotationBalise(place: Vec3, t: number, alignement_s: number): Quat {
  const reste = (B.ecart_deg * Math.PI * (1 - lisse(t / alignement_s))) / 180;
  return qMul(qAxeAngle(UP, reste), qRegard(normalize(scale(place, -1)), UP));
}

/** Champ de distance, dans le repère du bâtiment. */
export function champBalise(R: number): (p: Vec3) => number {
  const bras = [0, 1, 2].map((i) => {
    const a = Math.PI / 2 + (i / 3) * 2 * Math.PI;
    const q = (k: number): Vec3 => v3(Math.cos(a) * k * R, Math.sin(a) * k * R, 0);
    return [q((B.tour + B.creux) / 2), q(B.anneau)] as const;
  });
  return (p) => {
    // Les primitives sont d'axe Y ; la tour est d'axe Z.
    const q = { x: p.x, y: p.z, z: p.y };
    const tour = Math.max(
      sdCylindre(q, B.tour * R, B.demi * R),
      B.creux * R - Math.hypot(p.x, p.y),
    );
    let s = Math.min(tour, sdTore(q, B.anneau * R, B.section * R));
    for (const [a, b] of bras) s = Math.min(s, sdCapsule(p, a, b, 0.035 * R));
    return s;
  };
}

/** Lieux sans position dans l'univers : le long de la tour, du creux à la bouche, puis sur l'anneau. */
export function ancresBalise(R: number): Map<string, Vec3> {
  return new Map([
    ['ba2', v3(0, -B.creux * R, -0.45 * R)],
    ['ba3', v3(0, -B.creux * R, 0.15 * R)],
    ['ba4', v3(0, ((B.tour + B.creux) / 2) * R, -B.demi * R)],
    ['ba5', v3(0, B.anneau * R, -B.section * R)],
  ]);
}

export class Emetteur {
  constructor(
    readonly R: number,
    readonly alignement_s: number,
  ) {}

  /** La bouche rougeoie dans la minute qui précède, de 0 à 1. */
  annonce(t: number): number {
    return lisse((t - this.alignement_s + B.annonce_s) / B.annonce_s);
  }

  /** Le faisceau : rien avant 20:30, puis tout, jusqu'à la fin. */
  emission(t: number): number {
    return lisse((t - this.alignement_s) / B.montee_s);
  }
}
