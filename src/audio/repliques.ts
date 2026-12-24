/**
 * Identité d'une réplique enregistrée : (voix, texte exact). Partagé par le jeu et par
 * `tools/generate-voices.ts`. Un texte retouché change de clé : le jeu ne lit jamais un fichier
 * périmé, il revient au babil jusqu'à la prochaine génération.
 */
export const VOIX_JOURNAL = 'journal';

/** Clé stable (53 bits, base 36) : sert aussi de nom de fichier. */
export function cleReplique(voix: string, texte: string): string {
  const s = `${voix}|${texte}`;
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(11, '0');
}

/** `public/voix/index.json` : clé → durée (s) et empreinte des réglages de génération. */
export interface IndexVoix {
  version: 1;
  repliques: Record<string, [duree_s: number, empreinte: string]>;
}
