import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { CENDRE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { construireTuile, directionCube } from '../../src/monde/forme/maillage';
import { dirLatLon } from '../../src/monde/forme/repereCorps';
import { Monde } from '../../src/monde/monde';
import { voitDisque } from '../../src/monde/mondes/cendre';
import { coder, decoder } from '../../src/monde/mondes/cendreManteau';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { longueurOmbreJoueur } from '../../src/monde/mondes/cendre';
import { poserLieux } from '../../src/jeu/lieux';
import { placerSupports, supportAPortee } from '../../src/monde/supports';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('cendre')!;
const sol = f.epluche!;
const cr = f.creusements!;
const R = f.rayon;
const DEG = Math.PI / 180;
const DT = 1 / 30;
const lieu = (id: string): Vec3 => {
  const p = monde.univers.lieux.find((l) => l.id === id)!.position!;
  return dirLatLon(p.lat, p.lon);
};
const dirs = Array.from({ length: 500 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 500;
  const r = Math.sqrt(1 - y * y);
  return { x: r * Math.cos(i * 2.399963), y, z: r * Math.sin(i * 2.399963) };
});
const est = (d: Vec3): Vec3 => normalize({ x: -d.z, y: 0, z: d.x });
/** Longitude (rad) du premier rayon et du dernier, à une latitude. */
const aube = (t: number, c = 1): number => sol.ciel(t).theta + sol.demiJour(c, sol.ciel(t).sinus);
const poser = (d: Vec3, t: number, h = 0.1): Vec3 => scale(d, R + f.hauteur!(d, t) + h);
/** Première tombée du jour (s) en un lieu, après `t0`. */
const tombee = (d: Vec3, t0: number): number => {
  let t = t0;
  while (!(sol.heure(d, t) < 0 && sol.heure(d, t - 1) > 0)) t++;
  return t;
};
const part = (p: Vec3, t: number, bord = 0.98): number =>
  [0, 1, 2, 3, 4, 5, 6].filter((k) => voitDisque(sol, (q) => f.sdf(q, t), p, t, k, bord)).length;

describe('Cendre : la nuit accélère', () => {
  it('l’angle est celui du rail', () => {
    for (let t = 0; t < 890; t += 37) {
      const v = normalize(
        sub(monde.rails.position('veilleuse', t), monde.rails.position('cendre', t)),
      );
      const { theta, sinus } = sol.ciel(t);
      expect(dot(v, { x: Math.cos(theta), y: 0, z: Math.sin(theta) })).toBeCloseTo(1, 9);
      expect(sinus).toBeCloseTo(
        monde.rails.rayon('veilleuse', t) / length(monde.rails.position('cendre', t)),
        9,
      );
    }
  });

  it('durée des tours et vitesse de l’ombre : le tableau de la fiche, à 5 % près', () => {
    const tours = [0];
    const theta0 = sol.ciel(0).theta;
    for (let t = 0; t < 860; t += 0.25)
      if (sol.ciel(t).theta - theta0 >= 2 * Math.PI * tours.length) tours.push(t);
    const fiche = [
      [291, 3.9],
      [214, 5.3],
      [172, 6.6],
      [147, 7.7],
    ] as const;
    fiche.forEach(([duree, vitesse], i) => {
      const d = tours[i + 1]! - tours[i]!;
      expect(Math.abs(d / duree - 1)).toBeLessThan(0.05);
      expect(Math.abs((2 * Math.PI * R) / d / vitesse - 1)).toBeLessThan(0.05);
      // Le bord de l'aube va un peu plus vite que l'étoile : son disque grandit.
      const aubes = (R * (aube(tours[i + 1]!) - aube(tours[i]!))) / d;
      expect(Math.abs(aubes / vitesse - 1)).toBeLessThan(0.05);
    });
  });

  it('la face du jour touche l’étoile à 12:21', () => {
    let t = 700;
    while (
      length(monde.rails.position('cendre', t)) - monde.rails.rayon('veilleuse', t) > R &&
      t < 900
    )
      t += 0.5;
    expect(Math.abs(t - 741)).toBeLessThan(3);
  });
});

describe('Cendre : le sol perd', () => {
  it('jamais il ne remonte, et chaque lieu perd deux couches au plus', () => {
    let perdus = 0;
    for (const d of dirs) {
      let h = f.hauteur!(d, 0);
      const c = sol.couches(d);
      expect(c.haut + c.bas).toBeLessThanOrEqual(CENDRE.haut_m + CENDRE.bas_m);
      for (let t = 4; t <= 896; t += 4) {
        const g = f.hauteur!(d, t);
        expect(g).toBeLessThanOrEqual(h + 1e-9);
        h = g;
      }
      expect(h).toBeCloseTo(f.sec!.hauteur!(d, 0), 6);
      if (c.haut + c.bas > 1) perdus++;
    }
    expect(perdus / dirs.length).toBeGreaterThan(0.3);
  });

  it('à 8:00, la première couche est partie ; à 11:00, presque tout', () => {
    const reste = (t: number): number => dirs.reduce((s, d) => s + sol.epaisseur(d, t), 0);
    const tout = reste(0);
    expect(reste(480) / tout).toBeGreaterThan(0.4);
    expect(reste(480) / tout).toBeLessThan(0.7);
    expect(reste(660) / tout).toBeLessThan(0.05);
  });

  it('la couche part à l’aube, pas avant', () => {
    for (const d of dirs) {
      if (sol.couches(d).haut < 1) continue;
      for (let t = 0; t < 420; t += 6)
        if (sol.epaisseur(d, t + 6) < sol.epaisseur(d, t) - 1e-6)
          expect(sol.heure(d, t + 6)).toBeGreaterThan(0);
    }
  });

  it('les lieux ne bougent pas : aucun ne disparaît avant son heure', () => {
    for (const id of ['ce1', 'ce2', 'ce3', 'ce6', 'ce7'])
      for (const t of [0, 300, 600, 720]) expect(sol.epaisseur(lieu(id), t)).toBe(0);
    for (const m of monde.monuments.filter((x) => x.corps === 'cendre'))
      expect(sol.epaisseur(m.haut, 0)).toBe(0);
  });

  it('le champ ne ment pas : jamais de matière bien plus près qu’annoncé', () => {
    let faux = 0;
    for (const t of [0, 210, 540])
      for (const [i, d] of dirs.entries())
        for (const h of [0.6, 2, 6]) {
          const p = scale(d, R + f.hauteur!(d, t) + h);
          const s = f.sdf(p, t);
          for (const e of [dirs[(i * 7 + 3) % 500]!, dirs[(i * 11 + 90) % 500]!, scale(d, -1)])
            if (f.sdf(add(p, scale(e, s * 0.9)), t) < -0.08) faux++;
        }
    expect(faux / (3 * 500 * 9)).toBeLessThan(0.002);
  });

  it('l’image suit le contact, à tout instant', () => {
    for (const [h, b, k] of [
      [2.3, 2, 0.5],
      [0, 0, 1],
      [0.4, 1.99, 0.02],
    ] as const) {
      const c = decoder(Math.fround(coder(h, b, k)));
      expect(Math.abs(c.haut - h)).toBeLessThan(0.02);
      expect(Math.abs(c.bas - b)).toBeLessThan(0.02);
    }
    // Une tuile fine bien couverte.
    let mieux = { note: 0, k: { face: 0, niveau: 5, ix: 0, iy: 0 } };
    for (let face = 0; face < 6; face++)
      for (let ix = 0; ix < 32; ix += 2)
        for (let iy = 0; iy < 32; iy += 2) {
          const c = sol.couches(directionCube(face, (ix + 0.5) / 16 - 1, (iy + 0.5) / 16 - 1));
          if (c.haut + c.bas > mieux.note)
            mieux = { note: c.haut + c.bas, k: { face, niveau: 5, ix, iy } };
        }
    expect(mieux.note).toBeGreaterThan(4);
    const m = construireTuile(f, mieux.k, 24, 0);
    for (let t = 0; t < 800; t += 60)
      for (let v = 0; v < 625; v++) {
        const p = {
          x: m.positions[v * 3]! + m.centre.x,
          y: m.positions[v * 3 + 1]! + m.centre.y,
          z: m.positions[v * 3 + 2]! + m.centre.z,
        };
        const d = normalize(p);
        const e = decoder(m.manteau![v * 4 + 3]!);
        const r = sol.restes(d, t);
        const image = length(p) + e.haut * r.haut + e.bas * r.bas - R;
        const vrai = f.hauteur!(d, t);
        expect(image).toBeLessThan(vrai + 0.05);
        expect(image).toBeGreaterThan(vrai - 0.7);
      }
  });
});

describe('Cendre : courir avec la nuit, avec le vrai scaphandre', () => {
  /**
   * Suit la nuit vers l'est, sur le parallèle `lat`, en partant `avance` mètres devant l'aube. Rend
   * l'heure de la mort, ou null. S'arrête quand il rattrape le soir.
   */
  const suivre = (
    t0: number,
    t1: number,
    courir: boolean,
    avance = 25,
    lat = 12,
  ): { mort: number | null; dose: number; j: Joueur } => {
    const c = Math.cos(lat * DEG);
    const lon = aube(t0, c) + avance / (R * c);
    const d0 = { x: c * Math.cos(lon), y: Math.sin(lat * DEG), z: c * Math.sin(lon) };
    const j = new Joueur(monde, 'cendre', poser(d0, t0));
    let dose = 0;
    for (let t = t0; t < t1; t += DT) {
      const d = normalize(j.etat.p);
      // Cap : l'est, ramené doucement sur le parallèle.
      const nord = cross(est(d), d);
      const s = Math.sign(nord.y) || 1;
      const cap = add(est(d), scale(nord, s * 6 * (Math.sin(lat * DEG) - d.y)));
      j.cap = normalize(sub(cap, scale(j.haut, dot(cap, j.haut))));
      const soir = sol.ciel(t).theta - sol.demiJour(c, sol.ciel(t).sinus);
      let reste = soir - Math.atan2(d.z, d.x);
      reste -= 2 * Math.PI * Math.floor(reste / (2 * Math.PI));
      const avancer = reste * R * c > 30 ? 1 : 0;
      j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: avancer }, courir });
      dose = Math.max(dose, j.brulure);
      if (j.mort) return { mort: t, dose, j };
    }
    return { mort: null, dose, j };
  };

  it('au premier tour, marcher suffit', () => {
    const r = suivre(0, 290, false);
    expect(r.mort).toBeNull();
    expect(r.dose).toBeLessThan(0.05);
  });

  it('au deuxième tour, marcher ne suffit plus', () => {
    const r = suivre(290, 505, false);
    expect(r.mort).not.toBeNull();
    expect(r.j.mort).toBe('soleil');
  });

  it('courir suffit encore au quatrième tour, jusqu’à 12:00', () => {
    for (const [a, b] of [
      [290, 505],
      [505, 676],
      [676, 720],
    ] as const) {
      const r = suivre(a, b, true);
      expect(r.mort, `départ à ${a} s`).toBeNull();
    }
  });

  it('immobile en plein soleil, on meurt en six secondes ; à l’ombre, on guérit', () => {
    const t0 = 60;
    // Sous l'étoile, à midi.
    const { theta } = sol.ciel(t0);
    const d = dirLatLon(12, (theta / DEG) % 360);
    const j = new Joueur(monde, 'cendre', poser(d, t0));
    let t = t0;
    while (!j.mort && t < t0 + 20) j.pas(DT, (t += DT), commandesJoueurNeutres());
    expect(j.mort).toBe('soleil');
    expect(t - t0).toBeGreaterThan(5.9);
    expect(t - t0).toBeLessThan(6.6);
    const nuit = new Joueur(monde, 'cendre', poser(dirLatLon(12, theta / DEG + 180), t0));
    nuit.brulure = 0.9;
    for (let k = 0; k < 11 / DT; k++) nuit.pas(DT, t0 + k * DT, commandesJoueurNeutres());
    expect(nuit.mort).toBeNull();
    expect(nuit.brulure).toBe(0);
  });

  it('la Nasse et l’ombre d’un relief protègent', () => {
    const t0 = 60;
    const d = dirLatLon(12, sol.ciel(t0).theta / DEG);
    const abrite = new Joueur(monde, 'cendre', poser(d, t0));
    abrite.abri = true;
    for (let k = 0; k < 9 / DT; k++) abrite.pas(DT, t0 + k * DT, commandesJoueurNeutres());
    expect(abrite.mort).toBeNull();
    // Un mur dressé entre l'étoile et lui.
    const j = new Joueur(monde, 'cendre', poser(d, t0));
    j.obstacle = (_c, p) => Math.abs(length(p) - length(poser(d, t0)) - 4) - 0.3;
    for (let k = 0; k < 9 / DT; k++) j.pas(DT, t0 + k * DT, commandesJoueurNeutres());
    expect(j.mort).toBeNull();
    expect(j.brulure).toBe(0);
  });
});

