import { describe, expect, it } from 'vitest';
import {
  Entrees,
  LIAISONS_DEFAUT,
  type ManetteLue,
  fusionnerReglages,
} from '../../src/entrees/entrees';
import {
  MODES_MANCHE,
  type ModeManche,
  NB_BOUTONS,
  boutonsPour,
  joystickDefaut,
  modeDeSituation,
  modeSuivant,
  profilsDefaut,
  relireJoystick,
} from '../../src/entrees/joystick';
import { Legendes } from '../../src/ui/touches';
import { copierProfil } from '../../src/ui/menuJoystick';
import { lireGlb } from '../../tools/assets/inspection';
import { piece, poser, projeter } from '../../src/ui/joystick3d';
import { contours, dessinerMiniature, etiquettes, milieu } from '../../src/ui/miniatureJoystick';

/** Le vrai T.16000M sous Chrome : dix axes (chapeau sur le dernier, repos hors plage), 16 boutons. */
function manche(): {
  axes: number[];
  boutons: { pressed: boolean; value: number }[];
  e: Entrees;
  presser: (...n: number[]) => void;
} {
  const axes = [0, 0, 0, 0, 0, 0, 0, 0, 0, 3.28];
  const boutons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  const pad: ManetteLue = {
    id: 'T.16000M (Vendor: 044f Product: b10a)',
    mapping: '',
    axes,
    buttons: boutons,
  };
  const e = new Entrees(null, () => [pad]);
  e.reglages.niveau = 'complet';
  return {
    axes,
    boutons,
    e,
    presser: (...n) => {
      e.finFrame();
      boutons.forEach((b) => (b.pressed = false));
      e.lire();
      for (const i of n) boutons[i - 1] = { pressed: true, value: 1 };
      e.lire();
    },
  };
}

describe('joystick : profils', () => {
  it('les 16 boutons font ce que dit le profil, dans les quatre modes', () => {
    for (const mode of MODES_MANCHE) {
      const { e, presser } = manche();
      e.situation = mode;
      e.profilManche.boutons.forEach((b, i) => {
        if (!b) return;
        presser(i + 1);
        expect(e.vient(b) && e.enfoncee(b), `${mode} B${i + 1} → ${b}`).toBe(true);
      });
    }
  });

  it('les réglages d’avant, avec leur couche Maj, se relisent sans elle', () => {
    const r = relireJoystick(
      { profils: { vide: { boutons: ['lampe', 'frein', 'verrou', 'maj'], maj: ['carte'] } } },
      (a) => a in LIAISONS_DEFAUT,
    );
    expect(r.profils.vide.boutons.slice(0, 4)).toEqual(['lampe', 'frein', 'verrou', 'rejoindre']);
    expect(r.profils.vide).not.toHaveProperty('maj');
  });

  it('tout bouton se change, dans un seul mode, et survit à la sauvegarde', () => {
    const { e, presser } = manche();
    for (let i = 0; i < NB_BOUTONS; i++) e.reglages.joystick.profils.vide.boutons[i] = 'peigne';
    e.reglages = fusionnerReglages(JSON.parse(JSON.stringify(e.reglages)) as typeof e.reglages);
    for (let i = 1; i <= NB_BOUTONS; i++) {
      e.situation = 'vide';
      presser(i);
      expect(e.vient('peigne'), `B${i}`).toBe(true);
    }
    e.situation = 'pesanteur';
    presser(1);
    expect(e.vient('peigne')).toBe(false);
    expect(e.enfoncee('boost')).toBe(true);
  });

  it('à pied le manche marche et la torsion tourne la tête ; en vol il pilote', () => {
    const { e, axes } = manche();
    axes[1] = -1;
    axes[3] = -1;
    e.situation = 'pied';
    e.lire();
    expect(e.axes.avant).toBeCloseTo(1);
    expect(e.axes.tangage).toBe(0);
    // Les gaz laissés à fond ne font pas marcher.
    axes[1] = 0;
    e.lire();
    expect(e.axes.avant).toBe(0);
    e.situation = 'vide';
    axes[1] = -1;
    e.lire();
    expect(e.axes.tangage).toBeCloseTo(-1);
    expect(e.axes.avant).toBeCloseTo(1);
  });

  it('axes : rôle, inversion et zone morte', () => {
    const { e, axes } = manche();
    e.situation = 'vide';
    const a = e.profilManche.axes[2]!;
    a.role = 'lateral';
    a.inverse = true;
    a.zoneMorte = 0.4;
    axes[2] = 0.35;
    e.lire();
    expect(e.axes.lateral).toBe(0);
    axes[2] = 1;
    e.lire();
    expect(e.axes.lateral).toBeCloseTo(-1);
    expect(e.axes.lacet).toBe(0);
  });

  it('chapeau lu en boutons : 13 à 16 lui restent', () => {
    const { e, presser } = manche();
    e.reglages.chapeauFormat = 'boutons';
    e.situation = 'pesanteur';
    presser(13);
    expect(e.axes.vertical).toBe(1);
    expect(e.vient('caler')).toBe(false);
  });

  it('réglages abîmés ou anciens : ce qui manque reprend son défaut', () => {
    const connue = (a: string): boolean => a in LIAISONS_DEFAUT;
    expect(relireJoystick(undefined, connue)).toEqual(joystickDefaut());
    const r = relireJoystick(
      {
        profils: {
          pied: { boutons: ['lampe', 'inconnue', 3], axes: [{ role: 'rien', zoneMorte: 9 }] },
        },
        impose: 'nulle part',
      },
      connue,
    );
    const d = profilsDefaut().pied;
    expect(r.profils.pied.boutons.slice(0, 3)).toEqual(['lampe', d.boutons[1], d.boutons[2]]);
    expect(r.profils.pied.axes[0]).toMatchObject({ role: d.axes[0]!.role, zoneMorte: 0.5 });
    expect(r.impose).toBeNull();
  });

  it('chaque mode garde le menu et la touche séquentielle', () => {
    for (const p of Object.values(profilsDefaut()))
      for (const a of ['menu', 'modeManche'] as const) expect(boutonsPour(p, a)).toHaveLength(1);
    const p = profilsDefaut().pied;
    const c = copierProfil(p);
    c.axes[0]!.inverse = true;
    expect(p.axes[0]!.inverse).toBe(false);
  });
});

