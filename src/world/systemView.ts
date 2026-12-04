import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { CreateLines } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { OrbitalSystem } from '../physics/orbitalSystem';
import type { FloatingOrigin } from '../engine/floatingOrigin';
import { demiGrandAxePourPeriastre, traceOrbite } from '../physics/orbits';
import type { BodyDef } from './systemDef';
import type { Vec3 } from '../physics/vec3';

/**
 * Rendu du système en M1 : formes simples, matériaux légers (StandardMaterial, aucun reflet
 * temps réel), une lumière ponctuelle à l'étoile et un ambiant très faible.
 */
export class SystemView {
  readonly meshes = new Map<string, AbstractMesh>();
  /** Ancres de rendu des parents : les lignes d'orbite y sont attachées. */
  private readonly ancres = new Map<string, TransformNode>();
  private readonly lumiere: PointLight;
  readonly etoiles: Mesh;
  private orbitesVisibles = true;
  private readonly lignes: Mesh[] = [];

  constructor(
    private readonly scene: Scene,
    private readonly system: OrbitalSystem,
  ) {
    const ambiant = new HemisphericLight('ambiant', new Vector3(0, 1, 0), scene);
    ambiant.intensity = 0.12;
    ambiant.groundColor = new Color3(0.25, 0.22, 0.3);
    this.lumiere = new PointLight('veilleuse-lumiere', Vector3.Zero(), scene);
    this.lumiere.intensity = 1.15;
    this.lumiere.diffuse = Color3.FromHexString('#ffe2c2');
    this.lumiere.specular = Color3.Black();

    for (const b of system.bodies) {
      const mesh = this.creerMesh(b.def);
      mesh.metadata = { bodyId: b.def.id };
      this.meshes.set(b.def.id, mesh);
    }
    for (const b of system.bodies) this.creerOrbite(b.def);
    this.etoiles = this.creerFondEtoile();
  }

  basculerOrbites(): boolean {
    this.orbitesVisibles = !this.orbitesVisibles;
    for (const l of this.lignes) l.setEnabled(this.orbitesVisibles);
    return this.orbitesVisibles;
  }

  /** Place tout en coordonnées de rendu (relatives à l'origine flottante). */
  update(origine: FloatingOrigin, alpha: number, camera: Vector3): void {
    for (const b of this.system.bodies) {
      const p = origine.toRender(this.system.renderPosition(b.def.id, alpha));
      const mesh = this.meshes.get(b.def.id)!;
      mesh.position.set(p.x, p.y, p.z);
      if (b.def.rotation_s)
        mesh.rotation.y = ((2 * Math.PI * this.system.time) / b.def.rotation_s) % (2 * Math.PI);
      const ancre = this.ancres.get(b.def.id);
      if (ancre) ancre.position.set(p.x, p.y, p.z);
      if (b.def.type === 'etoile') this.lumiere.position.set(p.x, p.y, p.z);
    }
    this.etoiles.position.copyFrom(camera);
  }

  private materiau(def: BodyDef): StandardMaterial {
    const m = new StandardMaterial(`mat-${def.id}`, this.scene);
    const base = Color3.FromHexString(def.palette[0] ?? '#888888');
    m.specularColor = Color3.Black();
    if (def.type === 'etoile') {
      m.disableLighting = true;
      m.emissiveColor = Color3.FromHexString(def.palette[1] ?? '#ffb07a');
    } else if (def.type === 'anomalie') {
      m.diffuseColor = Color3.Black();
      m.emissiveColor = new Color3(0.16, 0.08, 0.3);
    } else {
      m.diffuseColor = base;
      m.emissiveColor = base.scale(0.05);
    }
    m.freeze();
    return m;
  }

