import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { PILIER, REFLUX, TRACES } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { poserLieux } from '../../src/jeu/lieux';
import { poseEn } from '../../src/monde/mobiles';
import { versCorps } from '../../src/monde/mondes/refluxPilier';
import { Site } from '../../src/monde/mondes/solReflux';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const u = universe as unknown as Universe;
const monde = new Monde(u);
const f = monde.formes.get('reflux')!;
const o = f.reflux!;
const DT = 1 / 60;
const lieux = poserLieux(u, monde).filter((l) => l.corps === 'reflux');
const lieu = (id: string): Vec3 => lieux.find((l) => l.id === id)!.p;
const autour = (id: string): ((x: number, z: number) => Vec3) => {
  const s = new Site(normalize(lieu(id)), 400, 0);
  return (x, z) => scale(s.dir(x, z), 400.05 + f.hauteur!(s.dir(x, z), 0));
};

/** Marche vers `but` pendant `duree` s au plus ; rend l'heure. */
function marcher(
  j: Joueur,
  but: Vec3,
  t0: number,
  duree: number,
  chaque?: (t: number) => void,
): number {
  let t = t0;
  for (; t < t0 + duree; t += DT) {
    const v = sub(but, j.etat.p);
    const plat = sub(v, scale(j.haut, dot(v, j.haut)));
    if (length(plat) < 0.3) break;
    j.cap = normalize(plat);
    j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
    chaque?.(t);
  }
  return t;
}
const vives = (): typeof o.traces.liste => o.traces.liste.filter((x) => x.fin === Infinity);

describe('Reflux : les pas à rebours (re5)', () => {
  const pt = autour('re5');

  it.each([0, 1.6, 3.1, 4.7])(
    'cap %f : les traces du joueur sont déjà là, et s’effacent sous ses pas',
    (a) => {
      const j = new Joueur(monde, 'reflux', pt(40 * Math.cos(a), 40 * Math.sin(a)));
      let t = 100;
      for (; t < 101.5; t += DT) j.pas(DT, t, commandesJoueurNeutres());
      const n = vives().length;
      expect(n).toBeGreaterThan(35);
      // Elles vont de ses pieds jusqu'au lieu, sur le sol.
      expect(Math.min(...vives().map((x) => length(sub(x.p, j.etat.p))))).toBeLessThan(1.2);
      expect(Math.min(...vives().map((x) => length(sub(x.p, lieu('re5')))))).toBeLessThan(1);
      for (const x of vives()) expect(Math.abs(length(x.p) - 400 - f.hauteur!(normalize(x.p), 0))).toBeLessThan(0.01); // prettier-ignore
      let derriere = 0;
      marcher(j, lieu('re5'), t, 60, () => {
        // Aucune ne reste derrière lui : ce chemin, il ne l'a pas encore fait. (En l'air, il ne marche sur rien.)
        if (j.auSol)
          for (const x of vives()) derriere = Math.max(derriere, -dot(sub(x.p, j.etat.p), j.cap));
      });
      expect(j.mort).toBeNull();
      expect(derriere).toBeLessThan(TRACES.pied_m + 0.3);
      expect(length(sub(j.etat.p, lieu('re5')))).toBeLessThan(1);
      expect(vives()).toHaveLength(0);
    },
  );

  it('s’il change d’avis, elles l’attendaient ailleurs ; à la boucle suivante, elles reviennent', () => {
    const j = new Joueur(monde, 'reflux', pt(30, 0));
    let t = 50; // une boucle neuve
    for (; t < 51; t += DT) j.pas(DT, t, commandesJoueurNeutres());
    const avant = vives().map((x) => x.p);
    t = marcher(j, pt(24, 16), t, 12);
    expect(vives().length).toBeGreaterThan(20);
    const milieu = (l: Vec3[]): Vec3 => l[l.length >> 1]!;
    expect(length(sub(milieu(vives().map((x) => x.p)), milieu(avant)))).toBeGreaterThan(4);
    expect(Math.min(...vives().map((x) => length(sub(x.p, j.etat.p))))).toBeLessThan(TRACES.ecart_m + 0.1); // prettier-ignore
    marcher(j, lieu('re5'), t, 40);
    expect(vives()).toHaveLength(0);
    const k = new Joueur(monde, 'reflux', pt(30, 0));
    for (let s = 5; s < 6; s += DT) k.pas(DT, s, commandesJoueurNeutres());
    expect(vives().length).toBeGreaterThan(20);
  });
});