describe('Cendre : la Tranchée d’ombre', () => {
  const pied = [cr.etapes['ombre-pied-sud']!, cr.etapes['ombre-pied-nord']!] as const;
  const milieu = cr.sites.get('ce6')!;

  it('le fond reste à l’ombre jusqu’à 12:00, disque entier compris', () => {
    // Du pied d'une rampe à l'autre, moins les douze mètres où elle s'ouvre.
    const rep = cr.cavites.find((z) => z.nom === 'tranchee-d-ombre')!.repere;
    const y = length(milieu) - R;
    for (let z = -21; z <= 21; z += 7) {
      const d = rep.dir(3.5 * Math.sin(z / 14), z);
      for (const h of [0.3, 1.2]) {
        const p = scale(d, R + y + h);
        expect(f.sdf(p, 0)).toBeGreaterThan(0.1);
        for (let t = 0; t <= 720; t += 6) expect(part(p, t), `z ${z}, t ${t}`).toBe(0);
      }
    }
  });

  it('on y passe toute une journée sans une brûlure', () => {
    const j = new Joueur(monde, 'cendre', add(milieu, scale(normalize(milieu), 0.1)));
    for (let t = 60; t < 340; t += DT) j.pas(DT, t, commandesJoueurNeutres());
    expect(j.mort).toBeNull();
    expect(j.brulure).toBe(0);
  });

  /** Marche de point en point ; rend le temps mis, ou null. */
  const marcher = (pts: readonly Vec3[], t0: number, courir = false): number | null => {
    const j = new Joueur(monde, 'cendre', add(pts[0]!, scale(normalize(pts[0]!), 0.3)));
    let t = t0;
    for (const but of pts.slice(1)) {
      const fin = t + 60;
      while (length(sub(but, j.etat.p)) > 1.6) {
        const v = sub(but, j.etat.p);
        j.cap = normalize(sub(v, scale(j.haut, dot(v, j.haut))));
        j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 }, courir });
        t += DT;
        if (j.mort || t > fin) return null;
      }
    }
    return t - t0;
  };

  it('on la traverse à pied, d’une rampe à l’autre, sans sauter', () => {
    const chemin = (z: number): Vec3 => {
      const rep = cr.cavites.find((q) => q.nom === 'tranchee-d-ombre')!.repere;
      return scale(rep.dir(3.5 * Math.sin(z / 14), z), length(milieu));
    };
    const pts = [
      cr.etapes['ombre-sud']!,
      pied[0],
      ...[-22, -11, 0, 11, 22].map(chemin),
      pied[1],
      cr.etapes['ombre-nord']!,
    ];
    const t = tombee(lieu('ce6'), 60) + 15;
    expect(marcher(pts, t)).not.toBeNull();
    expect(marcher([...pts].reverse(), t)).not.toBeNull();
  });

  it('la galerie du Puits mène à la salle et en ressort, à pied', () => {
    const e = cr.etapes;
    const pts = ['galerie', 'galerie-bouche', 'galerie-1', 'galerie-2', 'galerie-3', 'salle'].map(
      (k) => e[k]!,
    );
    const t = tombee(normalize(pts[0]!), 60) + 15;
    expect(marcher(pts, t)).not.toBeNull();
    expect(marcher([...pts].reverse(), t)).not.toBeNull();
  });

  it('de la Tranchée à la Dernière stèle, dans une seule nuit, en courant', () => {
    // 370 m. Partir dès la tombée du jour, c'est rattraper le soir ; trop tard, c'est l'aube suivante.
    const t = tombee(lieu('ce6'), 480) + 25;
    const de = normalize(cr.etapes['ombre-nord']!);
    const vers = lieu('ce7');
    const [la, lb] = [Math.asin(de.y) / DEG, Math.asin(vers.y) / DEG];
    const [oa, ob] = [de, vers].map((d) => Math.atan2(d.z, d.x) / DEG) as [number, number];
    const pts = Array.from({ length: 13 }, (_, i) =>
      poser(dirLatLon(la + ((lb - la) * i) / 12, oa + ((ob + 360 - oa) * i) / 12), t, 0),
    );
    // La stèle barre le chemin : on s'arrête devant.
    pts[12] = poser(dirLatLon(lb, ob - 2.4), t, 0);
    const mis = marcher(pts, t, true);
    expect(mis).not.toBeNull();
    expect(sol.heure(vers, t + mis!)).toBeLessThan(0);
    expect(t + mis!).toBeLessThan(720);
  });
});

