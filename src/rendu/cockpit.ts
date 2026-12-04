import type { Scene } from '@babylonjs/core/scene';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';

export interface InfosCockpit {
  vitesse: number;
  altitude: number;
  carburant: number;
  degats: number;
  etat: string;
  assistance: boolean;
  corps: string;
  cible: string | null;
  distanceCible: number | null;
  t: number;
  duree: number;
  gravite: number;
  /** Points de la trajectoire prédite (repère local du vaisseau, plan horizontal, en m). */
  trajectoire: { x: number; z: number }[];
  /** Avertissement d'approche rapide. */
  alerte: boolean;
}

const km = (m: number): string =>
  Math.abs(m) >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m.toFixed(0)} m`;

/**
 * Cockpit diégétique (EVO-04 §6) : la console est un objet 3D attaché à la caméra, ses
 * instruments sont peints dans une DynamicTexture (lanterne-horloge, vitesse, altitude,
 * carburant, état du contact, cible, trajectoire prédite sur 2 minutes).
 */
export class Cockpit {
  private readonly racine: TransformNode;
  private readonly tex: DynamicTexture;
  private dernier = 0;

  constructor(scene: Scene, camera: Camera) {
    this.racine = new TransformNode('cockpit', scene);
    this.racine.parent = camera;
    const console = CreatePlane('console', { width: 1.1, height: 0.42 }, scene);
    console.position.set(0, -0.42, 0.75);
    console.rotation.x = 0.55;
    this.tex = new DynamicTexture('tex-console', { width: 1024, height: 392 }, scene, true);
    const m = new StandardMaterial('mat-console', scene);
    m.disableLighting = true;
    m.emissiveTexture = this.tex;
    m.diffuseColor = Color3.Black();
    console.material = m;
    console.parent = this.racine;
    // Montants de la verrière et rebord (bois et laiton).
    const bois = new StandardMaterial('mat-montant', scene);
    bois.diffuseColor = Color3.FromHexString('#3a2a1c');
    bois.emissiveColor = Color3.FromHexString('#1a120b');
    bois.specularColor = Color3.Black();
    for (const x of [-1, 1]) {
      const mt = CreateBox('montant', { width: 0.05, height: 1.6, depth: 0.05 }, scene);
      mt.position.set(x * 0.95, 0.15, 0.9);
      mt.rotation.z = x * 0.35;
      mt.material = bois;
      mt.parent = this.racine;
    }
    const rebord = CreateBox('rebord', { width: 2.2, height: 0.08, depth: 0.3 }, scene);
    rebord.position.set(0, -0.62, 0.85);
    rebord.material = bois;
    rebord.parent = this.racine;
    for (const mesh of this.racine.getChildMeshes()) {
      mesh.isPickable = false;
      mesh.renderingGroupId = 1;
    }
  }

  setEnabled(on: boolean): void {
    this.racine.setEnabled(on);
  }

  mettreAJour(i: InfosCockpit): void {
    const now = performance.now();
    if (now - this.dernier < 100) return;
    this.dernier = now;
    const ctx = this.tex.getContext() as CanvasRenderingContext2D;
    const W = 1024;
    const H = 392;
    ctx.fillStyle = '#1b130c';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, W - 12, H - 12);

    // Lanterne-horloge : la part consumée de la boucle.
    const cx = 120;
    const cy = 196;
    const R = 92;
    const f = i.t / i.duree;
    ctx.fillStyle = '#0b0805';
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = f > 0.909 ? '#ff6a3c' : '#ffb76b';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R - 8, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6e7c8';
    ctx.font = 'bold 34px ui-monospace, monospace';
    ctx.textAlign = 'center';
    const mm = Math.floor(i.t / 60);
    const ss = Math.floor(i.t % 60);
    ctx.fillText(`${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`, cx, cy + 12);

    // Instruments.
    ctx.textAlign = 'left';
    ctx.font = '30px ui-monospace, monospace';
    const lignes: [string, string, string?][] = [
      ['VIT', `${i.vitesse.toFixed(1)} m/s`, i.alerte ? '#ff6a3c' : undefined],
      ['ALT', km(i.altitude)],
      ['GRAV', `${i.gravite.toFixed(1)} m/s²`],
      ['CARB', `${Math.round(i.carburant * 100)} %`, i.carburant < 0.15 ? '#ff6a3c' : undefined],
      ['COQUE', `${Math.round((1 - i.degats) * 100)} %`, i.degats > 0.5 ? '#ff6a3c' : undefined],
      ['ÉTAT', `${i.etat}${i.assistance ? ' · ASSIST' : ''}`],
    ];
    lignes.forEach(([k, v, c], n) => {
      ctx.fillStyle = '#c9a66b';
      ctx.fillText(k, 250, 60 + n * 52);
      ctx.fillStyle = c ?? '#f6e7c8';
      ctx.fillText(v, 360, 60 + n * 52);
    });

    // Radar de trajectoire (vue de dessus, 2 minutes).
    const rx = 860;
    const ry = 196;
    const rr = 140;
    ctx.strokeStyle = '#5b4426';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx - rr, ry);
    ctx.lineTo(rx + rr, ry);
    ctx.moveTo(rx, ry - rr);
    ctx.lineTo(rx, ry + rr);
    ctx.stroke();
    const maxD = Math.max(50, ...i.trajectoire.map((p) => Math.hypot(p.x, p.z)));
    const k = rr / maxD;
    ctx.strokeStyle = '#7fd0ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    i.trajectoire.forEach((p, n) => {
      const X = rx + p.x * k;
      const Y = ry - p.z * k;
      if (n === 0) ctx.moveTo(X, Y);
      else ctx.lineTo(X, Y);
    });
    ctx.stroke();
    ctx.fillStyle = '#c9a66b';
    ctx.font = '22px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`trajectoire 2 min · ${km(maxD)}`, rx, ry + rr + 30 > H ? H - 10 : ry + rr + 30);
    ctx.textAlign = 'left';
    ctx.fillText(
      i.cible
        ? `▸ ${i.cible} ${i.distanceCible !== null ? km(i.distanceCible) : ''}`
        : `◦ ${i.corps}`,
      250,
      372,
    );
    this.tex.update();
  }
}
