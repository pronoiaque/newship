import type { Scene } from '@babylonjs/core/scene';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { BANC } from '../config/valeurs';
import type { PreReglages } from '../config/preReglages';
import type { Jeu } from '../jeu/jeu';
import { add, cross, normalize, scale } from '../physics/vec3';
import { qAxeAngle, qEntre, qRot } from '../physics/quat';
import { chargerAsset } from '../rendu/assets/chargeur';
import {
  type FamilleDrawCall,
  type StatsFamille,
  agregerFamilles,
  classerMaillage,
  formaterFamilles,
} from './famillesDrawCalls';
import { moyenneMax, type StatsFrames, statsFrames } from './statistiques';

export interface ContexteBanc {
  scene: Scene;
  engine: AbstractEngine;
  jeu: Jeu;
  instrumentation: SceneInstrumentation;
  rendu: string;
  preReglages: PreReglages;
  ui: HTMLElement;
}

export interface ResultatSegment extends StatsFrames {
  nom: string;
  drawCallsMoyen: number;
  drawCallsMax: number;
  trianglesMoyen: number;
  trianglesMax: number;
  drawCallsParFamille?: Record<string, StatsFamille>;
  maillagesNonClasses?: string[];
}

export interface ResultatBanc {
  scene: string;
  date: string;
  navigateur: string;
  rendu: string;
  gpu: string;
  /** Rendu logiciel (SwiftShader, llvmpipe, adaptateur WebGPU de repli) : mesure sans valeur. */
  logiciel: boolean;
  preReglage: string;
  resolution: string;
  scalingFinal: number;
  ipsCible: number;
  atteint: boolean;
  segments: ResultatSegment[];
}

export interface EtatBanc {
  phase: 'echauffement' | 'mesure' | 'fini' | 'erreur';
  segment?: string;
  resultat?: ResultatBanc;
  erreur?: string;
}

interface Segment {
  nom: string;
  duree_s: number;
  /** Appelé à chaque image ; u ∈ [0, 1] avance sur la durée du segment. */
  animer?: (dt: number, u: number) => void;
}

/** Scènes de banc reconnues par `?banc=`. */
export const SCENES_BANC = ['claie', 'foule', 'temoin', 'orbite', 'lisiere'] as const;

/**
 * Banc de performance (EVO-06 S0) : trajet de caméra fixe et reproductible, mesure des temps de
 * frame (moyenne, p50, p95, p99), des draw calls et des triangles actifs. Le résultat s'affiche
 * dans un panneau copiable (pour le S25 Ultra) et s'expose à `window.__newship.banc()`
 * (pour `tools/banc/lancer.ts` sur pcob).
 */
export class Banc {
  etat: EtatBanc = { phase: 'echauffement' };
  private segments: Segment[];
  private index = -1;
  private ecoule = 0;
  private durees: number[] = [];
  private drawCalls: number[] = [];
  private triangles: number[] = [];
  private familles: Partial<Record<FamilleDrawCall, number>>[] = [];
  private inconnus = new Set<string>();
  private readonly resultats: ResultatSegment[] = [];

  constructor(
    readonly nom: string,
    private readonly ctx: ContexteBanc,
  ) {
    this.segments = this.definirSegments(nom);
    if (nom === 'orbite') {
      const j = ctx.jeu.joueur;
      const p = normalize(j.etat.p);
      ctx.jeu.allerA(
        'osier',
        (Math.asin(p.y) * 180) / Math.PI,
        (Math.atan2(p.x, p.z) * 180) / Math.PI,
        2500,
        true,
      );
    }
    if (nom === 'temoin') void this.poserTemoins();
    ctx.scene.onAfterRenderObservable.add(() => this.tick());
  }

  /** Un tour d'horizon, le regard à `site` radians ; le joueur est relu (il change de monde). */
  private tourner(site: number): (dt: number) => void {
    return (dt) => {
      const j = this.ctx.jeu.joueur;
      j.site = site;
      j.cap = normalize(qRot(qAxeAngle(j.haut, (2 * Math.PI * dt) / BANC.tourHorizon_s), j.cap));
    };
  }

