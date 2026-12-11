import { expect, test } from '@playwright/test';

interface NewShipDebug {
  pret: boolean;
  rendu: string;
  temps: () => number;
  distanceAuSoleil: (id: string) => number;
  etat: () => { mode: string; vol: string; corps: string; auSol: boolean; savoir: number };
}
declare global {
  interface Window {
    __newship?: NewShipDebug;
  }
}

/**
 * Test de fumée (§4) : réveil au Hamac, 60 s de jeu sans erreur, l'horloge avance, Osier suit
 * son rail (rayon constant), le joueur reste au sol ; puis à bord, carte et journal s'ouvrent.
 */
test('se réveille au Hamac, tourne 60 s sans erreur, carte et journal s’ouvrent', async ({
  page,
}, info) => {
  const erreurs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') erreurs.push(m.text());
  });
  page.on('pageerror', (e) => erreurs.push(e.message));

  // Préréglage Bas : la CI rend sans GPU (SwiftShader) ; ombres et post-traitement de S1 y
  // coûtent plusieurs secondes par image et font expirer les captures.
  await page.goto('/?nosw&preset=bas');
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
  await page.screenshot({ path: info.outputPath('reveil.png') });

  await page.keyboard.press('KeyM');
  await page.waitForTimeout(800);
  await expect(page.locator('.ns-carte')).toBeVisible();
  await page.screenshot({ path: info.outputPath('carte.png') });
  await page.keyboard.press('KeyM');
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(800);
  await expect(page.locator('.ns-journal')).toBeVisible();
  await page.screenshot({ path: info.outputPath('journal.png') });
  await page.keyboard.press('KeyJ');

  expect(erreurs).toEqual([]);
});
