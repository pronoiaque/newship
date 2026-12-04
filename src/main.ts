import { Scene } from '@babylonjs/core/scene';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import universeJson from '../content/universe.json';
import type { Universe } from './content/schema';
import { createEngine } from './engine/createEngine';
import { AdaptiveScaling, scalingConfigPour } from './engine/adaptiveScaling';
import { distance } from './physics/vec3';
import { DebugOverlay } from './ui/debugOverlay';
import { Jeu } from './jeu/jeu';
import './style.css';
import './ui/interface.css';

const universe = universeJson as unknown as Universe;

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
  const mobileOuHiDpi = matchMedia('(pointer: coarse)').matches || devicePixelRatio >= 2;
  const scaleForce = Number(params.get('scale')) || undefined;
  const scaling = new AdaptiveScaling(scalingConfigPour(mobileOuHiDpi, scaleForce));
  scaling.actif = scaleForce === undefined;
  engine.setHardwareScalingLevel(scaling.level);

  const scene = new Scene(engine);
  scene.skipPointerMovePicking = true;
  scene.autoClear = true;

  const jeu = new Jeu(scene, engine, universe, canvas, ui);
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

  let dernierOverlay = 0;
  let images = 0;
  scene.onAfterRenderObservable.add(() => {
    // « prêt » seulement après 60 images stables (le repli WebGPU -> WebGL2 a eu lieu s'il le fallait).
    if (++images === 60) debugExpose.pret = true;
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
  });
  Object.assign(window, { __newship: debugExpose });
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
