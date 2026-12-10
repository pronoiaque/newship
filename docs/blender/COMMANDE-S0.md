# COMMANDE S0 — prototypes de dérisquage (actob → pcob)

> Lire d'abord `docs/blender/PROMPT-PCOB.md`. Branche de livraison : `assets/s0-prototypes`.
> **N'attend pas le feu vert du code** : ces prototypes servent justement à valider la chaîne.

## 1. Le Vannier prototype (priorité 1, risque principal)

**Question à trancher** : une base CC0 (Quaternius Universal Base Characters, sinon KayKit) se
re-proportionne-t-elle en Vannier **sans casser le retarget des animations UAL** ?

- Base re-proportionnée :
  - 1,2 m, tête d'environ 1/4 de la hauteur ;
  - **mains à trois doigts longs** ;
  - grands yeux à **pupille horizontale** (iris en texture) ;
  - peau d'écorce (normal map Poly Haven ou ambientCG recolorée), lichen en couche de couleur
    pour l'instant.
- Les 6 morph targets de la convention, plus les paupières.
- Une coiffe (capuche tressée) et un accessoire (sacoche), en fichiers séparés skinnés.
- **Clips UAL de test** : marche, course, attente, parole, s'accroupir, saluer.
- **À livrer** :
  - `vannier_base.glb`, `vannier_coiffe_capuche.glb`, `vannier_acc_sacoche.glb` ;
  - les clips dans `vannier_anims.glb` ;
  - une capture de chaque clip à mi-course ;
  - la liste des os et des clips retenus ;
  - un verdict : retarget propre ou défauts (doigts, épaules, tête), et la base retenue.

## 2. La maison-panier prototype

- Maison-panier sur pilotis, toit conique tressé (Geometry Nodes), porte de 1,5 × 0,8 m,
  une fenêtre ronde, une échelle, et une lanterne de mousse sur `ANC_lanterne_1`.
- `COL_*` : plancher, murs, échelle (rampe en boîte), pilotis.
- LOD0, LOD1 et LOD2 ; LOD0 ≤ 8 000 triangles.
- **À livrer** : `claie_maison_panier_a.glb`, les captures (3/4, face, avec le Vannier à côté)
  et le décompte des triangles.

## 3. Le saule géant prototype

- Généré avec ez-tree (port pleureur : branches tombantes, tronc noueux), hauteur de 55 m,
  puis retouché : tronc creusable pour un ascenseur, nacelle d'essai.
- LOD0 ≤ 30 000 triangles, plus une carte d'imposteur (8 vues).
- **À livrer** : `osier_saule_geant_a.glb`, les captures et les paramètres ez-tree utilisés
  (pour qu'actob puisse régénérer).

## 4. Témoin de la chaîne

- Une caisse Kenney (CC0) **telle quelle** (`temoin_caisse.glb`), pour tester le chargement,
  le KTX2 et le registre de bout en bout.


## Outils prêts dans le dépôt (sprint S0)

- **`tools/blender/newship_export.py`** : dans Blender, `ne.verifier('<catégorie>')` contrôle les
  conventions (LOD, `COL_*`, `ANC_*`, budgets de `tools/blender/budgets.json`, textures en
  puissances de 2, pivot au sol), puis `ne.exporter('<chemin>.glb', '<catégorie>')` exporte en
  refusant les erreurs bloquantes. `ne.gabarits()` ajoute un Vannier de 1,2 m et une porte de 1,5 m
  pour les captures d'échelle.
- **Optimisation** (Node, aucun binaire natif) :
  `npx tsx tools/assets/optimiser.ts assets-sources/<fichier>.glb public/assets/<lot>/<fichier>.glb`
  applique meshopt et KTX2. Le dossier `assets-sources/` est ignoré par git : on y dépose les exports bruts.
- **Registre** : ajoute une entrée dans `assets/registre.json`, puis lance
  `npx tsx tools/assets/credits.ts --ecrire` et `npm run check:assets`. La CI refuse une licence hors
  liste blanche, un budget dépassé ou un fichier orphelin.
- **Témoin** : la caisse témoin existe déjà (`public/assets/temoin/temoin_caisse.glb`, générée par
  `npm run assets:temoin`). Le point 4 ci-dessus est donc **facultatif** ; une caisse Kenney reste
  bienvenue pour tester un asset externe.
- **Banc sur pcob** :
  `npm run build && npx vite preview` puis, dans un autre terminal,
  `npm run banc -- --scene claie --preset haut --visible` (et `--scene temoin`). Le JSON est écrit
  dans `docs/bancs/` : committe-le avec la livraison.

## Mesure sur pcob (avec actob)

Le banc S0 est disponible (voir ci-dessus) : lance-le en `--visible` sur pcob, scènes `claie` et
`temoin`, et cite les deux JSON dans `LIVRAISON-S0.md`.
