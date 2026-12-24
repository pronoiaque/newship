import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { DIAPASON } from '../config/valeurs';
import { rayonCoeur } from '../monde/mondes/cavite';
import type { Croute } from '../monde/mondes/croute';
import type { Vec3 } from '../physics/vec3';
import { dessinerBreche } from './breche';
import { VueObjetsCavite } from './objetsCavite';
import { dessinerPrisonnier } from './prisonnier';

/** Le Cœur résonant (EVO-08) : sphère de quartz à cannelures, et le halo qui éclaire la cavité. */
export class VueCoeur {
  private readonly coeur: Mesh;
  private readonly halo: Mesh;
  private readonly lueur: StandardMaterial;
  private readonly objets: VueObjetsCavite | null;

  constructor(
    scene: Scene,
    private readonly croute: Croute,
    parent: TransformNode,
  ) {
    this.coeur = new Mesh('balises-coeur', scene);
    spherePlissee().applyToMesh(this.coeur);
    const m = new StandardMaterial('mat-coeur', scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.White();
    m.specularColor = Color3.Black();
    this.coeur.material = m;
    this.halo = CreatePlane('balises-coeur-halo', { size: DIAPASON.coeur_m * 11 }, scene);
    const tex = new DynamicTexture('tex-coeur', { width: 128, height: 128 }, scene, false);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,244,222,0.75)');
    g.addColorStop(0.35, 'rgba(206,214,255,0.22)');
    g.addColorStop(1, 'rgba(170,190,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    tex.update();
    tex.hasAlpha = true;
    this.lueur = new StandardMaterial('mat-coeur-halo', scene);
    this.lueur.disableLighting = true;
    this.lueur.emissiveTexture = tex;
    this.lueur.opacityTexture = tex;
    this.lueur.alphaMode = 1;
    this.lueur.backFaceCulling = false;
    this.lueur.disableDepthWrite = true;
    this.halo.material = this.lueur;
    this.halo.billboardMode = Mesh.BILLBOARDMODE_ALL;
    if (croute.breche) dessinerBreche(scene, croute.breche, parent);
    if (croute.prisonnier) dessinerPrisonnier(scene, croute.prisonnier, parent);
    this.objets = croute.objets ? new VueObjetsCavite(scene, croute.objets, parent) : null;
    for (const x of [this.coeur, this.halo]) {
      x.parent = parent;
      x.isPickable = false;
    }
  }

  mettreAJour(t: number, visible: boolean): void {
    this.coeur.setEnabled(visible);
    this.halo.setEnabled(visible);
    this.objets?.mettreAJour(visible);
    if (!visible) return;
    const e = this.croute.chant.etat(t);
    // Il bat doucement, et s'embrase pendant le Chant.
    const bat = 0.86 + 0.06 * Math.sin(t * 1.7) + (e.actif ? 0.14 : 0.1 * e.frisson);
    (this.coeur.material as StandardMaterial).emissiveColor.set(bat, bat, bat);
    this.lueur.alpha = Math.min(1, bat);
  }
}

/** Dans la cavité, l'air est clair et sans soleil : d'une paroi, on voit le Cœur et la paroi d'en face. */
export function airCavite(scene: Scene, croute: Croute, oeil: Vec3): void {
  if (!croute.dansCavite(oeil) && !croute.breche?.dans(oeil)) return;
  scene.fogDensity = DIAPASON.cavite.brume;
  scene.fogColor.set(0.46, 0.44, 0.62);
}

/** Sphère à cannelures : le rayon est celui du contact, la couleur creuse les plis. */
function spherePlissee(): VertexData {
  const [M, P] = [192, 64];
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= P; j++)
    for (let i = 0; i <= M; i++) {
      const a = (i / M) * 2 * Math.PI;
      const b = (j / P) * Math.PI;
      const d = { x: Math.sin(b) * Math.cos(a), y: Math.cos(b), z: Math.sin(b) * Math.sin(a) };
      const r = rayonCoeur(d);
      const pli = 1 - (DIAPASON.coeur_m - r) / DIAPASON.cavite.cannelure_m;
      pos.push(r * d.x, r * d.y, r * d.z);
      const k = 0.5 + 0.5 * pli;
      col.push(1.0 * k, 0.94 * k, 0.86 * k + 0.1 * (1 - k), 1);
    }
  for (let j = 0; j < P; j++)
    for (let i = 0; i < M; i++) {
      const a = j * (M + 1) + i;
      idx.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2);
    }
  const nor: number[] = [];
  VertexData.ComputeNormals(pos, idx, nor);
  const v = new VertexData();
  v.positions = pos;
  v.normals = nor;
  v.colors = col;
  v.indices = idx;
  return v;
}
