import type { Vec3 } from '../../physics/vec3';

/** Direction (repère du corps) d'une latitude et d'une longitude en degrés. */
export const dirLatLon = (lat: number, lon: number): Vec3 => {
  const a = (lat * Math.PI) / 180;
  const b = (lon * Math.PI) / 180;
  return { x: Math.cos(a) * Math.cos(b), y: Math.sin(a), z: Math.cos(a) * Math.sin(b) };
};