describe('Cendre : Puits, Mésange, stèle', () => {
  it('le pilier de feu descend une fois par tour, et seulement quand l’étoile est dans l’axe', () => {
    let passages = 0;
    let avant = 0;
    for (let t = 0; t < 676; t++) {
      const k = sol.pilier(t);
      if (k > 0.5 && avant <= 0.5) passages++;
      avant = k;
      const axe = scale(sol.puits!.axe, sol.puits!.bas + 1);
      if (k === 1) expect(voitDisque(sol, (q) => f.sdf(q, t), axe, t, 0, 0) || part(axe, t) >= 0).toBe(true); // prettier-ignore
    }
    expect(passages).toBe(3);
  });

  it('dans le pilier on brûle ; au pied du Thermomètre, non', () => {
    let t0 = 0;
    while (sol.pilier(t0) < 1) t0++;
    const axe = scale(sol.puits!.axe, sol.puits!.bas + 0.1);
    const j = new Joueur(monde, 'cendre', axe);
    for (let k = 0; k < 8 / DT; k++) j.pas(DT, t0 + k * DT, commandesJoueurNeutres());
    expect(j.mort).toBe('soleil');
    const ce5 = cr.sites.get('ce5')!;
    const l = new Joueur(monde, 'cendre', add(ce5, scale(normalize(ce5), 0.1)));
    for (let k = 0; k < 40 / DT; k++) l.pas(DT, t0 + k * DT, commandesJoueurNeutres());
    expect(l.mort).toBeNull();
    expect(l.brulure).toBe(0);
  });

  it('on entre dans la Mésange, on n’en traverse pas la coque', () => {
    const s = f.ouvragesCendre!.sculptures.find((x) => x.id === 'mesange')!;
    const dedans = s.versCorps({ x: 0.4, y: 1.4, z: -0.8 });
    expect(f.sdf(dedans, 0)).toBeGreaterThan(0.3);
    const but = s.versCorps({ x: 0, y: 0, z: -0.8 });
    const aller = (de: Vec3): number => {
      const j = new Joueur(monde, 'cendre', poser(normalize(s.versCorps(de)), 200, 0.2));
      for (let k = 0; k < 6 / DT; k++) {
        const v = sub(but, j.etat.p);
        j.cap = normalize(sub(v, scale(j.haut, dot(v, j.haut))));
        const loin = length(sub(v, scale(j.haut, dot(v, j.haut)))) > 0.5 ? 1 : 0;
        j.pas(DT, 200 + k * DT, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: loin } });
      }
      const q = s.versLocal(j.etat.p);
      return Math.hypot(q.x, q.z + 0.8);
    };
    expect(aller({ x: -8, y: 0, z: -0.8 })).toBeLessThan(1);
    expect(aller({ x: 9, y: 0, z: 1 })).toBeGreaterThan(2);
  });

  it('la stèle fait face à l’aube, et son dos abrite un moment', () => {
    const s = f.ouvragesCendre!.sculptures.find((x) => x.id === 'derniere-stele')!;
    expect(dot(s.ez, est(normalize(s.centre)))).toBeLessThan(-0.99);
    const derriere = s.versCorps({ x: 0, y: 0.8, z: -0.9 });
    const devant = s.versCorps({ x: 0, y: 0.8, z: 1.4 });
    // Quand le disque se lève en face d'elle.
    let t = 1;
    while (!(sol.heure(lieu('ce7'), t) > 0.7 && sol.heure(lieu('ce7'), t - 1) <= 0.7)) t++;
    expect(part(devant, t)).toBeGreaterThanOrEqual(3);
    expect(part(derriere, t)).toBeLessThan(part(devant, t));
  });
});

