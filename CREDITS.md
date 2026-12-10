# Crédits des assets

> Fichier **généré** par `npx tsx tools/assets/credits.ts --ecrire` depuis `assets/registre.json`.
> Ne pas le modifier à la main : la CI vérifie qu’il est à jour.

| Asset | Auteur | Source | Licence | Modifications |
|---|---|---|---|---|
| Caisse-panier témoin de la chaîne d'assets | NewShip (généré) | NewShip, tools/assets/creer-temoin.ts | CC0-1.0 | aucune (généré : motif d'osier, meshopt, KTX2 ETC1S) |
| Maison-panier sur pilotis, variante a | NewShip (pcob) | création originale pcob (tools/blender/s0/maison_build.py) | CC0-1.0 | aucune (création) : tressage Geometry Nodes appliqué, texture de vannerie générée, LOD0/1/2, COL_*, ANC_* |
| Vannier, 8 clips (marche, course, attente, parole, accroupi, saluer, appeler, designer) | Quaternius | [Quaternius, Universal Animation Library 1 et 2 [Standard] (miroirs OpenGameArt) ; clip saluer : pcob](https://opengameart.org/content/universal-animation-library) | CC0-1.0 | retargetés sur l'ossature du Vannier (rotations en espace monde, translation du bassin × 0,525) ; saluer = Idle_Loop + bras droit keyé par pcob |
| Vannier, capuche tressée (skinnée sur Head) | NewShip (pcob) | création originale pcob (tools/blender/s0) | CC0-1.0 | aucune (création) : tressage Geometry Nodes appliqué |
| Vannier, corps de base (1,2 m, ossature UAL, 8 morph targets) | Quaternius | [Quaternius, Universal Base Characters [Standard] (Superhero_Male) ; écorce Poly Haven bark_willow (CC0, D. Savva et D. Barresi)](https://quaternius.itch.io/universal-base-characters) | CC0-1.0 | re-proportionné en Vannier (tête ~1/4, jambes courtes, 3 doigts), visage lissé, yeux et paupières recréés (iris ambré à pupille horizontale), peau d'écorce + lichen en COLOR_0, décimation, morph targets forme_* et paupiere_* ; ossature UAL inchangée (65 os) |
| Vannier, sacoche et ceinture tressées (skinnées sur pelvis) | NewShip (pcob) | création originale pcob (tools/blender/s0) | CC0-1.0 | aucune (création) : tressage Geometry Nodes appliqué |
| Saule géant de 55 m (gaine d'ascenseur, nacelle d'essai) | Daniel Greenheck (ez-tree) ; NewShip (pcob) | [ez-tree 1.1.0 (géométrie, paramètres tools/blender/s0/ez-tree/saule_params.json) ; écorce Poly Haven bark_willow (CC0)](https://github.com/dgreenheck/ez-tree) | MIT | port pleureur par force de croissance vers le bas, mis à 55 m, feuilles d'ez-tree remplacées par des rideaux de rameaux (texture originale), gaine, couloir, nacelle tressée, LOD par décimation ; métadonnées de l'imposteur dans les extras de la racine |
| Saule géant, atlas d'imposteur 8 vues (4 × 2 tuiles de 512 × 1024) | NewShip (pcob) | [rendu pcob du LOD0 de osier_saule_geant_a](https://github.com/dgreenheck/ez-tree) | MIT | aucune (rendu) : vues orthographiques tous les 45°, fond transparent |
