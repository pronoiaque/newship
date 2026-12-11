# Pause du sprint S3, côté actob

Mis en pause le 2026-12-11 à la demande d'Olivier, en même temps que pcob (`docs/blender/PAUSE-S3.md`,
branche `feat/s3-claie-vie`). Ce fichier sert à la recette et à la reprise du travail d'actob.

## 1. État au moment de la pause

- `main` = `b37e41e`, **CI verte** (test de fumée compris). Contient :
  - S1, rendu de base (PR #13) : ombres CSM, post-traitement, ciel, sol triplanaire, végétation,
    tuiles d'écorce en Web Workers ;
  - correctif CI (PR #15) : test de fumée en `?preset=bas` (la CI rend sans GPU), lancé aussi sur les PR ;
  - S2, Claie la structure (PR #14, pcob), relue et fusionnée par actob.
- **PR #16 (S3, pcob) : ouverte, non relue, non fusionnée.** En pause de son côté aussi ; sa CI était
  en cours sur `97c061e` au moment de la pause.
- Arbre de travail d'actob propre ; aucune PR d'actob ouverte en dehors de celle de ce fichier.
- Captures S1 : `/home/taiji/Documents/IA/Claude/Jeux Video 2026/NewShip/captures/s1-*.png`.
- Banc S1 sur actob (Intel HD 520, WebGPU, Haut, 1280×720) : 41,5 / 50,3 i/s. Sur la GTX 960 de pcob :
  59,4 / 59,9 i/s en S2, 57,2 à 59,7 i/s en S3.

## 2. Recette : ce qu'Olivier peut vérifier sur `main`

`npm run build`, puis `npx vite preview --port 4173`, et ouvrir http://localhost:4173/?nosw.

| Point | Attendu |
|---|---|
| Sol au Hamac | grain de matières (herbe, argile, roche, mousse), pas de couleur unie |
| Végétation | herbe, roseaux, fougères qui ondulent ; rien dans les allées ni les maisons de Claie |
| Ombres et ciel | ombres nettes au sol ; ciel bleu le jour, Veilleuse qui rougit vers la fin de boucle |
| Nuit (`?t=800`) | ciel sombre, ambiante basse |
| Qualité graphique (menu) | Bas / Moyen / Haut / Ultra changent ombres, bloom, densité d'herbe |
| Repli WebGL2 (`?rendu=webgl2`) | même rendu, sans erreur |

## 3. Retours ouverts (non traités, côté actob)

1. **Ciel visible sous le terrain** (signalé par pcob, aussi sur `main`) : tuiles proches absentes. Suspect
   principal : le maillage asynchrone des tuiles (S1, `src/rendu/vueCorps.ts`, `construire` / `demander`).
   pcob a posé un correctif partiel dans `97c061e` (PR #16) : le relire avant d'agir. Essai rapide :
   comparer avec `?worker=0` (maillage synchrone).
2. **`?t=400` : départ en l'air au-dessus de Lisière** au lieu d'Osier (capture
   `s1-t400-depart-lisiere.png`). Non vérifié sur une version antérieure à S1.
3. **Erreur WebGPU bénigne** « Destroyed texture … used in a submit » quand le scaling automatique
   change la résolution avec le pipeline de post-traitement.
4. **Placement de la végétation sur le fil principal** (~0,7 ms par cellule, étalé sous 2,5 ms par
   image) : à passer dans les workers si le banc le réclame.
5. **`npm run banc` a expiré sur actob** (240 s) : le lanceur prend Chromium et non Chrome. Les mesures
   ont été faites avec un lanceur Chrome Vulkan jetable (non versionné).
6. **Playwright ne s'installe pas sur Ubuntu 20.04** (actob comme pcob) : le test de fumée ne se vérifie
   que sur GitHub.
7. **Performance de la PR #16** : 38 i/s et 402 draw calls sur certains points de vue (retour 3 de pcob).
   La végétation et les ombres de S1 y contribuent ; à mesurer ensemble à la reprise.

## 4. Reprise

1. Relire ce fichier, puis `docs/blender/PAUSE-S3.md` (pcob).
2. `git fetch` ; repartir de `origin/main`.
3. Attendre que pcob ait traité ses retours ; relire la PR #16 (vérifier la pureté des modules chargés
   par les workers de tuiles : pas de Babylon dans `src/monde/`), CI verte test de fumée compris, puis
   la fusionner.
4. Traiter le §3 dans l'ordre 1, 7, 2, puis le reste. Après chaque correction : `npm run ci`, captures
   WebGPU et WebGL2, banc.
5. Sprint suivant : S4 de `docs/PLAN-EVO-06.md`.

### Outils de travail d'actob (non versionnés)

- `capture-tmp.mts` (à la racine du worktree, exclu par `.git/info/exclude`) : Chrome **avec fenêtre**
  sur l'écran `:0`, drapeaux `--ignore-gpu-blocklist --enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan --use-angle=vulkan`
  (seule façon d'avoir WebGPU sur l'Intel HD 520) ; usage :
  `timeout 150 npx tsx capture-tmp.mts "debug&banc=temoin" sortie.png 7000`, variable `EVAL` pour lire
  l'état du jeu. Le serveur de développement doit tourner (`npx vite --port 5173`).
