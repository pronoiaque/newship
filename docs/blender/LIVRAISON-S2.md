# LIVRAISON S2 — Claie, la structure (pcob → actob)

> Branche `feat/s2-claie`, rebasée sur `main` après la fusion de S1 (#13). pcob a pris tout le sprint
> (code et assets), comme le demande `docs/blender/COMMANDE-S2.md`.

## 1. Résumé

| Exigence du plan (S2) | Livré | Où |
|---|---|---|
| Combe de Claie dans la SDF d'Osier | cuvette de 220 m et 35 m de profondeur, deux gradins plats, crête, replats, lit de la rivière | `src/monde/village/combe.ts`, branchée dans `formes.ts` (Écorce d'Osier) |
| Plan de masse déclaratif | 9 quartiers, 3 allées, 2 places, rivière et gué, 32 emplacements typés, graphe de sentiers, 1 liaison (ascenseur), 8 sites de lieux | `content/village-claie.json`, `src/monde/village/plan.ts` (zod) |
| Catalogue de prefabs | 17 prefabs extraits des glb (COL\_\*, ANC\_\*, boîte englobante, points de plancher), vérifié à jour en CI | `src/monde/village/prefabs.ts`, `tools/village/extraire-prefabs.ts`, `content/prefabs-claie.json` |
| Collisions SDF des prefabs | 438 primitives, grille de hachage de 8 m, réunies à la forme d'Osier | `src/monde/forme/composites.ts`, `src/monde/village/village.ts` |
| Saules géants (ez-tree) | 3 variantes de 55 m (graines 1255, 2207, 3391), imposteurs 8 vues | `tools/arbres/` |
| Rendu du village | secteurs fusionnés (jusqu’à 17) par matériau et par LOD, imposteurs des saules au loin, ombres sur le LOD0 | `src/rendu/village.ts` |
| Eau (venue de S1) | ruban sur la spline, normales qui défilent, écume (berges, chutes, gué) | `src/rendu/eau.ts`, lit dans `combe.ts` |
| Marchabilité (socle de S5) | grille de 0,5 m sur la SDF, surfaces multiples par colonne, A* | `src/monde/chemins/marchabilite.ts` |
| Lieux d'Osier | os1 Hune, os2 Rampe, os4 Place, os5 Combe, os6 Atelier de Jonc, os9 Musée bas, os11 Gué, os12 Hamac | `src/jeu/lieux.ts` (`sitesDuVillage`) |
| Assets du lot S2 | maisons-paniers ×4 toits, nacelle, plateforme sur pilotis, passerelle, pont de corde, Hune, Rampe d'envol, moulin à aubes, moulin à brises, tour aux lanternes, ascenseur | `public/assets/claie/`, `tools/blender/s2/` |

