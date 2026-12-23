import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Material } from '@babylonjs/core/Materials/material';
import { DIEGESE } from '../config/valeurs';
import { CADRANS_NASSE, cadran } from '../modeles/nasse';
import { type Vec3, add, cross, normalize, scale, sub, v3 } from '../physics/vec3';
import { ajuster, distance } from '../ui/dessin';
import { caseEtiquette } from '../ui/etiquettes';
import { type Pose, coudre } from './diegese/support';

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
  /** Message passager, écrit au bas de l'ardoise. */
  message: string | null;
  /** Taille du texte (accessibilité). */
  echelle: number;
}

const km = (m: number): string =>
  Math.abs(m) >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m.toFixed(0)} m`;

/**
 * Cockpit diégétique (EVO-04 §6) : la console est une ardoise posée sur le pupitre de la Nasse, ses
 * instruments sont peints dans une DynamicTexture (lanterne-horloge, vitesse, altitude,
 * carburant, état du contact, cible, trajectoire prédite sur 2 minutes).
 */
export class Cockpit {
  private readonly racine: TransformNode;
  private readonly tex: DynamicTexture;
  private dernier = 0;
  private cle = '';
  private readonly voyants: StandardMaterial[] = [];

  constructor(scene: Scene, support: TransformNode, etiquettes: Material) {
    this.racine = new TransformNode('v-int-console', scene);
    this.racine.parent = support;
    // Ardoise encadrée de laiton, couchée sur le pupitre.
    const console = CreatePlane('v-int-ardoise', { width: 0.58, height: 0.222 }, scene);
    this.tex = new DynamicTexture('tex-console', { width: 1024, height: 392 }, scene, true);
    const m = new StandardMaterial('mat-console', scene);
    m.disableLighting = true;
    m.emissiveTexture = this.tex;
    m.diffuseColor = Color3.Black();
    console.material = m;
    console.parent = this.racine;
    const laiton = new StandardMaterial('mat-cadre', scene);
    laiton.diffuseColor = Color3.FromHexString('#a87c34');
    laiton.specularColor = new Color3(0.2, 0.17, 0.1);
    for (const [w, h, x, y] of [
      [0.62, 0.02, 0, 0.12],
      [0.62, 0.02, 0, -0.12],
      [0.02, 0.25, 0.3, 0],
      [0.02, 0.25, -0.3, 0],
    ] as const) {
      const b = CreateBox('v-int-cadre', { width: w, height: h, depth: 0.03 }, scene);
      b.position.set(x, y, 0.005);
      b.material = laiton;
      b.parent = this.racine;
    }
    // Voyants : une perle de verre au sommet du cadran qu'elle concerne, et sa plaque tissée.
    const plaques: Pose[] = [];
    for (const [nom, k] of [
      ['approche', 0],
      ['essence', 3],
    ] as const) {
      const [v, r] = CADRANS_NASSE[k]!;
      const { p, n } = cadran(v);
      const haut = normalize(sub(v3(0, 1), scale(n, n.y)));
      const en = (h: number, z: number): Vec3 => add(p, add(scale(haut, h), scale(n, z)));
      const mat = new StandardMaterial(`mat-voyant-${nom}`, scene);
      mat.specularColor = new Color3(0.4, 0.4, 0.4);
      this.voyants.push(mat);
      const perle = CreateSphere('v-int-voyant', { diameter: 0.036, segments: 10 }, scene);
      const socle = CreateSphere('v-int-cadre', { diameter: 0.046, segments: 8 }, scene);
      const a = en(r * 1.18 + 0.012, 0.024);
      const b = en(r * 1.18 + 0.012, 0.012);
      perle.position.set(a.x, a.y, a.z);
      perle.material = mat;
      perle.parent = support;
      socle.position.set(b.x, b.y, b.z);
      socle.material = laiton;
      socle.parent = support;
      plaques.push({
        c: caseEtiquette(nom),
        p: en(r * 1.18 + 0.05, 0.02),
        droite: cross(n, haut),
        haut,
        l: 0.112,
        h: 0.028,
      });
    }
    coudre(scene, 'etiq-voyants', plaques, support, etiquettes);
    const p = { x: 0, y: -0.245, z: 1.845 };
    this.racine.position.set(p.x, p.y, p.z);
    this.racine.rotation.x = 0.88;
    for (const mesh of this.racine.getChildMeshes()) mesh.isPickable = false;
  }

  mettreAJour(i: InfosCockpit): void {
    const now = performance.now();
    const bat = 0.55 + 0.45 * Math.sin(now * 0.012);
    [i.alerte, i.carburant < DIEGESE.essenceBasse].forEach((on, k) => {
      const m = this.voyants[k]!;
      m.diffuseColor.set(on ? 0.5 : 0.22, 0.05, 0.03);
      m.emissiveColor.set(on ? bat : 0, on ? 0.16 * bat : 0, 0);
    });
    if (now - this.dernier < 250) return;
    this.dernier = now;
    // Même lecture, même image : l'ardoise n'est pas refaite.
    const f1 = i.trajectoire.filter((_, n) => n % 20 === 0);
    const cle = [
      Math.floor(i.t),
      i.vitesse.toFixed(1),
      km(i.altitude),
      i.gravite.toFixed(1),
      Math.round(i.carburant * 100),
      Math.round(i.degats * 100),
      i.etat,
      i.assistance,
      i.message ?? `${i.cible}${i.distanceCible === null ? '' : distance(i.distanceCible)}`,
      i.alerte,
      i.echelle,
      f1.map((p) => `${distance(Math.abs(p.x))},${distance(Math.abs(p.z))}`).join(';'),
    ].join('|');
    if (cle === this.cle) return;
    this.cle = cle;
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
    const corps = Math.round(30 * Math.min(1.3, i.echelle));
    ctx.font = `${corps}px ui-monospace, monospace`;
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
    const bas =
      i.message ??
      (i.cible
        ? `▸ ${i.cible} ${i.distanceCible !== null ? distance(i.distanceCible) : ''}`
        : `◦ ${i.corps}`);
    ctx.fillStyle = i.message ? '#ffd79a' : '#c9a66b';
    ajuster(ctx, bas, (i.message ? 30 : 24) * i.echelle, 440, 40);
    ctx.fillText(bas, 250, 372);
    this.tex.update();
  }
}
