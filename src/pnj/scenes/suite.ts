import { SCENES } from '../../config/valeurs';
import { type Vec3, distance } from '../../physics/vec3';
import type { Couche } from '../gestes/pose';
import type { Habitant } from '../habitants';
import type { Moment } from '../journee';
import type { Proposition } from '../priorite';
import type { ScenePrete, Tour } from './donnees';
import { rangDuTour } from './echange';
import { GESTES_SCENES } from './gestes';
import type { Scenes } from './jeu';

/** Un habitant tel qu'on le voit : l'heure qu'il vit, ses pieds, et s'il parle avec le joueur. */
export interface Present {
  heure: number;
  p: Vec3;
  parle: boolean;
}

/** Ce que le joueur, assez près, entend ou retient. */
export type Entendu =
  | { sorte: 'phrase'; habitant: string; texte: string; duree: number }
  | { sorte: 'rumeur'; habitant: string; id: string };

interface Suite {
  accueilli: boolean;
  /** Accueil du joueur : qui salue (null : on se tait), et quand il a commencé et finira. */
  par: string | null;
  debutAccueil: number;
  finAccueil: number;
  enPause: boolean;
  /** Retardataire attendu depuis (s, cumulées). */
  attente: number;
  attendent: Set<string>;
  /** 1 en scène, 0 en pause : les gestes de l'échange s'effacent et reviennent. */
  presence: number;
  dit: number;
  entendus: number;
  retenue: boolean;
}

const neuve = (): Suite => ({
  accueilli: false,
  par: null,
  debutAccueil: 0,
  finAccueil: 0,
  enPause: false,
  attente: 0,
  attendent: new Set(),
  presence: 1,
  dit: -1,
  entendus: 0,
  retenue: false,
});

/**
 * Les scènes face au joueur (EVO-18c). L'échange lui-même est écrit d'avance (`echange.ts`) ; ici on
 * le suspend quand le joueur s'approche ou parle à quelqu'un, on tient les participants à la même
 * heure, et l'on dit ce qui s'entend. Rien n'arrête une scène pour de bon : toute attente a une fin.
 */
export class SuiteScenes {
  private readonly suites = new Map<string, Suite>();
  /** Temps vécu par le jeu (s) : la pause l'arrête. */
  private horloge = 0;
  private tPrec = 0;
  private finParole = -Infinity;
  private joueur: Vec3 | null = null;
  private entendus: Entendu[] = [];

  constructor(private readonly scenes: Scenes) {}

  /** Le joueur a parlé à quelqu'un, et la réponse dure `duree` s. */
  tenir(duree: number): void {
    this.finParole = this.horloge + duree + SCENES.reprise_s;
  }

  /** La conversation avec le joueur est finie : s'il était dans une scène, il y retourne. */
  liberer(h: Habitant, heure: number): boolean {
    return this.horloge >= this.finParole && !!this.scenes.de(h.id, heure);
  }

  /** À chaque image, avant de placer les habitants. `joueur` : ses pieds, s'il est à Claie. */
  mettreAJour(
    dt: number,
    t: number,
    joueur: Vec3 | null,
    voir: (id: string) => Present | null,
  ): void {
    if (t < this.tPrec) {
      this.suites.clear();
      this.finParole = -Infinity;
    }
    this.tPrec = t;
    this.horloge += dt;
    this.joueur = joueur;
    this.entendus = [];
    let proche: { s: ScenePrete; u: Suite; d: number; heure: number; qui: Present } | null = null;
    for (const s of this.scenes.liste) {
      // Personne n'est en avance sur l'horloge ; bien après la fin, plus personne n'est en retard.
      if (t < s.de) continue;
      const gens = s.membres.flatMap((id) => {
        const g = voir(id);
        return g ? [{ id, ...g }] : [];
      });
      const la = gens.filter((g) => g.heure >= s.de && g.heure < s.a);
      if (!la.length) continue;
      let u = this.suites.get(s.id);
      if (!u) this.suites.set(s.id, (u = neuve()));
      const heure = Math.min(...gens.map((g) => g.heure));
      const parle = la.some((g) => g.parle);
      const d = joueur ? Math.min(...la.map((g) => distance(g.p, joueur))) : Infinity;
      if (parle) {
        u.accueilli = true;
        u.finAccueil = this.horloge;
      } else if (!u.accueilli && d < SCENES.approche_m && la.length === s.membres.length && heure > s.de + 2 && heure < s.a - 3) this.accueillir(s, u, la, joueur!); // prettier-ignore
      const enPause = parle || this.horloge < u.finAccueil;
      if (enPause && !u.enPause) this.couper(s, u, heure);
      u.enPause = enPause;
      u.presence = Math.min(1, Math.max(0, u.presence + (enPause ? -dt : dt) / 0.5));
      // On attend un retardataire, mais pas indéfiniment.
      u.attendent.clear();
      if (!enPause && u.attente < SCENES.attente_s) {
        for (const g of la) if (g.heure > heure + SCENES.ecart_s) u.attendent.add(g.id);
        if (u.attendent.size) u.attente += dt;
      }
      if (enPause || !joueur) continue;
      const k = rangDuTour(s, heure);
      const qui = la.find((g) => g.id === s.tours[k]?.habitant);
      if (!qui) continue;
      const dq = distance(qui.p, joueur);
      if (dq < SCENES.entendre_m && dq < (proche?.d ?? Infinity))
        proche = { s, u, d: dq, heure, qui };
    }
    for (const [id, u] of this.suites) if (id !== proche?.s.id && !u.enPause) u.entendus = 0;
    if (proche && this.horloge >= this.finParole) this.ecouter(proche.s, proche.u, proche.heure);
  }

