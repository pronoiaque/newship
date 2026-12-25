import { z } from 'zod';
import { RECITS } from '../config/valeurs';
import { SAVOIR_LECTURE_REBOURS, estNoeudInverse } from '../jeu/peigne';
import { AGES, MOMENTS } from '../pnj/bavardage';
import { VOIX_RECIT } from '../recits/recits';
import type { Universe } from './schema';

/** Schémas et contrôle des récits (M5). Outils et tests seulement : zod n'est pas dans le jeu. */
const texteRecit = { description: z.string().min(1), fragment: z.string().min(1) };

export const ArcSchema = z.strictObject({
  arc: z.string(),
  lieux: z.array(
    z.strictObject({
      id: z.string(),
      voix: z.enum(VOIX_RECIT),
      ...texteRecit,
      titre: z.string().min(1),
      porte: z.array(z.string()),
      variantes: z.array(z.strictObject(texteRecit)).min(1).max(2),
    }),
  ),
});

export const DialogueSchema = z.strictObject({
  id: z.string(),
  repliques: z
    .array(
      z.strictObject({
        texte: z.string().min(1),
        quand: z.enum(MOMENTS).optional(),
        sait: z.array(z.string()).min(1).optional(),
        ignore: z.array(z.string()).min(1).optional(),
        fois: z.number().int().min(2).max(9).optional(),
        qui: z.enum(AGES).optional(),
      }),
    )
    .min(12),
});

export const FinsSchema = z.strictObject({
  fins: z.array(
    z.strictObject({
      id: z.string(),
      titre: z.string().min(1),
      temps: z
        .array(
          z.strictObject({
            objet: z.string().min(1),
            indication: z.string().min(1),
            texte: z.string().min(1),
          }),
        )
        .min(3)
        .max(6),
    }),
  ),
});

export const compterMots = (t: string): number =>
  (t.match(/[\p{L}\p{N}]+(?:[’-][\p{L}\p{N}]+)*/gu) ?? []).length;

/** Fichiers lus : nom sans extension → contenu. `null` pour les fins si elles ne sont pas écrites. */
export interface FichiersRecits {
  recits: Record<string, unknown>;
  dialogues: Record<string, unknown>;
  fins: unknown;
}

export interface RapportRecits {
  erreurs: string[];
  avertissements: string[];
  /** Par fichier : nombre de textes et de mots. */
  bilan: Record<string, { textes: number; mots: number }>;
}

