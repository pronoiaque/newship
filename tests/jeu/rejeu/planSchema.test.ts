import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import universe from '../../../content/universe.json';
import { PlansDeJeuSchema } from '../../../src/content/planDeJeu';
import type { Universe } from '../../../src/content/schema';
import { Savoir, type Stockage } from '../../../src/jeu/savoir';

const u = universe as unknown as Universe;
const brut = JSON.parse(readFileSync('content/plan-de-jeu.json', 'utf8')) as unknown;

function stockageMemoire(): Stockage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
}

describe('content/plan-de-jeu.json : schéma et cohérence avec universe.json', () => {
  it('respecte le schéma zod', () => {
    const parse = PlansDeJeuSchema.safeParse(brut);
    expect(parse.success, parse.success ? '' : JSON.stringify(parse.error.issues, null, 2)).toBe(
      true,
    );
  });

  it('recense exactement les 43 lieux critiques et les 14 lieux propres à transmettre', () => {
    const plan = PlansDeJeuSchema.parse(brut);
    expect(plan.duree_boucle_s).toBe(u.boucle.duree_s);

    const critiquesUnivers = u.lieux.filter((l) => l.critique);
    expect(plan.chemin_critique).toHaveLength(critiquesUnivers.length);

    const parId = new Map(u.lieux.map((l) => [l.id, l]));
    for (const entree of [...plan.chemin_critique, ...plan.complement_transmettre]) {
      const ref = parId.get(entree.id);
      expect(ref, `lieu inconnu : ${entree.id}`).toBeDefined();
      expect(entree.corps, entree.id).toBe(ref!.corps);
      expect(entree.arc, entree.id).toBe(ref!.arc);
      expect(entree.nom, entree.id).toBe(ref!.nom);
      expect(entree.interieur, entree.id).toBe(ref!.interieur);
      expect(entree.requis, entree.id).toEqual(ref!.requis);
      expect(entree.revele, entree.id).toEqual(ref!.revele);
    }

    const idsCrit = new Set(plan.chemin_critique.map((l) => l.id));
    for (const l of critiquesUnivers) expect(idsCrit.has(l.id), l.id).toBe(true);
    const idsComp = new Set(plan.complement_transmettre.map((l) => l.id));
    expect(idsComp.size).toBe(14);
    for (const id of idsComp) expect(idsCrit.has(id), id).toBe(false);
  });

  it.each(['semer', 'denouer', 'transmettre'] as const)(
    'le plan « %s » enchaîne les savoirs sans manque et atteint sa fin',
    (nomPlan) => {
      const plan = PlansDeJeuSchema.parse(brut);
      const p = plan.plans[nomPlan];
      expect(p.fin).toBe(nomPlan);

      const savoir = new Savoir(u, stockageMemoire());
      const visites = new Set<string>();

      for (const [i, b] of p.boucles.entries()) {
        expect(b.numero, `numéro de boucle ${nomPlan}`).toBe(i);
        expect(b.etapes[0]?.type, `${nomPlan} B${i} départ`).toBe('reveil');
        for (const e of b.etapes) {
          if (e.type === 'reveil') {
            savoir.visiter(e.lieu, 0);
            continue;
          }
          if (e.type !== 'visite') continue;
          for (const lid of e.lieux) {
            const v = savoir.visiter(lid, 0);
            expect(
              v.manque,
              `${nomPlan} B${i} : ${lid} visité sans savoirs requis (${v.manque.join(', ')})`,
            ).toEqual([]);
            visites.add(lid);
          }
          for (const s of e.savoirs_attendus ?? []) {
            expect(savoir.connait(s), `${nomPlan} B${i} : savoir attendu absent ${s}`).toBe(true);
          }
        }
        if (i < p.boucles.length - 1) savoir.finDeBoucle(u.boucle.duree_s);
      }

      const attendus =
        nomPlan === 'transmettre'
          ? [...plan.chemin_critique, ...plan.complement_transmettre]
          : plan.chemin_critique;
      for (const l of attendus) expect(visites.has(l.id), `${nomPlan} manque ${l.id}`).toBe(true);
      expect(savoir.finsDisponibles().map((f) => f.id)).toContain(nomPlan);
      savoir.conclure(nomPlan);
      expect(savoir.fins()).toContain(nomPlan);
    },
  );

  it('les trois plans sont distincts (ordre des boucles différent)', () => {
    const plan = PlansDeJeuSchema.parse(brut);
    const sig = (k: 'semer' | 'denouer' | 'transmettre'): string =>
      plan.plans[k].boucles
        .map((b) =>
          b.etapes
            .filter((e) => e.type === 'visite')
            .map((e) => e.lieux.join(','))
            .join('>'),
        )
        .join('|');
    expect(sig('semer')).not.toBe(sig('denouer'));
    expect(sig('semer')).not.toBe(sig('transmettre'));
    expect(sig('denouer')).not.toBe(sig('transmettre'));
  });
});
