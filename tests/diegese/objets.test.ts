import { describe, expect, it } from 'vitest';
import universeJson from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { DIEGESE } from '../../src/config/valeurs';
import { Entrees } from '../../src/entrees/entrees';
import { piedsPancartes } from '../../src/jeu/hamac';
import { poserLieux } from '../../src/jeu/lieux';
import { Savoir } from '../../src/jeu/savoir';
import { MAIN_REPOS, type PlaceMain, SUR_PLACE, sculpterMain } from '../../src/modeles/main';
import { Modele } from '../../src/modeles/maillage';
import {
  FEUILLE,
  type MatiereObjet,
  construireBracelet,
  construireCarnet,
  construireCarte,
  construireCornet,
  construirePancarte,
} from '../../src/modeles/portes';
import { NASSE } from '../../src/modeles/nasse';
import { Monde } from '../../src/monde/monde';
import { distanceCoque } from '../../src/physique/coqueNasse';
import { cross, dot, length, normalize, sub, v3 } from '../../src/physics/vec3';
import { placerRuban } from '../../src/rendu/diegese/ruban';
import { lireCible, surVerriere } from '../../src/rendu/diegese/verriere';
import { distance } from '../../src/ui/dessin';
import { Journal } from '../../src/ui/journal';
import { dureePage, paginer } from '../../src/ui/ruban';
import { Legendes } from '../../src/ui/touches';
import { fauxCtx } from './fauxDessin';

const u = universeJson as unknown as Universe;

describe('verrière : les traits sont posés sur la vitre', () => {
  it('une direction vue à travers la vitre y est tracée exactement', () => {
    for (const d of [v3(0, 0, 1), v3(0.3, 0.1, 1), v3(-0.4, 0.35, 1)]) {
      const { p, bord } = surVerriere(d);
      expect(bord).toBe(false);
      expect(dot(normalize(sub(p, NASSE.oeil)), normalize(d))).toBeCloseTo(1, 6);
      expect(distanceCoque(p)).toBeCloseTo(-DIEGESE.verriereRetrait_m, 2);
    }
  });

  it('une cible derrière soi glisse au bord de la vitre, du bon côté', () => {
    const { p, bord } = surVerriere(v3(1, 0, -1));
    expect(bord).toBe(true);
    expect(p.x).toBeGreaterThan(0.4);
    expect(p.z).toBeGreaterThan(NASSE.oeil.z);
    expect(surVerriere(v3(-1, 0, -1)).p.x).toBeLessThan(-0.4);
    expect(Number.isFinite(surVerriere(v3(0, 0, -1)).p.y)).toBe(true);
  });

  it('la plaque donne nom, distance et délai', () => {
    const c = { nom: 'Bobine', dir: v3(0, 0, 1), distance: 12345, eta_s: 61.4 };
    expect(lireCible(c, false)).toEqual(['Bobine', '12 km · 61 s']);
    expect(lireCible({ ...c, distance: 1840, eta_s: null }, true)).toEqual([
      'Bobine',
      '1,8 km · hors vue',
    ]);
    expect(distance(47.2)).toBe('47 m');
  });
});

describe('ruban de parole', () => {
  const champ = { v: 0.7, h: 1.244 };
  it('reste dans le champ de vision, où que soit celui qui parle', () => {
    for (const l of [DIEGESE.rubanLargeur, DIEGESE.inviteLargeur])
      for (const t of [
        v3(0, 0, 2),
        v3(5, 3, 1),
        v3(-5, -3, 1),
        v3(0.4, 0, -2),
        v3(-0.4, 0, -2),
        null,
      ]) {
        const p = placerRuban(t, champ, l);
        expect(Math.abs(p.x) + l / 2).toBeLessThanOrEqual(champ.h);
        expect(Math.abs(p.y) + (l * 0.3125) / 2).toBeLessThanOrEqual(champ.v);
      }
    expect(placerRuban(v3(0.4, 0, -2), champ, 1).x).toBeGreaterThan(0);
    // Le ruban laisse voir le visage : au-dessus de la tête tant qu'il y a la place, sinon à côté.
    const l = DIEGESE.rubanLargeur;
    for (const y of [-0.2, 0, 0.2, 0.3, 0.35, 0.45, 0.6]) {
      const p = placerRuban(v3(0, y * 2, 2), champ, l);
      if (p.cote) expect(Math.abs(p.x) - l / 2).toBeGreaterThan(0.15);
      else expect(p.y - (l * 0.3125) / 2).toBeGreaterThan(y);
    }
    expect(placerRuban(v3(0, 0.9, 2), champ, l).cote).not.toBe(0);
  });

  it('découpe les longues répliques sans rien perdre et laisse le temps de lire', () => {
    const texte = u.connaissances.map((c) => c.texte).sort((a, b) => b.length - a.length)[0]!;
    for (const e of [0.8, 1, 1.6]) {
      const pages = paginer(fauxCtx().ctx, texte, e);
      expect(pages.join(' ')).toBe(texte);
      for (const p of pages) expect(dureePage(p, 0)).toBeGreaterThan(p.length / 20);
    }
    expect(paginer(fauxCtx().ctx, texte, 1.6).length).toBeGreaterThanOrEqual(
      paginer(fauxCtx().ctx, texte, 0.8).length,
    );
  });
});

