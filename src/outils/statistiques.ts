/** Statistiques de temps de frame pour le banc (fonctions pures, testées). */

export interface StatsFrames {
  images: number;
  moyenneMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
  /** Images par seconde moyennes (1000 / moyenne). */
  ips: number;
  /** Images par seconde « à 1 % bas » (1000 / p99) : ce que l'on ressent dans les accrocs. */
  ips1pcBas: number;
}

/** Centile par rang le plus proche sur un tableau **trié** (p entre 0 et 100). */
export function centile(tries: readonly number[], p: number): number {
  if (tries.length === 0) return 0;
  const rang = Math.min(tries.length - 1, Math.max(0, Math.ceil((p / 100) * tries.length) - 1));
  return tries[rang]!;
}

export function statsFrames(durees: readonly number[]): StatsFrames {
  const t = [...durees].filter((d) => d > 0 && Number.isFinite(d)).sort((a, b) => a - b);
  const n = t.length;
  const moyenne = n ? t.reduce((s, d) => s + d, 0) / n : 0;
  const arrondi = (x: number) => Math.round(x * 100) / 100;
  const p99 = centile(t, 99);
  return {
    images: n,
    moyenneMs: arrondi(moyenne),
    p50Ms: arrondi(centile(t, 50)),
    p95Ms: arrondi(centile(t, 95)),
    p99Ms: arrondi(p99),
    maxMs: arrondi(n ? t[n - 1]! : 0),
    ips: arrondi(moyenne > 0 ? 1000 / moyenne : 0),
    ips1pcBas: arrondi(p99 > 0 ? 1000 / p99 : 0),
  };
}

export function moyenneMax(valeurs: readonly number[]): { moyenne: number; max: number } {
  if (valeurs.length === 0) return { moyenne: 0, max: 0 };
  return {
    moyenne: Math.round(valeurs.reduce((s, v) => s + v, 0) / valeurs.length),
    max: Math.max(...valeurs),
  };
}
