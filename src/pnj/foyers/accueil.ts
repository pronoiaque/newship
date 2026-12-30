/**
 * Entrer chez les gens (EVO-18e). On te laisse faire ; celui qui est là t'offre un siège, une fois par
 * visite ; si tu entres dans la réserve ou que tu te penches sur un coffre, on te gronde.
 */
import { FOYERS } from '../../config/valeurs';
import type { Bati, Batis } from '../../monde/batir/batis';
import { type Vec3, add, length, scale, sub, v3 } from '../../physics/vec3';
import { GESTES_ECRITS } from '../gestes/catalogue';
import type { Habitant } from '../habitants';
import type { Journees } from '../journee';
import type { Proposition } from '../priorite';
import { maisonDe } from './interieur';
import { FOYERS_ECRITS, type Foyer } from './soiree';

interface Visite {
  foyer: Foyer;
  b: Bati;
  accueilli: boolean;
  gronde: boolean;
}
interface Reponse {
  hote: string;
  geste: 'offrir' | 'gronder';
  de: number;
  a: number;
  vers: Vec3;
}

export class Accueil {
  /** Ce que l'hôte dit : branché par le jeu. */
  dire: (h: Habitant, texte: string) => void = () => undefined;
  private visite: Visite | null = null;
  private reponse: Reponse | null = null;
  private vu = NaN;
  private readonly maisons: { foyer: Foyer; b: Bati; coffres: Vec3[] }[];

  constructor(
    batis: Batis,
    private readonly journees: Journees,
  ) {
    this.maisons = FOYERS_ECRITS.map((foyer) => {
      const b = batis.bati(foyer.maison)!;
      const coffres = b.c.plan.elements.flatMap((e) =>
        e.genre === 'meuble' && e.type === 'coffre' ? [v3(...e.p)] : [],
      );
      return { foyer, b, coffres };
    });
  }

  /** Source de réactions : ce que cet habitant répond au joueur, maintenant. */
  readonly proposer = (
    h: Habitant,
    t: number,
    _place: unknown,
    joueur: { corps: string; p: Vec3 } | null,
  ): Proposition | null => {
    if (t !== this.vu) {
      this.vu = t;
      this.suivre(t, joueur?.corps === 'osier' ? joueur.p : null);
    }
    const r = this.reponse;
    if (r?.hote !== h.id) return null;
    const geste = GESTES_ECRITS[r.geste]!;
    return { source: 'reaction', couche: { geste, t: t - r.de, reste: r.a - t }, vers: r.vers };
  };

  reinitialiser(): void {
    this.visite = this.reponse = null;
    this.vu = NaN;
  }

  private suivre(t: number, p: Vec3 | null): void {
    if (this.reponse && (t >= this.reponse.a || !p)) this.reponse = null;
    const milieu = p && add(p, scale(p, 0.5 / length(p)));
    const m = milieu && this.maisons.find((x) => x.b.loin(milieu) < 0 && x.b.piece(milieu));
    if (!p || !milieu || !m) {
      this.visite = null;
      return;
    }
    if (this.visite?.b !== m.b)
      this.visite = { foyer: m.foyer, b: m.b, accueilli: false, gronde: false };
    const v = this.visite;
    const q = m.b.versPlan(p);
    const fouille =
      m.b.piece(milieu) === 'reserve' ||
      m.coffres.some((c) => length(sub(c, q)) < FOYERS.fouille_m);
    if (!fouille) v.gronde = false;
    if (this.reponse?.geste === 'gronder') return;
    if (fouille && !v.gronde) {
      const hote = this.hote(m.foyer, t, p);
      if (!hote) return;
      v.gronde = v.accueilli = true;
      this.repondre(hote, 'gronder', t, FOYERS.gronde_s, p, m.foyer.gronde);
    } else if (!v.accueilli && !this.reponse) {
      const hote = this.hote(m.foyer, t, p);
      if (!hote) return;
      v.accueilli = true;
      this.repondre(hote, 'offrir', t, FOYERS.accueil_s, this.siege(m.b, t, p), m.foyer.accueil);
    }
  }

  private repondre(
    h: Habitant,
    geste: Reponse['geste'],
    t: number,
    duree: number,
    vers: Vec3,
    texte: string,
  ): void {
    this.reponse = { hote: h.id, geste, de: t, a: t + duree, vers };
    this.dire(h, texte);
  }

  /** Celui de la maison qui est là, éveillé et arrêté, le plus près du joueur. */
  private hote(f: Foyer, t: number, p: Vec3): Habitant | null {
    let mieux: Habitant | null = null;
    let d = Infinity;
    for (const { habitant } of f.membres) {
      const h = this.journees.habitants.find((x) => x.id === habitant)!;
      const { etat, couche } = this.journees.a(h, t);
      if (maisonDe(etat.lieu) !== f.maison || etat.vitesse > 0 || couche?.geste.dort) continue;
      const e = length(sub(this.journees.repere(h, t).p, p));
      if (e < d) [mieux, d] = [h, e];
    }
    return mieux;
  }

  /** Le siège libre le plus proche du joueur, à son étage ; à défaut, la place où il est. */
  siege(b: Bati, t: number, p: Vec3): Vec3 {
    const pris = this.journees.habitants
      .filter((h) => !h.fixe)
      .map((h) => this.journees.a(h, t).etat.lieu);
    const q = b.versPlan(p);
    const libres = b.c.places
      .filter((x) => x.genre === 'assise' && !pris.includes(`${b.id}/${x.id}`))
      .map((x) => v3(...x.p))
      .filter((x) => Math.abs(x.y - q.y) < 1);
    libres.sort((x, y) => length(sub(x, q)) - length(sub(y, q)));
    return libres[0] ? b.versCorps(libres[0]) : p;
  }
}
