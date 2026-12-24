import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { VoyageFil, ancresFil, filDepuis } from '../../src/jeu/voyageFil';
import { distance, dot, normalize, sub, v3 } from '../../src/physics/vec3';
import { qRot } from '../../src/physics/quat';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { versLocal, versMonde } from '../../src/physique/repere';

const u = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;
const monde = new Monde(u);

function executerTrajet(origine: string, destinationAttendue: string, t0: number): number {
  const voyage = new VoyageFil();
  const dep = voyage.demarrer(monde, origine, t0);
  expect(dep.ok).toBe(true);
  if (!dep.ok) return 0;
  expect(dep.destination).toBe(destinationAttendue);

  const dt = 1 / 60;
  let t = t0;
  let posPrec = voyage.positionMonde;
  let sautMax = 0;
  let termine = false;
  for (let i = 0; i < 120 * 60 && !termine; i++) {
    t += dt;
    const etat = voyage.pas(monde, dt, t);
    const saut = distance(etat.positionMonde, posPrec);
    if (saut > sautMax) sautMax = saut;
    posPrec = etat.positionMonde;
    if (etat.termine) {
      termine = true;
      expect(etat.arrivee?.corps).toBe(destinationAttendue);
      const forme = monde.formes.get(destinationAttendue)!;
      expect(Math.abs(forme.sdf(etat.arrivee!.pLocal, t))).toBeLessThan(1.5);
    }
  }
  expect(termine).toBe(true);
  expect(sautMax).toBeLessThanOrEqual(2);
  return dep.duree_s;
}

describe('voyage par fil continu (J-4)', () => {
  it('refuse avant la jonction (840 s) ou sur un astre sans fil', () => {
    const voyage = new VoyageFil();
    expect(filDepuis(monde, 'osier', 900)).toBeNull();
    expect(voyage.demarrer(monde, 'osier', 900)).toEqual({ ok: false, raison: 'aucun_fil' });
    expect(filDepuis(monde, 'devidoir', 500)?.tendu).toBe(false);
    expect(voyage.demarrer(monde, 'devidoir', 500)).toEqual({ ok: false, raison: 'non_tendu' });
  });

  it('Dévidoir ↔ Rouet : trajet continu ≤ 2 m/image en ~20-35 s après 840 s', () => {
    const dureeAller = executerTrajet('devidoir', 'rouet', 900);
    expect(dureeAller).toBeGreaterThanOrEqual(18);
    expect(dureeAller).toBeLessThanOrEqual(35);
    const dureeRetour = executerTrajet('rouet', 'devidoir', 960);
    expect(dureeRetour).toBeGreaterThanOrEqual(18);
    expect(dureeRetour).toBeLessThanOrEqual(35);
  });

  it('Carène ↔ Dérive et Frimas ↔ Grésil sont parcourus sans saut > 2 m', () => {
    const a = ancresFil(monde, 'carene', 'derive', 300);
    expect(a.longueur_m).toBeGreaterThan(500);
    executerTrajet('carene', 'derive', 220);
    executerTrajet('derive', 'carene', 260);
    executerTrajet('frimas', 'gresil', 300);
    executerTrajet('gresil', 'frimas', 450);
  });

  it('annuler arrête immédiatement le trajet', () => {
    const voyage = new VoyageFil();
    expect(voyage.demarrer(monde, 'devidoir', 900).ok).toBe(true);
    voyage.annuler();
    expect(voyage.actif).toBe(false);
    expect(voyage.pas(monde, 1 / 60, 900).actif).toBe(false);
  });

  it('part de n’importe où : au ras du sol jusqu’au pied, puis bascule sans à-coup, le fil devant', () => {
    const t0 = 900;
    const { rails, formes } = monde;
    const joueur = new Joueur(monde, 'devidoir', formes.poser('devidoir', v3(0.3, -0.8, 0.5), t0));
    const voyage = new VoyageFil();
    const ici = versMonde(monde, 'devidoir', joueur.etat.p, t0);
    expect(voyage.demarrer(monde, 'devidoir', t0, undefined, ici).ok).toBe(true);
    const dt = 1 / 60;
    let [t, place, saut, bascule, fin] = [t0, ici, 0, 0, false];
    let haut = qRot(rails.rotation('devidoir', t0), joueur.haut);
    for (let i = 0; i < 60 * 60 && !fin; i++) {
      t += dt;
      const e = voyage.pas(monde, dt, t);
      saut = Math.max(saut, distance(e.positionMonde, place));
      place = e.positionMonde;
      if (e.termine) {
        fin = true;
        break;
      }
      if (e.approche) {
        const local = versLocal(monde, 'devidoir', place, t);
        expect(formes.get('devidoir')!.sdf(local, t)).toBeGreaterThan(-0.1);
      } else voyage.axe ??= qRot(rails.rotation('devidoir', t), joueur.cap);
      const corps = e.progression < 0.5 ? 'devidoir' : 'rouet';
      joueur.porter(corps, place, e.hautMonde, t, commandesJoueurNeutres());
      const h = qRot(rails.rotation(corps, t), joueur.haut);
      if (i > 0) bascule = Math.max(bascule, Math.acos(Math.min(1, dot(h, haut))));
      haut = h;
      if (e.progression > 0.05) {
        // Le fil reste devant les yeux, avant comme après la bascule.
        expect(dot(qRot(rails.rotation(corps, t), joueur.cap), voyage.axe!)).toBeGreaterThan(0.95);
      }
    }
    expect(fin).toBe(true);
    expect(saut).toBeLessThan(2);
    expect(bascule).toBeLessThan(0.05);
    // À l'arrivée, l'astre rejoint est sous les pieds.
    const vers = normalize(sub(place, rails.position('rouet', t)));
    expect(dot(haut, vers)).toBeGreaterThan(0.99);
  });
});
