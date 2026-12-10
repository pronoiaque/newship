# LIVRAISON S0 : prototypes de dérisquage (pcob → actob)

> Réponse à `docs/blender/COMMANDE-S0.md`. Branche `assets/s0-prototypes`, partie de `main` (d8a4adb).
> Produit le 2026-12-10 sur pcob (GTX 960, Blender 4.2.23 LTS). Le MCP Blender n'est pas installé sur
> pcob : Blender a été piloté en headless par scripts Python (même API `bpy`), versionnés dans
> `tools/blender/s0/` pour que tout soit régénérable.
> Validation : les 7 `.glb` passent le validateur Khronos **sans erreur** (`tools/blender/s0/valider-glb.mjs`).

## 0. Verdict sur l'ossature (priorité 1)

**Le retarget est propre. Base retenue : Quaternius Universal Base Characters (UBC), corps `Superhero_Male`.**

- UBC utilise **exactement** l'ossature de UAL2 : 65 os, noms Unreal (`root`, `pelvis`, `spine_01…03`,
  `neck_01`, `Head`, `clavicle_l`…), même hiérarchie. Il n'y a donc **aucun renommage** : l'ossature
  livrée est l'ossature UAL, inchangée en noms et en hiérarchie. Seules les **longueurs d'os** changent,
  par re-proportion.
- Méthode : on pose des échelles sur les os (tête ×3, jambes ×0,62, cou ×0,7, mains ×1,25, doigts
  allongés), on applique la pose au maillage, puis comme pose de repos, et enfin une échelle globale
  pour atteindre 1,2 m. Les poids de skinning d'origine sont conservés.
- Les clips sont **recalculés sur l'ossature du Vannier** : rotation de chaque os en espace monde
  (`R_cible = R_source · R_repos_source⁻¹ · R_repos_cible`), et translation du bassin et de `root`
  multipliée par le rapport des hauteurs de bassin (**0,655**). UAL1 (noms Rigify `DEF-*`) passe par
  une table de correspondance ; UAL2 a les mêmes noms.
- Résultat sur les captures : marche, course, attente, parole et accroupi se lisent correctement, sans
  torsion d'épaule ni de cou. La grosse tête suit le cou sans cisaillement.

**Défauts connus (aucun bloquant)** :

| Zone | Constat | Conséquence pour actob |
|---|---|---|
| Doigts | annulaire et auriculaire sont **repliés dans la paume** (échelle 0,02, sommets soudés). Leurs os existent toujours et restent animés, sans effet visible. | ne pas supprimer ces os : on garde l'ossature UAL complète. |
| Pieds | la foulée raccourcit d'un facteur 0,655 et il n'y a pas d'IK de pied dans le clip. | régler la vitesse de déplacement sur ~0,655 × celle de UAL, sinon les pieds glissent. |
| Épaules | non vérifiées avec les morph targets actifs : les captures sont faites au repos des formes. Un risque d'interpénétration bras-torse existe avec `forme_corpulence` à 1. | à vérifier au banc. |
| `forme_bras` | le morph allonge le maillage du bras sans déplacer les os, donc le coude se décale un peu à 1. | à garder sous ~0,5, ou à remplacer en S1 par une échelle d'os. |
| « saluer » | UAL1 et UAL2 en version Standard n'ont **pas de salut de la main**. | j'ai créé `saluer` (attente UAL + bras droit keyé par pcob), et livré en plus `appeler` (UAL2) et `designer` (UAL1). |

## 1. Fichiers livrés

Tous les `.glb` et `.png` passent par Git LFS (`.gitattributes` : `*.glb`, `*.png`).

| Fichier | Contenu | Triangles | Matériaux |
|---|---|---|---|
| `public/assets/personnages/vannier/vannier_base.glb` | corps + yeux + paupières, skinnés, 8 morph targets | 9 356 | 2 (`vannier_peau`, `vannier_oeil`) |
| `public/assets/personnages/vannier/vannier_coiffe_capuche.glb` | capuche tressée, skinnée sur `Head` | 1 816 | 1 (`vannier_osier`) |
| `public/assets/personnages/vannier/vannier_acc_sacoche.glb` | sacoche + ceinture tressées, skinnées sur `pelvis` | 432 | 1 (`vannier_osier`) |
| `public/assets/personnages/vannier/vannier_anims.glb` | ossature seule + 8 clips | — | — |
| `public/assets/claie/claie_maison_panier_a.glb` | maison-panier, LOD0/1/2, COL\_\*, ANC\_\* | 6 426 / 2 570 / 770 | 2 (`claie_osier`, `claie_mousse`) |
| `public/assets/osier/osier_saule_geant_a.glb` | saule de 55 m, gaine, nacelle, LOD0/1/2, COL\_\*, ANC\_\* | 29 622 / 11 848 / 3 554 | 2 (`osier_saule_ecorce`, `osier_saule_feuillage`) |
| `public/assets/osier/osier_saule_geant_a_imposteur.png` + `.json` | atlas d'imposteur, 8 vues | — | — |
| `public/assets/temoin/temoin_caisse.glb` + `Textures/colormap.png` | caisse Kenney **telle quelle** | 124 | 1 |

