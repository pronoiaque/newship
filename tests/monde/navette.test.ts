import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { JOUEUR, NAVETTE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { dirLatLon } from '../../src/monde/forme/formes';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { versLocal, versMonde } from '../../src/physique/repere';

const monde = new Monde(universe as unknown as Universe);
const forme = monde.formes.get('navette')!;
const fuseau = forme.navette!;
const [depart, arrivee] = monde.rails.amarres!.liste as [
  (typeof monde.rails.amarres & object)['liste'][number],
  (typeof monde.rails.amarres & object)['liste'][number],
];
const DT = 1 / 60;
const Y = NAVETTE.sol_m;

/** Le vrai joueur marche vers un point donné dans le repère de `corps`. */
function aller(j: Joueur, t: number, corps: string, but: Vec3, max: number, pres = 1): number {
  for (const fin = t + max; t < fin && !j.mort; t += DT) {
    const q = versLocal(monde, j.etat.corps, versMonde(monde, corps, but, t), t);
    const v = sub(q, j.etat.p);
    const plat = sub(v, scale(j.haut, dot(v, j.haut)));
    if (length(plat) < pres) break;
    j.cap = normalize(plat);
    j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
  }
  return t;
}
const auSol = (corps: string, p: Vec3): Vec3 => {
  const f = monde.formes.get(corps)!;
  const d = normalize(p);
  return scale(d, f.rayon + f.hauteur!(d, 0) + 0.3);
};

describe('la Navette : le fuseau', () => {
  it('creux : un sol, trois salles, une porte et des lieux où l’on tient debout', () => {
    for (const [id, p] of fuseau.ancres) {
      expect(fuseau.dedans(p), id).toBe(true);
      expect(Math.abs(fuseau.sdf(p, 0)), id).toBeLessThan(0.05);
      expect(fuseau.sdf(add(p, v3(0, 1, 0)), 0), id).toBeGreaterThan(0.4);
    }
    expect(fuseau.sdf(v3(0, Y - 1, 0), 0)).toBeLessThan(-0.9);
    const baie = fuseau.panneau(0).c;
    expect(fuseau.sdf(baie, 0)).toBeLessThan(0);
    expect(fuseau.sdf(baie, 1)).toBeGreaterThan(0.9);
  });

  it('le champ ne surestime jamais la distance', () => {
    const h = (i: number): number => {
      const a = Math.sin(i * 12.9898) * 43758.5453;
      return a - Math.floor(a);
    };
    for (let i = 0; i < 3000; i++) {
      const p = v3((h(i) - 0.5) * 60, (h(i + 0.3) - 0.5) * 50, (h(i + 0.6) - 0.5) * 240);
      const s = fuseau.sdf(p, 0.5);
      if (s < 0.05) continue;
      for (let k = 0; k < 6; k++) {
        const u = normalize(v3(h(i + k * 7.1) - 0.5, h(i + k * 3.3) - 0.5, h(i + k * 5.7) - 0.5));
        expect(fuseau.sdf(add(p, scale(u, s * 0.97)), 0.5)).toBeGreaterThan(-0.05);
      }
    }
  });

  it('en route, le vrai joueur va de la soute à la cabine, et la porte ne cède pas', () => {
    const j = new Joueur(monde, 'navette', fuseau.ancres.get('na3')!);
    j.haut = v3(0, 1, 0);
    let t = 600;
    for (const but of [
      v3(0, Y, -46),
      v3(4, Y, -36),
      v3(0, Y, -34),
      v3(8.5, Y, -20),
      v3(2, Y, 0),
      v3(0, Y, 34),
      fuseau.ancres.get('na2')!,
    ])
      // prettier-ignore
      t = aller(j, t, 'navette', but, 25);
    expect(length(sub(j.etat.p, fuseau.ancres.get('na2')!))).toBeLessThan(1.5);
    for (const but of [v3(0, Y, 34), v3(0, Y, 0), v3(-30, Y, 0)]) t = aller(j, t, 'navette', but, 20); // prettier-ignore
    expect(j.mort).toBeNull();
    expect(j.etat.corps).toBe('navette');
    expect(fuseau.dedans(j.etat.p)).toBe(true);
  });
});

describe('la Navette : les quais', () => {
  it('la rampe part du sol et le quai arrive au ras de la porte', () => {
    for (const a of [depart, arrivee]) {
      expect(length(a.pied) - length(auSol(a.e.corps, a.pied))).toBeLessThan(0.7);
      const bord = a.versBord(a.quai);
      expect(bord.y).toBeCloseTo(Y, 3);
      expect(a.haut).toBeLessThan(25);
    }
  });

  it('le quai de Soufflet reste au-dessus de la brume pendant l’escale', () => {
    const r = monde.formes.get('soufflet')!.respirant!.respiration;
    for (let t = arrivee.e.arrive; t <= arrivee.e.part; t += 5)
      expect(r.profondeur(arrivee.quai, t)).toBeLessThan(-1);
  });
});

describe('la Navette : d’un monde à l’autre', () => {
  it('à 5:00 on embarque sur Diapason, à 16:20 on descend sur Soufflet', () => {
    const j = new Joueur(monde, 'diapason', auSol('diapason', depart.pied));
    let t = 292;
    t = aller(j, t, 'diapason', depart.quai, 25);
    expect(length(sub(j.etat.p, depart.quai))).toBeLessThan(2);
    // À 5:00 il est sur le quai, la porte est ouverte.
    t = Math.max(t, 300);
    t = aller(j, t, 'navette', v3(4, Y, 0), 20);
    expect(t).toBeLessThan(depart.e.part - 5);
    expect(j.etat.corps).toBe('navette');
    // La verticale n'a pas bronché en passant la porte.
    expect(j.haut.y).toBeGreaterThan(0.99);

    // Onze minutes de route : il reste debout à sa place, et il respire.
    const place = j.etat.p;
    let derive = 0;
    for (; t < 980; t += DT) {
      j.pas(DT, t, commandesJoueurNeutres());
      derive = Math.max(derive, length(sub(j.etat.p, place)));
    }
    expect(j.mort).toBeNull();
    expect(derive).toBeLessThan(0.8);
    expect(j.o2).toBeCloseTo(JOUEUR.o2_s, 0);

    // 16:20 : la brume est redescendue sous le port.
    t = aller(j, t, 'soufflet', arrivee.quai, 20);
    expect(j.etat.corps).toBe('soufflet');
    expect(dot(j.haut, normalize(j.etat.p))).toBeGreaterThan(0.98);
    t = aller(j, t, 'soufflet', arrivee.pied, 25);
    for (const fin = t + 20; t < fin; t += DT) j.pas(DT, t, commandesJoueurNeutres());
    expect(j.mort).toBeNull();
    expect(j.blessure).toBe(0);
    expect(j.auSol).toBe(true);
    expect(j.etat.corps).toBe('soufflet');
    expect(length(sub(j.etat.p, arrivee.pied))).toBeLessThan(4);
  }, 60_000);

  it('du pied de la rampe, on rejoint à pied le Cénotaphe, puis on y tient debout', () => {
    const lieu = universe.lieux.find((l) => l.id === 'di14')!.position as { lat: number; lon: number }; // prettier-ignore
    const but = auSol('diapason', dirLatLon(lieu.lat, lieu.lon));
    const j = new Joueur(monde, 'diapason', auSol('diapason', depart.pied));
    aller(j, 285, 'diapason', but, 20);
    expect(j.mort).toBeNull();
    expect(length(sub(j.etat.p, but))).toBeLessThan(2);
  });

  it('resté sur le quai, il voit partir la Navette et n’est pas emporté', () => {
    const j = new Joueur(monde, 'diapason', add(depart.quai, scale(normalize(depart.quai), 0.05)));
    for (let t = 270; t < 356; t += DT) j.pas(DT, t, commandesJoueurNeutres());
    expect(j.mort).toBeNull();
    expect(j.etat.corps).toBe('diapason');
    expect(length(sub(j.etat.p, depart.quai))).toBeLessThan(1);
  }, 30_000);
});
