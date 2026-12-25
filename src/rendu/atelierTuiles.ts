/**
 * Atelier de tuiles (EVO-06 S1) : un ou deux Web Workers qui maillent les tuiles d'écorce, pour
 * ne plus bloquer l'image pendant la descente en altitude. Sans Worker (tests, `?worker=0`),
 * VueCorps retombe sur le maillage synchrone.
 */
import type { Universe } from '../content/schema';
import type { BatiFabrique } from '../modeles/batirAtelier';
import type { CleTuile } from '../monde/forme/maillage';
import type { CleNiveau } from '../monde/forme/blocs';
import type { BlocVide, TuileFabriquee } from '../monde/forme/tuileAtelier';

/** Charge d'une grotte, en tuiles (temps de maillage comparés). */
const POIDS_CAVITE = 60;
/** Charge d'un bloc de volume. */
const POIDS_BLOC = 4;
/** Charge d'une maison. */
const POIDS_BATI = 20;

type Reponse = TuileFabriquee | BlocVide | BatiFabrique;

export class AtelierTuiles {
  private readonly travailleurs: Worker[] = [];
  private readonly attente = new Map<number, (t: Reponse | null) => void>();
  /** Demandes en cours par Worker (une grotte compte pour plusieurs tuiles). */
  private readonly charge: number[] = [];
  private id = 0;

  private constructor(univers: Universe, nombre: number) {
    for (let i = 0; i < nombre; i++) {
      const w = new Worker(new URL('../monde/forme/travailleur.ts', import.meta.url), {
        type: 'module',
        name: `tuiles-${i}`,
      });
      w.onmessage = (e: MessageEvent<Reponse | { id: number; erreur: string }>) => {
        const r = e.data;
        const fin = this.attente.get(r.id);
        this.attente.delete(r.id);
        if ('erreur' in r) {
          console.warn('Tuile non fabriquée :', r.erreur);
          fin?.(null);
        } else fin?.(r);
      };
      w.postMessage({ univers });
      this.travailleurs.push(w);
      this.charge.push(0);
    }
  }

  /** Atelier, ou null si les Workers sont indisponibles ou désactivés (`?worker=0`). */
  static creer(univers: Universe): AtelierTuiles | null {
    if (typeof Worker === 'undefined') return null;
    if (new URLSearchParams(globalThis.location?.search ?? '').get('worker') === '0') return null;
    const coeurs = globalThis.navigator?.hardwareConcurrency ?? 2;
    try {
      return new AtelierTuiles(univers, Math.max(1, Math.min(2, coeurs - 1)));
    } catch {
      return null;
    }
  }

  /** Demandes en cours (toutes formes confondues). */
  get enCours(): number {
    return this.attente.size;
  }

  /** Maillage d'une grotte (EVO-06 S5), hors du quota des tuiles. */
  demanderCavite(corps: string, cavite: number, t: number): Promise<TuileFabriquee | null> {
    return this.confier({ corps, cavite, t }, POIDS_CAVITE) as Promise<TuileFabriquee | null>;
  }

  demander(
    corps: string,
    cle: CleTuile,
    segments: number,
    t: number,
  ): Promise<TuileFabriquee | null> {
    return this.confier({ corps, cle, segments, t }, 1) as Promise<TuileFabriquee | null>;
  }

  /** Bloc d'un volume ; `{ vide }` si aucune surface n'y passe, null en cas d'échec. */
  demanderBloc(
    corps: string,
    bloc: CleNiveau,
    t: number,
  ): Promise<TuileFabriquee | BlocVide | null> {
    return this.confier({ corps, bloc, t }, POIDS_BLOC) as Promise<
      TuileFabriquee | BlocVide | null
    >;
  }

  /** Maison de `forme.batis`, portes exceptées ; null en cas d'échec. */
  demanderBati(corps: string, bati: string): Promise<BatiFabrique | null> {
    return this.confier({ corps, bati }, POIDS_BATI) as Promise<BatiFabrique | null>;
  }

  /**
   * Confie une demande au Worker le moins chargé. Une grotte pèse plus lourd qu'une tuile, et elles
   * vont toutes au premier Worker : le second continue de servir le sol pendant ce temps.
   */
  private confier(demande: object, poids: number): Promise<Reponse | null> {
    const id = ++this.id;
    let i = 0;
    if (poids < POIDS_CAVITE)
      for (let k = 1; k < this.charge.length; k++) if (this.charge[k]! < this.charge[i]!) i = k;
    this.charge[i]! += poids;
    return new Promise((resoudre) => {
      this.attente.set(id, (m) => {
        this.charge[i]! -= poids;
        resoudre(m);
      });
      this.travailleurs[i]!.postMessage({ id, ...demande });
    });
  }

  dispose(): void {
    for (const w of this.travailleurs) w.terminate();
    for (const fin of this.attente.values()) fin(null);
    this.attente.clear();
  }
}
