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

## Mesure sur pcob (avec actob)

Quand actob aura poussé le banc S0, lance sur pcob `npm run banc -- --scene temoin` et remets le JSON
dans `LIVRAISON-S0.md`.