describe('Cendre : la fin (contact, mur de feu, engloutissement)', () => {
  it('passe de approche à contact vers 12:20–12:21, puis engloutie à 15:00', () => {
    expect(sol.etatFin(720).phase).toBe('approche');
    expect(sol.etatFin(720).fraction).toBe(0);
    expect(sol.etatFin(742).phase).toBe('contact');
    expect(sol.etatFin(742).profondeur_m).toBeGreaterThan(0);
    expect(sol.etatFin(850).fraction).toBeGreaterThan(0.5);
    expect(sol.etatFin(900).phase).toBe('engloutie');
    expect(sol.etatFin(900).fraction).toBe(1);
    expect(monde.rails.visible('cendre', 899.5)).toBe(true);
    expect(monde.rails.visible('cendre', 900)).toBe(false);
  });

  it('un vrai Joueur est tué par le mur de feu sur la face du jour puis englouti à 15:00', () => {
    const t0 = 840;
    const { theta } = sol.ciel(t0);
    const dJour = dirLatLon(0, theta / DEG);
    const j = new Joueur(monde, 'cendre', poser(dJour, t0));
    expect(sol.distanceMur(j.etat.p, t0)).toBeLessThan(0);
    j.abri = true;
    j.pas(DT, t0, commandesJoueurNeutres());
    expect(j.mort).toBe('soleil');
    expect(j.brulure).toBe(1);
    // Même sur la face de nuit, l'engloutissement de 15:00 est fatal.
    const dNuit = dirLatLon(0, theta / DEG + 180);
    const j2 = new Joueur(monde, 'cendre', poser(dNuit, 899));
    j2.abri = true;
    j2.pas(DT, 900, commandesJoueurNeutres());
    expect(j2.mort).toBe('soleil');
  });

  it('phrases, cairns, rampes et Rivage (ce1) sont effacés au fil des aubes', () => {
    const o = f.ouvragesCendre!;
    expect(o.ephemeres.length).toBeGreaterThanOrEqual(6);
    for (const e of o.ephemeres) {
      expect(sol.aubesPassees(e.dir, 0)).toBe(0);
      expect(sol.aubesPassees(e.dir, 720)).toBeGreaterThanOrEqual(e.aube);
    }
    const lieux = poserLieux(monde.univers, monde).filter((l) => l.corps === 'cendre');
    const supports = placerSupports(lieux, (c) => monde.formes.get(c));
    const ce1 = supports.find((s) => s.lieu === 'ce1')!;
    const ce7 = supports.find((s) => s.lieu === 'ce7')!;
    expect(supportAPortee(supports, 'cendre', ce1.p, () => 4, 0)).toBe(ce1);
    expect(supportAPortee(supports, 'cendre', ce1.p, () => 4, 650)).toBeNull();
    expect(supportAPortee(supports, 'cendre', ce7.p, () => 4, 650)).toBe(ce7);
  });

  it('l’ombre du joueur s’allonge vers le soir puis disparaît la nuit ; la lampe de la Mésange est dedans', () => {
    const midi = longueurOmbreJoueur(0.95, 0.5, 1.2);
    const soir = longueurOmbreJoueur(0.18, 0.5, 1.2);
    const rasant = longueurOmbreJoueur(0.02, 0.5, 1.2);
    expect(soir).toBeGreaterThan(midi * 4);
    expect(rasant).toBeGreaterThan(soir);
    expect(longueurOmbreJoueur(-0.6, 0.5, 1.2)).toBe(0);
    const lampe = f.ouvragesCendre!.mesangeLampe!;
    expect(f.sdf(lampe, 0)).toBeGreaterThan(0.3);
  });
});