describe('Reflux : les Ruines du début (re14)', () => {
  it('sous le Pont, au fond de la gorge, sur un sol libre toute la boucle', () => {
    const l = o.sol.pont.local(normalize(lieu('re14')));
    expect(Math.abs(l.x)).toBeLessThan(REFLUX.pont.piles_m - 3);
    expect(Math.abs(l.z)).toBeLessThan(2.5);
    expect(length(lieu('re14')) - 400 - o.sol.pont.h).toBeLessThan(-28);
    const haut = normalize(lieu('re14'));
    for (let t = 0; t < 1320; t += 10) expect(f.sdf(add(lieu('re14'), scale(haut, 1)), t), `${t}`).toBeGreaterThan(0.5); // prettier-ignore
  });

  it('le vrai joueur y vient à pied par le bout de la gorge', () => {
    const { pont } = o.sol;
    const d = pont.dir(-8, 60);
    const j = new Joueur(monde, 'reflux', scale(d, 400.1 + f.hauteur!(d, 0)));
    let t = 950;
    for (const [x, z] of [[-6, 40], [-6, 16], [-5, 4]] as const) t = marcher(j, pont.pt(x, z, -30), t, 25); // prettier-ignore
    marcher(j, lieu('re14'), t, 6);
    expect(j.mort).toBeNull();
    expect(length(sub(j.etat.p, lieu('re14')))).toBeLessThan(1);
  });
});

describe('Reflux : le Pilier du temps (re15)', () => {
  const { pilier } = o;
  const eclats = pilier.pieces.filter((x) => x.trajets.length);

  it('il montre Remous, au degré près, quand elle est au plus haut', () => {
    const vers = (t: number): Vec3 => versCorps(monde.rails, 'reflux', pilier.pied, 'remous', t);
    expect(dot(vers(pilier.heure), pilier.axe)).toBeGreaterThan(Math.cos(Math.PI / 180));
    const n = normalize(pilier.pied);
    const h = (t: number): number => dot(vers(t), n);
    for (let t = 0; t < 1320; t += 20) expect(h(t)).toBeLessThan(h(pilier.heure) + 0.002);
    expect((Math.asin(dot(pilier.axe, n)) * 180) / Math.PI).toBeGreaterThan(20);
  });

  it('ses éclats tombent vraiment, vers l’avant, et restent au sol', () => {
    expect(eclats).toHaveLength(PILIER.eclats);
    for (const x of eclats) {
      const j = x.trajets[0]!;
      const n = normalize(j.de.p);
      const h = (t: number): number => dot(poseEn(x, t).p, n);
      const m = (j.t0 + j.t1) / 2;
      expect(j.t1).toBeLessThan(1320);
      expect(j.t1 - j.t0).toBeGreaterThan(0.3);
      expect((h(m + 0.02) - 2 * h(m) + h(m - 0.02)) / 0.0004).toBeCloseTo(-REFLUX.chute_ms2, 1);
      expect(length(j.a.p) - 400 - f.hauteur!(normalize(j.a.p), 0)).toBeLessThan(0.2);
    }
  });

  it('le vrai joueur va du lieu jusque sous le pilier, et le touche', () => {
    expect(f.sdf(add(lieu('re15'), scale(normalize(lieu('re15')), 1)), 0)).toBeGreaterThan(0.5);
    const j = new Joueur(monde, 'reflux', add(lieu('re15'), scale(normalize(lieu('re15')), 0.1)));
    marcher(j, pilier.pied, 1, 10);
    expect(j.mort).toBeNull();
    const ici = add(j.etat.p, scale(j.haut, 0.8));
    expect(o.mobiles.sdf(ici, 11)).toBeLessThan(0.6);
    expect(length(sub(j.etat.p, pilier.pied))).toBeGreaterThan(0.8);
  });
});
