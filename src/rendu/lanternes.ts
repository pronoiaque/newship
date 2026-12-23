import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Material } from '@babylonjs/core/Materials/material';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VILLAGE } from '../config/valeurs';
import type { Village, PosePrefab } from '../monde/village/village';
import { versCorps } from '../monde/village/village';
import { vec } from '../monde/village/prefabs';
import { type Vec3, length, sub } from '../physics/vec3';

/** Positions (repère du corps) de toutes les lanternes du village : ancrages `ANC_lanterne_*`. */
export function sourcesLanternes(village: Village): Vec3[] {
  const out: Vec3[] = [];
  const voir = (p: PosePrefab) => {
    for (const a of p.def.ancres)
      if (a.nom.startsWith('ANC_lanterne')) out.push(versCorps(p, vec(a.t)));
  };
  for (const p of village.poses) voir(p);
  for (const p of village.props) voir(p);
  return out;
}

/**
 * Lanternes de Claie (EVO-06 S3). Le halo vient du matériau émissif `claie_mousse` (et du bloom).
 * Pour éclairer ce qui les entoure, un petit groupe de lumières ponctuelles est réaffecté aux
 * lanternes **les plus proches de la caméra** (16 en Haut). Elles ne touchent que les maillages
 * proches du village et ne s'allument qu'à la tombée du jour : de jour, elles sont désactivées et
 * ne coûtent rien.
 */
export class Lanternes {
  readonly sources: Vec3[];
  private readonly lumieres: PointLight[] = [];
  private images = 0;
  private allumees = false;
  private readonly temoin: Mesh;

  constructor(
    scene: Scene,
    private readonly racine: TransformNode,
    village: Village,
    nombre: number,
  ) {
    this.sources = sourcesLanternes(village);
    this.temoin = new Mesh('lanternes-temoin', scene);
    this.temoin.isVisible = false;
    this.temoin.parent = racine;
    const n = Math.min(nombre, this.sources.length);
    for (let i = 0; i < n; i++) {
      const l = new PointLight(`lanterne-${i}`, Vector3.Zero(), scene);
      l.parent = racine;
      l.diffuse = Color3.FromHexString('#c8f59a');
      l.specular = Color3.Black();
      l.range = VILLAGE.lanternePortee_m;
      l.intensity = 0;
      l.includedOnlyMeshes = [this.temoin];
      l.setEnabled(false);
      this.lumieres.push(l);
    }
  }

  private groupes: { meshes: AbstractMesh[]; centre: Vec3; rayon: number }[] = [];

  /**
   * Les maillages que les lanternes éclairent (LOD0 du village), par secteur. Un shader ne peut pas
   * recevoir 16 lumières (WebGL2 : 14 blocs d'uniformes par étage) : chaque secteur ne reçoit que
   * ses `lanternesParMaillage` lanternes les plus proches parmi celles allumées.
   */
  eclairer(groupes: { meshes: AbstractMesh[]; centre: Vec3; rayon: number }[]): void {
    this.groupes = groupes;
    const mats = new Set<Material>();
    for (const g of groupes) for (const m of g.meshes) if (m.material) mats.add(m.material);
    for (const m of mats) {
      const mm = m as Material & { maxSimultaneousLights?: number };
      if (mm.maxSimultaneousLights !== undefined)
        mm.maxSimultaneousLights = Math.max(
          mm.maxSimultaneousLights,
          VILLAGE.lanternesParMaillage + 2,
        );
    }
  }

  /** Répartit les lumières allumées entre les secteurs (les plus proches de chacun). */
  private repartir(): void {
    const parLumiere = this.lumieres.map(() => [] as AbstractMesh[]);
    for (const g of this.groupes) {
      const proches = this.lumieres
        .map((l, i) => ({
          i,
          d: length(sub({ x: l.position.x, y: l.position.y, z: l.position.z }, g.centre)),
        }))
        .filter((x) => x.d < g.rayon + VILLAGE.lanternePortee_m)
        .sort((a, b) => a.d - b.d)
        .slice(0, VILLAGE.lanternesParMaillage);
      for (const { i } of proches) parLumiere[i]!.push(...g.meshes);
    }
    // Une liste vide voudrait dire « tout éclairer » : une lumière sans secteur n'éclaire que le
    // maillage témoin (invisible).
    this.lumieres.forEach((l, i) => {
      l.includedOnlyMeshes = parLumiere[i]!.length ? parLumiere[i]! : [this.temoin];
    });
  }

  /** `nuit` ∈ [0, 1] ; `cam` : caméra dans le repère du corps. */
  mettreAJour(cam: Vec3, nuit: number, actif: boolean): void {
    const allumer = actif && nuit > 0.02 && this.lumieres.length > 0;
    if (allumer !== this.allumees) {
      for (const l of this.lumieres) l.setEnabled(allumer);
      this.allumees = allumer;
      this.images = 0;
    }
    if (!allumer) return;
    for (const l of this.lumieres) l.intensity = VILLAGE.lanterneIntensite * nuit;
    if (this.images++ % VILLAGE.lanternesMaj_images !== 0) return;
    const tri = this.sources
      .map((p, i) => ({ i, d: length(sub(p, cam)) }))
      .sort((a, b) => a.d - b.d);
    this.lumieres.forEach((l, k) => {
      const p = this.sources[tri[k]!.i]!;
      l.position.set(p.x, p.y, p.z);
    });
    this.repartir();
  }

  get nombre(): number {
    return this.lumieres.length;
  }

  dispose(): void {
    for (const l of this.lumieres) l.dispose();
    this.temoin.dispose();
  }
}
