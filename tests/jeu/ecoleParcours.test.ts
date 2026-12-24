import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ECOLE, VAISSEAU } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { Ecole, ID_BILLE, LECONS, universEcole } from '../../src/jeu/ecole';
import { lieuAPortee, poserLieux } from '../../src/jeu/lieux';
import { NASSE } from '../../src/modeles/nasse';
import { Monde } from '../../src/monde/monde';
import { qConj, qRegard, qRot } from '../../src/physics/quat';
import { add, cross, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { sdNasse } from '../../src/physique/coqueNasse';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { Passager } from '../../src/physique/passager';
import { altitude, orientationMonde, versLocal, versMonde } from '../../src/physique/repere';
import { Vaisseau, commandesNeutres } from '../../src/physique/vaisseau';

const u = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;

const clamp = (x: number, min: number, max: number): number => Math.min(max, Math.max(min, x));
const DT = 1 / 60;

describe('parcours complet d’apprentissage (T-8)', () => {
  it('enchaîne les seize leçons d’une traite avec la vraie physique', () => {
    const monde = new Monde(universEcole(u));
    const lieux = poserLieux(u, monde);
    const ecole = new Ecole();

    const lieuReveil = lieux.find((l) => l.id === u.boucle.reveil.lieu)!;
    const corpsReveil = u.boucle.reveil.corps;
    const nReveil = normalize(lieuReveil.p);
    let joueur = new Joueur(monde, corpsReveil, add(lieuReveil.p, scale(nReveil, 0.1)));

    // Même placement de la Nasse que `Jeu.reveil()`.
    const t1 = normalize(cross(nReveil, Math.abs(nReveil.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0)));
    const solNasse = monde.formes.poser(
      corpsReveil,
      add(scale(nReveil, 1), scale(t1, 22 / monde.rails.def(corpsReveil).rayon)),
      0,
    );
    const nSol = normalize(solNasse);
    const vaisseau = new Vaisseau(monde, {
      corps: corpsReveil,
      p: add(solNasse, scale(nSol, VAISSEAU.rayonCoque)),
      v: v3(),
      q: qRegard(scale(t1, -1), nSol),
    });
    vaisseau.vol = 'POSE';
    vaisseau.assistance = true;

    const passager = new Passager(monde);
    const equiper = (j: Joueur): void => {
      j.obstacle = (corps, p) =>
        vaisseau.vol === 'POSE' && vaisseau.etat.corps === corps
          ? sdNasse(vaisseau.versBord(p))
          : Infinity;
    };
    equiper(joueur);
    joueur.cap = normalize(sub(t1, scale(nReveil, dot(t1, nReveil))));

    let mode: 'combinaison' | 'vaisseau' = 'combinaison';
    let t: number = ECOLE.debut_s;
    let regardAvant = joueur.cap;
    let posAvant = { corps: joueur.etat.corps, p: joueur.etat.p };
    let sautsFaits = 0;
    let sauteDernierPas = false;
    let aDejaApprochePasserelle = false;
    let aAtteintCibleBille = false;

    const etapesAtteintes: number[] = [0];
    let tempsSimule = 0;
    const MAX_S = 600;

    const viserXZ = (j: Joueur, x: number, z: number): number => {
      const b = vaisseau.versBord(j.etat.p);
      const d = v3(x - b.x, 0, z - b.z);
      const dist = Math.hypot(d.x, d.z);
      if (dist > 1e-4) {
        const w = qRot(vaisseau.etat.q, scale(d, 1 / dist));
        const proj = sub(w, scale(j.haut, dot(w, j.haut)));
        if (length(proj) > 1e-4) j.cap = normalize(proj);
      }
      return dist;
    };

    const pasVers = (
      c: ReturnType<typeof commandesJoueurNeutres>,
      x: number,
      z: number,
    ): number => {
      if (passager.aBord) {
        const b = passager.p;
        const d = v3(x - b.x, 0, z - b.z);
        const dist = Math.hypot(d.x, d.z);
        if (dist > 0.15) {
          const cap = qRot(qConj(vaisseau.etat.q), joueur.cap);
          const capPlat = normalize(v3(cap.x, 0, cap.z));
          const droite = cross(v3(0, 1, 0), capPlat);
          const dir = scale(d, 1 / dist);
          c.deplacement.y = dot(dir, capPlat) * 0.65;
          c.deplacement.x = dot(dir, droite) * 0.65;
        }
        return dist;
      }
      const dist = viserXZ(joueur, x, z);
      if (dist > 0.15) c.deplacement.y = 0.65;
      return dist;
    };

    const avancerLecon = (
      gestes: Set<'sauter' | 'bracelet'>,
      agi: boolean,
      court: boolean,
      freine: boolean,
    ): void => {
      const etatActuel = mode === 'vaisseau' ? vaisseau.etat : joueur.etat;
      const regardActuel = mode === 'vaisseau' ? qRot(vaisseau.etat.q, v3(0, 0, 1)) : joueur.cap;
      const memeCorps = posAvant.corps === etatActuel.corps;
      const pas =
        memeCorps && mode === 'combinaison' && joueur.auSol
          ? length(sub(etatActuel.p, posAvant.p))
          : 0;
      const regardRad = memeCorps ? Math.acos(clamp(dot(regardActuel, regardAvant), -1, 1)) : 0;
      posAvant = { corps: etatActuel.corps, p: etatActuel.p };
      regardAvant = regardActuel;

      const nezMonde = qRot(orientationMonde(monde, vaisseau.etat, t), v3(0, 0, 1));
      const billeMonde = sub(
        monde.rails.position(ID_BILLE, t),
        versMonde(monde, vaisseau.etat.corps, vaisseau.etat.p, t),
      );
      const ecartBilleRad = Math.acos(clamp(dot(nezMonde, normalize(billeMonde)), -1, 1));

      const rangAvant = ecole.rang;
      ecole.pas({
        dt: DT,
        mode,
        corps: etatActuel.corps,
        auSol: joueur.auSol,
        aBord: passager.aBord,
        marche_m: pas < 2 ? pas : 0,
        regard_rad: regardRad,
        court,
        gestes,
        agi,
        vol: vaisseau.vol,
        altitude_m: mode === 'vaisseau' ? vaisseau.altitude(t) : altitude(monde, joueur.etat, t),
        vitesse: length(vaisseau.etat.v),
        freine,
        ecartBille_rad: ecartBilleRad,
      });
      if (ecole.rang !== rangAvant) etapesAtteintes.push(ecole.rang);
    };

    for (let k = 0; k < MAX_S * 60 && !ecole.finie; k++) {
      tempsSimule += DT;
      t += DT;
      if (t >= ECOLE.fin_s) t = ECOLE.debut_s;

      const gestes = new Set<'sauter' | 'bracelet'>();
      let agi = false;
      let court = false;
      let freine = false;

      const cj = commandesJoueurNeutres();
      const cv = commandesNeutres();

      if (!ecole.reussie) {
        switch (ecole.rang) {
          case 0: // Regarder
            cj.lacet = 1.6 * DT;
            break;
          case 1: // Marcher
            cj.deplacement.y = 1;
            break;
          case 2: // Courir
            cj.deplacement.y = 1;
            cj.courir = true;
            court = true;
            break;
          case 3: // Sauter (3 fois)
            if (joueur.auSol && !sauteDernierPas && sautsFaits < 3) {
              cj.sauter = true;
              gestes.add('sauter');
              sautsFaits++;
            }
            break;
          case 4: {
            // Le jet (> 2,5 m pendant > 1,2 s)
            const alt = altitude(monde, joueur.etat, t);
            if (joueur.auSol) {
              cj.sauter = true;
              gestes.add('sauter');
            } else if (alt < 5) {
              cj.jetpack.y = 1;
            }
            break;
          }
          case 5: // Le bracelet
            gestes.add('bracelet');
            break;
          case 6: {
            // Agir : revenir près d'un lieu du Hamac si besoin, puis interagir
            const proche = lieuAPortee(lieux, joueur.etat.corps, joueur.etat.p);
            if (proche) {
              agi = true;
            } else {
              const vers = sub(lieuReveil.p, joueur.etat.p);
              const proj = sub(vers, scale(joueur.haut, dot(vers, joueur.haut)));
              if (length(proj) > 1e-4) joueur.cap = normalize(proj);
              cj.deplacement.y = 1;
            }
            break;
          }
          case 7: {
            // La Nasse : marcher jusqu'à la passerelle puis monter à bord
            const b = vaisseau.versBord(joueur.etat.p);
            if (!passager.aBord) {
              if (!aDejaApprochePasserelle) {
                if (pasVers(cj, 5.2, NASSE.porte.z) < 0.35) aDejaApprochePasserelle = true;
              } else {
                pasVers(cj, 0.6, NASSE.porte.z);
              }
              // Évite un saut d'altitude si la Nasse était légèrement en retrait du sol.
              if (b.x > 6.5 && b.y < NASSE.sol - 0.5) cj.jetpack.y = 0.5;
            }
            break;
          }
          case 8: {
            // Le siège : avancer jusqu'au siège et s'asseoir
            if (passager.aBord) {
              const p = add(passager.p, v3(0, 0.5, 0));
              if (Math.hypot(p.x, p.z - NASSE.oeil.z) < VAISSEAU.rayonSiege) {
                mode = 'vaisseau';
                passager.debarquer();
              } else {
                pasVers(cj, 0, NASSE.oeil.z);
              }
            } else {
              pasVers(cj, 0.6, NASSE.porte.z);
            }
            break;
          }
          case 9: // Décoller (> 40 m)
            cv.poussee.y = 1;
            break;
          case 10: // Stabiliser
            cv.freinMatch = true;
            freine = true;
            break;
          case 11: // Prendre de la hauteur (> ECOLE.espace_m)
            cv.poussee.y = 1;
            cv.boost = true;
            break;
          case 12: {
            // Viser la Bille avec les vraies rotations tangage/lacet
            const butLocal = versLocal(
              monde,
              vaisseau.etat.corps,
              monde.rails.position(ID_BILLE, t),
              t,
            );
            const dir = normalize(sub(butLocal, vaisseau.etat.p));
            const loc = qRot(qConj(vaisseau.etat.q), dir);
            cv.rotation.y = clamp(Math.atan2(loc.x, loc.z) * 4, -1, 1);
            cv.rotation.x = clamp(-Math.atan2(loc.y, Math.hypot(loc.x, loc.z)) * 4, -1, 1);
            break;
          }
          case 13: {
            // Y aller jusqu'à entrer dans le champ de la Bille
            const butLocal = versLocal(
              monde,
              vaisseau.etat.corps,
              monde.rails.position(ID_BILLE, t),
              t,
            );
            const dir = normalize(sub(butLocal, vaisseau.etat.p));
            const loc = qRot(qConj(vaisseau.etat.q), dir);
            cv.rotation.y = clamp(Math.atan2(loc.x, loc.z) * 4, -1, 1);
            cv.rotation.x = clamp(-Math.atan2(loc.y, Math.hypot(loc.x, loc.z)) * 4, -1, 1);
            const aligne = loc.z > 0.95;
            if (aligne && length(vaisseau.etat.v) < 35) cv.poussee.z = 1;
            else if (length(vaisseau.etat.v) > 40) cv.freinMatch = true;
            break;
          }
          case 14: {
            // Se poser sur la Bille (atterrissage doux assisté)
            const alt = vaisseau.altitude(t);
            const vit = length(vaisseau.etat.v);
            if (!aAtteintCibleBille && vaisseau.etat.corps === ID_BILLE) {
              // Redresse la Nasse le haut vers le zénith local.
              const hautBille = normalize(vaisseau.etat.p);
              const hautLoc = qRot(qConj(vaisseau.etat.q), hautBille);
              if (hautLoc.y < 0.99) {
                cv.rotation.x = clamp(hautLoc.z * 3, -1, 1);
                cv.rotation.z = clamp(-hautLoc.x * 3, -1, 1);
              }
              if (alt > 60 && vit > 15) {
                cv.freinMatch = true;
                freine = true;
              } else if (alt <= 60 && vit > 6) {
                cv.freinMatch = true;
                freine = true;
              } else if (alt > 5) {
                cv.poussee.y = -0.35;
              }
              if (vaisseau.vol === 'POSE') aAtteintCibleBille = true;
            }
            break;
          }
          case 15: {
            // Un petit pas : se lever, sortir par la passerelle et marcher sur la Bille
            if (mode === 'vaisseau') {
              joueur = Object.assign(
                new Joueur(monde, vaisseau.etat.corps, vaisseau.deboutPresDuSiege()),
                { o2: joueur.o2, jetpack: joueur.jetpack },
              );
              equiper(joueur);
              joueur.haut = normalize(qRot(vaisseau.etat.q, v3(0, 1, 0)));
              joueur.cap = normalize(qRot(vaisseau.etat.q, v3(0.35, 0, -1)));
              passager.embarquer(joueur, vaisseau);
              mode = 'combinaison';
            } else if (passager.aBord) {
              const b = vaisseau.versBord(joueur.etat.p);
              if (b.x < 0.4) pasVers(cj, 0.6, NASSE.porte.z);
              else pasVers(cj, 6.8, NASSE.porte.z);
            } else {
              cj.deplacement.y = 0.8;
            }
            break;
          }
        }
      } else if (ecole.rang === 4 && !joueur.auSol) {
        // Freine doucement pendant le temps de souffle après « Le jet ».
        const vitBas = -dot(joueur.etat.v, joueur.haut);
        if (vitBas > 5) cj.jetpack.y = 1;
      } else if (ecole.rang === 10 || ecole.rang === 11) {
        // Garde une vitesse sage pendant le souffle en vol.
        if (mode === 'vaisseau' && length(vaisseau.etat.v) > 20) cv.freinMatch = true;
      }

      sauteDernierPas = cj.sauter;

      if (mode === 'vaisseau') {
        vaisseau.pas(DT, t, cv);
        expect(vaisseau.vol, `impact vaisseau à la leçon ${ecole.rang}`).not.toBe('IMPACT');
      } else {
        if (vaisseau.vol !== 'POSE') vaisseau.pas(DT, t, commandesNeutres());
        joueur.abri = passager.aBord;
        if (passager.aBord) {
          passager.pas(DT, t, joueur, vaisseau, cj);
        } else {
          joueur.pas(DT, t, cj);
          passager.guetter(joueur, vaisseau);
        }
        expect(joueur.mort, `mort joueur à la leçon ${ecole.rang}`).toBeNull();
      }

      avancerLecon(gestes, agi, court, freine);
    }

    expect(
      etapesAtteintes,
      `bloqué à la leçon ${ecole.rang} (${LECONS[ecole.rang]?.titre ?? 'fini'}) après ${tempsSimule.toFixed(1)} s`,
    ).toEqual(Array.from({ length: LECONS.length + 1 }, (_, i) => i));
    expect(ecole.finie).toBe(true);
    expect(vaisseau.degats).toBe(0);
    expect(vaisseau.carburant).toBeGreaterThan(0);
    expect(joueur.mort).toBeNull();
  });
});