describe('joystick : modes', () => {
  const s = { aBord: false, auxCommandes: false, auSol: true, enLair_s: 0, pesanteur: 9 };
  it('suit la situation', () => {
    const m = (x: Partial<typeof s>, avant: ModeManche = 'pied') =>
      modeDeSituation({ ...s, ...x }, avant);
    expect(m({})).toBe('pied');
    // Un saut ne change pas de mode ; flotter, si.
    expect(m({ auSol: false, enLair_s: 0.5 })).toBe('pied');
    expect(m({ auSol: false, enLair_s: 3 })).toBe('astronaute');
    expect(m({ auSol: false, enLair_s: 3, aBord: true })).toBe('pied');
    expect(m({ auxCommandes: true })).toBe('pesanteur');
    expect(m({ auxCommandes: true, pesanteur: 0.2 })).toBe('vide');
    // Entre les deux seuils, on garde le mode en cours.
    expect(m({ auxCommandes: true, pesanteur: 1 }, 'vide')).toBe('vide');
    expect(m({ auxCommandes: true, pesanteur: 1 }, 'pesanteur')).toBe('pesanteur');
  });
  it('la touche séquentielle fait le tour : automatique, quatre modes, automatique', () => {
    const vus: (ModeManche | null)[] = [null];
    for (let i = 0; i < 5; i++) vus.push(modeSuivant(vus[i]!));
    expect(vus).toEqual([null, ...MODES_MANCHE, null]);
    const { e, presser } = manche();
    e.situation = 'pied';
    e.reglages.joystick.impose = 'vide';
    presser(3);
    expect(e.vient('verrou')).toBe(true);
  });
  it('les étiquettes du monde disent les boutons réglés', () => {
    const { e } = manche();
    e.peripherique = 'joystick';
    e.situation = 'pesanteur';
    const l = new Legendes(e, 'fr');
    expect(l.touches('interagir')).toEqual(['B2']);
    expect(l.touches('frein')).toEqual(['B4']);
    expect(l.touches('monter')).toEqual(['Chapeau ↕']);
    expect(l.touches('piloter')).toEqual(['Manche ↕', 'Torsion']);
    const avant = l.signature;
    e.profilManche.boutons[1] = 'lampe';
    e.sauver();
    expect(l.signature).not.toBe(avant);
    expect(l.touches('lampe')).toEqual(['B2']);
    e.situation = 'pied';
    expect(l.touches('deplacer')).toEqual(['Manche']);
  });
});