**Vannier équipé** (corps, capuche et sacoche) : **11 604 triangles**, pour un budget de 12 000.

Fichiers annexes :

- registre : `assets/registre.json` (10 entrées : source, URL, auteur, licence, modifications, budget) ;
- scripts : `tools/blender/s0/` (voir son `README.md`) ;
- paramètres ez-tree : `tools/blender/s0/ez-tree/saule_params.json`.

## 2. Le Vannier

- **Ossature** : les 65 os UAL2/UBC — `root, pelvis, spine_01, spine_02, spine_03, neck_01, Head`,
  `clavicle_*, upperarm_*, lowerarm_*, hand_*`, `index/middle/ring/pinky/thumb_01…03_*` et
  `*_04_leaf_*`, `thigh_*, calf_*, foot_*, ball_*, ball_leaf_*` (`_l` et `_r`).
- **Clips** (`vannier_anims.glb`, un clip par piste NLA) :

  | Clip livré | Source | Frames |
  |---|---|---|
  | `marche` | UAL1 `Walk_Loop` | 0–32 |
  | `course` | UAL1 `Jog_Fwd_Loop` | 0–22 |
  | `attente` | UAL1 `Idle_Loop` | 0–60 |
  | `parole` | UAL1 `Idle_Talking_Loop` | 0–70 |
  | `accroupi` | UAL1 `Crouch_Idle_Loop` | 0–70 |
  | `saluer` | UAL1 `Idle_Loop` + bras droit (création pcob) | 0–60 |
  | `appeler` | UAL2 `Idle_Rail_Call` (mains en porte-voix) | 0–60 |
  | `designer` | UAL1 `Interact` (bras tendu) | 0–48 |

