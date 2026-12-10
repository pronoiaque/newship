/**
 * Atelier de tuiles (EVO-06 S1) : un ou deux Web Workers qui maillent les tuiles d'écorce, pour
 * ne plus bloquer l'image pendant la descente en altitude. Sans Worker (tests, `?worker=0`),
 * VueCorps retombe sur le maillage synchrone.
 */
import type { Universe } from '../content/schema';
import type { CleTuile } from '../monde/forme/maillage';
import type { TuileFabriquee } from '../monde/forme/tuileAtelier';

export class AtelierTuiles {
  private readonly travailleurs: Worker[] = [];
  private readonly attente = new Map<number, (t: TuileFabriquee | null) => void>();
  private suivant = 0;
  private id = 0;

  private constructor(univers: Universe, nombre: number) {
    for (let i = 0; i < nombre; i++) {
      const w = new Worker(new URL('../monde/forme/travailleur.ts', import.meta.url), {
        type: 'module',
        name: `tuiles-${i}`,
      });
      w.onmessage = (e: MessageEvent<TuileFabriquee | { id: number; erreur: string }>) => {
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

  demander(
    corps: string,
    cle: CleTuile,
    segments: number,
    t: number,
  ): Promise<TuileFabriquee | null> {
    const id = ++this.id;
    const w = this.travailleurs[this.suivant++ % this.travailleurs.length]!;
    return new Promise((resoudre) => {
      this.attente.set(id, resoudre);
      w.postMessage({ id, corps, cle, segments, t });
    });
  }

  dispose(): void {
    for (const w of this.travailleurs) w.terminate();
    for (const fin of this.attente.values()) fin(null);
    this.attente.clear();
  }
}
