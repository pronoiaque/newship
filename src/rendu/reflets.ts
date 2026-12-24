/**
 * Sonde de reflets commune (N-1) : rend le ciel et le relief proche dans une cubemap basse
 * définition, rafraîchie à cadence espacée ou après un déplacement / changement solaire notable.
 * Coupée en préréglage `bas`. Prête à être branchée sur l'eau (N-2), la glace (N-3), le verre
 * (N-4) et le cristal (N-5).
 */
import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { ReflectionProbe } from '@babylonjs/core/Probes/reflectionProbe';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import type { PreReglages } from '../config/preReglages';
import type { NiveauPreReglage } from '../config/valeurs';
import { type Vec3, distance, dot, normalize } from '../physics/vec3';

export interface ConfigReflets {
  actif: boolean;
  taille: number;
  cadenceImages: number;
  distanceMin_m: number;
  angleMin_rad: number;
}

/** Configuration de la sonde par préréglage graphique (coupée en `bas`, ≤ 128 px). */
export function configRefletsPour(niveau: NiveauPreReglage): ConfigReflets {
  switch (niveau) {
    case 'bas':
      return {
        actif: false,
        taille: 0,
        cadenceImages: 0,
        distanceMin_m: Infinity,
        angleMin_rad: Infinity,
      };
    case 'moyen':
      return {
        actif: true,
        taille: 64,
        cadenceImages: 30,
        distanceMin_m: 12,
        angleMin_rad: 0.08,
      };
    case 'haut':
      return {
        actif: true,
        taille: 128,
        cadenceImages: 15,
        distanceMin_m: 6,
        angleMin_rad: 0.05,
      };
    case 'ultra':
      return {
        actif: true,
        taille: 128,
        cadenceImages: 8,
        distanceMin_m: 4,
        angleMin_rad: 0.03,
      };
  }
}

/**
 * Décide quand rafraîchir la sonde (logique pure sans Babylon, testable sous Node).
 * Évite tout re-rendu continu : attend au moins `cadenceImages`, puis vérifie le déplacement,
 * la rotation du soleil ou le plafond de secours (`4 × cadenceImages`).
 */
export class CadenceReflets {
  private images = 0;
  private dernierePos: Vec3 | null = null;
  private dernierSoleil: Vec3 | null = null;

  doitRafraichir(cfg: ConfigReflets, pos: Vec3, soleil: Vec3, force = false): boolean {
    if (!cfg.actif) return false;
    const dirSoleil = normalize(soleil);
    if (force || !this.dernierePos || !this.dernierSoleil) {
      this.memoriser(pos, dirSoleil);
      return true;
    }
    this.images++;
    if (this.images < cfg.cadenceImages) return false;
    const deplace = distance(pos, this.dernierePos) >= cfg.distanceMin_m;
    const c = Math.min(1, Math.max(-1, dot(dirSoleil, this.dernierSoleil)));
    const tourne = Math.acos(c) >= cfg.angleMin_rad;
    const plafond = this.images >= cfg.cadenceImages * 4;
    if (!deplace && !tourne && !plafond) return false;
    this.memoriser(pos, dirSoleil);
    return true;
  }

  reinitialiser(): void {
    this.images = 0;
    this.dernierePos = null;
    this.dernierSoleil = null;
  }

  private memoriser(pos: Vec3, soleil: Vec3): void {
    this.dernierePos = { x: pos.x, y: pos.y, z: pos.z };
    this.dernierSoleil = { x: soleil.x, y: soleil.y, z: soleil.z };
    this.images = 0;
  }
}

/** Sonde cubique Babylon.js pilotée par `PreReglages` et `CadenceReflets`. */
export class SondeReflets {
  private probe: ReflectionProbe | null = null;
  private cfg: ConfigReflets;
  private readonly cadence = new CadenceReflets();
  private sources: AbstractMesh[] = [];

  constructor(
    private readonly scene: Scene,
    preReglages: PreReglages,
    private readonly nom = 'sonde-reflets',
  ) {
    this.cfg = configRefletsPour(preReglages.niveau);
    this.reconstruire();
    preReglages.surChangement((n) => {
      this.cfg = configRefletsPour(n);
      this.reconstruire();
    });
  }

  get texture(): RenderTargetTexture | null {
    return this.probe?.cubeTexture ?? null;
  }

  get actif(): boolean {
    return this.cfg.actif && this.probe !== null;
  }

  get config(): ConfigReflets {
    return this.cfg;
  }

  definirSources(maillages: readonly AbstractMesh[]): void {
    this.sources = maillages.filter((m) => !m.isDisposed() && !m.name.startsWith('COL_'));
    this.appliquerSources();
  }

  mettreAJour(position: Vec3, soleil: Vec3, force = false): boolean {
    if (!this.probe || !this.cfg.actif) return false;
    if (!this.cadence.doitRafraichir(this.cfg, position, soleil, force)) return false;
    this.probe.position.set(position.x, position.y, position.z);
    this.probe.cubeTexture.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    return true;
  }

  dispose(): void {
    this.probe?.dispose();
    this.probe = null;
    this.sources = [];
  }

  private reconstruire(): void {
    this.probe?.dispose();
    this.probe = null;
    this.cadence.reinitialiser();
    if (!this.cfg.actif) return;
    const probe = new ReflectionProbe(this.nom, this.cfg.taille, this.scene, false, true);
    probe.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    this.probe = probe;
    this.appliquerSources();
  }

  private appliquerSources(): void {
    if (!this.probe?.renderList) return;
    this.probe.renderList.length = 0;
    for (const m of this.sources) {
      if (!m.isDisposed()) this.probe.renderList.push(m);
    }
  }
}
