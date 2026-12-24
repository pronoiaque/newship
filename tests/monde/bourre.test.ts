import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { BOURRE, JOUEUR, LIEUX, VAISSEAU } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { JONCTION_S, boutsDuFil, enRepere, filParti } from '../../src/monde/mondes/bourre/horloge';
import { PORTE } from '../../src/monde/mondes/bourre/devidoir';
import { PALIERS, azimutPorte } from '../../src/monde/mondes/bourre/rouet';
import { qRegard, qRot } from '../../src/physics/quat';
import {
  type Vec3,
  add,
  cross,
  dot,
  length,
  normalize,
  scale,
  sub,
  v3,
} from '../../src/physics/vec3';
import { type CommandesJoueur, Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { Vaisseau, commandesNeutres } from '../../src/physique/vaisseau';

const u = JSON.parse(readFileSync('content/universe.json', 'utf8')) as Universe;
const monde = new Monde(u);
const { rails, formes } = monde;
const DT = 1 / 60;
const pol = (r: number, a: number, y: number): Vec3 => v3(r * Math.cos(a), y, r * Math.sin(a));
const plat = (v: Vec3, n: Vec3): Vec3 => sub(v, scale(n, dot(v, n)));

/** Un vrai joueur, et de quoi le mener. */
class Marcheur {
  readonly j: Joueur;
  choc = 0;
  constructor(
    readonly corps: string,
    p: Vec3,
    public t: number,
  ) {
    this.j = new Joueur(monde, corps, p);
  }
  get p(): Vec3 {
    return this.j.etat.p;
  }
  pas(c: Partial<CommandesJoueur> = {}): void {
    this.t += DT;
    this.j.pas(DT, this.t, { ...commandesJoueurNeutres(), ...c });
    this.choc = Math.max(this.choc, this.j.dernierAtterrissage);
    const f = formes.get(this.corps)!;
    const milieu = v3(this.p.x + this.j.haut.x * 0.6, this.p.y + this.j.haut.y * 0.6, this.p.z + this.j.haut.z * 0.6); // prettier-ignore
    expect(f.sdf(milieu, this.t), `dans la matière à ${this.t.toFixed(1)} s`).toBeGreaterThan(-0.05); // prettier-ignore
  }
  attendre(s: number, jusque: () => boolean = () => false): boolean {
    for (let i = 0; i < s / DT; i++) {
      if (jusque()) return true;
      this.pas();
    }
    return jusque();
  }
  /** Marche vers un point (qui peut bouger), au sol ou en l'air. */
  aller(vers: (t: number) => Vec3, fini: () => boolean, s: number, allure = 1): boolean {
    for (let i = 0; i < s / DT; i++) {
      if (fini()) return true;
      const d = plat(sub(vers(this.t), this.p), this.j.haut);
      const l = length(d);
      if (l > 0.05) this.j.cap = scale(d, 1 / l);
      this.pas({ deplacement: { x: 0, y: allure * Math.min(1, l) } });
    }
    return fini();
  }
  /** Vole au jetpack vers un point, à `v` m/s. */
  voler(vers: Vec3, fini: () => boolean, s: number, v = 4): boolean {
    for (let i = 0; i < s / DT; i++) {
      if (fini()) return true;
      const d = sub(vers, this.p);
      const but = scale(normalize(d), Math.min(v, length(d)));
      const g = this.j.gravite;
      const e = this.j.etat.v;
      const a = v3((but.x - e.x) * 2 - g.x, (but.y - e.y) * 2 - g.y, (but.z - e.z) * 2 - g.z);
      const k = 1 / JOUEUR.jetpack;
      const [x, y, z] = [dot(a, this.j.droite()) * k, dot(a, this.j.haut) * k, dot(a, this.j.cap) * k]; // prettier-ignore
      const n = Math.max(1, Math.hypot(x, y, z));
      this.pas({ jetpack: v3(x / n, y / n, z / n) });
    }
    return fini();
  }
  loinDe(p: Vec3): number {
    return length(sub(p, this.p));
  }
  loin(lieu: string): number {
    return length(sub(formes.get(this.corps)!.ancres!.get(lieu)!, this.p));
  }
}

const F = BOURRE.fuseau;
const D = BOURRE.devidoir;
const O = BOURRE.rouet;
const g = (id: string, p: Vec3): Vec3 => formes.get(id)!.graviteLocale!(p, 0, rails.def(id).mu);

describe('Fuseau', () => {
  it('culbute bout sur bout en 30 s, le grand axe dans le plan des orbites', () => {
    const axe = (t: number): Vec3 => qRot(rails.rotation('fuseau', t), v3(0, 1, 0));
    for (const t of [0, 7, 100]) expect(axe(t).y).toBeCloseTo(0, 9);
    expect(dot(axe(0), axe(7.5))).toBeCloseTo(0, 6);
    expect(dot(axe(0), axe(15))).toBeCloseTo(-1, 6);
    expect(dot(axe(0), axe(30))).toBeCloseTo(1, 6);
  });

  it('la pesanteur va à la pointe la plus proche, nulle à la taille, sous 6 m/s²', () => {
    const f = formes.get('fuseau')!;
    for (let y = -85; y <= 85; y += 5)
      for (const k of [0, 0.5, 0.95]) {
        const p = pol(k * 41 * Math.cos((Math.PI / 2) * (y / F.long_m)) ** 0.9, 1.1, y);
        if (f.sdf(p, 0) < 0) continue;
        const a = g('fuseau', p);
        expect(length(a)).toBeLessThan(6);
        if (y === 0) expect(length(a)).toBeLessThan(0.1);
        else expect(a.y * Math.sign(y), `${y}`).toBeGreaterThan(0.1);
      }
    for (const s of [-1, 1]) expect(g('fuseau', v3(0, s * F.long_m, 0)).y * s).toBeCloseTo(5.13, 1);
  });

  it.each([
    ['fu1', 1],
    ['fu4', -1],
  ] as const)('on entre par une baie, on franchit la taille, on tombe jusqu’à %s', (lieu, s) => {
    const m = new Marcheur('fuseau', pol(47.1, 0.36, 0), 40);
    expect(m.attendre(3, () => m.j.auSol)).toBe(true);
    expect(m.voler(pol(49, Math.PI / 6, 0), () => m.loinDe(pol(49, Math.PI / 6, 0)) < 1, 20)).toBe(true); // prettier-ignore
    expect(m.voler(pol(33, Math.PI / 6, 0), () => length(m.p) < 34, 20)).toBe(true);
    expect(m.voler(pol(8, 0.5, s * 6), () => m.p.y * s > 5, 20, 5)).toBe(true);
    // En se tenant dans l'axe, on évite les anneaux.
    m.aller(
      () => v3(0, m.p.y, 0),
      () => m.j.auSol && m.loin(lieu) < LIEUX.rayonDecouverte,
      40,
    );
    expect(m.j.mort).toBeNull();
    expect(m.loin(lieu)).toBeLessThan(LIEUX.rayonDecouverte);
    // On se fait mal, on n'en meurt pas.
    expect(m.choc).toBeGreaterThan(JOUEUR.atterrissageDegats);
    expect(m.choc).toBeLessThan(JOUEUR.atterrissageMort);
  });

  it('la Carte des fils (fu5) se lit debout sur son anneau', () => {
    const f = formes.get('fuseau')!;
    const but = f.ancres!.get('fu5')!;
    const m = new Marcheur('fuseau', pol(20, 1.24, -4), 40);
    m.voler(v3(but.x, but.y + 2, but.z), () => m.p.y < but.y + 2.5, 30, 6);
    m.voler(v3(but.x, but.y + 0.3, but.z), () => m.j.auSol, 12, 2.5);
    expect(m.attendre(3, () => m.j.auSol)).toBe(true);
    m.attendre(5);
    expect(m.loin('fu5')).toBeLessThan(3);
    expect(m.j.blessure).toBe(0);
  });
});

describe('Dévidoir', () => {
  const az = (t: number): number => {
    const d = sub(rails.position('rouet', t), rails.position('devidoir', t));
    const l = enRepere(d, v3(), rails.rotation('devidoir', t));
    return Math.atan2(l.z, l.x);
  };
  const o = formes.get('devidoir')!.outil!;

  it('perd un tour de 251 m en 2:20, et le fil part toujours vers Rouet', () => {
    expect(2 * Math.PI * D.rayon_m).toBeCloseTo(251.3, 1);
    expect(filParti(140) / (2 * Math.PI)).toBeCloseTo(1, 9);
    expect(JONCTION_S).toBe(840);
    // Le tambour tourne dessous d'autant que le fil est parti.
    for (const t of [0, 100, 555]) {
      const tour = ((az(t + 35) - az(t) + 4 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI);
      expect(tour).toBeCloseTo(0.25, 2);
    }
    expect(az(1200)).toBeCloseTo(az(840), 6);
    // Le brin quitte le tambour là où commence ce qui reste enroulé.
    for (const t of [30, 400, 700]) {
      const bout = pol(D.rayon_m + 0.4, filParti(t), filParti(t) / (2 * Math.PI) - D.tours);
      expect(o.distanceA('renvoi', bout, t)).toBeLessThan(0);
      expect(o.distanceA('fil', pol(D.rayon_m + 0.4, filParti(t) - 0.2, bout.y), t)).toBeGreaterThan(0.4); // prettier-ignore
    }
  });

  it('le fil touche Rouet à 14:00 ± 1 s, à moins de 2 m de la jante', () => {
    const ecart = (t: number): number => {
      const { bout } = boutsDuFil(rails, t);
      const l = enRepere(bout, rails.position('rouet', t), rails.rotation('rouet', t));
      return formes.get('rouet')!.sdf(l, t);
    };
    expect(ecart(840)).toBeLessThan(2);
    // Avant la dernière seconde, il manque encore plus d'un mètre de fil.
    expect(ecart(839) - ecart(840)).toBeGreaterThan(1);
    expect(ecart(838)).toBeGreaterThan(4);
    for (let t = 841; t < 1320; t += 13) expect(ecart(t)).toBeLessThan(2);
  });

  const devantLaPorte = (t: number): Marcheur => new Marcheur('devidoir', pol(D.rayon_m + 0.1, PORTE.a, -7.2), t); // prettier-ignore
  const surLaPorte = (): Vec3 => pol(D.rayon_m, PORTE.a, PORTE.y);

  it('la porte du Mécanisme est fermée avant 9:20, et le vrai joueur n’y passe pas', () => {
    const m = devantLaPorte(150);
    // Il s'obstine de 2:30 à 9:19, en marchant en rond sur la porte.
    while (m.t < 559) {
      const k = m.t * 1.3;
      m.aller(() => pol(D.rayon_m, PORTE.a + 0.03 * Math.sin(k), PORTE.y + 0.8 * Math.cos(k)), () => false, 0.5); // prettier-ignore
      m.j.o2 = JOUEUR.o2_s;
      expect(Math.hypot(m.p.x, m.p.z), `${m.t}`).toBeGreaterThan(D.rayon_m - 1);
    }
    expect(m.j.mort).toBeNull();
  }, 120_000);

  it('à 9:20 elle est libre : on tombe au Mécanisme (dv2), puis on passe aux poulies (dv4)', () => {
    const m = devantLaPorte(566);
    expect(m.aller(surLaPorte, () => Math.hypot(m.p.x, m.p.z) < 36, 20, 0.6)).toBe(true);
    expect(m.attendre(20, () => m.j.auSol)).toBe(true);
    expect(m.j.blessure).toBe(0);
    const dv2 = formes.get('devidoir')!.ancres!.get('dv2')!;
    expect(
      m.aller(
        () => dv2,
        () => m.loin('dv2') < 3,
        20,
      ),
    ).toBe(true);
    // Le passage du mur, puis le tour du noyau.
    const seuil = (y: number) => () => pol(D.noyau_m, (62 * Math.PI) / 180, y);
    expect(m.aller(seuil(1.5), () => length(sub(seuil(1.5)(), m.p)) < 0.6, 40)).toBe(true);
    expect(m.aller(seuil(7), () => m.p.y > 6, 20)).toBe(true);
    for (const a of [100, 140, 180, 214])
      expect(m.aller(() => pol(D.noyau_m, (a * Math.PI) / 180, 7), () => Math.abs(Math.atan2(m.p.z, m.p.x) - (((a + 180) % 360) - 180) * (Math.PI / 180)) < 0.06, 20), `${a}`).toBe(true); // prettier-ignore
    expect(m.loin('dv4')).toBeLessThan(LIEUX.rayonDecouverte);
    expect(m.j.mort).toBeNull();
    expect(m.t).toBeLessThan(JONCTION_S);
  });

  it('les neuf poulies tournent jusqu’à la jonction et portent le joueur', () => {
    const roues = o.groupes.filter((x) => x.nom.startsWith('poulie-'));
    expect(roues.length).toBe(9);
    for (const r of roues) {
      const rayon = r.elements[0]!.rayon;
      expect(rayon * 2).toBeGreaterThan(2.9);
      expect(rayon * 2).toBeLessThan(8.7);
      expect(r.tourne!.fin).toBe(840);
    }
    const c = roues[2]!.tourne!.centre;
    const a = Math.atan2(c.z, c.x);
    const m = new Marcheur('devidoir', pol(Math.hypot(c.x, c.z) + 4.1, a, c.y), 700);
    const depart = { ...m.p };
    m.attendre(2);
    expect(length(sub(m.p, depart))).toBeGreaterThan(1);
  });

  it('dv1 et dv3 sont sur le tambour, sans attendre', () => {
    for (const id of ['dv1', 'dv3']) {
      const p = formes.get('devidoir')!.ancres!.get(id)!;
      const m = new Marcheur('devidoir', scale(p, 1.004), 20);
      m.attendre(4);
      expect(m.j.auSol).toBe(true);
      expect(m.loin(id)).toBeLessThan(1);
    }
  });

  it('la pesanteur tient partout, dehors comme dans les salles', () => {
    for (let r = 16; r < 60; r += 4)
      for (let y = -24; y <= 24; y += 4) expect(length(g('devidoir', pol(r, 0.3, y)))).toBeLessThan(5); // prettier-ignore
  });
});

describe('Rouet', () => {
  it('sur la bande de roulement : 3 m/s² sous les pieds, et jamais plus de 5 ailleurs', () => {
    expect(length(g('rouet', v3(O.jante_m, 0, 0)))).toBeCloseTo(3, 1);
    for (let r = 1; r < 160; r += 3) expect(length(g('rouet', pol(r, 0.4, 2)))).toBeLessThan(5);
  });

  it('un joueur immobile sur la jante y reste pendant dix tours', () => {
    const m = new Marcheur('rouet', pol(O.jante_m + 0.05, 2, 0), 100);
    m.attendre(1);
    const p = { ...m.p };
    for (let i = 0; i < 10; i++) {
      m.attendre(60);
      m.j.o2 = JOUEUR.o2_s;
      expect(m.j.auSol).toBe(true);
      expect(length(sub(m.p, p))).toBeLessThan(0.5);
    }
    expect(m.j.blessure).toBe(0);
  }, 60_000);

  it('la porte du moyeu, immobile, passe sous le sas à 0:30 puis chaque minute', () => {
    const f = formes.get('rouet')!;
    const libre = (t: number): boolean => f.sdf(v3(21.6, 0, 0), t) > 1;
    for (const t of [30, 90, 750]) expect(libre(t)).toBe(true);
    for (const t of [0, 20, 40, 60, 105]) expect(libre(t)).toBe(false);
    expect(Math.cos(azimutPorte(30, 60))).toBeCloseTo(1, 9);
  });

  const auSas = (t: number): Marcheur => {
    const m = new Marcheur('rouet', pol(O.jante_m + 0.05, -0.09, 0), t);
    m.attendre(0.5);
    expect(m.loin('ro1')).toBeLessThan(3);
    // La trappe, puis sept paliers en quinconce.
    expect(
      m.aller(
        () => pol(O.jante_m, 0, 0),
        () => m.p.x < O.jante_m - 2,
        10,
        0.6,
      ),
    ).toBe(true);
    PALIERS.forEach((x, i) => {
      expect(
        m.attendre(8, () => m.j.auSol),
        `palier ${x}`,
      ).toBe(true);
      expect(m.p.x).toBeGreaterThan(x - 1);
      const y = i % 2 ? -1 : 1;
      expect(m.aller(() => v3(m.p.x, y * 1.75, 0), () => m.p.x < x - 1.6, 10, 0.7), `sortie ${x}`).toBe(true); // prettier-ignore
    });
    expect(m.attendre(8, () => m.j.auSol)).toBe(true);
    expect(m.j.blessure).toBe(0);
    return m;
  };

  it('de ro1 au nœud (ro2) et à la rosace (ro3), par la trappe et la porte alignée', () => {
    const m = auSas(100);
    // Debout au milieu du sas, sur la coque qui défile : elle s'ouvre toute seule.
    const milieu = (): Vec3 => v3(23, 0, 0);
    expect(m.aller(milieu, () => length(m.p) < 19, 75)).toBe(true);
    const phase = (m.t % 60) - 30;
    expect(Math.abs(phase)).toBeLessThan(4);
    expect(m.attendre(10, () => m.j.auSol)).toBe(true);
    for (const id of ['ro2', 'ro3']) {
      const but = formes.get('rouet')!.ancres!.get(id)!;
      expect(
        m.aller(
          () => but,
          () => m.loin(id) < 3.6,
          30,
        ),
        id,
      ).toBe(true);
    }
    expect(m.j.mort).toBeNull();
    expect(m.j.blessure).toBe(0);
  });

  it('sur le nœud, le regard suit les murs : le moyeu paraît immobile', () => {
    const m = new Marcheur('rouet', v3(0, O.noeud_m + 0.05, 0.01), 200);
    m.attendre(1);
    const cap = (): Vec3 => qRot(rails.rotation('rouet', m.t), m.j.cap);
    const avant = cap();
    m.attendre(20);
    expect(dot(avant, cap())).toBeGreaterThan(0.99);
    expect(length(cross(avant, cap()))).toBeLessThan(0.1);
  });

  it('attendre dans le sas ne blesse personne : la porte ne cisaille pas', () => {
    for (const dt of [0, 0.8, 1.6, 2.4, 3.2]) {
      const m = new Marcheur('rouet', v3(23.2, 0, 0), 86.6 + dt);
      m.attendre(62);
      expect(m.j.mort, `${dt}`).toBeNull();
      expect(m.j.blessure).toBe(0);
    }
  });
});

describe('Quenouille', () => {
  const f = formes.get('quenouille')!;
  const feu = f.outil!.options.feu!;
  const Q = BOURRE.quenouille;
  const hz = (a: number, y = 0): Vec3 => normalize(pol(1, a, y));
  afterEach(() => feu.eteindre());

  /** Une Nasse au-dessus des fibres, tuyère vers le sol. */
  const nasse = (d: Vec3, haut_m: number, v: number): Vaisseau => {
    const sol = monde.formes.poser('quenouille', d, 0);
    const ref = Math.abs(d.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0);
    const n = new Vaisseau(monde, {
      corps: 'quenouille',
      p: add(sol, scale(d, VAISSEAU.rayonCoque + haut_m)),
      v: scale(d, -v),
      q: qRegard(normalize(plat(ref, d)), d),
    });
    n.vol = 'APPROCHE';
    return n;
  };
  /** Vole comme `Jeu.volerPas` : le feu voit la poussée de chaque pas. */
  const voler = (n: Vaisseau, t0: number, s: number): number | null => {
    for (let i = 1; i <= s / DT; i++) {
      const t = t0 + i * DT;
      n.pas(DT, t, commandesNeutres());
      if (feu.souffler(n.etat.p, VAISSEAU.rayonCoque, n.intensitePoussee, t)) return t;
      if (n.vol === 'POSE') break;
    }
    return null;
  };

  it('sans contact moteur, aucun point ne brûle', () => {
    for (let i = 0; i < 400; i++) {
      const y = 1 - (2 * (i + 0.5)) / 400;
      const d = normalize(pol(Math.sqrt(1 - y * y), i * 2.399963, y));
      for (const t of [0, 300, 900, 1320]) {
        expect(feu.brule(d, t)).toBe(0);
        expect(feu.ardeur(scale(d, 40), t)).toBe(0);
      }
      expect(f.sdf(scale(d, 41), 1320)).toBe(f.sdf(scale(d, 41), 0));
    }
  });

  it('se poser moteur coupé garde le manteau ; la pose aidée, moteur allumé, y met le feu', () => {
    const doux = nasse(hz(2.6), 3.2, 0.4);
    doux.assistance = false;
    expect(voler(doux, 100, 20)).toBeNull();
    expect(doux.vol).toBe('POSE');
    expect(doux.degats).toBe(0);
    expect(feu.depart).toBeNull();
    const chaud = nasse(hz(2.6), 30, 3);
    const t = voler(chaud, 200, 60);
    expect(t).not.toBeNull();
    expect(feu.depart!.t).toBe(t);
    // La date ne change plus : un second passage n'y ajoute rien.
    expect(feu.souffler(chaud.etat.p, VAISSEAU.rayonCoque, 1, t! + 50)).toBe(false);
  });

  it('se poser dans une clairière, même moteur allumé, ne brûle rien', () => {
    const l = monde.formes.poser('quenouille', v3(0, Math.sin(0.119), Math.cos(0.119)), 0);
    expect(voler(nasse(normalize(l), 20, 2), 100, 60)).toBeNull();
  });

  it('le front avance à 0,8 m/s et fait le tour en trois minutes', () => {
    feu.depart = { t: 100, d: hz(1) };
    for (const a of [0.5, 1.5, 3]) {
      const arrive = 100 + (a * Q.arc_m) / Q.feu_ms;
      expect(feu.brule(hz(1 + a), arrive - 0.1)).toBe(0);
      expect(feu.brule(hz(1 + a), arrive + 5.1)).toBe(1);
    }
    expect(feu.brule(hz(1 + Math.PI), 100 + 183)).toBe(1);
    expect(feu.brule(hz(1), 99)).toBe(0);
  });

  const seuil = -Math.PI / 6;

  it('les fibres bouchent l’entrée ; on s’y enfonce jusqu’à la taille', () => {
    const m = new Marcheur('quenouille', pol(45, seuil, 0), 100);
    m.attendre(20);
    expect(m.j.auSol).toBe(true);
    // Un mètre au-dessus du bois, sous deux mètres de fibres.
    expect(length(m.p)).toBeGreaterThan(38.5);
    expect(length(m.p)).toBeLessThan(40);
    expect(m.j.blessure).toBe(0);
  });

  it('après le feu, on tombe jusqu’au Cœur (qu3) et l’on en ressort au jetpack', () => {
    feu.depart = { t: 100, d: hz(seuil + 0.6) };
    const m = new Marcheur('quenouille', pol(43, seuil, 0.2), 300);
    expect(m.attendre(30, () => m.j.auSol && m.loin('qu3') < 3)).toBe(true);
    expect(m.j.mort).toBeNull();
    expect(m.choc).toBeLessThan(JOUEUR.atterrissageDegats);
    m.attendre(2);
    // Un saut décolle les semelles, le jetpack fait le reste.
    m.pas({ sauter: true });
    expect(m.voler(pol(42, seuil, 0), () => length(m.p) > 40, 30, 6)).toBe(true);
  });

  it('le front brûle qui l’attend, pas qui le traverse en courant', () => {
    const d = hz(2.6);
    feu.depart = { t: 100, d: hz(2) };
    const sol = monde.formes.poser('quenouille', d, 0);
    const m = new Marcheur('quenouille', add(sol, scale(d, 0.05)), 125);
    m.attendre(20);
    expect(m.j.blessure).toBeGreaterThan(0.5);
    const c = new Marcheur('quenouille', add(sol, scale(d, 0.05)), 130);
    c.aller(
      () => scale(hz(2), 40),
      () => feu.brule(normalize(c.p), c.t) === 1,
      20,
    );
    expect(c.j.mort).toBeNull();
    expect(c.j.blessure).toBeLessThan(0.4);
  });
});