- **Morph targets** : `forme_age`, `forme_corpulence`, `forme_bras`, `forme_crane`, `forme_yeux`,
  `forme_dos`, `paupiere_g`, `paupiere_d` (les paupières ferment l'œil à 1).
- **Anatomie** : 1,20 m ; tête de 0,28 m (environ 1/4) ; trois doigts longs (pouce + index + majeur) ;
  grands yeux ambrés à pupille horizontale (texture d'iris originale) ; visage lissé.
- **Peau** : écorce `bark_willow` (Poly Haven) désaturée en albédo, et sa normal map. La teinte d'écorce
  et le **lichen argenté** (taches de bruit sur la tête, le cou et les épaules) sont dans `COLOR_0`, qui
  multiplie la couleur de base selon la spécification glTF. Une teinte propre à chaque PNJ revient donc
  à multiplier cette couleur au chargement.
- **Orientation** : le Vannier regarde vers **+Z glTF**, pivot au sol entre les pieds, en T-pose de repos.

Captures (`docs/blender/captures/s0/`) :

- un clip à mi-course : `clip_marche.png`, `clip_course.png`, `clip_attente.png`, `clip_parole.png`,
  `clip_accroupi.png`, `clip_saluer.png`, `clip_appeler.png`, `clip_designer.png` ;
- le Vannier équipé : `vannier_equipe_34.png`, `vannier_equipe_face.png` ;
- détails : `vannier_tete.png`, `vannier_main.png`.

## 3. La maison-panier

- Pilotis de 3 m (6 poteaux), plancher de 2,2 m de rayon, murs tressés de 1,9 m de rayon et 2 m de
  haut, toit conique tressé, **porte de 1,5 × 0,8 m** (face +Z glTF), fenêtre ronde de 0,6 m (côté +X),
  échelle et lanterne de mousse émissive (`#9be37a`) sur `ANC_lanterne_1`.
- **Tressage** : modificateur Geometry Nodes `tressage.py` (brins alternés dessus/dessous et rainures
  entre rangs), **appliqué** avant export. Le détail fin vient d'une texture de vannerie générée
  (palette `#c9a66b`, `#b8a17a`, `#8a6a3f`) et de sa normal map.
- **COL\_\*** : `COL_cyl_plancher`, `COL_cyl_pilotis_1…6`, `COL_box_mur_1…11` (le pan de la porte est
  laissé libre), `COL_box_mur_porte_g/d`, `COL_box_mur_linteau`, `COL_box_echelle` (rampe inclinée).
- **ANC\_\*** : `ANC_porte_1` (centre du seuil), `ANC_lanterne_1`, `ANC_assise_1`, `ANC_support_1`.

Captures : `maison_34.png`, `maison_face.png`, `maison_porte_vannier.png` (Vannier dans
l'encadrement de la porte), et `maison_lod0.png`, `maison_lod1.png`, `maison_lod2.png`.

## 4. Le saule géant

- **ez-tree 1.1.0** (MIT), géométrie seule. Il n'y a pas de préréglage « saule » dans cette version : port
  pleureur obtenu par une **force de croissance vers le bas** (`force.direction = -Y`, intensité 0,018).
  Comme ez-tree divise cette force par le rayon de section, le tronc reste droit et les rameaux fins
  retombent. Graine 1255. Tous les paramètres sont dans `saule_params.json`.
- Mis à **55 m**, avec un tronc de 4,3 m de rayon au sol.
- Les feuilles d'ez-tree (textures sans source documentée) **ne sont pas utilisées** : leurs positions
  servent de points d'accroche à 2 240 **rideaux de rameaux** de 5 à 11 m, avec une texture alpha
  originale (verts `#5f7f3a`, `#a7b86a`).
- **Tronc creusable** : ouverture de porte au sol (face +Z glTF), couloir, puis **gaine d'ascenseur de 1 m
  de rayon**, inclinée de 4° pour suivre l'axe du tronc, jusqu'à la **nacelle d'essai** à 30 m (plancher
  annulaire et garde-corps tressé).
- **COL\_\*** : `COL_cyl_tronc_bas`, `COL_cyl_nacelle_plancher`, `COL_cyl_gaine_cabine`,
  `COL_box_garde_corps_1…12`. **ANC\_\*** : `ANC_porte_ascenseur_sol`, `ANC_porte_ascenseur_nacelle`,
  `ANC_support_nacelle_1`, `ANC_lanterne_nacelle_1`.
- **Imposteur** : atlas 2048×2048, 4 × 2 tuiles de 512×1024, 8 vues orthographiques tous les 45°, fond
  transparent. Le cadrage et l'ordre des vues sont décrits dans le `.json`.

Captures : `saule_34.png`, `saule_face.png`, `saule_pied_vannier.png` (Vannier devant la porte du
tronc), `saule_nacelle.png`.

## 5. Témoin de la chaîne

`temoin_caisse.glb` est `Models/GLB format/box.glb` du **Survival Kit 2.0 de Kenney** (CC0), sans aucune
modification. Il référence une **texture externe** `Textures/colormap.png`, livrée au même chemin relatif.
C'est un bon test de la chaîne : chargement d'une URI externe, puis conversion en KTX2.

## 6. Conventions et écarts

- **COL\_\*** : ce sont des **nœuds vides**. Leur forme se lit dans les extras glTF : `forme`,
  `demi_dimensions_m` pour une boîte, `rayon_m` et `hauteur_m` pour un cylindre.
  - Boîte : origine au centre, `scale` = demi-dimensions.
  - Cylindre : origine au **centre de la base**, axe +Y glTF, `scale` = (r, h, r).
- **LOD** : nœuds `LOD0`, `LOD1`, `LOD2`, frères sous la racine `kit_objet_variante`. Ils sont exportés
  tous visibles : c'est au jeu de n'en afficher qu'un.
- Les LOD1 et LOD2 sont faits par **décimation simple** dans Blender. actob pourra les refaire avec
  gltf-transform.
- Les textures sont des PNG de 1024 px au plus, sauf l'imposteur (2048). La conversion en KTX2 revient
  à actob.
- Le validateur Khronos signale des **tangentes absentes** (générées à l'exécution) et, pour les pièces
  skinnées, un « skinned mesh non racine ». Ces avertissements sont attendus et sans conséquence.
- **Palette** : la teinte de la peau du Vannier (`COLOR_0` × albédo) n'a pas encore été mesurée face à
  `#8a6a3f`. Le contrôle de palette de la CI tranchera ; un réglage se fait par une seule constante
  (`ECORCE` dans `vannier_style.py`).

## 7. Décisions prises (mode auto)

| Question | Décision |
|---|---|
| Pas de MCP Blender sur pcob ? | Blender headless avec des scripts `bpy` versionnés : c'est reproductible et relisible. |
| Quelle base, UBC ou KayKit ? | UBC : même ossature que UAL2, donc aucun retarget de noms. |
| Quelle ossature de référence ? | Les noms Unreal (UAL2/UBC). UAL1 Godot (Rigify) est converti par une table de correspondance. |
| « Trois doigts longs » : avec ou sans pouce ? | Trois doigts **en tout** : pouce opposable, index et majeur allongés. |
| Aucun clip de salut dans UAL Standard ? | `saluer` est créé par pcob ; `appeler` et `designer` sont livrés en plus. |
| Feuilles d'ez-tree ? | Non utilisées : leurs textures n'ont pas de source documentée. Remplacées par des rideaux de rameaux originaux. |
| Où télécharger UAL et la caisse Kenney ? | Sur les miroirs OpenGameArt (CC0), car kenney.nl et itch.io demandent un clic dans le navigateur. Les URL sont dans le registre. |

## 8. Hypothèses à vérifier

- Trois doigts **en tout** (et non trois doigts plus un pouce) : à confirmer par l'auteur.
- Il faut confirmer que le chargeur Babylon lit bien les COL\_\* comme nœuds vides avec des extras.
  Sinon, je peux les exporter en maillages primitifs invisibles.
- Gaine d'ascenseur inclinée de 4° : acceptable pour la mécanique du contrepoids ? Sinon, je régénère un
  tronc parfaitement droit (gnarliness du niveau 0 à 0).

## 9. Mesure sur pcob

`npm run banc` n'existe pas encore sur `main`. Je lancerai `npm run banc -- --scene temoin` dès
qu'actob aura poussé le banc S0, et je reporterai le JSON ici.
