import '@babylonjs/core/Culling/ray'; // nécessaire au picking (viser un corps au clic / tap)
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents';
import universeJson from '../content/universe.json';
import type { Universe } from './content/schema';
import {
  CAMERA,
  GAME_SPEED_DEFAUT,
  GAME_SPEED_PRESETS,
  ORIGINE_FLOTTANTE,
  PHYSIQUE,
} from './config/valeurs';
import { createEngine } from './engine/createEngine';
import { AdaptiveScaling, scalingConfigPour } from './engine/adaptiveScaling';
import { FloatingOrigin } from './engine/floatingOrigin';
import { OrbitalSystem } from './physics/orbitalSystem';
import { FixedStepper } from './physics/verlet';
import { distance, sub } from './physics/vec3';
import { buildBodyDefs } from './world/systemDef';
import { SystemView } from './world/systemView';
import { DebugOverlay } from './ui/debugOverlay';
import { Labels } from './ui/labels';
import './style.css';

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
  scene.clearColor = new Color4(0.008, 0.01, 0.022, 1);
  scene.skipPointerMovePicking = true;
  scene.autoClear = true;

  // --- Physique ---
  const defs = buildBodyDefs(universe.corps);
  const system = new OrbitalSystem(defs);
  const origine = new FloatingOrigin(ORIGINE_FLOTTANTE.seuil);
  const pas = new FixedStepper(1 / PHYSIQUE.hz, PHYSIQUE.pasMaxParFrame);
  let vitesseIdx: number = GAME_SPEED_DEFAUT;
  let enPause = false;
  let alpha = 0;

  // --- Caméra (orbitale autour de la cible, en attendant le vaisseau en M2) ---
  const camera = new ArcRotateCamera('camera', -Math.PI / 2, 1.15, 1000, Vector3.Zero(), scene);
  camera.minZ = CAMERA.minZ;
  camera.maxZ = CAMERA.maxZ;
  camera.fov = (CAMERA.champ_deg * Math.PI) / 180;
  camera.wheelDeltaPercentage = 0.02;
  camera.pinchDeltaPercentage = 0.004;
  camera.panningSensibility = 0;
  camera.upperRadiusLimit = CAMERA.distanceMax;
  camera.attachControl(true);

  const view = new SystemView(scene, system);
  const ordre = universe.corps.map((c) => c.id);
  const defsParId = new Map(defs.map((d) => [d.id, d]));
  let cible = universe.boucle.reveil.corps;
  let enfantsCible = new Set<string>();

  const viser = (id: string): void => {
    const d = defsParId.get(id);
    if (!d) return;
    cible = id;
    enfantsCible = new Set(defs.filter((x) => x.parents[0] === id).map((x) => x.id));
    camera.lowerRadiusLimit = d.rayon * CAMERA.distanceMinRayons;
    camera.radius = Math.max(d.rayon * CAMERA.distanceInitialeRayons, 150);
    // Côté jour : la caméra se place entre le corps et l'étoile, décalée pour voir le terminateur.
    const vers = sub(system.get('veilleuse').world, system.get(id).world);
    if (d.type !== 'etoile' && Math.hypot(vers.x, vers.z) > 0) {
      camera.alpha = Math.atan2(vers.z, vers.x) + CAMERA.decalageJour_rad;
      camera.beta = 1.15;
    }
  };
  viser(cible);

  // --- Interface ---
  const debug = new DebugOverlay(ui);
  const principaux = new Set(
    defs.filter((d) => d.parents.length === 0 || d.parents[0] === 'veilleuse').map((d) => d.id),
  );
  const labels = new Labels(ui, new Map(defs.map((d) => [d.id, d.nom])), principaux);
  const instrumentation = new SceneInstrumentation(scene);

  const suivant = (sens: 1 | -1): void => {
    const i = ordre.indexOf(cible);
    viser(ordre[(i + sens + ordre.length) % ordre.length]!);
  };
  const changerVitesse = (i: number): void => {
    vitesseIdx = Math.min(Math.max(i, 0), GAME_SPEED_PRESETS.length - 1);
  };

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      suivant(e.shiftKey ? -1 : 1);
    } else if (e.key >= '1' && e.key <= '4') changerVitesse(Number(e.key) - 1);
    else if (e.key === ' ') enPause = !enPause;
    else if (e.key === 'F3') {
      e.preventDefault();
      debug.basculer();
    } else if (e.key === 'l' || e.key === 'L') labels.basculer();
    else if (e.key === 'o' || e.key === 'O') view.basculerOrbites();
  });
  document.getElementById('btn-prec')?.addEventListener('click', () => suivant(-1));
  document.getElementById('btn-suiv')?.addEventListener('click', () => suivant(1));
  document
    .getElementById('btn-vitesse')
    ?.addEventListener('click', () => changerVitesse((vitesseIdx + 1) % GAME_SPEED_PRESETS.length));

  scene.onPointerObservable.add((pi) => {
    if (pi.type !== PointerEventTypes.POINTERTAP) return;
    const id = (pi.pickInfo?.pickedMesh?.metadata as { bodyId?: string } | null)?.bodyId;
    if (id) viser(id);
  });

  // --- Boucle : physique à pas fixe, puis placement en coordonnées de rendu ---
  scene.onBeforeRenderObservable.add(() => {
    if (!enPause) {
      const r = pas.advance(engine.getDeltaTime() / 1000, GAME_SPEED_PRESETS[vitesseIdx]!.valeur);
      for (let i = 0; i < r.steps; i++) system.step(pas.h);
      alpha = r.alpha;
    }
    const cibleMonde = system.renderPosition(cible, alpha);
    origine.update(cibleMonde);
    const t = origine.toRender(cibleMonde);
    camera.target.set(t.x, t.y, t.z);
    view.update(origine, alpha, camera.position);
  });

  let dernierOverlay = 0;
  let images = 0;
  scene.onAfterRenderObservable.add(() => {
    // « prêt » seulement après 60 images stables (le repli WebGPU -> WebGL2 a eu lieu s'il le fallait).
    if (++images === 60) debugExpose.pret = true;
    const niveau = scaling.update(engine.getDeltaTime());
    if (niveau !== engine.getHardwareScalingLevel()) engine.setHardwareScalingLevel(niveau);
    labels.update(scene, camera, view.meshes, cible, enfantsCible);
    const now = performance.now();
    if (now - dernierOverlay > 250) {
      dernierOverlay = now;
      const p = GAME_SPEED_PRESETS[vitesseIdx]!;
      debug.update({
        rendu,
        fps: engine.getFps(),
        drawCalls: instrumentation.drawCallsCounter.current,
        scaling: engine.getHardwareScalingLevel(),
        scalingAuto: scaling.actif,
        vitesse: `${p.nom} ×${p.valeur}`,
        enPause,
        temps_s: system.time,
        cible: defsParId.get(cible)!.nom,
        distanceCible: Math.max(0, camera.radius - defsParId.get(cible)!.rayon),
        recentrages: origine.recentrages,
      });
      const bouton = document.getElementById('btn-vitesse');
      if (bouton) bouton.textContent = `×${p.valeur}`;
    }
  });

  window.addEventListener('resize', () => engine.resize());
  engine.runRenderLoop(() => scene.render());

  // Point d'accès pour le test de fumée (Playwright) et le débogage manuel.
  Object.assign(debugExpose, {
    rendu,
    temps: () => system.time,
    distanceAuSoleil: (id: string) => distance(system.get(id).world, system.get('veilleuse').world),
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
