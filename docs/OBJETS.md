# Fabriquer des objets en masse

Deux générations, une seule façon de faire : une **recette** de quelques lignes par objet.

| | Claie | Les autres astres |
|---|---|---|
| Recettes | `src/modeles/objets/` (84) | `src/modeles/astres/recettes.ts` (74) |
| Couleurs | palette de Claie | sept matières, recolorées par astre (`src/modeles/astres/index.ts`) |
| Sortie | un glb par objet | aucun fichier : maillages créés dans le jeu, deux variantes par recette |
| Placement | quartiers (`content/disposition-claie.json`) | `src/monde/decor.ts`, valeurs `[decor]` |

## Ajouter un objet

- **À Claie** : écrire la recette, avec ses quartiers dans `ou`, puis lancer
  `npx tsx tools/objets/fabriquer.ts <nom>`, `npx tsx tools/village/extraire-prefabs.ts` et
  `npx tsx tools/assets/credits.ts --ecrire`.
- **Sur un astre** : écrire la recette dans `ASTRES`, puis lui donner un poids dans `MONDES`.

Limites connues : le vaisseau ne se heurte pas aux objets, et les objets ne projettent pas d'ombre.
