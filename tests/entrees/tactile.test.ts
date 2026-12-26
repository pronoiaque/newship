import { describe, expect, it } from 'vitest';
import {
  Entrees,
  fusionnerReglages,
  relireTactile,
  tactileDefaut,
} from '../../src/entrees/entrees';
import { filtrerMancheTactile } from '../../src/entrees/tactile';

describe('réglages tactiles', () => {
  it('des réglages sauvegardés sans bloc tactile reçoivent les défauts', () => {
    const r = fusionnerReglages({ sensibilite: 1.5 });
    expect(r.tactile).toEqual(tactileDefaut());
  });

  it('borne les valeurs invalides ou hors plage', () => {
    const t = relireTactile({
      sensibilite: 99,
      inverserY: true,
      zoneMorte: -1,
      mancheCote: 'droite',
      tailleBoutons: 0.1,
      opacite: 5,
    });
    expect(t.sensibilite).toBe(3);
    expect(t.inverserY).toBe(true);
    expect(t.zoneMorte).toBe(0);
    expect(t.mancheCote).toBe('droite');
    expect(t.tailleBoutons).toBe(0.75);
    expect(t.opacite).toBe(1);
  });

  it('filtre le manche virtuel avec zone morte et saturation', () => {
    expect(filtrerMancheTactile(3, 0, 50, 0.1)).toEqual({ x: 0, y: 0 });
    const f = filtrerMancheTactile(50, 0, 50, 0.1);
    expect(f.x).toBeCloseTo(1, 6);
    expect(f.y).toBeCloseTo(0, 6);
    const haut = filtrerMancheTactile(0, -50, 50, 0.1);
    expect(haut.y).toBeCloseTo(1, 6);
  });

  it('applique la sensibilité et l’inversion Y au regard tactile', () => {
    const e = new Entrees(null, () => []);
    e.reglages.tactile.sensibilite = 2;
    e.reglages.tactile.inverserY = true;
    e.tactile.rx = 0.25;
    e.tactile.ry = 0.1;
    e.lire();
    expect(e.axes.regardX).toBeCloseTo(0.5, 6);
    expect(e.axes.regardY).toBeCloseTo(-0.2, 6);
  });
});
