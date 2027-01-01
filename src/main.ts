import { Scene } from '@babylonjs/core/scene';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import universeJson from '../content/universe.json';
import type { Universe } from './content/schema';
import { etalerShaders } from './engine/etalerShaders';
import { garderLimiteLumieres } from './engine/limiteLumieres';
import { createEngine } from './engine/createEngine';
import { type AdaptiveScaling, scalingVoulu } from './engine/adaptiveScaling';
import { distance } from './physics/vec3';
import { DebugOverlay } from './ui/debugOverlay';
import { Jeu } from './jeu/jeu';
import { universEcole } from './jeu/ecole';
import type { Itineraire } from './monde/chemins/itineraires';
import { PreReglages } from './config/preReglages';
import { configurerChargeur } from './rendu/assets/chargeur';
import { Banc } from './outils/banc';
import './style.css';
import './ui/interface.css';

/** `?ecole` : l'apprentissage, une partie à part avec sa lune et sans sauvegarde. */
const ecole = new URLSearchParams(location.search).has('ecole');
const universe = ecole
  ? universEcole(universeJson as unknown as Universe)
  : (universeJson as unknown as Universe);

async function demarrer(): Promise<void> {
  const params = new URLSearchParams(location.search);
  const canvas = document.getElementById('scene') as HTMLCanvasElement;
  const ui = document.getElementById('ui')!;

  const { engine, rendu } = await createEngine(
    canvas,
    params.get('rendu') === 'webgl2' ? 'WebGL2' : undefined,
  );
  // Repli en cours de partie : si le périphérique WebGPU se perd à répétition, on repasse en WebGL2.
  if (rendu === 'WebGPU') {
    let pertes = 0;
    engine.onContextLostObservable.add(() => {
      if (++pertes < 3) return;
      console.warn('[moteur] pertes répétées du périphérique WebGPU : repli WebGL2');
      const url = new URL(location.href);
      url.searchParams.set('rendu', 'webgl2');
      location.replace(url);
    });
  }
  const tactile = matchMedia('(pointer: coarse)').matches;
  const preReglages = new PreReglages(stockageLocal(), tactile, params.get('preset'));
  const scaleForce = Number(params.get('scale')) || undefined;
  // ?banc=<scène> : mesure de performance (EVO-06 S0). La résolution reste celle du préréglage
  // pendant le banc (pas de mise à l'échelle adaptative), pour des mesures comparables.
  const nomBanc = params.get('banc');
  const nouveauScaling = (): AdaptiveScaling =>
    scalingVoulu(preReglages.niveau, {
      force: scaleForce,
      fixe: preReglages.resolutionFixe,
      banc: !!nomBanc,
    });
  let scaling = nouveauScaling();
  engine.setHardwareScalingLevel(scaling.level);
  const changerScaling = (): void => {
    scaling = nouveauScaling();
    engine.setHardwareScalingLevel(scaling.level);
  };
  preReglages.surChangement(changerScaling);
  preReglages.surResolution(changerScaling);
  configurerChargeur(undefined, (msg) => {
    const el = document.getElementById('erreur');
    if (el && (el.hidden || !el.textContent?.trim())) {
      el.textContent = msg;
      el.hidden = false;
    }
  });

  const shaders = etalerShaders(engine);
  garderLimiteLumieres();
  const scene = new Scene(engine);
  scene.skipPointerMovePicking = true;
  scene.autoClear = true;

  const jeu = new Jeu(scene, engine, universe, canvas, ui, preReglages);
  // ?t=secondes : démarrer plus tard dans la boucle (sondes visuelles, tests).
  const tDepart = Number(params.get('t'));
  if (tDepart > 0) jeu.horloge.t = Math.min(tDepart, universe.boucle.duree_s - 1);
  const aller = params.get('aller');
  if (aller) {
    const [corps, lat, lon, alt, aBord] = aller.split(',');
    jeu.allerA(corps!, Number(lat), Number(lon), Number(alt), aBord !== 'pied');
  }

  const debug = new DebugOverlay(ui);
  const instrumentation = new SceneInstrumentation(scene);
  scene.onBeforeRenderObservable.add(() => jeu.frame());
  const banc = nomBanc
    ? new Banc(nomBanc, { scene, engine, jeu, instrumentation, rendu, preReglages, ui })
    : null;

  let dernierOverlay = 0;
  let images = 0;
  scene.onAfterRenderObservable.add(() => {
    // « prêt » seulement après 60 images stables (le repli WebGPU -> WebGL2 a eu lieu s'il le fallait).
    if (++images === 60) debugExpose.pret = true;
    // La première image prépare tous ses shaders ; ensuite, un seul par image.
    shaders.actif = true;
    const niveau = scaling.update(engine.getDeltaTime());
    if (niveau !== engine.getHardwareScalingLevel()) engine.setHardwareScalingLevel(niveau);
    const now = performance.now();
    if (now - dernierOverlay > 250) {
      dernierOverlay = now;
      debug.update({
        rendu,
        fps: engine.getFps(),
        drawCalls: instrumentation.drawCallsCounter.current,
        scaling: engine.getHardwareScalingLevel(),
        scalingAuto: scaling.actif,
        lignes: jeu.infosDebug(),
      });
    }
  });

  window.addEventListener('resize', () => engine.resize());
  engine.runRenderLoop(() => scene.render());

  // Service worker (PWA, hors ligne) : seulement dans le build de production.
  if (import.meta.env.PROD && 'serviceWorker' in navigator && !params.has('nosw')) {
    navigator.serviceWorker
      .register('./sw.js')
      .catch((e: unknown) => console.warn('[pwa] service worker refusé :', e));
  }

  // Point d'accès pour le test de fumée (Playwright), les sondes visuelles et le débogage.
  Object.assign(debugExpose, {
    rendu,
    jeu,
    temps: () => jeu.horloge.t,
    distanceAuSoleil: (id: string) =>
      distance(
        jeu.monde.rails.position(id, jeu.horloge.t),
        jeu.monde.rails.position('veilleuse', jeu.horloge.t),
      ),
    etat: () => ({
      mode: jeu.mode,
      vol: jeu.vaisseau.vol,
      corps: jeu.mode === 'vaisseau' ? jeu.vaisseau.etat.corps : jeu.joueur.etat.corps,
      auSol: jeu.joueur.auSol,
      savoir: jeu.savoir.connus().length,
    }),
    allerA: (c: string, lat: number, lon: number, alt: number, aBord = true) =>
      jeu.allerA(c, lat, lon, alt, aBord),
    // Rejoue un itinéraire de content/itineraires.json avec le vrai scaphandre (null : arrête).
    suivreItineraire: async (id: string | null) => {
      const f = (await import('../content/itineraires.json')).default as unknown as {
        itineraires: Itineraire[];
      };
      const it = f.itineraires.find((i) => i.id === id) ?? null;
      const s = jeu.suivreItineraire(it);
      return s ? it!.longueur_m : f.itineraires.map((i) => i.id);
    },
    suivi: () => jeu.suivi(),
    preReglage: () => preReglages.niveau,
    banc: () => banc?.etat ?? null,
  });
  Object.assign(window, { __newship: debugExpose });
}

function stockageLocal(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Exposé au test de fumée ; `pret` passe à vrai après 60 images rendues. */
const debugExpose: { pret: boolean } & Record<string, unknown> = { pret: false };

demarrer().catch((err: unknown) => {
  console.error(err);
  const el = document.getElementById('erreur');
  if (el) {
    el.textContent = `Impossible de démarrer le moteur 3D : ${String(err)}`;
    el.hidden = false;
  }
});
