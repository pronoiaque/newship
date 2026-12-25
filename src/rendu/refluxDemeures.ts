/** Clarté des demeures de Reflux (EVO-17d) : la nuit au dehors, une lueur chaude au dedans. */
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Bati } from '../monde/batir/batis';
import type { DemeuresReflux } from '../monde/mondes/refluxDemeures';
import type { Lampe, OuvragesReflux } from '../monde/mondes/ouvragesReflux';
import { type Vec3, dot, length, normalize, sub, v3 } from '../physics/vec3';
import { LAMPES_MAX } from './materiaux/lampes';
import { NUIT, NUIT_SIN, dansLaNuit } from './reflux';

/** La lampe d'une demeure se lève quand on approche, entre ces deux distances (m). */
const [LOIN, PRES] = [34, 22];
const FORCE = 0.35;

/** Murs du dehors : la clarté des ruines. Côté nuit, l'astre leur cache l'étoile. */
export function nuancer(o: OuvragesReflux): (m: Mesh, b: Bati) => void {
  return (m, b) => {
    const mat = m.material as StandardMaterial;
    if (mat.name.startsWith('mat-bati-coque')) mat.emissiveColor.copyFrom(NUIT);
    if (dot(normalize(b.pose.p), o.versSoleil) < NUIT_SIN) dansLaNuit(m);
  };
}

/** Lampes du dedans : une par niveau de la Bibliothèque, le long du fil, et une sur la table servie. */
export function lampesDemeures(d: DemeuresReflux): Lampe[] {
  return [
    ...[2.4, 6.6, 11].map((y) => ({ p: d.biblio.versCorps(v3(0, y, 0)), force: FORCE })),
    { p: d.maison.versCorps(v3(0, 2.6, 0)), force: FORCE },
  ];
}

/** Lampes du dehors, et celles du dedans tout près : elles prennent la place des plus lointaines. */
export function choisirLampes(
  dehors: readonly Lampe[],
  dedans: readonly Lampe[],
  cam: Vec3,
): Lampe[] {
  const ecart = (l: Lampe): number => length(sub(l.p, cam));
  const pres = dedans
    .map((l) => ({ p: l.p, force: l.force * Math.min(1, (LOIN - ecart(l)) / (LOIN - PRES)) }))
    .filter((l) => l.force > 0);
  if (!pres.length) return dehors as Lampe[];
  const reste = [...dehors].sort((a, b) => ecart(a) - ecart(b));
  return [...pres, ...reste.slice(0, LAMPES_MAX - pres.length)];
}
