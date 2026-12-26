import { describe, expect, it } from 'vitest';
import { decoderChapeau, estT16000M, expo, slider, zoneMorte } from '../../src/entrees/filtres';
import { Entrees, type ManetteLue } from '../../src/entrees/entrees';

/** Fausse manette (prompt §10.1 : tests avec FakeGamepad). */
class FakeGamepad implements ManetteLue {
  axes: number[];
  buttons: { pressed: boolean; value: number }[];
  constructor(
    public id: string,
    public mapping: string,
    nAxes: number,
    nBoutons: number,
  ) {
    this.axes = new Array(nAxes).fill(0);
    this.buttons = Array.from({ length: nBoutons }, () => ({ pressed: false, value: 0 }));
  }
  appuyer(i: number, b = true): void {
    this.buttons[i] = { pressed: b, value: b ? 1 : 0 };
  }
}

describe('filtres d’axes', () => {
  it('zone morte centrale et d’extrémité', () => {
    expect(zoneMorte(0.05)).toBe(0);
    expect(zoneMorte(-0.07)).toBe(0);
    expect(zoneMorte(0.99)).toBe(1);
    expect(zoneMorte(-1)).toBe(-1);
    expect(zoneMorte(0.5)).toBeGreaterThan(0.4);
  });
  it('expo conserve les bornes et adoucit le centre', () => {
    expect(expo(1)).toBeCloseTo(1, 9);
    expect(expo(-1)).toBeCloseTo(-1, 9);
    expect(Math.abs(expo(0.3))).toBeLessThan(0.3);
  });
  it('slider absolu et centré à cran ±5 %', () => {
    expect(slider(1, 'absolu')).toBe(0);
    expect(slider(-1, 'absolu')).toBe(1);
    expect(slider(0.03, 'centre')).toBe(0);
    expect(slider(-1, 'centre')).toBeCloseTo(1, 9);
    expect(slider(1, 'centre')).toBeCloseTo(-1, 9);
  });
  it('chapeau : les trois formats', () => {
    expect(decoderChapeau('axe', { axe: 3.28 })).toEqual({ x: 0, y: 0 });
    expect(decoderChapeau('axe', { axe: -1 })).toEqual({ x: 0, y: 1 });
    expect(decoderChapeau('axe', { axe: -1 + (2 / 7) * 2 })).toEqual({ x: 1, y: 0 });
    expect(decoderChapeau('axe', { axe: 1 })).toEqual({ x: -1, y: 1 });
    expect(decoderChapeau('boutons', { boutons: [true, false, false, true] })).toEqual({
      x: 1,
      y: 1,
    });
    expect(decoderChapeau('deux-axes', { x: -1, y: 1 })).toEqual({ x: -1, y: -1 });
  });
  it('reconnaît le T.16000M à son identifiant USB', () => {
    expect(estT16000M('T.16000M (Vendor: 044f Product: b10a)')).toBe(true);
    expect(estT16000M('Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)')).toBe(
      false,
    );
  });
});

describe('couche d’entrées avec FakeGamepad', () => {
  it('T.16000M : axes, torsion, slider, chapeau, frein sur B4', () => {
    const pad = new FakeGamepad('T.16000M (Vendor: 044f Product: b10a)', '', 10, 16);
    const e = new Entrees(null, () => [pad]);
    e.situation = 'pesanteur';
    e.reglages.sliderMode = 'absolu';
    pad.axes[0] = 1;
    pad.axes[1] = -1;
    pad.axes[2] = 0.1; // sous la zone morte de torsion (0,15)
    pad.axes[3] = -1; // gaz à fond
    pad.axes[9] = -1; // chapeau vers le haut
    e.lire();
    expect(e.axes.roulis).toBeCloseTo(1, 6);
    expect(e.axes.tangage).toBeCloseTo(-1, 6);
    expect(e.axes.lacet).toBe(0);
    expect(e.axes.gaz).toBe(1);
    expect(e.axes.vertical).toBe(1);
    pad.appuyer(1);
    e.lire();
    expect(e.vient('interagir')).toBe(true);
    e.finFrame();
    pad.appuyer(1, false);
    e.lire();
    pad.appuyer(3);
    e.lire();
    expect(e.vient('frein')).toBe(true);
  });

  it('manette standard : stick gauche = déplacement, A = saut', () => {
    const pad = new FakeGamepad('Xbox 360 Controller (STANDARD GAMEPAD)', 'standard', 4, 17);
    const e = new Entrees(null, () => [pad]);
    pad.axes[1] = -1;
    pad.appuyer(0);
    e.lire();
    expect(e.axes.avant).toBeCloseTo(1, 6);
    expect(e.vient('sauter')).toBe(true);
    expect(e.enfoncee('sauter')).toBe(true);
  });

  it('les liaisons par défaut utilisent les codes physiques (ZQSD sur AZERTY)', () => {
    const e = new Entrees(null, () => []);
    expect(e.reglages.liaisons.avant).toContain('KeyW');
    expect(e.reglages.liaisons.gauche).toContain('KeyA');
  });

  it('tactile : le bouton sauter maintenu active enfoncee(sauter) et l’axe vertical', () => {
    const e = new Entrees(null, () => []);
    e.appuyer('sauter');
    e.actionsTactiles.add('sauter');
    e.tactile.monter = true;
    e.lire();
    expect(e.vient('sauter')).toBe(true);
    expect(e.enfoncee('sauter')).toBe(true);
    expect(e.axes.vertical).toBe(1);
    e.finFrame();
    e.actionsTactiles.delete('sauter');
    e.tactile.monter = false;
    e.lire();
    expect(e.enfoncee('sauter')).toBe(false);
    expect(e.axes.vertical).toBe(0);
  });
});
