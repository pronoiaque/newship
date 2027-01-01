/**
 * Ce que disent les bêtes des autres mondes (EVO-19). On demande ce qui s'est produit entre deux instants.
 * Les cris suivent l'horloge : la même minute sonne pareil à chaque boucle. Seuls les curieux, qui
 * réagissent au joueur, répondent à ce qu'ils vivent.
 */
import { FAUNE } from '../../config/valeurs';
import { type Vec3, add, scale } from '../../physics/vec3';
import type { PanLache } from '../mondes/anneauOurlet';
import { hacher } from '../vegetation';
import type { Curieux, Humeur } from './curieux';
import type { Nuee } from './nuee';
import type { Banc } from './poissons';
import type { Troupeau } from './trouvhs';

const S = FAUNE.sons;

export type NomCri =
  | 'meugle' | 'mache' | 'ailes' | 'trille' | 'trilleEnvers' | 'jaillit' | 'plonge'
  | 'question' | 'alarme' | 'bond'; // prettier-ignore

export interface Cri {
  nom: NomCri;
  /** D'où il part, dans le repère du corps. */
  p: Vec3;
  /** Hauteur, 1 : celle d'un adulte ; force (0 à 1). */
  hauteur: number;
  force: number;
}

/** Numéro du battement tombé dans ]t0, t1], ou null. */
export function battement(t0: number, t1: number, periode: number, part = 0): number | null {
  const k = Math.floor(t1 / periode + part);
  return k > Math.floor(t0 / periode + part) ? k : null;
}

/** Ré, mi, fa dièse, la, si : les notes du jeu. */
const GAMME = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];
const note = (...n: number[]): number => GAMME[Math.floor(hacher(...n) * GAMME.length)]!;

export function crisTroupeau(tr: Troupeau, t0: number, t1: number): Cri[] {
  const out: Cri[] = [];
  for (let i = 0; i < FAUNE.trouvhs.nombre; i++) {
    const appel = battement(t0, t1, S.meugle_s, hacher(tr.cle(i), 31));
    const bouchee = battement(t0, t1, S.mache_s, hacher(tr.cle(i), 32));
    if (appel === null && bouchee === null) continue;
    const b = tr.bete(i, t1);
    const bouche = add(b.p, scale(b.haut, b.taille * (1.5 - 1.2 * b.broute)));
    // Les petits ont la voix plus haute ; couchés, tous se taisent.
    if (appel !== null && b.couche < 0.5)
      out.push({ nom: 'meugle', p: bouche, hauteur: b.taille ** -0.9 * (0.94 + 0.12 * hacher(tr.cle(i), appel)), force: 1 }); // prettier-ignore
    if (bouchee !== null && b.broute > 0.8 && hacher(tr.cle(i), bouchee, 33) < 0.75)
      out.push({
        nom: 'mache',
        p: bouche,
        hauteur: 0.8 + 0.5 * hacher(tr.cle(i), bouchee),
        force: 1,
      });
  }
  return out;
}

export function crisNuee(nuee: Nuee, t0: number, t1: number): Cri[] {
  const out: Cri[] = [];
  const coup = battement(t0, t1, S.ailes_s);
  if (coup !== null) {
    const o = nuee.oiseau(coup % 7, t1);
    if (o.pose < 0.5) out.push({ nom: 'ailes', p: nuee.centre(t1), hauteur: 0.85 + 0.3 * hacher(coup, 41), force: 0.7 + 0.3 * hacher(coup, 42) }); // prettier-ignore
  }
  const k = battement(t0, t1, S.trille_s);
  if (k !== null) {
    // Les premiers rangs existent à tous les réglages graphiques.
    const o = nuee.oiseau(Math.floor(60 * hacher(k, 43)), t1);
    // Posés, ils ne pépient presque plus.
    if (hacher(k, 44) < (o.pose >= 1 ? 0.1 : 0.6))
      out.push({ nom: nuee.aRebours ? 'trilleEnvers' : 'trille', p: o.p, hauteur: note(k, 45) * (hacher(k, 46) < 0.3 ? 2 : 1), force: 0.6 + 0.4 * hacher(k, 47) }); // prettier-ignore
  }
  return out;
}

/** `chutes` : de la déchirure d'un pan à son impact, tout se tait, les poissons aussi. */
export function crisBanc(
  banc: Banc,
  chutes: readonly Pick<PanLache, 'tLacher' | 'tImpact'>[],
  t0: number,
  t1: number,
): Cri[] {
  if (chutes.some((c) => t1 > c.tLacher && t1 < c.tImpact)) return [];
  const out: Cri[] = [];
  for (let i = 0; i < FAUNE.poissons.nombre; i++) {
    const [a, b] = [banc.poisson(i, t0), banc.poisson(i, t1)];
    if (a.altitude > 0 === b.altitude > 0) continue;
    out.push({ nom: b.altitude > 0 ? 'jaillit' : 'plonge', p: b.sol, hauteur: 0.85 + 0.3 * hacher(i, 51), force: 1 }); // prettier-ignore
  }
  return out;
}

/** Les curieux parlent quand leur humeur change. Figés avant le Chant, ils se taisent : c'est le signal. */
export class VoixCurieux {
  private avant: { humeur: Humeur; bond: number }[] = [];

  constructor(private readonly famille: Curieux) {}

  cris(t0: number, t1: number): Cri[] {
    const out: Cri[] = [];
    this.famille.betes.forEach((b, i) => {
      const a = this.avant[i] ?? b;
      const voix = { p: add(b.p, scale(b.haut, 0.5)), hauteur: GAMME[i % GAMME.length]! * (b.taille < 1 ? 1 : 0.5), force: 1 }; // prettier-ignore
      const k = battement(t0, t1, S.question_s, hacher(i, 61));
      if (b.humeur === 'fuite' && a.humeur !== 'fuite') out.push({ nom: 'alarme', ...voix });
      else if (b.humeur === 'curieux' && (a.humeur === 'flane' || (k !== null && hacher(i, k, 62) < 0.6))) out.push({ nom: 'question', ...voix }); // prettier-ignore
      if (b.bond >= 1 && a.bond < 1 && b.humeur !== 'dort') out.push({ nom: 'bond', ...voix, p: b.p }); // prettier-ignore
      this.avant[i] = { humeur: b.humeur, bond: b.bond };
    });
    return out;
  }
}
