/**
 * Reprend les captures d'écran du README, sans panneau de debug.
 *
 *   npm run dev &                 # le jeu, sur le port 5173
 *   npm run captures              # toutes les vues, dans docs/img/
 *   npm run captures -- --vues riviere,orgues --url http://localhost:5199/
 *
 * Options : --vues a,b · --url <url> · --sortie <dossier> · --webgpu · --preset <niveau>
 * Chrome s'ouvre en fenêtre visible : sans elle, Linux passe en rendu logiciel, cent fois plus lent.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Page, chromium } from '@playwright/test';
import type { Jeu } from '../../src/jeu/jeu';

interface Vue {
  /** Heure de la boucle (s). */
  t: number;
  corps?: string;
  /** Latitude, longitude (°), hauteur au-dessus du sol (m). */
  de?: [number, number, number];
  vers?: [number, number, number];
  /** Face à la Veilleuse, à cette distance de son centre (m). */
  etoile?: number;
  geste?: 'cockpit' | 'fil';
  /** Attente avant la photo (s) : un ouvrage se bâtit par étapes. */
  attente_s?: number;
  /** Touche pressée une fois en place. */
  touche?: string;
}

const VUES: Record<string, Vue> = {
  claie: { t: 100, corps: 'osier', de: [3, -105, 25], vers: [20, -95, 60] },
  reveil: { t: 100 },
  cockpit: { t: 100, corps: 'osier', de: [3, -105, 260], geste: 'cockpit' },
  carte: { t: 100, touche: 'm' },
  journal: { t: 100, touche: 'j' },
  commandes: { t: 100, touche: 'F1' },
  galets: { t: 100, corps: 'osier', de: [12.528, -101.085, 1.7], vers: [10.923, -99.689, 0.5], attente_s: 45 }, // prettier-ignore
  riviere: { t: 100, corps: 'osier', de: [18.006, -110.906, 2.8], vers: [18.8, -116, 8] },
  maison: { t: 100, corps: 'osier', de: [14.9, -87.6, 2], vers: [13.037, -86.925, 2.6], attente_s: 10 }, // prettier-ignore
  chambre: { t: 100, corps: 'osier', de: [13.38, -86.89, 1.65], vers: [12.9, -87.2, 1.35], attente_s: 8 }, // prettier-ignore
  osier: { t: 100, corps: 'osier', de: [3, -105, 1150], vers: [3, -97, 60] },
  veilleuse: { t: 1240, etoile: 5600 },
  fil: { t: 860, corps: 'devidoir', de: [40, 20, 1], geste: 'fil' },
  cendre: { t: 60, corps: 'cendre', de: [12, 44, 3], vers: [12, 22, 3] },
  tranchee: { t: 60, corps: 'cendre', de: [-19.45, 78.21, -15.7], vers: [-14.36, 79.36, -15.6] },
  valve: { t: 60, corps: 'soufflet', de: [67.14, -114.07, 1.5], vers: [70.29, -108.41, 10] },
  pont: { t: 880, corps: 'reflux', de: [55.4, 155, 4], vers: [52.1, 162.8, 15] },
  archive: { t: 1000, corps: 'reflux', de: [12, 150.3, -18.2], vers: [11, 149.1, -18] },
  orgues: { t: 95, corps: 'diapason', de: [-17.9, -120, 5], vers: [-17.9, -132, 14] },
  bobine: { t: 100, corps: 'bobine', de: [-38, 120, 25], vers: [-20.9, 144.4, 4] },
  fanal: { t: 100, corps: 'fanal', de: [15, -125, 45], vers: [0, -128, -30] },
  graine: { t: 1215, corps: 'graine', de: [10, 0, 95], vers: [0, 0, -50] },
  rouet: { t: 100, corps: 'rouet', de: [32, -95, 75], vers: [-30, 85, 40], attente_s: 20 },
  ourlet: { t: 724, corps: 'ourlet', de: [-5, 108, 6], vers: [-5, 88.2, 90], attente_s: 12 },
  puits: { t: 790, corps: 'ourlet', de: [-5, 101, 45], vers: [-5, 88.2, -15], attente_s: 12 },
  lisiere: { t: 60, corps: 'lisiere', de: [14.5, -80, 3], vers: [22.8, -76.1, 24] },
  carene: { t: 75, corps: 'carene', de: [-10, 150, 60], vers: [0, -90, -590], attente_s: 14 },
  poupe: { t: 40, corps: 'carene', de: [4, -80.9, -31], vers: [0, -90, -216], attente_s: 12 },
  coursive: { t: 1, corps: 'carene', de: [-0.35, -90, -270], vers: [-1, -89, -480], attente_s: 14 },
  derive: { t: 10, corps: 'derive', de: [3.2, -131, 2], vers: [30, -160, 25], attente_s: 12 },
  tresseuse: { t: 100, corps: 'osier', de: [12.7, -98.2, 1.1], vers: [12.878, -97.953, 0.5], attente_s: 45 }, // prettier-ignore
  musee: { t: 100, corps: 'osier', de: [18.355, -99.287, 1.5], vers: [18.86, -99.47, 1], attente_s: 9 }, // prettier-ignore
  cinqbols: { t: 100, corps: 'osier', de: [24.6, -84.4, 2.9], vers: [23.285, -83.535, 2], attente_s: 9 }, // prettier-ignore
  jonc: { t: 100, corps: 'osier', de: [29.75, -106.62, 1.7], vers: [29.2, -107.6, 1.2], attente_s: 8 }, // prettier-ignore
  tour: { t: 60, corps: 'lisiere', de: [15.4, -119, 3], vers: [16.9, -121, 4], attente_s: 14 },
  observatoire: { t: 60, corps: 'lisiere', de: [-40.3, 79.91, 2.8], vers: [-40.29, 82.2, 2.5], attente_s: 10 }, // prettier-ignore
  biblio: { t: 900, corps: 'reflux', de: [30.576, 137.532, 9.2], vers: [30.73, 139.457, 3], attente_s: 14 }, // prettier-ignore
  conque: { t: 900, corps: 'reflux', de: [-18.826, 86.603, 9.1], vers: [-20.3, 87.5, 3], attente_s: 10 }, // prettier-ignore
  torrent: { t: 1000, corps: 'reflux', de: [46, 158, 6], vers: [52.1, 162.8, -10], attente_s: 8 },
  remous: { t: 100, corps: 'remous', de: [-43, -117, 4], vers: [-49.1, -124.2, 9], attente_s: 8 },
  cristal: { t: 100, corps: 'frimas', de: [4, 40, 7], vers: [5, 48.7, 6], attente_s: 8 },
  aurores: { t: 100, corps: 'frimas', de: [66, 30, 4], vers: [71.5, 35.7, 22], attente_s: 8 },
  cimetiere: { t: 100, corps: 'frimas', de: [57, 100, 6], vers: [61.5, 102.9, 3], attente_s: 8 },
  fresques: { t: 690, corps: 'gresil', de: [30.3, 166, 3], vers: [30.3, 170.1, 1], attente_s: 8 },
  balise: { t: 1000, corps: 'balise', de: [20, 60, 70], vers: [0, 60, 0], attente_s: 8 },
  breche: {
    t: 100,
    corps: 'diapason',
    de: [-71.6, -49.5, 9],
    vers: [-72.6, -51.6, -9],
    attente_s: 20,
  },
  echo: { t: 100, corps: 'harmonique', de: [54, -88, 5], vers: [62.6, -92.5, 9], attente_s: 8 },
};