describe('joystick : miniature', () => {
  const nom = (b: string): string => `<${b}>`;
  it('seize boutons distincts, sans chevauchement de numéros, dans les deux positions du socle', () => {
    for (const echange of [false, true]) {
      const c = contours(echange).map(milieu);
      expect(c).toHaveLength(NB_BOUTONS);
      for (let i = 0; i < c.length; i++)
        for (let j = 0; j < i; j++)
          expect(Math.hypot(c[i]![0] - c[j]![0], c[i]![1] - c[j]![1])).toBeGreaterThan(15);
      expect(new Set(etiquettes(echange).map((e) => e.bouton)).size).toBe(NB_BOUTONS);
      // Manuel : 5 est à gauche, 11 à droite ; l'interrupteur du socle les échange.
      expect(c[4]![0] < 380).toBe(!echange);
      expect(c[10]![0] < 380).toBe(echange);
    }
  });
  it('dit l’action de chaque bouton et marque seulement ce qui a changé', () => {
    const d = profilsDefaut().vide;
    const p = copierProfil(d);
    const dessin = (): string => dessinerMiniature(p, d, { baseEchangee: false }, nom);
    expect(dessin()).not.toContain('change"');
    p.boutons[6] = 'lampe';
    // Le bouton et son étiquette.
    expect(dessin().match(/ change" data-mini="6"/g)).toHaveLength(2);
    expect(dessin().match(/ change"/g)).toHaveLength(2);
    expect(dessin()).toContain('<tspan class="n">7</tspan> <lampe>');
  });
});

describe('joystick : modèle en volume', () => {
  const repos = { axes: [], chapeau: { x: 0, y: 0 }, boutons: [] };
  const tete = [0, 0.22, 0] as const;
  const ou = (axes: number[]): readonly number[] =>
    projeter(poser({ ...repos, axes }, false).get('manche')!, tete);

  it('le manche suit la main : poussé il s’éloigne, à droite il part à droite', () => {
    expect(ou([])).toEqual([...tete]);
    expect(ou([0, -1])[2]).toBeLessThan(-0.04);
    expect(ou([1, 0])[0]).toBeGreaterThan(0.04);
    // En diagonale, l'inclinaison ne dépasse pas celle d'un seul axe.
    const [x, y, z] = ou([1, 1]) as [number, number, number];
    expect(Math.hypot(x, z)).toBeCloseTo(ou([1, 0])[0]!, 4);
    expect(y).toBeLessThan(0.22);
  });

  it('l’interrupteur du socle échange les deux groupes, pas la tête', () => {
    expect([0, 3, 4, 9, 10, 15].map((i) => piece(i, true))).toEqual([0, 3, 10, 15, 4, 9]);
    expect([4, 15].map((i) => piece(i, false))).toEqual([4, 15]);
  });

  it('un bouton pressé s’enfonce, les autres non', () => {
    const boutons = Array.from({ length: 16 }, (_, i) => i === 6);
    const m = poser({ ...repos, boutons }, false);
    expect(projeter(m.get('b7')!, [0, 0, 0])[1]).toBeCloseTo(-0.0014, 6);
    expect(projeter(m.get('b8')!, [0, 0, 0])[1]).toBe(0);
  });

  it('le fichier contient les 21 pièces', async () => {
    const doc = await lireGlb('public/assets/ui/t16000m.glb');
    const noms = doc.getRoot().listNodes().map((n) => n.getName()); // prettier-ignore
    expect(noms.sort()).toEqual([...poser(repos, false).keys()].sort());
  });
});
