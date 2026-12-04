import { UniverseSchema, type Universe } from '../../src/content/schema';

export interface Rapport {
  erreurs: string[];
  corps: number;
  lieux: number;
  connaissances: number;
  parType: Record<string, number>;
  critique: string[];
  ambiance: number;
  finsAtteignables: string[];
}

/** Connaissance de départ : la première boucle elle-même. */
export const SAVOIR_INITIAL = 'F-BOUCLE';
/** Révélation qui ouvre le choix final (racine du chemin critique). */
export const CHOIX_FINAL = 'V-CHOIX';

const doublons = (ids: string[]): string[] => ids.filter((id, i) => ids.indexOf(id) !== i);

/**
 * Validateur de l'univers (portage TypeScript des contrôles de tools/m0/gen_universe10.py) :
 * schéma, identifiants uniques, références, révélation unique, atteignabilité de tous les lieux
 * et des fins par propagation du savoir, cohérence du drapeau « critique ».
 */
export function verifierUnivers(brut: unknown): Rapport {
  const erreurs: string[] = [];
  const parse = UniverseSchema.safeParse(brut);
  if (!parse.success) {
    return {
      erreurs: parse.error.issues.map((i) => `schéma : ${i.path.join('.')} — ${i.message}`),
      corps: 0,
      lieux: 0,
      connaissances: 0,
      parType: {},
      critique: [],
      ambiance: 0,
      finsAtteignables: [],
    };
  }
  const u: Universe = parse.data;

  const familles: [string, string[]][] = [
    ['arc', u.arcs.map((a) => a.id)],
    ['corps', u.corps.map((c) => c.id)],
    ['lieu', u.lieux.map((l) => l.id)],
    ['connaissance', u.connaissances.map((k) => k.id)],
    ['fin', u.fins.map((f) => f.id)],
    ['personnage', u.personnages.map((p) => p.id)],
  ];
  for (const [nom, ids] of familles) {
    for (const d of new Set(doublons(ids))) erreurs.push(`${nom} en double : ${d}`);
  }

  const arcs = new Set(u.arcs.map((a) => a.id));
  const corps = new Set(u.corps.map((c) => c.id));
  const lieux = new Set(u.lieux.map((l) => l.id));
  const savoirs = new Set(u.connaissances.map((k) => k.id));

  for (const c of u.corps) {
    if (!arcs.has(c.arc)) erreurs.push(`corps ${c.id} : arc inconnu ${c.arc}`);
    const parents = c.parent === null ? [] : Array.isArray(c.parent) ? c.parent : [c.parent];
    for (const p of parents) if (!corps.has(p)) erreurs.push(`corps ${c.id} : parent inconnu ${p}`);
  }
  for (const l of u.lieux) {
    if (!corps.has(l.corps)) erreurs.push(`lieu ${l.id} : corps inconnu ${l.corps}`);
    if (!arcs.has(l.arc)) erreurs.push(`lieu ${l.id} : arc inconnu ${l.arc}`);
    for (const r of [...l.requis, ...l.revele]) {
      if (!savoirs.has(r)) erreurs.push(`lieu ${l.id} : connaissance inconnue ${r}`);
    }
  }
  for (const f of u.fins)
    for (const r of f.requis) if (!savoirs.has(r)) erreurs.push(`fin ${f.id} : ${r} inconnue`);
  for (const p of u.personnages) {
    if (!lieux.has(p.lieu) && !corps.has(p.lieu))
      erreurs.push(`personnage ${p.id} : lieu inconnu ${p.lieu}`);
    for (const r of p.donne)
      if (!savoirs.has(r)) erreurs.push(`personnage ${p.id} : ${r} inconnue`);
  }
  if (!lieux.has(u.boucle.reveil.lieu))
    erreurs.push(`réveil : lieu inconnu ${u.boucle.reveil.lieu}`);

  // Chaque connaissance a une seule origine : un lieu, un personnage, ou la première boucle.
  const origines = new Map<string, string[]>();
  const noter = (k: string, o: string): void => {
    origines.set(k, [...(origines.get(k) ?? []), o]);
  };
  noter(SAVOIR_INITIAL, 'boucle');
  for (const l of u.lieux) for (const k of l.revele) noter(k, `lieu ${l.id}`);
  for (const p of u.personnages) for (const k of p.donne) noter(k, `pnj ${p.id}`);
  for (const k of savoirs) {
    const o = origines.get(k) ?? [];
    if (o.length === 0) erreurs.push(`connaissance jamais révélée : ${k}`);
    if (o.length > 1) erreurs.push(`connaissance révélée plusieurs fois : ${k} (${o.join(', ')})`);
  }

  // Atteignabilité par propagation du savoir.
  const connu = new Set<string>([SAVOIR_INITIAL, ...u.personnages.flatMap((p) => p.donne)]);
  const visites = new Set<string>();
  let change = true;
  while (change) {
    change = false;
    for (const l of u.lieux) {
      if (!visites.has(l.id) && l.requis.every((r) => connu.has(r))) {
        visites.add(l.id);
        l.revele.forEach((k) => connu.add(k));
        change = true;
      }
    }
  }
  for (const l of u.lieux) if (!visites.has(l.id)) erreurs.push(`lieu inatteignable : ${l.id}`);
  const finsAtteignables = u.fins
    .filter((f) => f.requis.every((r) => connu.has(r)))
    .map((f) => f.id);
  for (const f of u.fins)
    if (!finsAtteignables.includes(f.id)) erreurs.push(`fin inatteignable : ${f.id}`);

  // Chemin critique : fermeture arrière depuis le choix final.
  const revelateur = new Map(u.lieux.flatMap((l) => l.revele.map((k) => [k, l] as const)));
  const critique = new Set<string>();
  const pile = [CHOIX_FINAL];
  while (pile.length > 0) {
    const l = revelateur.get(pile.pop()!);
    if (!l || critique.has(l.id)) continue;
    critique.add(l.id);
    pile.push(...l.requis);
  }
  for (const l of u.lieux) {
    if (l.critique !== critique.has(l.id))
      erreurs.push(`drapeau « critique » incohérent : ${l.id}`);
  }

  const requisPartout = new Set([
    ...u.lieux.flatMap((l) => l.requis),
    ...u.fins.flatMap((f) => f.requis),
  ]);
  const ambiance = u.lieux.filter((l) => !l.revele.some((k) => requisPartout.has(k))).length;
  const parType: Record<string, number> = {};
  for (const k of u.connaissances) parType[k.type] = (parType[k.type] ?? 0) + 1;

  return {
    erreurs,
    corps: u.corps.length,
    lieux: u.lieux.length,
    connaissances: u.connaissances.length,
    parType,
    critique: [...critique].sort(),
    ambiance,
    finsAtteignables,
  };
}