Dans `jeu.ts`, une seule addition (création de `VueVillage` sous la racine d'Osier) ; dans
`valeurs.ts`, une section `VILLAGE` (reportée dans `docs/VALEURS.md`). Dans `vegetation.ts`
(actob), une ligne : `plantesCellule(..., f.exclureVegetation)` (emprises, allées, lit).

## 2. Contrôles

- `npm run ci` : **vert** (typecheck, lint, format, univers, `check:assets` + catalogue des prefabs,
  285 tests, build).
- Tests S2 (`tests/monde/village.test.ts`) : prefabs ni flottants ni enterrés ; aucune
  interpénétration entre prefabs non liés ; **chaque porte est accessible depuis le Hamac (A\*)** ;
  chemin A\* du Hamac à la Hune par l'ascenseur ; composite 1-lipschitzien (et exact sous la marge) ;
  collision et visuel des planchers à 5 cm près ; aire du vaisseau libre ; eau monotone et sous ses
  berges ; budget de draw calls.
- Test de fumée Playwright : **non concluant en local** (Ubuntu 20.04 : Playwright ne fournit plus
  son Chromium ; avec le Chromium système, la capture d'écran expire, et `main` échoue aussi). Toutes
  les assertions avant la capture passent. La CI GitHub fait foi.

## 3. Banc GTX 960 (pcob)

`npm run banc -- --scene claie --preset haut --visible --navigateur chromium` — WebGPU, nvidia
maxwell, 1920×1080, scaling 1 :

| Segment | i/s | p95 | p99 | draw calls (moy.) | triangles (moy.) |
|---|---|---|---|---|---|
| tour d'horizon | 59,37 | 18,2 ms | 21,3 ms | 114 | 0,80 M |
| tour vers le ciel | 59,86 | 18,0 ms | 20,1 ms | 134 | — |

**Cible ≥ 60 i/s atteinte** (verdict du banc : « cible atteinte »). JSON :
`docs/bancs/2026-12-11_pcob_claie_haut.json`. Même banc sur `main` (S1 seul) : 59,9 i/s, 103 draw
calls. Le S25 Ultra reste à mesurer (`?banc=claie&preset=moyen`).

Une première version (thin instances par prefab) coûtait 247 draw calls et 55 i/s : d'où les
secteurs fusionnés.

## 4. Captures

- Prefabs du lot (avec le Vannier de 1,2 m) : `docs/blender/captures/s2/planche_prefabs.png`
- Saules : `docs/blender/captures/s2/planche_saules.png`
- **Réveil au Hamac avec l'amphithéâtre visible**, aube / midi / crépuscule / 20:00 :
  `docs/blender/captures/s2/planche_reveil_amphitheatre.png` (et `reveil_*.png`), plus la vue
  retournée `reveil_midi_dos.png` (moulin à brises sur la crête, maisons sur les gradins, tronc du
  Grand Saule, ascenseur de la Hune).

L'heure de l'horloge ne dit pas l'heure solaire au Hamac : Osier tourne, et « midi » à l'horloge
tombe de nuit à cet endroit.

## 5. Défauts trouvés en route

- **Saule S0 de 101 m** au lieu de 55 m (la hauteur était mesurée avant d'appliquer la rotation de
  l'import OBJ). Corrigé dans `tools/arbres/saule_build.py`, les trois saules mesurent 55 m.
- **Demi-dimensions des `COL_box`** : les extras sont en axes Blender (Z en haut), le nœud glTF a Y
  en haut. L'extracteur les remet dans l'ordre (x, z, y) ; à connaître pour tout autre lecteur.
- **Repères** : le chargeur glTF de Babylon inverse x, le catalogue des collisions inverse z ; le
  rendu applique 180° autour de y pour que visuel et collisions coïncident (commenté dans
  `village.ts`).
- **Champ composite borné à 2 m** : le vaisseau (coque de 3 m) se croyait au contact partout dans
  le village. La borne passe à 8 m (`VILLAGE.margeComposite_m`).
- **WebGPU sous Chromium 158 + Vulkan** : pertes de périphérique intermittentes
  (`VK_ERROR_OUT_OF_DEVICE_MEMORY`) au démarrage, **aussi sur `main`**, puis repli WebGL2. Le
  lanceur du banc n'est pas touché (5 lancements, toujours en WebGPU) ; mon script de captures l'est.

## 6. Décisions prises

| Question | Réponse |
|---|---|
| Où centrer la combe ? | Sur le Hamac (os12, lat 15,6°, lon −98,1°), au fond ; le centre est recopié dans le plan et vérifié contre `universe.json`. |
| Profondeur de la combe ? | 35 m et non 25 m : sur Osier (R = 400 m), la courbure reprend ~15 m à 110 m ; à 25 m, l'amphithéâtre ne se voyait pas depuis le Hamac. |
| Comment garder des maisons d'aplomb sur un versant ? | Deux **gradins** circulaires plats ([41, 53] m et [75, 81] m), obtenus par une reparamétrisation radiale du profil ; les replats individuels se chevauchaient et se déformaient. |
| Pente maximale de la combe ? | 0,62 (32°), pour garder le facteur de Lipschitz d'origine (0,85) : à 0,7, le vaisseau ne décollait plus et le joueur flottait. Versant linéaire, raccords des replats calculés pour une pente ≤ 0,45. |
| Où passe la rivière ? | Elle descend du nord-ouest de la crête, traverse le fond au sud du Hamac (gué au sud de la Place) et finit dans une mare à 94 m du centre (pas de sortie : la combe est fermée). |
| Que faire de l'échelle des maisons S0 ? | Remplacée par une terrasse et une rampe-escalier de 28° : le contrôleur ne grimpe pas une échelle, et l'A\* doit atteindre chaque porte. |
| Comment atteindre la Hune ? | Ascenseur à contrepoids de 48 m au pied du Grand Saule (×1,15) ; la Hune est posée sur son ancrage haut, au-dessus du tronc. Liaison A\* « ascenseur » dans le plan. |
| Les nacelles sont-elles accessibles ? | Pas encore : suspendues dans trois saules, sans porte ; l'accès par la canopée relève de S5. |
| Orientation de la Rampe d'envol ? | Le long de la crête (tangentielle), sur un petit replat ; radiale, elle traversait la crête et s'enterrait de 3 m. |
| Combien de maisons ? | 11 maisons-paniers (sur 18 candidates) : `tools/village/filtrer-maisons.ts` pose chaque maison et retire celles qu'un pied enterrerait de plus de 0,8 m (berges de la rivière, raccords). S3 densifiera. |
| Rendu : thin instances ou fusion ? | Fusion par secteur (17 secteurs × matériau × LOD) : le village est statique, et S3 multipliera les types d'objets. |
| Les Vanniers ont-ils trois doigts ? | Oui (pouce, index, majeur), d'après Olivier. Aucun Vannier n'est modifié dans S2 : la main du modèle S0 est à refaire au lot S4 (PNJ incarnés). |
| Imposteur des saules au loin ? | Deux plans croisés (vues 0° et 90° de l'atlas), au-delà de 170 m du secteur. |

## 7. Hypothèses à vérifier

- Le joueur se pose toujours ~5 cm au-dessus du sol (facteur 0,85 inchangé) ; à vérifier en jeu sur
  les gradins et les rampes.
- Les rampes des maisons partent le long du gradin ; leur lecture en jeu (pente de 28°) reste à
  éprouver manette en main.
- Le relief brut d'Osier, hors combe, dépasse lui-même la borne de Lipschitz par endroits (pente
  0,9) : le test de l'écorce tolère 2 %.
- Densité de la végétation hors emprises : le masque est une grille de 1 m ; à revoir si l'herbe
  traverse des planchers.