  private definirSegments(nom: string): Segment[] {
    const tour = (site: number) => this.tourner(site);
    switch (nom) {
      case 'foule':
        // Le village au complet, deux minutes après le réveil : tout le monde est dehors.
        this.ctx.jeu.horloge.t = 125;
        return [
          { nom: 'foule-tour', duree_s: BANC.tourHorizon_s, animer: tour(0) },
          { nom: 'foule-sol', duree_s: BANC.tourHorizon_s, animer: tour(-0.15) },
        ];
      case 'claie':
      case 'temoin':
        return [
          { nom: 'tour-horizon', duree_s: BANC.tourHorizon_s, animer: tour(0) },
          { nom: 'tour-ciel', duree_s: BANC.tourHorizon_s, animer: tour(0.6) },
        ];
      case 'lisiere':
        // L'aube sur la Cité givrée : fonte, ombres des tours, givre à l'horizon.
        this.ctx.jeu.horloge.t = 640;
        this.ctx.jeu.allerA('lisiere', 13.8, -119.5, 0.2, false);
        return [
          { nom: 'cite-tour', duree_s: BANC.tourHorizon_s, animer: this.tourner(0.1) },
          { nom: 'cite-sol', duree_s: BANC.tourHorizon_s, animer: this.tourner(-0.2) },
        ];
      case 'orbite':
        return [{ nom: 'orbite-2500m', duree_s: BANC.segment_s }];
      default:
        this.etat = {
          phase: 'erreur',
          erreur: `scène de banc inconnue : « ${nom} » (connues : ${SCENES_BANC.join(', ')})`,
        };
        return [];
    }
  }

  /** 25 caisses témoins (asset glb + KTX2) en grille devant le joueur, posées sur la forme. */
  private async poserTemoins(): Promise<void> {
    try {
      const { jeu, scene } = this.ctx;
      const c = await chargerAsset(scene, 'temoin/temoin_caisse.glb');
      const j = jeu.joueur;
      const racine = jeu.vue.corps.get(j.etat.corps)?.racine;
      const droite = normalize(cross(j.haut, j.cap));
      for (let a = 0; a < 5; a++) {
        for (let b = 0; b < 5; b++) {
          const cible = add(j.etat.p, add(scale(j.cap, 4 + a * 2.5), scale(droite, (b - 2) * 2.5)));
          const dir = normalize(cible);
          const p = jeu.monde.formes.poser(j.etat.corps, dir, 0);
          const q = qEntre({ x: 0, y: 1, z: 0 }, dir);
          const inst = c.instantiateModelsToScene((n) => `${n}_banc_${a}_${b}`);
          for (const n of inst.rootNodes) {
            if (!(n instanceof TransformNode)) continue;
            const r = n;
            if (racine) r.parent = racine;
            r.position.set(p.x, p.y, p.z);
            r.rotationQuaternion = new Quaternion(q.x, q.y, q.z, q.w);
          }
        }
      }
    } catch (e) {
      this.etat = { phase: 'erreur', erreur: `témoin introuvable ou illisible : ${String(e)}` };
    }
  }

  private tick(): void {
    if (this.etat.phase === 'fini' || this.etat.phase === 'erreur') return;
    // Synthèse en cours (lecture asynchrone du GPU) : plus rien à mesurer, pas de segment en double.
    if (this.index >= this.segments.length) return;
    const dt = this.ctx.engine.getDeltaTime();
    this.ecoule += dt / 1000;
    if (this.index < 0) {
      if (this.ecoule >= BANC.echauffement_s) this.passerAu(0);
      return;
    }
    const seg = this.segments[this.index]!;
    seg.animer?.(dt / 1000, Math.min(1, this.ecoule / seg.duree_s));
    const dcTotal = this.ctx.instrumentation.drawCallsCounter.current;
    this.durees.push(dt);
    this.drawCalls.push(dcTotal);
    this.triangles.push(Math.round(this.ctx.scene.getActiveIndices() / 3));
    this.familles.push(this.releverFamilles(dcTotal));
    if (this.ecoule >= seg.duree_s) {
      const dc = moyenneMax(this.drawCalls);
      const tr = moyenneMax(this.triangles);
      const drawCallsParFamille = agregerFamilles(this.familles);
      const resultat: ResultatSegment = {
        nom: seg.nom,
        ...statsFrames(this.durees),
        drawCallsMoyen: dc.moyenne,
        drawCallsMax: dc.max,
        trianglesMoyen: tr.moyenne,
        trianglesMax: tr.max,
        drawCallsParFamille,
      };
      if (this.inconnus.size > 0) {
        resultat.maillagesNonClasses = [...this.inconnus].sort().slice(0, 10);
      }
      this.resultats.push(resultat);
      if (this.index + 1 < this.segments.length) this.passerAu(this.index + 1);
      else this.terminer();
    }
  }