export function controlerRecits(u: Universe, f: FichiersRecits): RapportRecits {
  const erreurs: string[] = [];
  const avertissements: string[] = [];
  const bilan: RapportRecits['bilan'] = {};
  const vus = new Map<string, string>();
  const savoirs = new Set([
    ...u.connaissances.map((c) => c.id),
    ...u.lieux.flatMap((l) => l.revele),
  ]);

  // Savoirs que l'on a forcément en lisant un lieu : ses requis, et ceux des lieux qui les donnent.
  const suppose = (l: Universe['lieux'][number], vu = new Set<string>()): Set<string> => {
    for (const q of l.requis) {
      if (vu.has(q)) continue;
      vu.add(q);
      const sources = u.lieux.filter((x) => x.revele.includes(q) || q === `K-${x.id}`);
      if (sources.length === 1) suppose(sources[0]!, vu);
    }
    return vu;
  };

  const ecriture = (ou: string, t: string): void => {
    if (/['"]/.test(t)) erreurs.push(`${ou} : apostrophe ou guillemet droit`);
    if (t.includes('...')) erreurs.push(`${ou} : « ... » au lieu de « … »`);
    if (/[()[\]{}<>=+*/\\%°×_#&@]/.test(t)) erreurs.push(`${ou} : parenthèse ou symbole`);
    if (/\d/.test(t)) erreurs.push(`${ou} : chiffre (écrire les nombres en lettres)`);
    if (/[\u00a0\u202f\n]| {2}|^ | $/.test(t)) erreurs.push(`${ou} : espace ou saut de ligne`);
    if (/[^ «][?!;:»]/.test(t.replace(/[?!…](?=[?! »])/g, ' ')) && /[^ ][?!:;»]/.test(t))
      erreurs.push(`${ou} : espace manquante avant « ? ! : ; » ou un guillemet`);
  };
  const compter = (fichier: string, ou: string, t: string): number => {
    ecriture(ou, t);
    const deja = vus.get(t);
    if (deja) erreurs.push(`${ou} : même texte que ${deja}`);
    vus.set(t, ou);
    const b = (bilan[fichier] ??= { textes: 0, mots: 0 });
    const n = compterMots(t);
    b.textes++;
    b.mots += n;
    return n;
  };
  const tenir = (ou: string, t: string, max: number): void => {
    if (t.length > max) erreurs.push(`${ou} : ${t.length} caractères, place pour ${max}`);
  };
  const lire = <T>(schema: z.ZodType<T>, ou: string, brut: unknown): T | null => {
    const r = schema.safeParse(brut);
    if (r.success) return r.data;
    for (const i of r.error.issues) erreurs.push(`${ou} ${i.path.join('.')} : ${i.message}`);
    return null;
  };

  // Lieux, arc par arc.
  const arcs = new Set(u.arcs.map((a) => a.id));
  for (const nom of Object.keys(f.recits))
    if (!arcs.has(nom)) erreurs.push(`recits/${nom} : arc inconnu`);
  for (const a of u.arcs) {
    const fichier = `recits/${a.id}`;
    const attendus = new Map(u.lieux.filter((l) => l.arc === a.id).map((l) => [l.id, l]));
    if (f.recits[a.id] === undefined) {
      avertissements.push(`${fichier} : pas encore écrit, ${attendus.size} lieux gardent leur indice`);
      continue;
    }
    const d = lire(ArcSchema, fichier, f.recits[a.id]);
    if (!d) continue;
    if (d.arc !== a.id) erreurs.push(`${fichier} : arc « ${d.arc} »`);
    const ecrits = new Set<string>();
    for (const r of d.lieux) {
      const l = attendus.get(r.id);
      if (!l) erreurs.push(`${fichier} ${r.id} : lieu inconnu dans cet arc`);
      if (ecrits.has(r.id)) erreurs.push(`${fichier} ${r.id} : en double`);
      ecrits.add(r.id);
      if (l && [...r.porte].sort().join() !== [...l.revele].sort().join())
        erreurs.push(`${fichier} ${r.id} : porte ${r.porte.join()} au lieu de ${l.revele.join()}`);
      if (
        l &&
        r.voix === 'tisserand' &&
        estNoeudInverse(l.corps) &&
        !suppose(l).has(SAVOIR_LECTURE_REBOURS)
      )
        erreurs.push(`${r.id} : nœud à l’envers, illisible sans ${SAVOIR_LECTURE_REBOURS}`);
      ecriture(`${r.id} titre`, r.titre);
      tenir(`${r.id} titre`, r.titre, RECITS.titreCar);
      [r, ...r.variantes].forEach((v, i) => {
        const ou = i ? `${r.id} variante ${i}` : r.id;
        for (const [quoi, min, max, car] of [
          ['description', RECITS.descriptionMin, RECITS.descriptionMax, RECITS.descriptionCar],
          ['fragment', RECITS.fragmentMin, RECITS.fragmentMax, RECITS.fragmentCar],
        ] as const) {
          const n = compter(fichier, `${ou} ${quoi}`, v[quoi]);
          if (n < min || n > max) erreurs.push(`${ou} ${quoi} : ${n} mots, voulu ${min} à ${max}`);
          tenir(`${ou} ${quoi}`, v[quoi], car);
        }
      });
    }
    for (const id of attendus.keys())
      if (!ecrits.has(id)) erreurs.push(`${fichier} : ${id} oublié`);
  }

  // Habitants.
  const gens = [...u.personnages.filter((p) => !p['absente']).map((p) => p.id), 'villageois'];
  for (const nom of Object.keys(f.dialogues))
    if (!gens.includes(nom)) erreurs.push(`dialogues/${nom} : personnage inconnu`);
  for (const id of gens) {
    const fichier = `dialogues/${id}`;
    if (f.dialogues[id] === undefined) {
      erreurs.push(`${fichier} : personnage oublié`);
      continue;
    }
    const d = lire(DialogueSchema, fichier, f.dialogues[id]);
    if (!d) continue;
    if (d.id !== id) erreurs.push(`${fichier} : identifiant « ${d.id} »`);
    d.repliques.forEach((r, i) => {
      const ou = `${fichier} ${i + 1}`;
      compter(fichier, ou, r.texte);
      tenir(ou, r.texte, RECITS.repliqueCar);
      for (const s of [...(r.sait ?? []), ...(r.ignore ?? [])])
        if (!savoirs.has(s) && !u.lieux.some((l) => s === `K-${l.id}`))
          erreurs.push(`${ou} : savoir inconnu ${s}`);
      if (r.qui && id !== 'villageois') erreurs.push(`${ou} : « qui » réservé aux villageois`);
    });
  }

  // Fins.
  if (f.fins === null) avertissements.push('recits/fins : pas encore écrit');
  else {
    const d = lire(FinsSchema, 'recits/fins', f.fins);
    if (d) {
      const ids = d.fins.map((x) => x.id);
      if ([...ids].sort().join() !== u.fins.map((x) => x.id).sort().join())
        erreurs.push(`recits/fins : ${ids.join()} au lieu de ${u.fins.map((x) => x.id).join()}`);
      for (const x of d.fins) {
        ecriture(`fin ${x.id} titre`, x.titre);
        tenir(`fin ${x.id} titre`, x.titre, RECITS.titreCar);
        x.temps.forEach((t, i) => {
          compter('recits/fins', `fin ${x.id} ${i + 1}`, t.texte);
          tenir(`fin ${x.id} ${i + 1}`, t.texte, RECITS.finCar);
        });
      }
    }
  }
  return { erreurs, avertissements, bilan };
}
