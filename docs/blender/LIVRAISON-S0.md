# LIVRAISON S0 : premiers assets (pcob → actob)

> Branche `assets/s0-premiers`, partie de `main` (b6caabf, outillage S0 d'actob). Produit le 2026-12-10
> sur pcob (GTX 960, Blender 4.2.23 LTS piloté en headless par scripts `bpy` ; le MCP Blender n'est
> pas installé sur pcob).
>
> Cette branche **remplace la PR #9** (`assets/s0-prototypes`), faite avant l'arrivée de l'outillage :
> mêmes assets, mais vérifiés par `newship_export.py`, optimisés par `optimiser.ts`, inscrits au format
> du registre d'actob, et avec un défaut corrigé (pieds du Vannier, voir §2). La PR #9 peut être fermée
> sans fusion.

## 1. Banc de référence GTX 960

Les deux JSON sont dans `docs/bancs/` : `2026-12-10_pcob_claie_haut.json` et
`2026-12-10_pcob_temoin_haut.json`.

| Scène | Préréglage | Rendu | Résolution | Segment | i/s | Draw calls |
|---|---|---|---|---|---|---|
| claie | haut | WebGPU | 1920×1080 (scaling 1) | tour-horizon | 59,9 | 158 |
| claie | haut | WebGPU | 1920×1080 (scaling 1) | tour-ciel | 59,95 | 100 |
| temoin | haut | WebGPU | 960×540 (scaling 2) | tour-horizon | 59,95 | 167 |
| temoin | haut | WebGPU | 960×540 (scaling 2) | tour-ciel | 59,9 | 102 |

Lecture des résultats :

- Les deux scènes tiennent **60 i/s, plafonnées par la synchro verticale**. Le banc conclut quand
  même « cible manquée » : le p95 vaut 17,3–17,4 ms, juste au-dessus des 16,7 ms de la cible.
- Le seuil de réussite est probablement trop strict pour un rendu synchronisé à 60 Hz. **À trancher
  par actob.**
- La scène témoin finit à **scaling 2** (960×540) alors que claie reste en pleine résolution. La mise
  à l'échelle adaptative a dû réagir au chauffage du début de scène. À regarder.

**Trois points pour actob sur `tools/banc/lancer.ts`** :

1. **Chrome absent.** Le lanceur impose `channel: 'chrome'`, mais pcob n'a que Chromium. J'ai donc
   lancé une copie temporaire du lanceur avec `executablePath: /usr/bin/chromium-browser`, sans la
   versionner.
2. **WebGPU en rendu logiciel par défaut (important).** Sous Linux, Chromium sert par défaut un
   adaptateur **SwiftShader**. Le premier essai donnait 10–15 i/s, une mesure fausse que j'ai
   supprimée. Avec `--enable-features=Vulkan`, l'adaptateur devient `nvidia / maxwell`. Je propose
   d'ajouter ce drapeau aux `args` du lanceur sous Linux, et de **refuser** un adaptateur
   `swiftshader` ou `isFallbackAdapter`.
3. **Champ `gpu` vide.** Le JSON indique `"gpu": "inconnu"` parce que `adapter.info` n'est pas
   relevé. On pourrait y écrire `vendor` et `architecture`, par exemple `nvidia / maxwell`.

## 2. Assets livrés

Chaîne suivie pour chaque asset :

1. Scène Blender, puis `ne.verifier(catégorie)` et `ne.exporter(...)` vers `assets-sources/` (hors git).
2. `npx tsx tools/assets/optimiser.ts` vers `public/assets/` (meshopt + KTX2).
3. Entrée dans `assets/registre.json`.
4. `npm run assets:credits`, puis `npm run check:assets` : **OK, 8 assets, 8 fichiers**.

Résultat de `ne.verifier` : **0 erreur** pour tous les assets.

| Fichier (`public/assets/…`) | Catégorie | Triangles LOD0 / 1 / 2 | Matériaux | Textures (KTX2) | Taille |
|---|---|---|---|---|---|
| `personnages/vannier/vannier_base.glb` | personnage | 9 355 | 2 | 1024, 1024, 512 | 769 Ko |
| `personnages/vannier/vannier_coiffe_capuche.glb` | personnage | 1 816 | 1 | — | 31 Ko |
| `personnages/vannier/vannier_acc_sacoche.glb` | personnage | 432 | 1 | — | 26 Ko |
| `personnages/vannier/vannier_anims.glb` | animation | — | — | — | 435 Ko |
| `claie/claie_maison_panier_a.glb` | maison | 6 426 / 2 570 / 770 | 2 | 1024, 1024 | 257 Ko |
| `osier/osier_saule_geant_a.glb` | arbre | 29 622 / 11 848 / 3 554 | 2 | 1024, 1024, 512×1024 | 2,6 Mo |
| `osier/osier_saule_geant_a_imposteur.png` | texture | — | — | 2048×2048 PNG | 7,5 Mo |

**Vannier équipé** (corps, capuche et sacoche) : **11 603 triangles**, pour un budget de 12 000.

Avertissements de `ne.verifier`, tous attendus :

- « base à z = 0,97 m » pour la capuche et « z = 0,35 m » pour la sacoche : ces pièces sont portées
  sur l'ossature, pas posées au sol.
- « base à z = −0,05 m » pour le saule : l'écorce s'enfonce de 5 cm dans le sol.

Les données sont préservées après optimisation (contrôle dans le JSON des `.glb` finaux) :

- `COLOR_0` (teinte et lichen du Vannier) ;
- les 8 morph targets et les 65 os ;
- les 8 clips ;
- les `COL_*` avec leurs extras, et les `ANC_*` ;
- les métadonnées de l'imposteur (extras `imposteur` sur la racine du saule).

Le `.json` séparé de l'imposteur a été supprimé : `check:assets` refuse tout fichier hors registre, et
une entrée en `.json` n'existe pas.

## 3. Le Vannier : verdict sur l'ossature

**Les animations UAL passent proprement. Base retenue : Quaternius Universal Base Characters
(`Superhero_Male`).**

- Elle a **exactement l'ossature de UAL2** : 65 os, noms Unreal, même hiérarchie.
- La re-proportion ne change que des **longueurs d'os** : tête ×2,6, jambes ×0,62, cou ×0,7, mains
  ×1,25, doigts allongés. La pose est appliquée au maillage puis prise comme repos, et une échelle
  globale amène la hauteur à 1,20 m.
- La tête fait **0,31 m, soit 26 % de la hauteur**.

**Défaut corrigé depuis la PR #9** : raccourcir les jambes avait **laissé les pieds 22 cm au-dessus du sol**
au-dessus du sol. Les captures de la PR #9, sans sol, ne le montraient pas. Le corps est maintenant
redescendu, avec les pieds à z = 0,002. Le rapport de translation du bassin des clips est passé de
0,655 à **0,525**. Les captures ont désormais un sol, pour que ce genre de défaut se voie.

- **Retarget** : rotations en espace monde (`R_cible = R_source · R_repos_source⁻¹ · R_repos_cible`),
  et translation de `pelvis` et `root` multipliée par 0,525. UAL1 (noms Rigify `DEF-*`) passe par une
  table de correspondance.
- **Clips** :
  - de UAL1 : `marche` (Walk_Loop), `course` (Jog_Fwd_Loop), `attente` (Idle_Loop), `parole`
    (Idle_Talking_Loop), `accroupi` (Crouch_Idle_Loop), `designer` (Interact) ;
  - de UAL2 : `appeler` (Idle_Rail_Call) ;
  - `saluer` : UAL Standard n'a pas de salut de la main, je l'ai créé (Idle_Loop + bras droit keyé).
- `vannier_anims.glb` contient les **nœuds de l'ossature sans skin** (pas de maillage). Les clips
  visent les os par leur nom.
- **Morph targets** : `forme_age`, `forme_corpulence`, `forme_bras`, `forme_crane`, `forme_yeux`,
  `forme_dos`, `paupiere_g`, `paupiere_d`.

**Défauts connus**, aucun bloquant :

| Zone | Constat | Conséquence |
|---|---|---|
| Doigts | annulaire et auriculaire sont repliés dans la paume ; leurs os restent dans l'ossature. | ne pas supprimer ces os. |
| Pieds | la foulée est réduite à 0,525 × UAL, sans IK. | régler la vitesse de marche sur ~0,5 × celle de UAL, sinon les pieds glissent. |
| `forme_bras` | le morph allonge le maillage sans déplacer les os. | garder sous ~0,5. |
| Épaules | non vérifiées avec les morph targets actifs. | à vérifier au banc. |

## 4. La maison-panier et le saule géant

- **Maison-panier**
  - Pilotis de 3 m, murs et toit tressés (Geometry Nodes appliqué, plus une texture de vannerie
    générée), porte de 1,5 × 0,8 m, fenêtre ronde, échelle, lanterne de mousse sur `ANC_lanterne_1`.
  - 22 `COL_*` : plancher, 6 pilotis, murs en pans de boîtes, rampe de l'échelle.
  - 4 `ANC_*` : porte, lanterne, assise, support.
- **Saule géant**
  - Géométrie générée par ez-tree 1.1.0 (MIT) : port pleureur obtenu par une force de croissance vers
    le bas, graine 1255. Les paramètres sont dans `tools/blender/s0/ez-tree/saule_params.json`.
  - Mis à 55 m. Les rideaux de rameaux utilisent une texture originale : les feuilles d'ez-tree, sans
    source documentée, ne sont pas utilisées.
  - Gaine d'ascenseur de 1 m de rayon, inclinée de 4° pour suivre le tronc, jusqu'à une nacelle
    d'essai à 30 m.
  - 15 `COL_*` et 4 `ANC_*`. Imposteur : 8 vues orthographiques tous les 45°.

## 5. Captures (`docs/blender/captures/s0/`, avec sol)

- **Vannier** :
  - un clip à mi-course : `clip_marche`, `clip_course`, `clip_attente`, `clip_parole`,
    `clip_accroupi`, `clip_saluer`, `clip_appeler`, `clip_designer` ;
  - équipé : `vannier_equipe_34`, `vannier_equipe_face` ;
  - détails : `vannier_tete`, `vannier_main`.
- **Maison** : `maison_34`, `maison_face`, `maison_porte_vannier`, `maison_lod0` à `maison_lod2`.
- **Saule** : `saule_34`, `saule_face`, `saule_pied_vannier`, `saule_nacelle`.

## 6. Sources et licences

Le détail est dans `assets/registre.json` et `CREDITS.md`.

| Source | Licence | Utilisée pour |
|---|---|---|
| [Quaternius, Universal Base Characters](https://quaternius.itch.io/universal-base-characters) | CC0 | corps du Vannier |
| [Quaternius, UAL 1](https://opengameart.org/content/universal-animation-library) et [UAL 2](https://opengameart.org/content/universal-animation-library-2) (miroirs OpenGameArt) | CC0 | clips |
| [Poly Haven, bark_willow](https://polyhaven.com/a/bark_willow) (D. Savva, D. Barresi) | CC0 | écorce du Vannier et du saule |
| [ez-tree](https://github.com/dgreenheck/ez-tree) (D. Greenheck) | MIT | géométrie du saule |
| Créations pcob (scripts `tools/blender/s0/`) | CC0 | capuche, sacoche, maison, textures générées, clip `saluer` |

Aucun asset Mixamo, Hunyuan3D ou Outer Wilds n'est utilisé.

## 7. Décisions prises

| Question | Décision |
|---|---|
| Pas de Google Chrome sur pcob pour le banc ? | Copie temporaire du lanceur sur Chromium, non versionnée (voir §1). |
| WebGPU logiciel (SwiftShader) ? | Mesure jetée ; relancée avec `--enable-features=Vulkan` (GTX 960 confirmée). |
| Catégorie `animation` refusée par `ne.verifier` (absente de `budgets.json`) ? | Clips exportés en catégorie `personnage` (0 triangle) ; inscrits en `animation` dans le registre. |
| `.json` de l'imposteur refusé par `check:assets` ? | Métadonnées passées dans les extras glTF de la racine du saule. |
| La commande demandait aussi une caisse Kenney ? | La caisse témoin d'actob est déjà au registre ; je n'ai pas livré de seconde caisse. |
| Captures : PNG en LFS ? | Ajout de `docs/blender/captures/**/*.png` dans `.gitattributes`. |

## 8. Hypothèses à vérifier

- « Trois doigts longs » = trois doigts **en tout** (pouce, index, majeur) : à confirmer par l'auteur.
- Le jeu lit-il bien les `COL_*` comme nœuds vides, avec la forme dans les extras ? Pour une boîte :
  origine au centre, `scale` = demi-dimensions. Pour un cylindre : origine au centre de la base, axe
  +Y glTF.
- Une gaine d'ascenseur inclinée de 4° convient-elle ? Sinon, je régénère un tronc droit.
