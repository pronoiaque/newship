# GUIDE-PATCHS — patcher sans réécrire

## Changer une valeur (cas le plus fréquent)

1. Modifier la ligne dans `docs/VALEURS.md` **et** la constante dans `src/config/valeurs.ts`.
   Le test `tests/config/valeurs.test.ts` échoue si les deux divergent.
2. Ajouter une ligne au **registre des patchs** de `VALEURS.md` : numéro `PATCH-NNN`
   suivant, date, ancienne → nouvelle valeur, raison.
3. `npm run ci` en local, puis commit `fix(...)` ou `chore(valeurs): PATCH-NNN …`.

## Corriger un bug local

Même registre (PATCH-NNN), avec un test qui reproduit le bug quand c'est possible.

## Refonte (sous-système remplacé, modèle de données changé)

Pas de patch : ouvrir une **EVO** dans `EVOLUTIONS.md` au statut `conçue`, et attendre le
feu vert de l'auteur avant de coder.

## Règles

- Ne pas supprimer de code « au passage » : un nettoyage est un patch à part.
- Ne jamais modifier les fichiers générés (`content/universe.json`, `docs/LIEUX.md`,
  `docs/GRAPHE.md`) à la main : modifier `tools/m0/univers_data.py` puis régénérer
  (`python3 -I tools/m0/gen_universe10.py .`) et valider (`npm run check:universe`).

## Commandes utiles

| Commande | Effet |
|---|---|
| `npm run dev` | serveur de développement |
| `npm run ci` | types, lint, format, univers, tests unitaires, build |
| `npm run test:smoke` | test de fumée Playwright (60 s) ; en local : `PW_CHANNEL=chrome npm run test:smoke` |
| `?rendu=webgl2` / `?scale=1.25` | forcer WebGL2 / un niveau de scaling (sans lui : 1, verrouillé, sauf si le menu dit le contraire) |
