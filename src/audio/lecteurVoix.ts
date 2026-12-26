import { cleReplique, type IndexVoix } from './repliques';

/**
 * Lecture des voix enregistrées (`public/voix/`, générées par `tools/generate-voices.ts`). Chaque
 * fichier est chargé à la demande, puis gardé hors ligne par le service worker. Une seule réplique
 * à la fois : la nouvelle coupe la précédente.
 */
export class LecteurVoix {
  private repliques: IndexVoix['repliques'] = {};
  private source: AudioBufferSourceNode | null = null;
  /** Change à chaque réplique : ce qui arrive en retard du réseau est jeté. */
  private tour = 0;
  private chargement: Promise<void> | null = null;

  constructor(private readonly base: string) {}

  /** Sans index (ou illisible), aucune voix enregistrée : le jeu garde son babil. */
  charger(): Promise<void> {
    if (!this.chargement) {
      this.chargement = (async () => {
        try {
          const r = await fetch(`${this.base}index.json`);
          if (r.ok) this.repliques = ((await r.json()) as IndexVoix).repliques ?? {};
        } catch (e) {
          console.warn('[voix] index indisponible :', e);
        }
      })();
    }
    return this.chargement;
  }

  /** Durée totale (s), ou 0 s'il manque un seul des textes. */
  duree(voix: string, textes: readonly string[]): number {
    let s = 0;
    for (const t of textes) {
      const r = this.repliques[cleReplique(voix, t)];
      if (!r) return 0;
      s += r[0];
    }
    return s;
  }

  /**
   * Dit les textes à la suite. Renvoie `false` s'ils ne sont pas tous enregistrés ; `secours` est
   * appelé si le premier fichier ne se charge pas ou ne se décode pas.
   */
  jouer(
    ctx: AudioContext,
    sortie: AudioNode,
    voix: string,
    textes: readonly string[],
    secours: () => void,
  ): boolean {
    if (!this.duree(voix, textes)) return false;
    this.taire();
    const tour = this.tour;
    const charges = textes.map((t) => this.decoder(ctx, cleReplique(voix, t)));
    void (async () => {
      for (const [i, charge] of charges.entries()) {
        const buffer = await charge;
        if (tour !== this.tour) return;
        if (!buffer) {
          if (i === 0) secours();
          return;
        }
        await this.lire(ctx, sortie, buffer);
        if (tour !== this.tour) return;
      }
    })();
    return true;
  }

  /** Une réplique est en cours. */
  get parle(): boolean {
    return this.source !== null;
  }

  taire(): void {
    this.tour++;
    this.source?.stop();
    this.source = null;
  }

  private lire(ctx: AudioContext, sortie: AudioNode, buffer: AudioBuffer): Promise<void> {
    return new Promise((fini) => {
      const s = ctx.createBufferSource();
      s.buffer = buffer;
      s.connect(sortie);
      s.onended = () => {
        if (this.source === s) this.source = null;
        fini();
      };
      this.source = s;
      s.start();
    });
  }

  private async decoder(ctx: AudioContext, cle: string): Promise<AudioBuffer | null> {
    try {
      const r = await fetch(`${this.base}${cle}.opus`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await ctx.decodeAudioData(await r.arrayBuffer());
    } catch (e) {
      console.warn(`[voix] ${cle} illisible :`, e);
      return null;
    }
  }
}
