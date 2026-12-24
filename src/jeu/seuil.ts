/**
 * Le Seuil de la Graine (J-1, gr1) : le voile entend le cornet, répond par sa lueur et se lève quand les
 * trois accords sont joués. Rien ne s'affiche : tout se lit sur le cornet et sur le voile.
 */
import { CORNET } from '../config/valeurs';
import type { OuvragesGraine } from '../monde/mondes/ouvragesGraine';
import type { Vec3 } from '../physics/vec3';
import type { IdAccord } from './accords';
import { Cornet, Ecoute, GAMME, type GesteCornet } from './cornet';

const BANDES: readonly IdAccord[] = ['A-CRISTAL', 'A-SOUFFLE', 'A-REBOURS'];

/** Ce que montre le cornet joué : le geste, le battement, la lueur. */
export interface CornetJoue {
  /** De 0 à 1 : porté aux lèvres. */
  leve: number;
  /** De 0 à 1 : plus la note est haute, plus le pavillon se lève. */
  hauteur: number;
  /** De 0 (juste) à 1 : la note bat contre la plus proche. */
  battement: number;
  /** De 0 à 1 : or au fond du pavillon quand la note sert un accord. */
  lueur: number;
}

export interface ReponseSeuil {
  /** Accords reconnus à cet instant. */
  reussis: IdAccord[];
  /** Le voile se lève à cet instant. */
  ouvre: boolean;
  /** Secousse à passer à la manette, de 0 à 1. */
  secousse: number;
}

export class SeuilGraine {
  readonly cornet = new Cornet();
  readonly ecoute = new Ecoute(BANDES);
  readonly joue: CornetJoue = { leve: 0, hauteur: 0, battement: 0, lueur: 0 };
  private trouble = 0;
  private temps = 0;

  constructor(private readonly graine: OuvragesGraine) {}

  /** Le Seuil écoute-t-il le joueur, à cette place et à cette heure ? */
  entend(corps: string, p: Vec3, t: number): boolean {
    return corps === 'graine' && !this.graine.voileLeve && this.graine.ecoute(p, t);
  }

  /** Une image : le geste du joueur, et s'il est à portée d'oreille du Seuil. */
  pas(dt: number, t: number, g: GesteCornet, entendu: boolean): ReponseSeuil {
    const { cornet, ecoute, joue } = this;
    this.temps += dt;
    cornet.pas(dt, g);
    const rep: ReponseSeuil = { reussis: [], ouvre: false, secousse: 0 };
    const hz = entendu ? cornet.hz : null;
    for (const e of ecoute.pas(dt, hz)) {
      if (e.type === 'reussi') rep.reussis.push(e.accord);
      else this.trouble = e.endroit ? 1.4 : 0.8;
    }
    if (rep.reussis.length && ecoute.ouvert && !this.graine.voileLeve) {
      this.graine.leverVoile(t);
      rep.ouvre = true;
    }
    this.trouble = Math.max(0, this.trouble - dt);

    // Le cornet : il tremble quand la note est fausse, s'éclaire quand elle sert.
    const vers = (x: number, but: number, parS: number): number =>
      x + Math.max(-parS * dt, Math.min(parS * dt, but - x));
    const sonne = cornet.hz !== null;
    const faux = Math.min(1, Math.abs(cornet.ecart) / 100);
    const bat = sonne ? faux : 0;
    joue.leve = vers(joue.leve, cornet.auxLevres ? 1 : 0, 5);
    joue.hauteur = cornet.h / (GAMME.length - 1);
    joue.battement = bat > CORNET.justesse_cents / 100 ? bat : 0.25 * bat;
    joue.lueur = vers(joue.lueur, sonne ? (ecoute.sert(hz) ? 1 : 0.12) : 0, 6);
    rep.secousse = rep.reussis.length ? 1 : Math.max(0.6 * joue.battement, this.trouble > 0 ? 0.5 : 0); // prettier-ignore

    // Le voile : une bande par accord ; elle garde l'or de ce qu'elle a reconnu.
    BANDES.forEach((a, k) => {
      const b = this.graine.bandes[k]!;
      b.or = vers(b.or, ecoute.entendu(a) ? 0.9 : 0.35 * ecoute.progression(a), 1.5);
      const echo = hz !== null && k === 0 && !ecoute.entendu(a) ? 0.5 : 0;
      const onde = Math.abs(Math.sin(this.temps * (9 + 14 * faux) + k));
      b.tremble = 0.3 * onde * Math.max(echo, this.trouble > 0 ? 1 : 0);
    });
    return rep;
  }

  /** Nouvelle boucle. */
  reinitialiser(boucles = 0): void {
    this.graine.boucles = boucles;
    this.cornet.poser();
    this.cornet.h = CORNET.repos;
    this.ecoute.recommencer();
    this.trouble = 0;
    this.graine.reinitialiser();
  }
}
