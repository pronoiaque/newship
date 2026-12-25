import { expect, it } from 'vitest';
import { VILLAGE } from '../../src/config/valeurs';
import { trierGalets } from '../../src/rendu/litRiviere';

it('galets : détail de près, forme simple plus loin, rien quand ils ne se verraient plus', () => {
  const G = VILLAGE.galets;
  const galet = (x: number, taille: number) => ({
    p: { x, y: 0, z: 0 },
    taille: [taille, taille * 0.8, taille * 0.5] as [number, number, number],
  });
  const gs = [galet(3, G.petit_m), galet(40, G.gros_m), galet(40, G.petit_m), galet(400, G.gros_m)];
  expect(trierGalets(gs, { x: 0, y: 0, z: 0 })).toEqual({ pres: [0], loin: [1] });
  // Le seuil où l'on change de forme : aucun galet n'y disparaît, même le plus petit.
  expect(G.petit_m / G.pres_m).toBeLessThan(G.angleMin);
  expect(G.pres_m * G.angleMin).toBeLessThan(0.07);
});
