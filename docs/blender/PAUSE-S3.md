# Pause du sprint S3 « Claie, la vie »

Mis en pause le 2026-12-11 à la demande d'Olivier. Ce fichier sert à la recette et à la reprise.

## 1. État au moment de la pause

- Branche : `feat/s3-claie-vie`, PR #16 vers `main`, **non fusionnée** (c'est Olivier qui fusionne).
- Commits poussés :
  - `73b6ad1` : S3 complet (props par seed, lanternes, faune, brises, ambiances) ;
  - `97c061e` : premiers retours d'Olivier (axe horizontal de la souris, trou dans le sol, rampes des maisons).
- Arbre de travail propre, rien en attente hors de ce fichier.
- CI locale verte (315 tests). Banc : 57,4 / 59,3 i/s, p95 20,1 / 19,8 ms, cible atteinte.
- CI GitHub : verte sur `73b6ad1`. **Pas vérifiée** sur `97c061e` (`gh pr checks 16`).
- Détail de la livraison : `docs/blender/LIVRAISON-S3.md` (§8 pour les retours).

## 2. Recette : ce qu'Olivier peut vérifier

Lancer `npx vite preview --port 4173 --host 127.0.0.1` après `npm run build`, puis ouvrir http://127.0.0.1:4173/?nosw=1.

| Point | Attendu |
|---|---|
| Souris, axe horizontal | souris à droite → regard à droite, comme la touche D |
| Sol au départ, vers le vaisseau | on ne voit plus sous le terrain |
| Rampes des maisons | rampe de 1,6 m, garde-corps pleins de 0,9 m qui bloquent ; terrasse bordée |
| Props, lanternes, faune, brises, ambiances | présents dans les 9 quartiers ; lanternes allumées la nuit |

## 3. Retours ouverts (non traités)

1. **Axe vertical de la souris inversé.**
   - Le code donne le bon sens par défaut : souris vers le haut → regard vers le haut, à pied comme dans le cockpit (`src/jeu/jeu.ts`, `commandesJoueur` : `site: -ax.regardY` ; `src/physique/joueur.ts`, `regard()`).
   - Hypothèse : la case « Inverser l'axe vertical » du menu est restée cochée et enregistrée dans le navigateur (`localStorage`, clé `newship.entrees.v1`).
   - À faire : demander à Olivier de décocher la case. Si le défaut persiste, le reproduire dans le jeu.
2. **Feuillage des saules étiré en traînées verticales floues** à moyenne distance. Ce sont les saules de S2, donc mon travail : reprendre ce niveau de détail ou les imposteurs (`src/rendu/village.ts`, `tools/arbres/`).
3. **Chute des performances à 38 i/s et 402 draw calls** sur le point de vue de la capture 1. Le banc ne passe pas par là : ajouter ce point de vue au banc, puis optimiser.
4. **Cylindre en vannerie dans le ciel** (capture 2). Est-ce la Nasse vue au loin (prévue en S6) ou un objet mal placé ? À identifier.
5. **Horizon penché** (capture 2). C'est probablement le roulis (touches A / E) ou la pente. À confirmer avec Olivier.

Captures d'Olivier :
- `/home/taiji/Images/Capture d’écran de 2026-12-11 12-11-02.png` (saules, 38 i/s) ;
- `/home/taiji/Images/Capture d’écran de 2026-12-11 12-10-31.png` (cylindre, horizon).

Les défauts 2 à 4 enfreignent les critères de S2 et de S3 (« aucun prefab flottant ni enterré »). Ils sont donc à corriger dans la PR #16, pas à reporter à un sprint ultérieur.

## 4. Reprise

1. Relire ce fichier et `LIVRAISON-S3.md`.
2. Vérifier la CI GitHub de la PR #16.
3. Traiter les retours du §3 dans cet ordre : 1, 4, 2, 3, 5.
4. Après chaque correction : `npm run ci`, puis le banc. Consigner les choix dans `LIVRAISON-S3.md` §8.
5. Pousser sur `feat/s3-claie-vie`, sans fusionner.
