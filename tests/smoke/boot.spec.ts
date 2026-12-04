import { expect, test } from '@playwright/test';

interface NewShipDebug {
  pret: boolean;
  rendu: string;
  temps: () => number;
  distanceAuSoleil: (id: string) => number;
}
declare global {
  interface Window {
    __newship?: NewShipDebug;
  }
}

/** Test de fumée (§4) : démarrage, 60 s de jeu, aucune erreur console. */
test('démarre, tourne 60 s sans erreur et fait avancer le système', async ({ page }, info) => {
  const erreurs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') erreurs.push(m.text());
  });
  page.on('pageerror', (e) => erreurs.push(e.message));

  await page.goto('/');
  await page.waitForFunction(() => window.__newship?.pret === true, null, { timeout: 30_000 });
  const rendu = await page.evaluate(() => window.__newship!.rendu);
  info.annotations.push({ type: 'rendu', description: rendu });

  const t0 = await page.evaluate(() => window.__newship!.temps());
  const osier0 = await page.evaluate(() => window.__newship!.distanceAuSoleil('osier'));
  await page.waitForTimeout(60_000);
  const t1 = await page.evaluate(() => window.__newship!.temps());
  const osier1 = await page.evaluate(() => window.__newship!.distanceAuSoleil('osier'));

  // Vitesse « Exploration » ×0,5 : ~30 s de jeu en 60 s réelles (moins si le rendu logiciel rame).
  expect(t1 - t0).toBeGreaterThan(5);
  expect(Math.abs(osier1 - osier0) / osier0).toBeLessThan(1e-3);
  await expect(page.locator('#debug')).toContainText('i/s');
  await expect(page.locator('#erreur')).toBeHidden();

  await page.screenshot({ path: info.outputPath('systeme.png') });
  await page.keyboard.press('Tab');
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath('cible-suivante.png') });

  expect(erreurs).toEqual([]);
});
