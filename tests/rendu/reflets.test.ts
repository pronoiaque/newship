import { describe, expect, it } from 'vitest';
import { CadenceReflets, configRefletsPour } from '../../src/rendu/reflets';
import { v3 } from '../../src/physics/vec3';

describe('sonde de reflets commune (N-1)', () => {
  it('configure les quatre préréglages (coupée en bas, tailles ≤ 128)', () => {
    const bas = configRefletsPour('bas');
    const moyen = configRefletsPour('moyen');
    const haut = configRefletsPour('haut');
    const ultra = configRefletsPour('ultra');
    expect(bas.actif).toBe(false);
    expect(bas.taille).toBe(0);
    expect(moyen.actif).toBe(true);
    expect(haut.actif).toBe(true);
    expect(ultra.actif).toBe(true);
    expect(moyen.taille).toBeLessThanOrEqual(haut.taille);
    expect(haut.taille).toBeLessThanOrEqual(ultra.taille);
    expect(ultra.taille).toBeLessThanOrEqual(128);
    expect(ultra.cadenceImages).toBeLessThanOrEqual(haut.cadenceImages);
    expect(haut.cadenceImages).toBeLessThanOrEqual(moyen.cadenceImages);
  });

  it('CadenceReflets : coupée en bas, premier appel, cadence, déplacement, soleil, plafond et force', () => {
    const cad = new CadenceReflets();
    const bas = configRefletsPour('bas');
    const haut = configRefletsPour('haut');
    const p0 = v3(0, 0, 0);
    const s0 = v3(0, 1, 0);

    // Désactivée en bas
    expect(cad.doitRafraichir(bas, p0, s0, true)).toBe(false);

    // Premier appel : rafraîchit immédiatement
    expect(cad.doitRafraichir(haut, p0, s0)).toBe(true);

    // Avant cadenceImages : rien, même si on se déplace
    for (let i = 1; i < haut.cadenceImages; i++) {
      expect(cad.doitRafraichir(haut, v3(100, 0, 0), s0)).toBe(false);
    }
    // À cadenceImages avec déplacement >= distanceMin_m : rafraîchit
    expect(cad.doitRafraichir(haut, v3(haut.distanceMin_m, 0, 0), s0)).toBe(true);

    // Sans déplacement ni rotation solaire : attend jusqu'au plafond 4×
    const p1 = v3(haut.distanceMin_m, 0, 0);
    for (let i = 1; i < haut.cadenceImages * 4; i++) {
      expect(cad.doitRafraichir(haut, p1, s0)).toBe(false);
    }
    expect(cad.doitRafraichir(haut, p1, s0)).toBe(true);

    // Rotation solaire suffisante à cadenceImages
    const s1 = v3(Math.sin(haut.angleMin_rad + 0.02), Math.cos(haut.angleMin_rad + 0.02), 0);
    for (let i = 1; i < haut.cadenceImages; i++) {
      expect(cad.doitRafraichir(haut, p1, s1)).toBe(false);
    }
    expect(cad.doitRafraichir(haut, p1, s1)).toBe(true);

    // Forçage et réinitialisation
    expect(cad.doitRafraichir(haut, p1, s1, true)).toBe(true);
    expect(cad.doitRafraichir(haut, p1, s1)).toBe(false);
    cad.reinitialiser();
    expect(cad.doitRafraichir(haut, p1, s1)).toBe(true);
  });
});