  private passerAu(i: number): void {
    this.index = i;
    this.ecoule = 0;
    this.durees = [];
    this.drawCalls = [];
    this.triangles = [];
    this.familles = [];
    this.inconnus = new Set();
    this.etat = { phase: 'mesure', segment: this.segments[i]!.nom };
  }

  /** Estime la répartition des draw calls de la frame par famille (+ ombres et post/autres). */
  private releverFamilles(totalDrawCalls: number): Partial<Record<FamilleDrawCall, number>> {
    const parFamille: Partial<Record<FamilleDrawCall, number>> = {};
    let sommePrincipal = 0;
    const actifs = this.ctx.scene.getActiveMeshes();
    for (let i = 0; i < actifs.length; i++) {
      const m = actifs.data[i];
      if (!m || !m.isVisible || !m.isEnabled()) continue;
      if (m.hasThinInstances && (m as { thinInstanceCount?: number }).thinInstanceCount === 0) {
        continue;
      }
      const n = m.subMeshes?.length ?? 0;
      if (n <= 0) continue;
      const famille = classerMaillage(m.name, m.material?.name);
      parFamille[famille] = (parFamille[famille] ?? 0) + n;
      sommePrincipal += n;
      if (famille === 'autre' && this.inconnus.size < 32) this.inconnus.add(m.name);
    }

    let sommeOmbres = 0;
    for (const light of this.ctx.scene.lights) {
      if (!light.isEnabled()) continue;
      const gen = light.getShadowGenerator() as {
        numCascades?: number;
        getShadowMap?: () => {
          renderList?: ({
            isVisible: boolean;
            isEnabled: () => boolean;
            subMeshes?: { length: number };
          } | null)[];
          getCustomRenderList?: (
            passe: number,
            liste: unknown,
            n: number,
          ) =>
            | ({
                isVisible: boolean;
                isEnabled: () => boolean;
                subMeshes?: { length: number };
              } | null)[]
            | null
            | undefined;
        } | null;
      } | null;
      const carte = gen?.getShadowMap?.();
      if (!carte) continue;
      if (typeof gen?.numCascades === 'number' && carte.getCustomRenderList) {
        // Réutilise le cache par renderId créé par `LumiereProche` pour chaque cascade CSM.
        for (let p = 0; p < gen.numCascades; p++) {
          const liste = carte.getCustomRenderList(
            p,
            carte.renderList,
            carte.renderList?.length ?? 0,
          );
          if (!liste) continue;
          for (const m of liste) {
            if (!m || !m.isVisible || !m.isEnabled()) continue;
            sommeOmbres += m.subMeshes?.length ?? 0;
          }
        }
      } else if (carte.renderList) {
        for (const m of carte.renderList) {
          if (!m || !m.isVisible || !m.isEnabled()) continue;
          sommeOmbres += m.subMeshes?.length ?? 0;
        }
      }
    }
    if (sommeOmbres > 0) parFamille.ombres = sommeOmbres;
    const postAutres = Math.max(0, totalDrawCalls - sommePrincipal - sommeOmbres);
    if (postAutres > 0) parFamille.post_autres = postAutres;
    return parFamille;
  }

  private terminer(): void {
    this.index = this.segments.length;
    this.etat = { phase: 'mesure', segment: 'synthèse' };
    void infoGpu(this.ctx.engine, this.ctx.rendu).then(({ gpu, logiciel }) => {
      const { engine, preReglages, rendu } = this.ctx;
      const ipsCible = Math.round(1000 / preReglages.valeurs.budgetMs);
      const resultat: ResultatBanc = {
        scene: this.nom,
        date: new Date().toISOString(),
        navigateur: navigator.userAgent,
        rendu,
        gpu,
        logiciel,
        preReglage: preReglages.niveau,
        resolution: `${engine.getRenderWidth()}×${engine.getRenderHeight()}`,
        scalingFinal: engine.getHardwareScalingLevel(),
        ipsCible,
        atteint: !logiciel && this.resultats.every((s) => cibleTenue(s, ipsCible)),
        segments: this.resultats,
      };
      this.etat = { phase: 'fini', resultat };
      console.info('[banc]', JSON.stringify(resultat));
      this.afficher(resultat);
    });
  }

