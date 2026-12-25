import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { REMOUS } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { poserLieux } from '../../src/jeu/lieux';
import { poseEn } from '../../src/monde/mobiles';
import { ZONES } from '../../src/monde/mondes/remous';
import { Monde } from '../../src/monde/monde';
import { qRot } from '../../src/physics/quat';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const u = universe as unknown as Universe;
const monde = new Monde(u);
const f = monde.formes.get('remous')!;
const o = f.remous!;
const DT = 1 / 60;
const lieux = poserLieux(u, monde).filter((l) => l.corps === 'remous');
const lieu = (id: string): Vec3 => lieux.find((l) => l.id === id)!.p;
const { rocher } = o;
const [glisse, tombee, retour] = rocher.trajets as [typeof rocher.trajets[0], typeof rocher.trajets[0], typeof rocher.trajets[0]]; // prettier-ignore

describe('Remous : les zones de trente secondes', () => {
  it('deux instants séparés de 30 s sont identiques', () => {
    expect(o.periode).toBe(30);
    for (let t = 0; t < 30; t += 0.25)
      for (const k of [1, 7, 43])
        for (const x of o.mobiles.pieces) {
          const [a, b] = [poseEn(x, t), poseEn(x, t + 30 * k)];
          expect(length(sub(a.p, b.p))).toBeLessThan(1e-6);
          expect(Math.abs(a.q.x * b.q.x + a.q.y * b.q.y + a.q.z * b.q.z + a.q.w * b.q.w)).toBeGreaterThan(1 - 1e-9); // prettier-ignore
        }
    // Le contact aussi, dans chaque zone.
    for (const z of ZONES)
      for (let i = 0; i < 60; i++) {
        const p = o.sites[z].pt(((i * 37) % 22) - 11, ((i * 53) % 22) - 11, (i * 7) % 9);
        const t = (i * 13.25) % 30;
        expect(Math.abs(f.sdf(p, t) - f.sdf(p, t + 900))).toBeLessThan(1e-6);
      }
  });

  it('rien ne saute, pas même au moment où tout recommence', () => {
    let pire = 0;
    for (const x of o.mobiles.pieces)
      for (let t = 0; t < 30; t += DT)
        pire = Math.max(pire, length(sub(poseEn(x, t + DT).p, poseEn(x, t).p)));
    expect(pire).toBeLessThan(0.2);
    expect(pire).toBeGreaterThan(0.05);
  });

  it('le champ ne ment pas : jamais plus que la distance à une pièce', () => {
    for (let i = 0; i < 300; i++) {
      const z = ZONES[i % 4]!;
      const p = o.sites[z].pt(((i * 37) % 24) - 12, ((i * 53) % 24) - 12, (i * 7) % 11);
      const t = (i * 131.7) % 1320;
      let vrai = Infinity;
      for (const x of o.mobiles.pieces) {
        const { p: c, q } = poseEn(x, t);
        const l = qRot({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, sub(p, c));
        const e = [Math.abs(l.x) - x.demi.x, Math.abs(l.y) - x.demi.y, Math.abs(l.z) - x.demi.z];
        vrai = Math.min(vrai, Math.hypot(...e.map((k) => Math.max(k, 0))) + Math.min(Math.max(...e), 0)); // prettier-ignore
      }
      expect(o.mobiles.sdf(p, t)).toBeLessThan(vrai + 1e-6);
      if (vrai < 5) expect(o.mobiles.sdf(p, t)).toBeCloseTo(vrai, 6);
    }
  });

  it('chaque lieu garde un sol libre autour de lui', () => {
    for (const l of lieux)
      for (let t = 0; t < 30; t += 0.5) expect(f.sdf(add(l.p, scale(normalize(l.p), 1)), t), `${l.id} à ${t}`).toBeGreaterThan(0.4); // prettier-ignore
  });
});

describe('Remous : le même rocher', () => {
  const h = (t: number): number => length(poseEn(rocher, t).p);

  it('tombe 44 fois par boucle', () => {
    const [bas, haut] = [h(tombee.t1 + 0.1), h(0)];
    expect(haut - bas).toBeGreaterThan(5);
    let chutes = 0;
    let enHaut = true;
    for (let t = 0; t < 1320; t += 0.1) {
      if (enHaut && h(t) < bas + 0.1) {
        chutes++;
        enHaut = false;
      } else if (!enHaut && h(t) > haut - 0.1) enHaut = true;
    }
    expect(chutes).toBe(44);
    expect(enHaut).toBe(true);
  });

  it('avec la pesanteur de la lune', () => {
    const n = normalize(tombee.de.p);
    const y = (t: number): number => dot(poseEn(rocher, t).p, n);
    const m = (tombee.t0 + tombee.t1) / 2;
    const g = monde.defs.find((d) => d.id === 'remous')!.mu / f.rayon;
    expect((y(m + 0.05) - 2 * y(m) + y(m - 0.05)) / 0.0025).toBeCloseTo(-g, 2);
    expect(glisse.t0).toBe(REMOUS.depart_s);
  });

  it('qui se tient dessus au sol remonte avec lui jusqu’en haut de la tour', () => {
    const n = normalize(tombee.a.p);
    const j = new Joueur(monde, 'remous', add(tombee.a.p, scale(n, rocher.demi.y + 0.1)));
    let t = 30 + tombee.t1 + 1;
    const bas = length(j.etat.p);
    for (; t < 30 + retour.t1 + 1; t += DT) j.pas(DT, t, commandesJoueurNeutres());
    expect(j.mort).toBeNull();
    expect(j.blessure).toBe(0);
    expect(length(j.etat.p) - bas).toBeGreaterThan(5);
    expect(length(sub(j.etat.p, poseEn(rocher, t).p))).toBeLessThan(2);
  });
});

describe('Remous : le joueur, lui, n’est pas dans la boucle', () => {
  it.each(ZONES)('%s : le vrai joueur traverse la zone et en ressort vivant', (z) => {
    const s = o.sites[z];
    const d = s.dir(0, 13);
    const j = new Joueur(monde, 'remous', scale(d, f.rayon + f.hauteur!(d, 0) + 0.1));
    let t = 3;
    for (; t < 40 && length(sub(j.etat.p, lieu(z))) > 1.2; t += DT) {
      const v = sub(lieu(z), j.etat.p);
      j.cap = normalize(sub(v, scale(j.haut, dot(v, j.haut))));
      j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
    }
    expect(t).toBeLessThan(40);
    expect(j.mort).toBeNull();
    expect(j.blessure).toBe(0);
  });
});
