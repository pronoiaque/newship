import type { Universe } from '../content/schema';

/** Ce qui survit à la boucle : le savoir du joueur (le seul « inventaire » du jeu). */
export interface Sauvegarde {
  version: 1;
  connu: string[];
  lieuxVisites: string[];
  journal: EntreeJournal[];
  boucles: number;
  fins: string[];
  marques: Marque[];
}

export interface EntreeJournal {
  id: string;
  boucle: number;
  t: number;
  lieu: string | null;
}

/** Enregistreur (touche L) : une note datée et située, posée par le joueur. */
export interface Marque {
  corps: string;
  lat: number;
  lon: number;
  t: number;
  boucle: number;
}

export interface Stockage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

const CLE = 'newship.savoir.v1';

/** Connaissances renommées depuis : une vieille sauvegarde garde ce qu'elle savait. */
const RENOMMEES: Readonly<Record<string, string>> = { 'F-CODES': 'F-NOEUD-ENVOL' };
const actuel = (id: string): string => RENOMMEES[id] ?? id;

const vide = (): Sauvegarde => ({
  version: 1,
  connu: [],
  lieuxVisites: [],
  journal: [],
  boucles: 0,
  fins: [],
  marques: [],
});

/** Résultat d'une visite de lieu. */
export interface Visite {
  lieu: string;
  /** Connaissances nouvellement acquises. */
  appris: string[];
  /** Connaissances requises qui manquent encore (le lieu ne livre que son indice). */
  manque: string[];
}

export class Savoir {
  private s: Sauvegarde;
  private readonly connaissances: Map<string, Universe['connaissances'][number]>;
  private readonly lieux: Map<string, Universe['lieux'][number]>;

  constructor(
    private readonly u: Universe,
    private readonly stockage: Stockage | null,
  ) {
    this.connaissances = new Map(u.connaissances.map((c) => [c.id, c]));
    this.lieux = new Map(u.lieux.map((l) => [l.id, l]));
    this.s = this.charger();
  }

  private charger(): Sauvegarde {
    try {
      const brut = this.stockage?.getItem(CLE);
      if (brut) {
        const s = JSON.parse(brut) as Sauvegarde;
        if (s.version === 1) {
          const r = { ...vide(), ...s };
          r.connu = r.connu.map(actuel);
          r.journal = r.journal.map((e) => ({ ...e, id: actuel(e.id) }));
          return r;
        }
      }
    } catch {
      /* sauvegarde illisible : nouvelle partie */
    }
    return vide();
  }

  sauver(): void {
    try {
      this.stockage?.setItem(CLE, JSON.stringify(this.s));
    } catch {
      /* stockage plein ou interdit */
    }
  }

  effacer(): void {
    this.s = vide();
    this.stockage?.removeItem(CLE);
  }

  get boucles(): number {
    return this.s.boucles;
  }

  connait(id: string): boolean {
    return this.s.connu.includes(id);
  }

  connus(): readonly string[] {
    return this.s.connu;
  }

  journal(): readonly EntreeJournal[] {
    return this.s.journal;
  }

  marques(): readonly Marque[] {
    return this.s.marques;
  }

  fins(): readonly string[] {
    return this.s.fins;
  }

  aVisite(lieu: string): boolean {
    return this.s.lieuxVisites.includes(lieu);
  }

  texte(id: string): string {
    return this.connaissances.get(id)?.texte ?? id;
  }

  /** Apprend des connaissances ; renvoie celles qui sont nouvelles. */
  apprendre(ids: readonly string[], t: number, lieu: string | null): string[] {
    const nouv: string[] = [];
    for (const id of ids) {
      if (this.s.connu.includes(id)) continue;
      this.s.connu.push(id);
      this.s.journal.push({ id, boucle: this.s.boucles, t, lieu });
      nouv.push(id);
    }
    if (nouv.length) this.sauver();
    return nouv;
  }

  /**
   * Visite d'un lieu : on apprend K-<lieu> (« j'y suis allé ») et ce que le lieu révèle, à
   * condition de connaître ce qu'il requiert ; sinon seul l'indice est noté.
   */
  visiter(lieuId: string, t: number, avecPersonnages = true): Visite {
    const l = this.lieux.get(lieuId);
    if (!l) return { lieu: lieuId, appris: [], manque: [] };
    if (!this.s.lieuxVisites.includes(lieuId)) this.s.lieuxVisites.push(lieuId);
    const manque = l.requis.filter((r) => !this.connait(r) && r !== `K-${lieuId}`);
    const ids = [`K-${lieuId}`, ...(manque.length === 0 ? l.revele : [])];
    const appris = this.apprendre(
      ids.filter((x) => this.connaissances.has(x) || x.startsWith('K-')),
      t,
      lieuId,
    );
    // Les personnages du lieu donnent ce qu'ils savent (sauf s'ils sont incarnés : on leur parle).
    for (const p of avecPersonnages ? this.u.personnages : [])
      if (p.lieu === lieuId && manque.length === 0)
        appris.push(...this.apprendre(p.donne, t, lieuId));
    this.sauver();
    return { lieu: lieuId, appris, manque };
  }

  /** Fin de boucle (supernova ou mort) : le savoir reste, le compteur avance. */
  finDeBoucle(t: number): string[] {
    this.s.boucles++;
    const n = this.apprendre(['F-BOUCLE'], t, null);
    this.sauver();
    return n;
  }

  marquer(m: Omit<Marque, 'boucle'>): void {
    this.s.marques.push({ ...m, boucle: this.s.boucles });
    if (this.s.marques.length > 200) this.s.marques.shift();
    this.sauver();
  }

  /** Fins accessibles avec le savoir actuel. */
  finsDisponibles(): Universe['fins'] {
    return this.u.fins.filter((f) => f.requis.every((r) => this.connait(r)));
  }

  conclure(fin: string): void {
    if (!this.s.fins.includes(fin)) this.s.fins.push(fin);
    this.sauver();
  }

  /** Progression par arc : connaissances révélées dans l'arc / total. */
  progression(): { arc: string; nom: string; connu: number; total: number }[] {
    return this.u.arcs.map((a) => {
      const ids = new Set(this.u.lieux.filter((l) => l.arc === a.id).flatMap((l) => l.revele));
      let connu = 0;
      for (const id of ids) if (this.connait(id)) connu++;
      return { arc: a.id, nom: a.nom, connu, total: ids.size };
    });
  }

  /** Voyage par fil : appris au Rouet. */
  saitVoyagerParFil(): boolean {
    return this.connait('V-VOYAGE-FIL');
  }
}
