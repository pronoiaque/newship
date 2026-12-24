import { describe, expect, it } from 'vitest';
import { PILOTAGE, VAISSEAU } from '../../src/config/valeurs';
import {
  FACES,
  POSE_QUETEUR,
  QUETEUR,
  angleTambour,
  construireQueteur,
  ecartAngle,
  surArceau,
} from '../../src/modeles/queteur';
import { NASSE } from '../../src/modeles/nasse';
import { qAxeAngle, qIdentite, qRot } from '../../src/physics/quat';
import { add, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { commandesNeutres } from '../../src/physique/vaisseau';
import { ThrusterAdapter } from '../../src/pilotage/adaptateur';
import { distanceArret, enveloppe, freinageEnveloppe } from '../../src/pilotage/guidage';
import { relatif } from '../../src/pilotage/referentiel';
import { ShipAutopilotService } from '../../src/pilotage/service';
import { TargetLockController } from '../../src/pilotage/verrou';
import { H, monde, nasse, voler } from './vol';

describe('loi de vitesse', () => {
  const a = PILOTAGE.marge * VAISSEAU.pousseePrincipale;
  const k = PILOTAGE.gainArret;
  it('v = 0 à l’arrêt, linéaire près du but, √(2as) au loin, jamais plus de `a` à freiner', () => {
    expect(enveloppe(0, a, k, 1e9)).toBe(0);
    expect(enveloppe(0.1, a, k, 1e9)).toBeCloseTo(k * 0.1, 3);
    expect(enveloppe(1e6, a, k, 1e9) / Math.sqrt(2 * a * 1e6)).toBeCloseTo(1, 1);
    for (let s = 0.5; s < 20000; s *= 1.7) {
      const v = enveloppe(s, a, k, 1e9);
      expect(freinageEnveloppe(s, v, a, k)).toBeLessThanOrEqual(a);
      const dv = (enveloppe(s + 1e-3, a, k, 1e9) - enveloppe(s - 1e-3, a, k, 1e9)) / 2e-3;
      expect(freinageEnveloppe(s, v, a, k)).toBeCloseTo(v * dv, 2);
    }
  });

  it('rapprochement et dérive : v_rel = v_t − v_s', () => {
    // Cible 100 m devant, elle recule de 3 et file à droite de 4.
    const r = relatif(v3(0, 0, 100), v3(4, 0, 3));
    expect(r.rapprochement).toBeCloseTo(-3);
    expect(r.derive).toEqual(v3(4, 0, 0));
  });
});

describe('ThrusterAdapter', () => {
  it('commande bornée, la consigne prioritaire est servie d’abord', () => {
    const p = new ThrusterAdapter();
    p.traduire(1, qIdentite(), v3(), [v3(5, 0, 0), v3(100, 0, 100)], null, false);
    const o = p.traduire(1, qIdentite(), v3(), [v3(5, 0, 0), v3(100, 0, 100)], null, false);
    for (const x of Object.values(o.commandes.poussee)) expect(Math.abs(x)).toBeLessThanOrEqual(1);
    expect(o.obtenue.x).toBeCloseTo(7);
    // La seconde garde sa direction : 2 à droite, donc 2 devant.
    expect(o.obtenue.z).toBeCloseTo(2);
  });

  it('une consigne infime ne fait pas claquer les réacteurs', () => {
    const p = new ThrusterAdapter();
    const c = p.traduire(1, qIdentite(), v3(), [v3(0, 0, 0.1)], null, false).commandes;
    expect(c.poussee.z).toBe(0);
  });

  it('amène le nez sur la cible par le vrai modèle de rotation, où qu’elle soit', () => {
    for (const dir of [v3(1, 0, 0), v3(0, 1, 0.1), v3(-0.3, 0.2, -1), v3(0, -1, 0)]) {
      const v = nasse('osier', 300, 5000);
      const d = normalize(dir);
      for (let i = 0; i < 60 * 8; i++) {
        const c = commandesNeutres();
        c.rotation = ThrusterAdapter.rotation(v.etat.q, v.w, d);
        // Rotation seule : on annule la chute pour ne tester que le cap.
        v.etat.v = v3();
        v.pas(H, 300 + i * H, c);
      }
      if (v.etat.corps === 'osier')
        expect(dot(qRot(v.etat.q, v3(0, 0, 1)), d)).toBeGreaterThan(0.995);
    }
  });

  it('sous la pesanteur, le ventre se tourne vers le bas', () => {
    const couche = qAxeAngle(v3(0, 0, 1), Math.PI / 2);
    const c = ThrusterAdapter.rotation(couche, v3(), v3(0, 0, 1), v3(0, 9, 0));
    expect(Math.abs(c.z)).toBeGreaterThan(0.5);
    expect(ThrusterAdapter.rotation(couche, v3(), v3(0, 0, 1)).z).toBeCloseTo(0);
  });
});

describe('reprise des manches', () => {
  const engage = (): [ShipAutopilotService, ReturnType<typeof nasse>] => {
    const p = new ShipAutopilotService(monde);
    const v = nasse('osier', 300, 400);
    p.engager('APPROACH', 'lisiere');
    return [p, v];
  };
  it('en MANUAL, les commandes du joueur passent telles quelles (contournement)', () => {
    const p = new ShipAutopilotService(monde);
    const c = commandesNeutres();
    expect(p.pas(H, 300, nasse('osier', 300), c)).toBe(c);
  });
  it('un geste rend la main dans le pas même', () => {
    const [p, v] = engage();
    p.pas(H, 300, v, commandesNeutres());
    const c = { ...commandesNeutres(), poussee: v3(0, 0, -1) };
    expect(p.pas(H, 300, v, c)).toBe(c);
    expect(p.actif).toBe(false);
  });
  it('une manette des gaz laissée ouverte ne compte pas ; la bouger, si', () => {
    const [p, v] = engage();
    const gaz = (z: number) => ({ ...commandesNeutres(), poussee: v3(0, 0, z) });
    for (let i = 0; i < 30; i++) p.pas(H, 300 + i * H, v, gaz(0.6));
    expect(p.actif).toBe(true);
    p.pas(H, 301, v, gaz(0));
    expect(p.actif).toBe(true);
    p.pas(H, 301, v, gaz(0.4));
    expect(p.actif).toBe(false);
  });
  it('vitesse calée : on tourne la tête librement, on pousse et c’est rendu', () => {
    const p = new ShipAutopilotService(monde);
    const v = nasse('osier', 300, 1500);
    p.engager('MATCH_VEL', 'bobine');
    const regard = { ...commandesNeutres(), rotation: v3(0.5, 0.8, 0) };
    p.pas(H, 300, v, commandesNeutres());
    expect(p.pas(H, 300, v, regard).rotation).toEqual(regard.rotation);
    expect(p.actif).toBe(true);
    voler(p, v, 300, 25, () => false);
    expect(Math.hypot(p.lecture.derive_ms, p.lecture.rapprochement_ms)).toBeLessThan(0.5);
  });
  it('sans essence ou sans cible, il rend la main avec un mot', () => {
    const [p, v] = engage();
    v.carburant = 0;
    p.pas(H, 300, v, commandesNeutres());
    expect(p.actif).toBe(false);
    expect(p.prendreMot()).toContain('essence');
    expect(p.prendreMot()).toBeNull();
    const t = monde.rails.tCendre() + 1;
    p.engager('APPROACH', 'cendre');
    p.pas(H, t, nasse('osier', t, 400), commandesNeutres());
    expect(p.prendreMot()).toContain('n’est plus là');
  });
});

describe('verrou', () => {
  const t = 300;
  const oeil = add(monde.rails.position('osier', t), v3(0, 1200, 0));
  const vers = (id: string) => normalize(sub(monde.rails.position(id, t), oeil));
  it('propose l’astre sous le regard, et la griffe le garde quand on se tourne', () => {
    const c = new TargetLockController(monde);
    c.mettreAJour(oeil, vers('lisiere'), t, 0);
    expect(c.lecture).toMatchObject({ cible: 'lisiere', prise: 'souple' });
    c.accrocher();
    c.mettreAJour(oeil, scale(vers('lisiere'), -1), t, 1);
    expect(c.lecture.cible).toBe('lisiere');
    expect(c.ferme).toBe(true);
    c.liberer();
    c.mettreAJour(oeil, v3(0, 1, 0), t, 2);
    expect(c.lecture.prise).toBe('aucune');
  });
  it('cachée derrière un astre : fantôme, avec le nom de ce qui cache', () => {
    const c = new TargetLockController(monde);
    const o = monde.rails.position('osier', t);
    const l = monde.rails.position('lisiere', t);
    const derriere = add(o, scale(normalize(sub(o, l)), 900));
    c.accrocher('lisiere');
    c.mettreAJour(derriere, v3(0, 1, 0), t, 0);
    expect(c.lecture).toMatchObject({ prise: 'fantome', cachee_par: 'osier' });
  });
  it('avalée par l’étoile, Cendre est rendue avec un mot', () => {
    const c = new TargetLockController(monde);
    c.accrocher('cendre');
    expect(c.mettreAJour(oeil, v3(0, 1, 0), monde.rails.tCendre() + 1, 0)).toContain('Cendre');
    expect(c.lecture.cible).toBeNull();
  });
  it('le tour des cibles passe par toutes et revient', () => {
    const c = new TargetLockController(monde);
    const vus = new Set<string>();
    const premier = c.cycler(oeil, t, 1)!;
    for (let id = premier; !vus.has(id); id = c.cycler(oeil, t, 1)!) vus.add(id);
    expect(vus.size).toBeGreaterThan(25);
    expect(c.cycler(oeil, t, -1)).not.toBe(c.cycler(oeil, t, -1));
  });
  it('chaque astre a un point d’arrêt au-dessus de son relief', () => {
    for (const id of monde.rails.ids)
      expect(distanceArret(monde, id, t), id).toBeGreaterThan(
        (monde.formes.get(id)?.type === 'etoile'
          ? 0
          : (monde.formes.get(id)?.rayonEnglobant ?? 0)) + 50,
      );
  });
});

describe('Quêteur', () => {
  it('chaque état a sa face, tournée vers l’œil', () => {
    // Repère de l'instrument : l'œil est droit devant la bague, donc au-dessus du tambour.
    const c = QUETEUR.tambour.centre;
    const o = normalize(v3(0, -c.y, -length(sub(QUETEUR.centre, NASSE.oeil))));
    for (const [i, [etat]] of FACES.entries()) {
      const a = 2 * Math.PI * (1 - (i + 0.5) / FACES.length) + angleTambour(etat);
      expect(Math.sin(a)).toBeCloseTo(o.y, 5);
      expect(-Math.cos(a)).toBeCloseTo(o.z, 5);
    }
    expect(Math.abs(ecartAngle(0.1, 2 * Math.PI))).toBeCloseTo(0.1);
  });
  it('les perles vont de gauche (arrêt) à droite (pleine vitesse)', () => {
    expect(surArceau(0).x).toBeLessThan(surArceau(50).x);
    expect(surArceau(50).x).toBeLessThan(surArceau(PILOTAGE.vitesseMax_ms).x);
    expect(length(surArceau(90))).toBeCloseTo(QUETEUR.arceau);
  });
  it('il laisse libre la visée : rien à moins de 6° de l’axe du nez', () => {
    for (const d of construireQueteur().parts.values())
      for (let i = 0; i < d.positions.length; i += 3) {
        const p = add(
          QUETEUR.centre,
          qRot(POSE_QUETEUR, v3(d.positions[i], d.positions[i + 1], d.positions[i + 2])),
        );
        const u = normalize(sub(p, NASSE.oeil));
        if (u.y > -0.1) expect(u.z).toBeLessThan(Math.cos(6 / 57.3));
      }
  });
});
