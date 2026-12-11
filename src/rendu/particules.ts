import type { Scene } from '@babylonjs/core/scene';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { VILLAGE } from '../config/valeurs';
import type { Village } from '../monde/village/village';
import { quatBase } from '../monde/village/village';
import { type Vec3, length, sub } from '../physics/vec3';

/**
 * Brises porteuses de Claie (EVO-06 S3) : des colonnes de pollen doré qui montent, visibles de
 * loin, là où le vent soulève (au moulin à brises, sur la crête de la Rampe, au-dessus des
 * jardins). Ce sont des systèmes de particules ordinaires (CPU) en repère local : chaque colonne
 * est un émetteur posé sur le sol de la combe, axe y selon la verticale du lieu.
 */
export class Brises {
  private readonly colonnes: { sys: ParticleSystem; p: Vec3 }[] = [];
  private actif = true;

  constructor(scene: Scene, racine: TransformNode, village: Village) {
    const tex = new DynamicTexture('brise-pollen', 32, scene, false);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,240,190,1)');
    g.addColorStop(0.4, 'rgba(255,214,110,0.7)');
    g.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    tex.update();
    tex.hasAlpha = true;

    const lieux: [number, number][] = [];
    const moulin = village.poses.find((p) => p.id === 'moulin_brises');
    if (moulin) lieux.push([moulin.x + 4, moulin.z - 3]);
    const rampe = village.poses.find((p) => p.id === 'rampe');
    if (rampe) lieux.push([rampe.x - 9, rampe.z - 4]);
    lieux.push([62, 48]);
    const B = VILLAGE.brises;
    lieux.forEach(([x, z], k) => {
      const b = village.repere.base(x, z);
      const q = quatBase(b.e1, b.n, b.e2);
      const p = village.pointSol(x, z, 0.2);
      const em = new Mesh(`brise-emetteur-${k}`, scene);
      em.parent = racine;
      em.position.set(p.x, p.y, p.z);
      em.rotationQuaternion = new Quaternion(q.x, q.y, q.z, q.w);
      em.isVisible = false;
      const sys = new ParticleSystem(`brise-${k}`, B.particules, scene);
      sys.particleTexture = tex;
      sys.emitter = em;
      sys.isLocal = true;
      sys.createCylinderEmitter(1.6, 0.2, 1, 0.15);
      sys.minEmitPower = B.vitesse_ms * 0.7;
      sys.maxEmitPower = B.vitesse_ms * 1.3;
      sys.direction1 = new Vector3(-0.15, 1, -0.15);
      sys.direction2 = new Vector3(0.15, 1, 0.15);
      sys.gravity = Vector3.Zero();
      const vie = B.hauteur_m / B.vitesse_ms;
      sys.minLifeTime = vie * 0.6;
      sys.maxLifeTime = vie;
      sys.emitRate = B.particules / vie;
      sys.minSize = 0.06;
      sys.maxSize = 0.16;
      sys.color1 = new Color4(1, 0.88, 0.5, 0.9);
      sys.color2 = new Color4(1, 0.78, 0.35, 0.7);
      sys.colorDead = new Color4(1, 0.8, 0.4, 0);
      sys.blendMode = ParticleSystem.BLENDMODE_ADD;
      sys.addVelocityGradient(0, 1);
      sys.addVelocityGradient(1, 0.6);
      sys.preWarmCycles = 60;
      sys.preWarmStepOffset = 5;
      sys.start();
      this.colonnes.push({ sys, p });
    });
  }

  /** Les colonnes ne tournent que près du village. */
  mettreAJour(cam: Vec3, actif: boolean): void {
    const proche =
      actif &&
      this.colonnes.some(
        (c) => length(sub(c.p, cam)) < VILLAGE.rayonCombe_m + VILLAGE.fauneVisible_m * 2,
      );
    if (proche === this.actif) return;
    this.actif = proche;
    for (const c of this.colonnes) {
      if (proche) c.sys.start();
      else c.sys.stop();
    }
  }

  get nombre(): number {
    return this.colonnes.length;
  }

  dispose(): void {
    for (const c of this.colonnes) c.sys.dispose();
  }
}
