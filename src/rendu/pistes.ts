/**
 * Pistes utiles d'un clip. Un clip glTF anime toutes les articulations, même celles qui ne bougent
 * jamais : 173 pistes sur 195 pour la marche des habitants. Elles récrivaient la pose de repos à chaque
 * image, pour chaque avatar. Sans dépendance à la scène, testable sous Node.
 */
export interface PisteClip {
  noeud: string;
  propriete: string;
  /** Valeurs des clés, composante par composante. */
  cles: readonly (readonly number[])[];
}

export const clePiste = (noeud: string, propriete: string): string => `${noeud}|${propriete}`;

export function memes(a: readonly number[], b: readonly number[], eps = 1e-4): boolean {
  return a.length === b.length && a.every((x, i) => Math.abs(x - b[i]!) <= eps);
}

/**
 * Pose tenue, par piste, dans tous les clips à la fois ; une piste qui bouge, ne serait-ce que dans un
 * seul clip, ou qui change de pose d'un clip à l'autre, n'y est pas.
 */
export function posesTenues(
  clips: readonly (readonly PisteClip[])[],
): Map<string, readonly number[]> {
  const poses = new Map<string, readonly number[] | null>();
  for (const clip of clips)
    for (const p of clip) {
      const k = clePiste(p.noeud, p.propriete);
      const ref = poses.get(k) ?? p.cles[0];
      const tenue = poses.get(k) !== null && !!ref && p.cles.every((c) => memes(c, ref));
      poses.set(k, tenue ? ref : null);
    }
  return new Map([...poses].filter((e): e is [string, readonly number[]] => e[1] !== null));
}
