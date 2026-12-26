import { executerFil, executerVisite } from './etapesAstres';
import { ContexteRejeu, PLANS_DE_JEU, heure } from './moteurRejeu';

export function executerBoucle(
  nomPlan: keyof typeof PLANS_DE_JEU.plans,
  numeroBoucle: number,
): ContexteRejeu {
  const plan = PLANS_DE_JEU.plans[nomPlan];
  const boucle = plan.boucles[numeroBoucle];
  if (!boucle) throw new Error(`Boucle inexistante : ${nomPlan} B${numeroBoucle}`);

  const ctx = new ContexteRejeu(nomPlan, boucle);
  ctx.chargerSavoirsPrecedents();

  for (const e of boucle.etapes) {
    switch (e.type) {
      case 'reveil': {
        ctx.t = 0;
        const p = ctx.lieu(e.lieu).p;
        ctx.debarquer(e.corps, p);
        ctx.savoir.visiter(e.lieu, 0);
        break;
      }
      case 'vol':
        ctx.volerVers(e.de, e.vers, e.depart_min_s, e.arrivee_fenetre_s);
        break;
      case 'visite':
        executerVisite(ctx, e);
        break;
      case 'fil':
        executerFil(ctx, e);
        break;
      case 'fin': {
        const dispo = ctx.savoir.finsDisponibles().map((f) => f.id);
        if (!dispo.includes(e.id)) {
          ctx.echouer(
            e.id,
            `fin « ${e.id} » indisponible (disponibles : ${dispo.join(', ') || 'aucune'})`,
          );
        }
        ctx.savoir.conclure(e.id);
        ctx.mesures.push({
          type: 'fin',
          label: e.id,
          tDebut: ctx.t,
          tFin: ctx.t,
          detail: `boucles=${ctx.savoir.boucles + 1}, fins_dispo=[${dispo.join(', ')}]`,
        });
        break;
      }
    }
  }

  // Résumé concis des temps réels dans les logs Vitest.
  const resume = ctx.mesures.map((m) => `${m.type}:${m.label}@${heure(m.tFin)}`).join(' | ');
  console.log(
    `[${nomPlan} B${numeroBoucle} — ${boucle.titre}] fin @ ${heure(ctx.t)} (${ctx.t.toFixed(1)} s) :: ${resume}`,
  );
  return ctx;
}