  private afficher(r: ResultatBanc): void {
    const el = document.createElement('div');
    el.className = 'ns-banc';
    const lignes = r.segments
      .map((s) => {
        const detail = s.drawCallsParFamille
          ? `<br/><small>${formaterFamilles(s.drawCallsParFamille, 10)}</small>`
          : '';
        return `<tr><td>${s.nom}${detail}</td><td>${s.ips}</td><td>${s.p95Ms}</td><td>${s.p99Ms}</td><td>${s.drawCallsMoyen} / ${s.drawCallsMax}</td><td>${s.trianglesMoyen.toLocaleString('fr-FR')}</td></tr>`;
      })
      .join('');
    el.innerHTML = `
      <h2>Banc « ${r.scene} » — ${r.atteint ? 'cible atteinte' : 'cible manquée'}</h2>
      <p>${r.rendu} · ${r.gpu}${r.logiciel ? ' · <strong>rendu logiciel : mesure sans valeur</strong>' : ''}<br/>préréglage ${r.preReglage} · ${r.resolution} · scaling ${r.scalingFinal} · cible ${r.ipsCible} i/s</p>
      <table><tr><th>segment</th><th>i/s</th><th>p95 ms</th><th>p99 ms</th><th>draw calls moy./max</th><th>triangles</th></tr>${lignes}</table>
      <textarea readonly rows="6"></textarea>
      <button data-act="copier">Copier le JSON</button>`;
    const zone = el.querySelector('textarea')!;
    zone.value = JSON.stringify(r, null, 2);
    el.querySelector('[data-act="copier"]')?.addEventListener('click', () => {
      void navigator.clipboard?.writeText(zone.value);
      zone.select();
    });
    this.ctx.ui.appendChild(el);
  }
}

/**
 * Cible tenue sur un segment : moyenne ≥ 95 % de la cible (la synchro verticale à 60 Hz donne
 * 59,9 i/s) et p95 ≤ 125 % du budget de frame (gigue normale d'un rendu synchronisé).
 */
export function cibleTenue(s: { ips: number; p95Ms: number }, ipsCible: number): boolean {
  return s.ips >= 0.95 * ipsCible && s.p95Ms <= 1.25 * (1000 / ipsCible);
}

const RE_LOGICIEL = /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render|microsoft basic/i;

/** Nom du GPU (WebGPU : adapter.info ; WebGL2 : renderer non masqué) et détection du rendu logiciel. */
async function infoGpu(
  engine: unknown,
  rendu: string,
): Promise<{ gpu: string; logiciel: boolean }> {
  try {
    const gpuApi = (
      navigator as unknown as { gpu?: { requestAdapter(o: object): Promise<unknown> } }
    ).gpu;
    if (rendu === 'WebGPU' && gpuApi) {
      const a = (await gpuApi.requestAdapter({ powerPreference: 'high-performance' })) as {
        info?: {
          vendor?: string;
          architecture?: string;
          device?: string;
          description?: string;
          isFallbackAdapter?: boolean;
        };
        isFallbackAdapter?: boolean;
      } | null;
      const i = a?.info;
      if (i) {
        const gpu = [i.vendor, i.architecture, i.device, i.description].filter(Boolean).join(' / ');
        const repli = Boolean(i.isFallbackAdapter ?? a?.isFallbackAdapter);
        return { gpu: gpu || 'inconnu', logiciel: repli || RE_LOGICIEL.test(gpu) };
      }
    }
  } catch {
    // adapter indisponible : on retombe sur les informations WebGL ci-dessous
  }
  const gl = (engine as { getGlInfo?: () => { vendor: string; renderer: string } }).getGlInfo?.();
  const gpu = gl ? `${gl.vendor} — ${gl.renderer}` : 'inconnu';
  return { gpu, logiciel: RE_LOGICIEL.test(gpu) };
}