  private accueillir(
    s: ScenePrete,
    u: Suite,
    la: readonly (Present & { id: string })[],
    joueur: Vec3,
  ): void {
    u.accueilli = true;
    u.debutAccueil = this.horloge;
    if (s.accueil?.maniere === 'taire') {
      u.finAccueil = this.horloge + SCENES.taire_s;
      return;
    }
    u.finAccueil = this.horloge + SCENES.saluer_s;
    const proche = [...la].sort((a, b) => distance(a.p, joueur) - distance(b.p, joueur))[0]!;
    u.par = s.accueil?.par ?? proche.id;
    if (s.accueil?.texte)
      this.entendus.push({ sorte: 'phrase', habitant: u.par, texte: s.accueil.texte, duree: SCENES.saluer_s }); // prettier-ignore
  }

  /** Une phrase coupée tôt sera reprise du début ; presque finie, on enchaîne. */
  private couper(s: ScenePrete, u: Suite, heure: number): void {
    const r = s.tours[u.dit];
    if (!r || !this.encoreJeune(r, heure)) return;
    u.dit--;
    u.entendus = Math.max(0, u.entendus - 1);
  }

  private encoreJeune(r: Tour, heure: number): boolean {
    return heure < r.t + 0.6 * (r.fin - r.t);
  }

  private ecouter(s: ScenePrete, u: Suite, heure: number): void {
    const k = rangDuTour(s, heure);
    const r = s.tours[k]!;
    if (k !== u.dit && this.encoreJeune(r, heure)) {
      if (k !== u.dit + 1) u.entendus = 0;
      u.dit = k;
      u.entendus++;
      this.entendus.push({ sorte: 'phrase', habitant: r.habitant, texte: r.texte, duree: r.fin - heure }); // prettier-ignore
    }
    if (
      r.apprend &&
      !u.retenue &&
      u.dit === k &&
      u.entendus >= SCENES.ecoute &&
      heure > r.fin - 0.4
    ) {
      u.retenue = true;
      this.entendus.push({ sorte: 'rumeur', habitant: r.habitant, id: r.apprend });
    }
  }

  /** Ce qui vient d'être dit ou retenu, à cette image. */
  entendre(): readonly Entendu[] {
    return this.entendus;
  }

  private suite(id: string, heure: number): Suite | undefined {
    const s = this.scenes.de(id, heure);
    return s && this.suites.get(s.id);
  }

  /** À brancher sur `VueHabitants.reactions` : saluer, se taire, ou attendre les autres. */
  reagir(h: Habitant, heure: number): Proposition | null {
    const u = this.suite(h.id, heure);
    if (!u || !(u.enPause || u.attendent.has(h.id))) return null;
    const salue = u.par === h.id && this.horloge < u.finAccueil;
    return {
      source: 'reaction',
      acte: 'attente',
      ...(salue && this.joueur ? { vers: this.joueur } : {}),
      couche: salue
        ? {
            geste: GESTES_SCENES['scene_saluer']!,
            t: this.horloge - u.debutAccueil,
            reste: Math.max(0, u.finAccueil - this.horloge - 1),
          }
        : null,
    };
  }

  /** Geste de l'échange, effacé en douceur pendant une pause. */
  dessus(h: Habitant, m: Moment): Couche | null {
    const c = m.part?.dessus;
    const k = this.suites.get(m.part?.scene ?? '')?.presence ?? 1;
    if (!c || k <= 0) return null;
    return k < 1 ? { ...c, reste: Math.min(c.reste, k * c.geste.fondu) } : c;
  }

  /** Celui que regarde un participant ; 'joueur' pendant une pause, null pour personne. */
  regarde(m: Moment): string | null {
    if (!m.part) return null;
    return this.suites.get(m.part.scene)?.enPause ? 'joueur' : m.part.regarde;
  }

  tete(m: Moment): readonly [number, number] {
    const k = this.suites.get(m.part?.scene ?? '')?.presence ?? 1;
    return m.part ? [m.part.tete[0] * k, m.part.tete[1] * k] : [0, 0];
  }
}
