import catalogueJson from '../../../content/prefabs-claie.json';
import { type Vec3, add, scale } from '../../physics/vec3';
import { type Quat, qRot } from '../../physics/quat';

/**
 * Catalogue des prefabs du village (EVO-06 S2). Il est **extrait des glb** par
 * `tools/village/extraire-prefabs.ts` (primitives `COL_*`, ancrages `ANC_*`, boîte englobante,
 * points de sol du LOD0) et vérifié à jour en CI : le jeu le lit sans attendre le chargement des
 * glb, et la physique est prête dès le réveil.
 *
 * Repère : celui de Babylon après conversion glTF (z inversé), en mètres, y vers le haut.
 */
export type FormeCol = 'box' | 'cyl' | 'capsule' | 'sphere';

export interface PrimitiveCol {
  nom: string;
  forme: FormeCol;
  /** Centre (box, sphere) ou centre de la base (cyl, capsule). */
  t: [number, number, number];
  q: [number, number, number, number];
  /** box : demi-dimensions ; cyl/capsule : [rayon, hauteur, 0] ; sphere : [rayon, 0, 0]. */
  dims: [number, number, number];
}

export interface Ancre {
  nom: string;
  t: [number, number, number];
  q: [number, number, number, number];
}

export interface PrefabDef {
  id: string;
  chemin: string;
  categorie: string;
  cols: PrimitiveCol[];
  ancres: Ancre[];
  aabb: { min: [number, number, number]; max: [number, number, number] };
  /** Matériaux (un draw call par matériau et par niveau de détail affiché). */
  materiaux: number;
  /** Noms des matériaux : le rendu fusionne par nom (un draw call par nom et par secteur). */
  nomsMateriaux: string[];
  /** Points des faces horizontales du LOD0 (planchers), pour le test collision ⇄ visuel. */
  sols: [number, number, number][];
  /** Métadonnées d'imposteur (saules), si le glb en porte. */
  imposteur?: { fichier: string; cadre_m: [number, number]; centre_y_m: number } | undefined;
  /** Props (S3) : famille d'objets (artisanat, recuperation, quotidien, nature). */
  famille?: string | undefined;
  /** Couleurs de sommet (COLOR_0, sRGB) du LOD0 : vérifiées contre la palette de Claie. */
  couleurs?: string[] | undefined;
}

export interface Catalogue {
  version: number;
  prefabs: PrefabDef[];
}

const CATALOGUE = catalogueJson as unknown as Catalogue;
const parId = new Map(CATALOGUE.prefabs.map((p) => [p.id, p]));

export function catalogue(): Catalogue {
  return CATALOGUE;
}

export function prefab(id: string): PrefabDef {
  const p = parId.get(id);
  if (!p) throw new Error(`prefab inconnu : ${id}`);
  return p;
}

export const vec = (t: readonly [number, number, number]): Vec3 => ({ x: t[0], y: t[1], z: t[2] });
export const quat = (q: readonly [number, number, number, number]): Quat => ({
  x: q[0],
  y: q[1],
  z: q[2],
  w: q[3],
});

/** Pieds d'un prefab : bases des cylindres posées à y ≈ 0 (pilotis, poteaux, troncs). */
export function pieds(p: PrefabDef): Vec3[] {
  return p.cols
    .filter((c) => (c.forme === 'cyl' || c.forme === 'capsule') && Math.abs(c.t[1]) < 0.05)
    .map((c) => vec(c.t));
}

/** Point d'une primitive dans le repère du prefab (utile aux tests). */
export function versPrefab(
  c: { t: [number, number, number]; q: [number, number, number, number] },
  local: Vec3,
): Vec3 {
  return add(vec(c.t), qRot(quat(c.q), local));
}

export const centreBoite = (a: PrefabDef): Vec3 =>
  scale(add(vec(a.aabb.min), vec(a.aabb.max)), 0.5);
