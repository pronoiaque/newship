import type { Scene } from '@babylonjs/core/scene';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import palette from '../../content/palette-claie.json';
import { Etabli } from '../modeles/objets/kit';
import { hachage } from '../monde/forme/bruit';
import { type Vec3, distance } from '../physics/vec3';
import { OUVRAGES } from '../pnj/metiers/ouvrages';
import {
  type OuvrageSuivi,
  avancementOuvrage,
  stadeOuvrage,
} from '../pnj/metiers/suivi';
import type { Repere } from '../pnj/gestes/squelette';

/** Distance au-delà de laquelle un établi/ouvrage n'est pas dessiné (préserve la fluidité de Claie). */
const OUVRAGE_VISIBLE_M = 32;

/** Construit un `VertexData` (couleurs de la palette de Claie dans les sommets) pour un stade d'ouvrage. */
export function modelerOuvrage(type: string, stade: number): VertexData {
  const def = OUVRAGES[type];
  if (!def) throw new Error(`ouvrage inconnu : ${type}`);
  const p = def.stades > 0 ? Math.max(0, Math.min(1, stade / def.stades)) : 1;
  const e = new Etabli(hachage(`${type}`));
  def.faire(e, p);
  const vd = new VertexData();
  const [positions, normals, colors, indices]: number[][] = [[], [], [], []];
  for (const [couleur, d] of e.m.parts) {
    const base = positions!.length / 3;
    const c = Color3.FromHexString(palette.couleurs[couleur]);
    for (const x of d.positions) positions!.push(x);
    for (const x of d.normales) normals!.push(x);
    for (let i = 0; i < d.positions.length / 3; i++) colors!.push(c.r, c.g, c.b, 1);
    for (const x of d.indices) indices!.push(base + x);
  }
  Object.assign(vd, { positions, normals, colors, indices });
  return vd;
}

/** Cache partagé des `VertexData` d'ouvrages : un seul calcul par couple `(type, stade)`. */
export class CacheOuvrages {
  private readonly cache = new Map<string, VertexData>();

  obtenir(type: string, stade: number): VertexData {
    const cle = `${type}#${stade}`;
    let vd = this.cache.get(cle);
    if (!vd) this.cache.set(cle, (vd = modelerOuvrage(type, stade)));
    return vd;
  }
}

/**
 * Affiche les établis et ouvrages posés des métiers de Claie (EVO-18b).
 * Un seul matériau partagé (`gestes-objets`), aucune ombre portée, maillages créés à la volée
 * seulement lorsqu'un poste entre dans les 65 m, et géométrie mise à jour uniquement au changement
 * de stade (quelques fois sur toute la boucle de 22 minutes).
 */
export class VueOuvrages {
  private readonly poses: OuvrageSuivi[];
  private readonly enMain = new Map<string, OuvrageSuivi>();
  private readonly meshes: (Mesh | null)[];
  private readonly stades: number[];
  readonly cache = new CacheOuvrages();

  constructor(
    private readonly scene: Scene,
    private readonly materiau: StandardMaterial,
    ouvrages: readonly OuvrageSuivi[],
  ) {
    this.poses = ouvrages.filter((o) => !o.enMain && o.place);
    this.meshes = this.poses.map(() => null);
    this.stades = this.poses.map(() => -1);
    for (const o of ouvrages) if (o.enMain && o.objetId) this.enMain.set(o.objetId, o);
  }

  /**
   * Si l'objet tenu `objetId` est un ouvrage évolutif (ex. `ebauche-place`), retourne son
   * `VertexData` et son stade actuel, sinon `null`.
   */
  stadeObjetEnMain(
    objetId: string,
    heure: (habitant: string) => number,
    dernierStade: number,
  ): { stade: number; vd: VertexData } | null {
    const o = this.enMain.get(objetId);
    if (!o) return null;
    const s = stadeOuvrage(o.type, avancementOuvrage(o, heure));
    if (s === dernierStade) return null;
    return { stade: s, vd: this.cache.obtenir(o.type, s) };
  }

  mettreAJour(
    camera: { corps: string; p: Vec3 },
    racine: TransformNode | null,
    heure: (habitant: string) => number,
  ): void {
    const osier = !!racine && camera.corps === 'osier';
    for (let i = 0; i < this.poses.length; i++) {
      const o = this.poses[i]!;
      const place = o.place!;
      const visible = osier && distance(place.p, camera.p) <= OUVRAGE_VISIBLE_M;
      let m = this.meshes[i];
      if (!visible) {
        if (m) m.setEnabled(false);
        continue;
      }
      if (!m) {
        m = new Mesh(o.id, this.scene);
        m.material = this.materiau;
        m.isPickable = false;
        m.rotationQuaternion = Quaternion.Identity();
        this.meshes[i] = m;
        placer(m, racine, place, o.echelle);
      }
      const s = stadeOuvrage(o.type, avancementOuvrage(o, heure));
      if (s !== this.stades[i]) {
        this.cache.obtenir(o.type, s).applyToMesh(m);
        this.stades[i] = s;
      }
      if (!m.isEnabled(false)) {
        placer(m, racine, place, o.echelle);
        m.setEnabled(true);
      }
    }
  }

  dispose(): void {
    for (const m of this.meshes) m?.dispose();
  }
}

function placer(m: Mesh, parent: TransformNode, r: Repere, echelle: number): void {
  m.parent = parent;
  m.position.set(r.p.x, r.p.y, r.p.z);
  m.rotationQuaternion!.set(r.q.x, r.q.y, r.q.z, r.q.w);
  m.scaling.setAll(echelle);
}
