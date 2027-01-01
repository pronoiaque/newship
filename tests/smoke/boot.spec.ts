import { type Page, expect, test } from '@playwright/test';

interface NewShipDebug {
  pret: boolean;
  rendu: string;
  temps: () => number;
  distanceAuSoleil: (id: string) => number;
  etat: () => { mode: string; vol: string; corps: string; auSol: boolean; savoir: number };
  jeu: { diegese: { objet: { enMain: string | null } } };
}
declare global {
  interface Window {
    __newship?: NewShipDebug;
  }
}

/** Objet 3D que le joueur tient en main (carte, carnet…). */
const enMain = (page: Page): Promise<string | null> =>
  page.evaluate(() => window.__newship!.jeu.diegese.objet.enMain);

/**
 * Éléments HTML visibles à l'écran, hors exceptions (scène, débogage, paupières, éclair) : il ne
 * doit y en avoir aucun, toute l'information est portée par des objets du monde.
 */
const surimpressions = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const permis = '#scene, #debug, #debug *, .ns-paupiere, .ns-flash';
    return [...document.body.querySelectorAll<HTMLElement>('*')]
      .filter((e) => {
        if (e.matches(permis) || e.matches('script, style')) return false;
        const s = getComputedStyle(e);
        const r = e.getBoundingClientRect();
        const cache = !e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
        if (cache || r.width === 0 || r.height === 0) return false;
        const ecrit = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
        const peint =
          s.backgroundImage !== 'none' ||
          !/^(transparent|rgba\(.*, 0\))$/.test(s.backgroundColor) ||
          parseFloat(s.borderTopWidth) > 0;
        return ecrit || peint || e.matches('canvas, img, svg, video');
      })
      .map((e) => `${e.tagName.toLowerCase()}#${e.id}.${e.className}`);
  });

/**
 * Test de fumée (§4) : réveil au Hamac, 60 s de jeu sans erreur, l'horloge avance, Osier suit
 * son rail (rayon constant), le joueur reste au sol ; puis la carte et le carnet se prennent en
 * main (objets 3D), sans qu'aucune information HTML ne s'affiche.
 */
test('se réveille au Hamac, tourne 60 s sans erreur, carte et journal s’ouvrent', async ({
  page,
}, info) => {
  const erreurs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') erreurs.push(m.text());
  });
  page.on('pageerror', (e) => erreurs.push(e.message));

  // Toutes les commandes : une nouvelle partie commence au niveau Basique, sans carte ni carnet.
  await page.addInitScript(() =>
    localStorage.setItem('newship.entrees.v1', JSON.stringify({ niveau: 'complet' })),
  );
  // Préréglage Bas : la CI rend sans GPU (SwiftShader) ; ombres et post-traitement de S1 y
  // coûtent plusieurs secondes par image et font expirer les captures.
  // Rendu logiciel : l'échelle de « Bas », que le verrou de résolution (1 par défaut) quadruplerait en pixels.
  await page.goto('/?nosw&preset=bas&scale=2');
  await page.waitForFunction(() => window.__newship?.pret === true, null, { timeout: 60_000 });
  const rendu = await page.evaluate(() => window.__newship!.rendu);
  info.annotations.push({ type: 'rendu', description: rendu });

  const t0 = await page.evaluate(() => window.__newship!.temps());
  const osier0 = await page.evaluate(() => window.__newship!.distanceAuSoleil('osier'));
  await page.waitForTimeout(60_000);
  const t1 = await page.evaluate(() => window.__newship!.temps());
  const osier1 = await page.evaluate(() => window.__newship!.distanceAuSoleil('osier'));
  const etat = await page.evaluate(() => window.__newship!.etat());

  // Vitesse « Normal » ×1 : ~60 s de jeu en 60 s réelles (moins si le rendu logiciel rame).
  expect(t1 - t0).toBeGreaterThan(5);
  expect(Math.abs(osier1 - osier0) / osier0).toBeLessThan(1e-3);
  expect(etat.corps).toBe('osier');
  expect(etat.mode).toBe('combinaison');
  expect(etat.auSol).toBe(true);
  await expect(page.locator('#debug')).toContainText('i/s');
  await expect(page.locator('#erreur')).toBeHidden();
  expect(await surimpressions(page)).toEqual([]);
  await page.screenshot({ path: info.outputPath('reveil.png') });

  await page.keyboard.press('KeyM');
  await expect.poll(() => enMain(page), { timeout: 15_000 }).toBe('carte');
  await page.waitForTimeout(800);
  expect(await surimpressions(page)).toEqual([]);
  await page.screenshot({ path: info.outputPath('carte.png') });
  await page.keyboard.press('KeyM');
  await expect.poll(() => enMain(page), { timeout: 15_000 }).not.toBe('carte');
  await page.keyboard.press('KeyJ');
  await expect.poll(() => enMain(page), { timeout: 15_000 }).toBe('carnet');
  await page.waitForTimeout(800);
  expect(await surimpressions(page)).toEqual([]);
  await page.screenshot({ path: info.outputPath('journal.png') });
  await page.keyboard.press('KeyJ');

  expect(erreurs).toEqual([]);
});
