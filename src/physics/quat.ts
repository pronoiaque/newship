import { type Vec3, cross, dot, length, normalize, v3 } from './vec3';

/** Quaternion unitaire (x, y, z, w), indépendant de Babylon : testable sous Node. */
export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

export const qIdentite = (): Quat => ({ x: 0, y: 0, z: 0, w: 1 });

export function qAxeAngle(axe: Vec3, angle: number): Quat {
  const a = normalize(axe);
  const s = Math.sin(angle / 2);
  return { x: a.x * s, y: a.y * s, z: a.z * s, w: Math.cos(angle / 2) };
}

export function qMul(a: Quat, b: Quat): Quat {
  return {
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  };
}

export const qConj = (q: Quat): Quat => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });

export function qNorm(q: Quat): Quat {
  const l = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { x: q.x / l, y: q.y / l, z: q.z / l, w: q.w / l };
}

/** Applique la rotation q au vecteur v. */
export function qRot(q: Quat, v: Vec3): Vec3 {
  // v' = v + 2w(u×v) + 2u×(u×v)
  const u = { x: q.x, y: q.y, z: q.z };
  const t = cross(u, v);
  const t2 = { x: 2 * t.x, y: 2 * t.y, z: 2 * t.z };
  const c = cross(u, t2);
  return { x: v.x + q.w * t2.x + c.x, y: v.y + q.w * t2.y + c.y, z: v.z + q.w * t2.z + c.z };
}

/** Rotation minimale qui amène la direction a sur la direction b. */
export function qEntre(a: Vec3, b: Vec3): Quat {
  const na = normalize(a);
  const nb = normalize(b);
  const d = dot(na, nb);
  if (d > 0.999999) return qIdentite();
  if (d < -0.999999) {
    let axe = cross({ x: 1, y: 0, z: 0 }, na);
    if (length(axe) < 1e-6) axe = cross({ x: 0, y: 1, z: 0 }, na);
    return qAxeAngle(axe, Math.PI);
  }
  const c = cross(na, nb);
  return qNorm({ x: c.x, y: c.y, z: c.z, w: 1 + d });
}

/** Comme qEntre, mais limité à `maxAngle` radians (rotation progressive de la verticale). */
export function qEntreLimite(a: Vec3, b: Vec3, maxAngle: number): Quat {
  const na = normalize(a);
  const nb = normalize(b);
  const ang = Math.acos(Math.min(1, Math.max(-1, dot(na, nb))));
  if (ang <= maxAngle) return qEntre(na, nb);
  let axe = cross(na, nb);
  if (length(axe) < 1e-9) axe = cross({ x: 1, y: 0, z: 0 }, na);
  return qAxeAngle(axe, maxAngle);
}

export function qSlerp(a: Quat, b: Quat, t: number): Quat {
  let cos = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
  let bb = b;
  if (cos < 0) {
    cos = -cos;
    bb = { x: -b.x, y: -b.y, z: -b.z, w: -b.w };
  }
  if (cos > 0.9995) {
    return qNorm({
      x: a.x + (bb.x - a.x) * t,
      y: a.y + (bb.y - a.y) * t,
      z: a.z + (bb.z - a.z) * t,
      w: a.w + (bb.w - a.w) * t,
    });
  }
  const th = Math.acos(cos);
  const s = Math.sin(th);
  const ka = Math.sin((1 - t) * th) / s;
  const kb = Math.sin(t * th) / s;
  return {
    x: a.x * ka + bb.x * kb,
    y: a.y * ka + bb.y * kb,
    z: a.z * ka + bb.z * kb,
    w: a.w * ka + bb.w * kb,
  };
}

/** Axes locaux d'une orientation : droite (+X), haut (+Y), avant (+Z, convention Babylon). */
export function qAxes(q: Quat): { droite: Vec3; haut: Vec3; avant: Vec3 } {
  return { droite: qRot(q, v3(1, 0, 0)), haut: qRot(q, v3(0, 1, 0)), avant: qRot(q, v3(0, 0, 1)) };
}

/** Orientation dont l'avant regarde `avant` et dont le haut est au plus près de `haut`. */
export function qRegard(avant: Vec3, haut: Vec3): Quat {
  const f = normalize(avant);
  let r = cross(haut, f);
  if (length(r) < 1e-9) r = cross({ x: 0, y: 0, z: 1 }, f);
  r = normalize(r);
  const u = cross(f, r);
  // Matrice colonnes (r, u, f) -> quaternion
  const m00 = r.x,
    m01 = u.x,
    m02 = f.x;
  const m10 = r.y,
    m11 = u.y,
    m12 = f.y;
  const m20 = r.z,
    m21 = u.z,
    m22 = f.z;
  const tr = m00 + m11 + m22;
  let q: Quat;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    q = { w: 0.25 * s, x: (m21 - m12) / s, y: (m02 - m20) / s, z: (m10 - m01) / s };
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    q = { w: (m21 - m12) / s, x: 0.25 * s, y: (m01 + m10) / s, z: (m02 + m20) / s };
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    q = { w: (m02 - m20) / s, x: (m01 + m10) / s, y: 0.25 * s, z: (m12 + m21) / s };
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    q = { w: (m10 - m01) / s, x: (m02 + m20) / s, y: (m12 + m21) / s, z: 0.25 * s };
  }
  return qNorm(q);
}