const args = process.argv.slice(2);
const opt = (nom: string, defaut: string): string => {
  const i = args.indexOf(`--${nom}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : defaut;
};
const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sortie = opt('sortie', join(racine, 'docs', 'img'));
const noms = opt('vues', Object.keys(VUES).join(',')).split(',');
const inconnues = noms.filter((n) => !VUES[n]);
if (inconnues.length) throw new Error(`Vues inconnues : ${inconnues.join(', ')}`);
mkdirSync(sortie, { recursive: true });

/** Fige l'heure et la place du joueur ; tout se passe dans la page. */
async function placer(page: Page, vue: Vue): Promise<void> {
  await page.evaluate((v) => {
    type Interne = Omit<Jeu, 'joueur'> & Record<string, never>;
    const w = window as unknown as { __newship: { jeu: Interne }; __fige?: number };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- membres privés, lus par l'outil
    const j = w.__newship.jeu as any;
    window.clearInterval(w.__fige);
    j.horloge.t = v.t;
    // Au niveau « Basique », la carte et le journal ne répondent pas.
    j.entrees.reglages.niveau = 'complet';
    const rad = Math.PI / 180;
    const dir = (la: number, lo: number): number[] => [
      Math.cos(la * rad) * Math.cos(lo * rad),
      Math.sin(la * rad),
      Math.cos(la * rad) * Math.sin(lo * rad),
    ];
    if (v.corps && v.de) j.allerA(v.corps, v.de[0], v.de[1], v.de[2], v.geste === 'cockpit');
    if (v.geste === 'fil') {
      j.savoir.apprendre(['V-VOYAGE-FIL'], 0, null);
      j.voyagerParFil();
    }
    if (v.geste || (!v.vers && !v.etoile)) return;
    let corps = v.corps;
    let p: number[];
    let cible: number[];
    if (v.etoile) {
      corps = 'veilleuse';
      p = [0.8, 0.15, 0.58].map((x) => x * v.etoile!);
      cible = [0, 0, 0];
    } else {
      const f = j.monde.formes.get(corps);
      const point = ([la, lo, h]: [number, number, number]): number[] => {
        const d = dir(la, lo);
        // Un volume (station, épave) n'a pas de sol : on compte depuis son rayon.
        const sol = f.hauteur?.({ x: d[0], y: d[1], z: d[2] }, v.t) ?? 0;
        const r = f.rayon + sol + h;
        return d.map((x) => x * r);
      };
      p = point(v.de!);
      cible = point(v.vers!);
    }
    const l = Math.hypot(...p);
    const haut = p.map((x) => x / l);
    const vise = cible.map((x, i) => x - p[i]!);
    const k = vise.reduce((s, x, i) => s + x * haut[i]!, 0);
    const plat = vise.map((x, i) => x - haut[i]! * k);
    const n = Math.hypot(...plat);
    const vec = (a: number[]): object => ({ x: a[0], y: a[1], z: a[2] });
    w.__fige = window.setInterval(() => {
      const J = j.joueur;
      j.horloge.t = v.t;
      J.etat.corps = corps;
      J.etat.p = vec(p);
      J.etat.v = vec([0, 0, 0]);
      J.haut = vec(haut);
      J.cap = vec(plat.map((x) => x / n));
      J.site = Math.atan2(k, n);
    }, 16);
  }, vue);
}

const webgpu = args.includes('--webgpu');
const navigateur = await chromium.launch({
  channel: 'chrome',
  headless: false,
  args: [
    '--ignore-gpu-blocklist',
    // Écran éteint : la synchronisation verticale ferait tomber le jeu à une image par seconde.
    '--disable-gpu-vsync',
    '--disable-frame-rate-limit',
    // Sous Linux, sans Vulkan, Chrome sert un WebGPU logiciel (voir tools/banc/lancer.ts).
    ...(webgpu
      ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan']
      : ['--use-angle=gl']),
  ],
});
const page = await navigateur.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(60_000);
// Une erreur de la page (shader refusé, exception) ne doit pas passer pour une photo sombre.
const erreurs = new Map<string, number>();
const noter = (t: string): unknown => erreurs.set(t, (erreurs.get(t) ?? 0) + 1);
page.on('pageerror', (e) => noter(e.message));
page.on('console', (m) => m.type() === 'error' && noter(m.text()));
// tsx entoure les fonctions nommées de `__name`, que la page ne connaît pas.
await page.addInitScript('globalThis.__name = (f) => f;');
const base = new URL(opt('url', 'http://localhost:5173/'));
for (const [c, v] of Object.entries({ nosw: '1', debug: '', scale: '1', preset: opt('preset', 'haut'), t: '100', ...(webgpu ? {} : { rendu: 'webgl2' }) })) base.searchParams.set(c, v); // prettier-ignore
await page.goto(base.href, { waitUntil: 'commit' });
await page.waitForFunction(() => (window as unknown as { __newship?: { jeu?: unknown } }).__newship?.jeu); // prettier-ignore
await page.addStyleTag({ content: '#debug { display: none !important; }' });
await page.waitForTimeout(3000);
for (const nom of noms) {
  await placer(page, VUES[nom]!);
  const { touche } = VUES[nom]!;
  if (touche) await page.keyboard.press(touche, { delay: 120 });
  if (VUES[nom]!.geste === 'fil')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- membre privé
    await page.waitForFunction(() => (window as any).__newship.jeu.fil.progression > 0.1);
  else await page.waitForTimeout(1000 * (VUES[nom]!.attente_s ?? 5));
  await page.screenshot({ path: join(sortie, `${nom}.jpg`), type: 'jpeg', quality: 84 });
  if (touche) await page.keyboard.press(touche, { delay: 120 });
  console.log(`${nom}.jpg`);
}
await navigateur.close();
for (const [t, n] of erreurs) console.error(`erreur de page ×${n} : ${t.slice(0, 400)}`);