  private creerMesh(def: BodyDef): Mesh {
    const r = def.rayon;
    const scene = this.scene;
    let mesh: Mesh;
    switch (def.type) {
      case 'station':
        mesh =
          def.id === 'balise'
            ? CreateTorus(def.id, { diameter: r * 2, thickness: r * 0.35, tessellation: 32 }, scene)
            : CreateCylinder(
                def.id,
                { diameterTop: r * 3, diameterBottom: r * 0.4, height: r * 0.8, tessellation: 24 },
                scene,
              );
        break;
      case 'epave':
        mesh = CreateBox(def.id, { width: r * 3.2, height: r * 0.8, depth: r * 1.1 }, scene);
        break;
      case 'satellite_artificiel':
        mesh = CreateBox(def.id, { size: Math.max(r, 12) }, scene);
        break;
      default:
        mesh = CreateSphere(
          def.id,
          { diameter: r * 2, segments: r >= 400 ? 48 : r >= 100 ? 24 : 12 },
          scene,
        );
    }
    mesh.material = this.materiau(def);
    mesh.isPickable = true;
    return mesh;
  }

  private ancre(parentId: string): TransformNode {
    let a = this.ancres.get(parentId);
    if (!a) {
      a = new TransformNode(`ancre-${parentId}`, this.scene);
      this.ancres.set(parentId, a);
    }
    return a;
  }

  private creerOrbite(def: BodyDef): void {
    const o = def.orbite;
    const parentId = def.parents[0];
    if (!o || !parentId) return;
    const parent = this.system.get(parentId).def;
    let pts: Vec3[];
    if (o.type === 'kepler') {
      pts = traceOrbite(parent.loi, o.a, o.e ?? 0, o.omega_deg, o.incl_deg);
    } else if (o.type === 'kepler_periastre') {
      pts = traceOrbite(
        parent.loi,
        demiGrandAxePourPeriastre(parent.mu, o.periastre_s),
        o.e,
        o.omega_deg,
        o.incl_deg,
      );
    } else if (o.type === 'cercle') {
      pts = traceOrbite('1/r', o.r, 0, 0, o.incl_deg);
    } else {
      return;
    }
    const lignes = CreateLines(
      `orbite-${def.id}`,
      { points: pts.map((p) => new Vector3(p.x, p.y, p.z)) },
      this.scene,
    );
    const c = Color3.FromHexString(def.palette[0] ?? '#888888');
    lignes.color = Color3.Lerp(c, Color3.White(), 0.45);
    lignes.alpha = def.type === 'anomalie' ? 0.6 : 0.3;
    lignes.isPickable = false;
    lignes.parent = this.ancre(parentId);
    this.lignes.push(lignes);
  }

  /** Fond étoilé : un seul mesh de points (un appel de dessin), qui suit la caméra. */
  private creerFondEtoile(): Mesh {
    const n = 2500;
    const R = 300000;
    const positions: number[] = [];
    const colors: number[] = [];
    let graine = 1234567;
    const alea = (): number => {
      graine = (graine * 16807) % 2147483647;
      return graine / 2147483647;
    };
    for (let i = 0; i < n; i++) {
      const u = alea() * 2 - 1;
      const t = alea() * 2 * Math.PI;
      const s = Math.sqrt(1 - u * u);
      positions.push(R * s * Math.cos(t), R * u, R * s * Math.sin(t));
      const k = 0.35 + 0.65 * alea() ** 3;
      const chaud = alea() < 0.3;
      colors.push(k, k * (chaud ? 0.85 : 0.95), k * (chaud ? 0.7 : 1), 1);
    }
    const mesh = new Mesh('fond-etoile', this.scene);
    const vd = new VertexData();
    vd.positions = positions;
    vd.colors = colors;
    vd.indices = Array.from({ length: n }, (_, i) => i);
    vd.applyToMesh(mesh);
    const m = new StandardMaterial('mat-etoiles', this.scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.White();
    m.pointsCloud = true;
    m.pointSize = 1;
    mesh.material = m;
    mesh.hasVertexAlpha = false;
    mesh.isPickable = false;
    mesh.infiniteDistance = false;
    mesh.alwaysSelectAsActiveMesh = true;
    return mesh;
  }
}