describe('carnet', () => {
  const carnet = (): { j: Journal; s: Savoir; lus: string[] } => {
    const s = new Savoir(u, null);
    const lus: string[] = [];
    const l = new Legendes(new Entrees(null, () => []), 'fr-FR');
    return { j: new Journal(u, s, l, (t) => lus.push(...t)), s, lus };
  };
  const textes = (j: Journal, encre = 1, apercu = false): string => {
    const f = fauxCtx();
    j.dessiner(f.ctx, 1, encre, apercu);
    return f.textes.map((t) => t.t).join(' ');
  };

  it('une note neuve se signale, s’écrit peu à peu, et n’est plus neuve une fois lue', () => {
    const { j } = carnet();
    const cle = j.cle(1);
    j.noter('Les fils chantent quand la Navette passe', 'savoir', '03:20');
    expect(j.neuf).toBe(true);
    expect(j.cle(1)).not.toBe(cle);
    expect(textes(j, 0.2, true).length).toBeLessThan(textes(j, 1, true).length);
    j.basculer();
    expect(j.neuf).toBe(false);
    expect(textes(j)).toContain('03:20 — Les fils chantent');
    expect(textes(j)).toContain('Gestes');
  });

  it('une double page par arc connu : le lieu, son indice, ce qu’on y a appris', () => {
    const { j, s, lus } = carnet();
    const lieu = u.lieux.find((l) => l.requis.length === 0 && l.revele.length > 0)!;
    s.visiter(lieu.id, 10);
    j.basculer();
    j.naviguer(1, 0);
    j.naviguer(1, 0);
    const t = textes(j);
    expect(t).toContain(lieu.nom);
    expect(t.replace(/\s+/g, ' ')).toContain(s.texte(lieu.revele[0]!).split(' ')[0]);
    expect(lus.length).toBeGreaterThan(0);
  });

  it('les fins se choisissent sur la page ; refermer, c’est ne pas choisir', () => {
    const { j } = carnet();
    const reponses: string[] = [];
    const options = [...u.fins, { id: '', nom: 'Pas encore' }];
    j.proposer('La Graine', 'Choisis.', options, (id) => reponses.push(id));
    expect(textes(j)).toContain('Pas encore');
    j.naviguer(0, 1);
    j.valider();
    expect(reponses).toEqual([u.fins[1]!.id]);
    expect(j.visible).toBe(false);
    j.proposer('La Graine', 'Choisis.', options, (id) => reponses.push(id));
    j.basculer();
    expect(reponses[1]).toBe('');
    expect(j.enChoix).toBe(false);
  });
});

describe('mains du joueur', () => {
  const main = (place: PlaceMain): Modele<MatiereObjet> => {
    const m = new Modele<MatiereObjet>();
    sculpterMain(m, place, MAIN_REPOS.pouce, MAIN_REPOS);
    return m;
  };

  it('la gauche est le miroir exact de la droite, faces tournées vers dehors', () => {
    const [d, g] = [main(SUR_PLACE), main({ ...SUR_PLACE, miroir: true })];
    for (const k of ['peau', 'tissu_creme'] as const) {
      const [a, b] = [d.part(k), g.part(k)];
      expect(b.positions).toHaveLength(a.positions.length);
      expect(a.positions.some((x, i) => Math.abs(b.positions[i]! - (i % 3 ? x : -x)) > 1e-9)).toBe(
        false,
      );
      // Babylon : la face avant tourne le dos au produit vectoriel de ses côtés.
      for (const { positions: p, normales: n, indices: t } of [a, b]) {
        let faux = 0;
        for (let i = 0; i < t.length; i += 3) {
          const P = (j: number): ReturnType<typeof v3> =>
            v3(p[t[i + j]! * 3], p[t[i + j]! * 3 + 1], p[t[i + j]! * 3 + 2]);
          const f = cross(sub(P(1), P(0)), sub(P(2), P(0)));
          const N = v3(n[t[i]! * 3], n[t[i]! * 3 + 1], n[t[i]! * 3 + 2]);
          if (dot(f, N) > 0) faux++;
        }
        expect(faux / (t.length / 3)).toBeLessThan(0.02);
      }
    }
  });

  it('au poignet gauche, le pouce est en bas quand on lit le cadran', () => {
    const p = construireBracelet().part('peau').positions;
    let [haut, bas] = [0, 0];
    for (let i = 0; i < p.length; i += 3)
      if (p[i]! > 0.12) {
        haut = Math.max(haut, p[i + 1]!);
        bas = Math.min(bas, p[i + 1]!);
      }
    expect(-bas).toBeGreaterThan(haut + 0.01);
  });

  it('aucun doigt ne traverse la page ni la carte', () => {
    for (const o of [construireCarnet().objet, construireCarte().objet]) {
      const p = o.part('peau').positions;
      const L = FEUILLE.l / 2;
      let traverse = 0;
      for (let i = 0; i < p.length; i += 3)
        if (Math.abs(p[i]!) < L - 0.045 && p[i + 2]! < 0.004) traverse++;
      expect(traverse).toBe(0);
    }
  });
});

describe('objets portés', () => {
  it('restent légers', () => {
    const tri = [
      construireBracelet(),
      construireCarnet().objet,
      construireCarte().objet,
      construireCornet().objet,
      construirePancarte(),
    ].map((m) => m.triangles);
    for (const n of tri) expect(n).toBeLessThan(9000);
  });

  it('les pancartes du Hamac sont devant le joueur, posées au sol, hors de son chemin', () => {
    const monde = new Monde(u);
    const h = poserLieux(u, monde).find((l) => l.id === u.boucle.reveil.lieu)!;
    const pieds = piedsPancartes(monde, u.boucle.reveil.corps, h.p);
    expect(pieds).toHaveLength(3);
    const forme = monde.formes.get(u.boucle.reveil.corps)!;
    for (const p of pieds) {
      expect(length(sub(p, h.p))).toBeLessThan(4.5);
      expect(length(sub(p, h.p))).toBeGreaterThan(1.8);
      expect(Math.abs(forme.sdf(p, 0))).toBeLessThan(0.15);
    }
  });
});
