# PLAN EVO-06 — monde vivant : plan de code

> Applique `docs/MONDE-VIVANT.md` (15 décisions, hypothèses validées par l'auteur le 2026-12-10).
> Cibles mesurées à chaque sprint : **pcob (GTX 960, 2 Go, WebGPU)** au préréglage « Haut », et le
> **S25 Ultra** au préréglage « Moyen ».
> **Rien n'est codé tant que l'auteur n'a pas donné le feu vert de ce plan.**

## 0. Règles de conduite

- **Une PR par sprint, basée sur `main`**, fusionnée avant d'ouvrir la suivante. On n'empile plus
  les PR (leçon de la fusion de #1 à #7 : la suppression d'une branche de base ferme la PR suivante).
- **Deux machines** (règle actob / pcob) :
  - **actob** (Claude Code ici) : code du jeu, tests, outils, intégration des assets, banc, passes MCP devtools.
  - **pcob** (Claude + Blender MCP, GTX 960) : production 3D (kitbash, Vanniers, rig, VAT, export) **et**
    mesure du banc sur GTX 960.
  - **Canal** : la commande est un fichier `docs/blender/COMMANDE-Sn.md` committé par actob. La livraison
    est une branche `assets/sn-<lot>` poussée par pcob, avec les `.glb`/`.ktx2` en LFS et le registre à
    jour. Le compte rendu est un fichier `docs/blender/LIVRAISON-Sn.md`. Olivier relaie si besoin.
- **Définition de « fini »** pour chaque sprint :
  1. `npm run ci` est vert, et `check:assets` en fait partie dès S0 ;
  2. le test de fumée Playwright passe ;
  3. le banc `?banc=claie` est mesuré sur pcob et sur le S25 Ultra, et le résultat est consigné dans `VALEURS.md` ;
  4. une passe MCP devtools produit une planche de captures, avec liens `file://` ;
  5. `ETAT-DU-PROJET.md` est à jour.
- **Valeurs** : tout nouveau nombre réglable va dans `valeurs.ts` et `VALEURS.md`, synchronisés par le test.

---

## S0 — Outillage, échelle du joueur, commandes pour pcob

**But** : que la chaîne d'assets et les mesures existent **avant** le premier asset.

| Tâche | Fichiers |
|---|---|
| Chargeur glTF de Babylon (`@babylonjs/loaders`, même version que core), décodeurs **KTX2** et **meshopt** servis en local, pour un jeu hors ligne sans CDN | `package.json`, `src/rendu/assets/chargeur.ts`, `public/decodeurs/` |
| Registre des assets (schéma zod) : id, chemin, source, URL, auteur, licence, modifications, budget | `assets/registre.json`, `src/content/assetsSchema.ts` |
| Vérification CI : licence dans la liste blanche (CC0, MIT, CC-BY-4.0), fichier présent, budget de triangles, de textures et de matériaux, palette | `tools/assets/verifier.ts`, script `check:assets` |
| `CREDITS.md` généré depuis le registre, et vérifié à jour en CI | `tools/assets/credits.ts` |
| Optimisation : gltf-transform (dédoublonnage, soudure, simplification LOD1/LOD2, meshopt, quantification) et KTX2 (ETC1S couleur, UASTC normales) | `tools/assets/optimiser.ts` (local, pas en CI) |
| Git LFS pour `public/assets/**/*.{glb,ktx2}`, et checkout LFS en CI | `.gitattributes`, `.github/workflows/ci.yml` |
| **Banc** `?banc=claie` : trajet de caméra fixe de 60 s, temps de frame (moyenne, p95, p99), draw calls, triangles et VRAM estimée, exportés en JSON | `src/outils/banc.ts`, `tools/banc/lancer.ts` (Playwright) |
| **Joueur Vannier de 1,2 m** : capsule, œil, saut et vitesses recalés | `valeurs.ts` (JOUEUR), `src/physique/joueur.ts`, tests |
| Préréglages Bas, Moyen, Haut et Ultra dans le menu, avec détection initiale | `src/config/preReglages.ts`, `src/ui/menu.ts` |
| **Commandes pour pcob** : prompt maître (fait), prototypes S0 (fait), scripts Blender d'export et de vérification | `docs/blender/PROMPT-PCOB.md`, `docs/blender/COMMANDE-S0.md`, `tools/blender/*.py` |

**Tests** :
- schéma du registre, licences refusées, budget dépassé ;
- le joueur de 1,2 m passe une porte de 1,5 m et franchit une marche de 0,45 m.

**Acceptation** : un asset témoin CC0 (une caisse Kenney) traverse toute la chaîne et s'affiche ; le banc tourne sur pcob.

---

## S1 — Rendu de base (**livré le 2026-12-10**)

**But** : un sol, un ciel, une lumière et une végétation dignes d'une GTX 960, avant le village.

| Tâche | Fichiers |
|---|---|
| **Tuiles SDF dans un Web Worker** (transferables) et cache par corps et par niveau | `src/monde/forme/travailleur.ts`, `src/rendu/vueCorps.ts` |
| **Matériau de sol triplanar** à 4 couches (herbe, argile, roche, mousse) choisies par pente, altitude et bruit, en textures ambientCG/Poly Haven recolorées dans un tableau KTX2 | `src/rendu/materiaux/sol.ts` |
| **Ombres** : CSM, 3 cascades de 2048 (2 en Moyen), filtrage PCF | `src/rendu/lumiere.ts` |
| **Ciel et atmosphère** : diffusion Rayleigh et Mie approchée, couleur de la Veilleuse qui évolue au fil de la boucle, étoiles | `src/rendu/ciel.ts` (remplace l'atmosphère actuelle) |
| **Post-traitement** : tonemapping neutre, bloom léger, FXAA, étalonnage par monde ; SSAO à demi-résolution en Ultra | `src/rendu/post.ts` |
| **Végétation instanciée** : herbe, roseaux et fougères en thin instances, vent dans le vertex shader, densité selon la distance, fondu d'apparition | `src/rendu/vegetation.ts` |

**Tests** :
- tuiles du worker identiques à celles du thread principal (même seed, mêmes sommets) ;
- densité de végétation déterministe.

**Acceptation** : banc sur Osier hors village, ≥ 60 i/s sur pcob et ≥ 45 i/s sur le S25 Ultra ; planche de captures (aube, midi, crépuscule, 20:00).

**Écart** : l'eau (rivière sur spline, écume) passe en S2, confiée à pcob avec le lit de rivière de la Claie.

---

## S2 — Claie, la structure

**But** : la combe, les trois niveaux, les quartiers, les repères de silhouette, **avec collisions**.

| Tâche | Fichiers |
|---|---|
| **Eau** (venue de S1) : rivière lente sur spline, normales qui défilent, écume | `src/rendu/eau.ts`, `src/monde/forme/formes.ts` (lit de rivière) |
| **Combe de Claie** dans la SDF d'Osier : cuvette lisse d'environ 220 m, terrasses, lit de la rivière, crête de la Rampe | `src/monde/forme/formes.ts` (Écorce d'Osier), `valeurs.ts` (VILLAGE) |
| **Plan de masse** déclaratif : quartiers, axes, places, emplacements typés, sentiers (graphe) | `content/village-claie.json`, `src/monde/village/plan.ts` |
| **Catalogue de prefabs** : glb, LOD, primitives `COL_*` lues dans le glTF, ancrage, portes | `src/monde/village/prefabs.ts` |
| **Collisions SDF des prefabs** : primitives compilées et indexées dans une grille de hachage (cellules de 8 m), puis réunies à la forme d'Osier | `src/monde/forme/composites.ts` |
| **Saules géants** générés par ez-tree (outil navigateur, export GLB), puis retouchés par pcob | `tools/arbres/` |
| Rendu du village : instanciation par prefab, LOD, imposteurs des saules au loin | `src/rendu/village.ts` |
| **Marchabilité** (socle de S5) : grille 3D échantillonnée sur la SDF, A* sous les contraintes du contrôleur | `src/monde/chemins/marchabilite.ts` |
| **Lieux d'Osier** rattachés à leur bâtiment ou à leur site (os1 la Hune, os2 la Rampe, os4 la Place, os6 l'Atelier, os9 le Musée bas, os12 le Hamac…) | `src/jeu/lieux.ts` |
| **Assets pcob** (lot S2) : maisons-paniers (4 toits), nacelle, pilotis, passerelles, ponts de corde, la Hune, la Rampe, moulins, tour aux lanternes, ascenseur | `docs/blender/COMMANDE-S2.md` |

**Tests** :
- aucun prefab flottant ni enterré, aucune interpénétration ;
- chaque porte est accessible depuis le Hamac (A*) ;
- la SDF composite reste 1-lipschitzienne et la collision coïncide avec le visuel à 5 cm près sur des échantillons ;
- budget de draw calls du village.

**Acceptation** : banc `?banc=claie` ≥ 60 i/s sur pcob ; réveil au Hamac avec l'amphithéâtre visible (planche).

---

## S3 — Claie, la vie

**But** : la variété, au moins 70 types d'objets, et un village qui respire.

| Tâche | Fichiers |
|---|---|
| **Disposition des props par seed**, avec des règles par quartier (densité, familles, désordre, exclusions autour des portes et des sentiers) | `src/monde/village/disposition.ts` |
| **Lanternes** de mousse en émissif, plus un gestionnaire de lumières qui garde les 16 plus proches | `src/rendu/lanternes.ts` |
| **Faune légère** : insectes-lanternes, oiseaux-navettes (vol en huit), poissons-rubans, papillons de pollen, en VAT ou en particules GPU | `src/rendu/faune.ts` |
| **Brises porteuses** visibles (colonnes de pollen doré) | `src/rendu/particules.ts` |
| **Ambiance sonore** par quartier (sons CC0 de Freesound) : atelier, rivière, carillons, ruches | `src/audio/ambiances.ts` |
| **Assets pcob** (lot S3) : artisanat vannier, récupération tisserande, vie quotidienne, nature, faune | `docs/blender/COMMANDE-S3.md` |

**Tests** :
- disposition déterministe ;
- aucun prop sur un sentier ni devant une porte ;
- au moins 70 types d'objets réellement placés (compté par test) ;
- palette respectée.

**Acceptation** : banc ≥ 60 i/s sur pcob ; planche « 8 quartiers ».

---

## S4 — PNJ incarnés (**livré en partie le 2026-12-23**)

> **Réalisé autrement** : modèles sculptés par code au lieu du kit Blender (`src/modeles/`), un fichier
> par habitant ; dialogue, routines et déplacement dans `src/pnj/` ; pas de VAT.
> **Pas encore fait** : évitement local entre marcheurs, bouche et lichens animés sur la parole,
> statues et fresques tisserandes, vidéo, banc « foule » sur pcob.

**But** : 9 Vanniers nommés et environ 40 villageois, chacun reconnaissable à sa silhouette et à sa façon de bouger.

| Tâche | Fichiers |
|---|---|
| **Vannier modulaire** (pcob) : base re-proportionnée, 6 shape keys, kit de coiffes, vêtements et accessoires, ossature UAL ; clips UAL 1 et 2 sélectionnés | `docs/blender/COMMANDE-S4.md` |
| **Avatar** : assemblage des pièces, morph targets, matériaux (écorce, lichen en coquilles, yeux à pupille horizontale) | `src/pnj/avatar.ts`, `src/rendu/materiaux/vannier.ts` |
| **Personnalité de mouvement** : environ 10 paramètres (tempo, amplitude, posture, regard, curiosité…) appliqués en couche procédurale sur les os | `src/pnj/personnalite.ts` |
| **Routines sur l'horloge** de 22 min : emploi du temps daté et déterministe | `content/pnj.json`, `src/pnj/routine.ts` |
| **Déplacement** sur le graphe des sentiers, avec évitement local | `src/pnj/deplacement.ts` |
| **Dialogue incarné** : se tourner, regard en IK, gestes de parole, mâchoire et lichen sur le babil, léger cadrage sans bascule de caméra | `src/pnj/dialogue.ts`, `src/jeu/jeu.ts` |
| **Foule** au-delà de 25 m : VAT en thin instances (une centaine), avec bascule douce vers le squelette en approche | `src/pnj/foule.ts` |
| **Statues et fresques tisserandes** (shader de filaments) | `src/rendu/tisserands.ts` |

**Tests** :
- la routine donne la même position à t donné ;
- aucun PNJ hors des sentiers ;
- les 9 nommés sont joignables à leur lieu dans leurs fenêtres de présence ;
- au plus 12 squelettes actifs.

**Acceptation** : banc « foule » ≥ 55 i/s sur pcob ; planche « portraits et démarches » (9 PNJ) ; vidéo courte par screencast MCP devtools.

---

## S5 — Secrets ancrés et itinéraires

**But** : plus aucun losange ; chaque secret est un objet au bout d'un chemin praticable et testé.

| Tâche | Fichiers |
|---|---|
| **Suppression des losanges** en jeu (`construireBalises`) ; supports physiques (fresque, nœud, étagère, carnet, inscription) et interaction F | `src/rendu/scene.ts`, `src/jeu/lieux.ts`, `src/rendu/supports.ts` |
| **Catalogue des 14 passages**, paramétrés et filtrés par monde | `src/monde/chemins/passages.ts` |
| **Creusements et ajouts SDF** : tunnel sur spline, canyon, corniche, puits | `src/monde/forme/creusements.ts` |
| **Générateur d'itinéraires** par seed, avec retirage borné, qui écrit `content/itineraires.json` | `tools/itineraires/generer.ts` |
| **Test niveau 1** (A*) et **niveau 2** (rejeu du vrai `Joueur` à 60 Hz, oxygène, fenêtres temporelles) | `tests/chemins/` |
| **Niveau 3** : API `__newship.suivreItineraire(id)` et procédure de passe MCP devtools avec planche par itinéraire | `src/main.ts`, `docs/PASSE-DEVTOOLS.md` |
| **Épingles du joueur** et **carte de Rotin** (carte locale de Claie) | `src/ui/carte.ts`, `src/jeu/epingles.ts` |
| Premier itinéraire **os3 (Puits aux échos)**, puis les 12 lieux d'Osier | `content/itineraires.json` |

**Tests** :
- les 12 itinéraires d'Osier passent les niveaux 1 et 2 en CI ;
- le générateur est déterministe ;
- aucun support de secret à plus de 0,3 m d'une surface.

**Acceptation** : les 12 lieux d'Osier sont atteints à pied dans Chrome, avec une planche par itinéraire.

---

## S6 — La Nasse

**But** : un vaisseau habité, de l'intérieur comme de l'extérieur.

| Tâche | Fichiers |
|---|---|
| **Modèle** extérieur et intérieur (pcob) : coque d'osier, cuivre, toile, panier-cockpit, instruments en laiton, mains à 3 doigts | `docs/blender/COMMANDE-S6.md` |
| **Instruments 3D** : aiguilles et cadrans pilotés par les données du vol ; la console DynamicTexture est retirée | `src/rendu/cockpit.ts` (réécrit) |
| **Mains du pilote** sur les manches (IK simple), qui suivent les entrées | `src/rendu/pilote.ts` |
| **Périscope d'atterrissage** : RenderTargetTexture de 256², à 15 Hz | `src/rendu/periscope.ts` |
| **Vue de poursuite** (C) : ressort amorti, sans coupure | `src/jeu/camera.ts` |
| Carte du système en fil et perles dans le cockpit | `src/rendu/maquetteSysteme.ts` |

**Tests** :
- les instruments affichent les bonnes valeurs (lecture des angles d'aiguille) ;
- la bascule de vue se fait sans saut de position.

**Acceptation** : décollage depuis la Rampe et atterrissage au périscope dans Chrome, avec une planche.

---

## Après EVO-06

> Remplacé par [PLAN-EVO-07-MONDES.md](PLAN-EVO-07-MONDES.md) (2026-12-23).

Les autres mondes reprennent le même pipeline : chaque monde reçoit son lot d'assets, ses sites et ses itinéraires. Ordre proposé, en suivant le chemin critique : Bobine, Lisière, Diapason, Soufflet, Ourlet et Maille, Reflux, la Graine.
