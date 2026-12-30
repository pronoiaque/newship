import scenesJson from '../../../content/pnj/scenes.json';
import { SCENES } from '../../config/valeurs';
import type { FichierScenes, RepliqueScene } from '../gestes/types';

/** Une scène du fichier, ses phrases lues avec tout ce qu'une réplique peut porter. */
export type SceneEcrite = Omit<FichierScenes['scenes'][number], 'repliques'> & {
  repliques?: RepliqueScene[];
};

/** Un tour de parole : une phrase, et l'heure où elle finit. */
export interface Tour extends RepliqueScene {
  fin: number;
}

/** Une scène prête à jouer : de `de` à `a` pour tous ses `membres`. */
export interface ScenePrete extends SceneEcrite {
  de: number;
  a: number;
  membres: string[];
  tours: Tour[];
}

export const dureeReplique = (texte: string): number =>
  SCENES.souffle_s + texte.length / SCENES.debit_cps;

export const scenesEcrites = (): SceneEcrite[] => (scenesJson as unknown as FichierScenes).scenes;

/** Lit une scène écrite ; refuse, en disant pourquoi, celle qui ne se jouerait pas. */
export function preparer(s: SceneEcrite): ScenePrete {
  const refuser = (m: string): never => {
    throw new Error(`scène ${s.id} : ${m}`);
  };
  const membres = [...new Set(s.etapes.map((e) => e.habitant))];
  const heures = membres.map((id) => {
    const l = s.etapes.filter((e) => e.habitant === id);
    if (l.some((e) => e.type !== 'poste')) refuser('un portage seul est un métier, pas une scène');
    return [
      Math.min(...l.map((e) => e.de)),
      Math.max(...l.map((e) => ('a' in e ? e.a : e.de))),
    ] as const;
  });
  const [de, a] = heures[0]!;
  if (heures.some((h) => h[0] !== de || h[1] !== a))
    refuser('tous arrivent et partent à la même heure');
  const tours = (s.repliques ?? []).map((r) => ({ ...r, fin: r.t + dureeReplique(r.texte) }));
  tours.forEach((r, i) => {
    const avant = tours[i - 1];
    if (r.t < de || r.fin > a) refuser(`« ${r.texte} » est hors de la scène`);
    if (avant && r.t < avant.fin + SCENES.silence_s - 1e-6) refuser(`« ${r.texte} » coupe l'autre`);
    for (const id of [r.habitant, ...(r.a ? [r.a] : []), ...Object.keys(r.reagit ?? {})])
      if (!membres.includes(id)) refuser(`${id} n'y est pas`);
    if (r.a === r.habitant || r.reagit?.[r.habitant]) refuser(`${r.habitant} se parle tout seul`);
  });
  if (s.duo?.porteurs.some((id) => !membres.includes(id))) refuser('un porteur manque');
  return { ...s, de, a, membres, tours };
}
