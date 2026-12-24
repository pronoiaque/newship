import { createHash } from 'node:crypto';
import { z } from 'zod';
import { LICENCES_AUTORISEES } from '../../src/content/assetsSchema';

const Texte = z.string().min(1).nullable();

export const CastingSchema = z
  .object({
    /** Modèles Piper : provenance et licence, `null` tant que personne ne les a vérifiées. */
    modeles: z.record(z.string(), z.object({ auteur: Texte, url: Texte, licence: Texte })),
    voix: z.record(
      z.string(),
      z.object({
        modele: z.string().min(1),
        /** Numéro du locuteur, pour les modèles qui en ont plusieurs. */
        locuteur: z.number().int().nonnegative().nullable(),
        /** 1 = débit et hauteur du modèle. */
        debit: z.number().min(0.5).max(2),
        hauteur: z.number().min(0.5).max(2),
        /** Filtre ffmpeg ajouté en fin de chaîne. */
        filtre: Texte,
      }),
    ),
  })
  .superRefine((c, ctx) => {
    for (const [id, v] of Object.entries(c.voix))
      if (!c.modeles[v.modele])
        ctx.addIssue({ code: 'custom', message: `${id} : modèle inconnu « ${v.modele} »` });
  });
export type Casting = z.infer<typeof CastingSchema>;
export type Voix = Casting['voix'][string];

export const LexiqueSchema = z.record(z.string().min(1), z.string().min(1));

/** Heures, unités et points de suspension, que Piper lit mal (« douze heures zéro zéro », « esse »). */
const enToutesLettres = (texte: string): string =>
  texte
    .replace(/\b(\d{1,2}):(\d{2})\b/g, (_, h: string, m: string) => {
      const n = Number(h);
      return `${n || 'zéro'} heure${n > 1 ? 's' : ''}${m === '00' ? '' : ` ${Number(m)}`}`;
    })
    .replace(/(\d+)\s(s|min)(?![\p{L}\p{N}'’])/gu, (_, n: string, u: string) => {
      const mot = u === 's' ? 'seconde' : 'minute';
      return `${n} ${mot}${Number(n) > 1 ? 's' : ''}`;
    })
    // Texte coupé (« …transmettre… ») : rien à lire.
    .replace(/(^|«\s*)…\s*|…(?=\s*»)/gu, '$1')
    // Une vraie pause : point avant une majuscule ou en fin de texte, virgule sinon.
    .replace(/…(?=\s*(?:\p{Lu}|$))/gu, '.')
    .replace(/…/g, ',');

/** Ce que Piper doit lire : règles ci-dessus, puis mots entiers du lexique (les plus longs d'abord). */
export function prononcer(brut: string, lexique: Record<string, string>): string {
  const texte = enToutesLettres(brut);
  const mots = Object.keys(lexique).sort((a, b) => b.length - a.length);
  if (!mots.length) return texte;
  const alt = mots.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  return texte.replace(
    new RegExp(`(?<![\\p{L}\\p{N}])(?:${alt})(?![\\p{L}\\p{N}])`, 'gu'),
    (m) => lexique[m]!,
  );
}

/** Ce qui empêche de publier une voix de ce modèle. */
export function ecartsLicence(c: Casting, modeles: Iterable<string>): string[] {
  const err: string[] = [];
  for (const id of new Set(modeles)) {
    const m = c.modeles[id]!;
    if (!m.licence) err.push(`${id} : licence non vérifiée`);
    else if (!(LICENCES_AUTORISEES as readonly string[]).includes(m.licence))
      err.push(`${id} : licence « ${m.licence} » hors liste blanche`);
    if (!m.auteur || !m.url) err.push(`${id} : auteur et URL exigés pour les crédits`);
  }
  return err;
}

/** Change dès qu'un réglage qui s'entend change : la réplique est alors régénérée. */
export const empreinte = (v: Voix, prononce: string, debit_kbits: number): string =>
  createHash('sha256')
    .update(
      JSON.stringify([v.modele, v.locuteur, v.debit, v.hauteur, v.filtre, prononce, debit_kbits]),
    )
    .digest('hex')
    .slice(0, 8);

/** Chaîne ffmpeg : hauteur changée à durée constante, puis filtre propre à la voix. */
export function filtres(v: Voix, echantillonnage: number): string {
  const f: string[] = [];
  if (v.hauteur !== 1)
    f.push(
      `asetrate=${Math.round(echantillonnage * v.hauteur)}`,
      `aresample=${echantillonnage}`,
      `atempo=${(1 / v.hauteur).toFixed(5)}`,
    );
  if (v.filtre) f.push(v.filtre);
  return f.join(',') || 'anull';
}

/** Durée (s) et échantillonnage d'un WAV PCM. */
export function lireWav(b: Buffer): { duree: number; hz: number } {
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE')
    throw new Error('WAV attendu en sortie de Piper');
  let hz = 0;
  let octetsParS = 0;
  for (let i = 12; i + 8 <= b.length;) {
    const bloc = b.toString('latin1', i, i + 4);
    const taille = b.readUInt32LE(i + 4);
    if (bloc === 'fmt ') {
      hz = b.readUInt32LE(i + 12);
      octetsParS = b.readUInt32LE(i + 16);
    } else if (bloc === 'data') {
      const duree = Math.min(taille, b.length - i - 8) / octetsParS;
      if (!(duree > 0)) break;
      return { duree, hz };
    }
    i += 8 + taille + (taille % 2);
  }
  throw new Error('WAV vide en sortie de Piper');
}
