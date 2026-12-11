# COMMANDE S2 — Claie, la structure (actob → pcob)

> Lire d'abord `docs/blender/PROMPT-PCOB.md`, puis la section S2 de `docs/PLAN-EVO-06.md`.
> Partir de `main` à jour (S1 fusionné). Branche : `feat/s2-claie`. PR vers `main` ; actob relit
> et fusionne quand la CI est verte.

## Partage du travail

pcob prend **tout S2**, code compris, parce que le sprint mêle assets et placement : l'aller-retour
entre Blender et la scène doit se faire sur la même machine (GTX 960, cible 60 i/s).

| Lot | Qui | Fichiers principaux |
|---|---|---|
| **Eau** (venue de S1) : rivière lente sur spline, normales qui défilent, écume | pcob | `src/rendu/eau.ts`, lit de rivière dans `src/monde/forme/formes.ts` |
| Combe de Claie dans la SDF d'Osier, plan de masse, prefabs, collisions composites | pcob | voir PLAN S2 |
| Assets du lot S2 (maisons-paniers ×4 toits, nacelle, pilotis, passerelles, ponts de corde, Hune, Rampe, moulins, tour aux lanternes, ascenseur) | pcob | `public/assets/claie/`, registre |
| Relecture, fusion, ajustements de rendu S1 (sol, végétation, ombres) si S2 les bouscule | actob | — |

## Règles héritées de S1 (à respecter)

- **Tout shader en GLSL et en WGSL** (WebGPU d'abord). Plugins de matériau : uniformes partagés
  dans le tampon d'uniformes (`getUniforms().ubo` + `bindForSubMesh`), textures par
  `ubo.setTexture` ; **pas** d'uniformes par maillage via `hardBindForSubMesh` (ils n'arrivent pas
  en WebGPU) : passer par un attribut de sommet, comme `solLocal` dans `src/rendu/materiaux/sol.ts`.
- Végétation : `plantesCellule(..., exclure)` accepte une fonction d'exclusion. Brancher les
  emprises des bâtiments et des sentiers pour qu'aucune herbe ne pousse au travers.
- Lumière : les noms de maillage `veg-*` reçoivent les ombres sans en projeter (`lumiere.ts`).
  Les prefabs projettent ; les `COL_*` sont ignorés.
- Tuiles : maillées dans les Web Workers (`tuileAtelier.ts`). Toute modification de la SDF d'Osier
  doit rester **pure** (sans Babylon), sinon le worker ne la charge plus.
- Nouveaux nombres réglables dans `src/config/valeurs.ts` **et** `docs/VALEURS.md` (le test vérifie).
- Assets : registre, licences et budgets vérifiés par `npm run check:assets` ; `CREDITS.md` à jour.

## Acceptation

- Tests du PLAN S2 : aucun prefab flottant ni enterré, portes accessibles depuis le Hamac (A*),
  SDF composite 1-lipschitzienne, budget de draw calls du village.
- Banc `npm run banc -- --scene claie --preset haut --visible` ≥ 60 i/s sur la GTX 960 ; joindre
  le JSON du banc et des captures (aube, midi, crépuscule, 20:00) à la PR.
- `npm run ci` vert.
