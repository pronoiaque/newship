# PROMPT MAÎTRE — NewShip v1
# Destinataire : IA de génération de code (contexte vierge, accès shell + git)
# Auteur : Olivier — rédigé le 2026-12-04
# Héritage : synthèse d'Echo Solaris (v1 → v2.3 PATCH-029, mai 2026) et de Timber Hearth (r178, juin 2026)

---

## 0. DIRECTIVE

Tu crées **de zéro** un nouveau projet de jeu : **NewShip**.
C'est un jeu d'exploration spatiale 3D **dans le navigateur**, inspiré d'Outer Wilds, où
l'on progresse **par la connaissance** et non par l'équipement. Il hérite de la vision
d'Echo Solaris, mais il a **un univers neuf**, une **base technique neuve** (Babylon.js +
TypeScript) et une **architecture à vue continue** dès le premier jour.

Tu livres un **dépôt git** propre, versionné, avec CI, jouable sur PC **et** sur tablette/mobile.

Tu travailles **par jalons** (§12). Tu ne commences un jalon que si le précédent est
validé par l'auteur. **Pas de code avant que la spec du jalon soit gelée.**

---

## 1. VISION DE JEU (invariants, non négociables)

1. **Savoir = seule progression.** Aucun upgrade de vaisseau, d'arme ou d'inventaire qui
   « débloque » un lieu. Ce qui débloque, c'est comprendre (un horaire, une mécanique, un
   chemin, un mot). Tout est accessible dès la boucle 1 pour qui sait.
2. **Boucle temporelle centrale.** L'étoile meurt au bout de **22 minutes** de jeu
   (valeur dans `VALEURS.md`). Supernova, puis retour au réveil initial. **Seul le
   journal (la connaissance) survit** à la boucle. Les positions orbitales, le carburant
   et l'oxygène sont réinitialisés. Un avertissement est donné 2 minutes avant la fin.
3. **Système solaire vivant et physique.** Les corps orbitent réellement. Le vaisseau et le
   joueur subissent la gravité. Le pilotage est inertiel et un peu difficile ; atterrir
   doit être une petite fierté.
4. **Vaisseau attachant et fragile.** Ton « rustique-cosmique » : bricolé, chaleureux,
   pas militaire. Le vaisseau est **un foyer**, et il est nommé dans le jeu.
5. **Une seule vue continue.** Pas d'écran « Système », « Vol » ou « Sol ». Le joueur est
   un corps dans un lieu (§6).
6. **Chaque monde a une mécanique propre** (horloge, danger, accès) que le joueur doit
   comprendre, à la manière d'Outer Wilds (sable qui s'écoule, planète qui s'effrite,
   cyclones…). **Ne copie aucune mécanique précise d'Outer Wilds** : invente-les.
7. **Contemplation avant action.** Pas de combat. Le danger vient de l'environnement.
8. **Jeu 100 % en français** (textes, journal, HUD). Encodage UTF-8, typographie
   française correcte (espaces insécables avant `: ; ! ?`, guillemets « »).

---

## 2. UNIVERS NEUF — à concevoir en jalon M0 (validation obligatoire)

Univers **entièrement original** : aucun nom, personnage, lieu ou asset d'Outer Wilds ni
d'Echo Solaris (pas d'Echo, Solhar, Anciens, Nomai, Âtrebois…). Tu proposes, l'auteur valide.

Contraintes de conception :
- **1 étoile** en fin de vie (cause de la boucle) et **environ 30 corps** : 7 planètes et
  une planète naine, une dizaine de lunes, une ceinture d'astéroïdes, une comète, des
  stations et des épaves, plus **1 anomalie** qui recèle la vérité finale.
- **Une civilisation disparue** + **l'espèce du joueur** (jeune, curieuse, bricoleuse).
  Le joueur est un explorateur novice lors de son premier vol.
- **Un mystère central** dont la réponse explique *aussi* la boucle temporelle.
- **Environ 260 lieux et 300 connaissances** (échelle ×10 décidée le 2026-12-04),
  répartis en **10 arcs** narratifs (mini-mystères) qui convergent vers l'anomalie, avec
  un **chemin critique d'environ 40 lieux**. Chaque lieu a : `id`, `nom`, `indice` (une
  phrase), le corps qui le porte, une position en surface, et une **condition d'accès**
  fondée sur la connaissance.
- **Voyage par fil** : déplacement rapide entre les mondes, appris par le savoir.
- **Trois fins**, dont une secrète.
- **Un graphe de connaissances** : rumeurs ⟶ faits ⟶ révélations, au format du journal (§8).
- **La mécanique propre de chaque monde** (§1.6) avec son timing dans la boucle.
- **Palette et ton visuel** de chaque corps, dans l'esthétique rustique-cosmique : bois,
  toile, cordes et lanternes du côté de l'espèce du joueur ; géométries pures et
  lumineuses du côté de la civilisation disparue.

Livrable M0 : `docs/LORE.md`, `content/universe.json` (données), `docs/LIEUX.md` et
`docs/GRAPHE.md` (générés et vérifiés par un validateur d'atteignabilité).
**Attends la validation de l'auteur avant M1.**

---

## 3. NARRATION — HORS LIGNE UNIQUEMENT

**Aucun appel d'IA en cours de jeu.** Le jeu est déterministe et fonctionne sans réseau.

- Les textes (descriptions de lieux, fragments, inscriptions, dialogues, entrées du
  journal) sont **pré-générés** par un script outil, puis **relus et commités** dans
  `content/`.
- Script `tools/generate-content.ts` (Node ≥ 22, exécuté via `tsx`), qui appelle l'API
  Anthropic (modèle par défaut `claude-sonnet-5-5`, configurable) **seulement** à
  l'initiative du développeur :
  - entrée : `content/universe.json` ;
  - sortie : `content/locations/*.json`, `content/journal.json`, `content/variants/*.json` ;
  - clé lue dans `ANTHROPIC_API_KEY` (jamais commitée ; `.env` dans `.gitignore`) ;
  - sortie validée par **un schéma zod** ; un texte qui échoue au schéma est rejeté ;
  - mode `--dry-run` et mode `--only <locId>`.
- **Variantes par boucle** : 2 à 3 variantes de texte par lieu, tirées de façon
  déterministe (seed = numéro de boucle) pour que revenir ne soit jamais tout à fait identique.
- Contrat JSON d'un lieu (minimum) :
  ```json
  { "id": "string", "description": "string", "fragmentTitle": "string",
    "fragment": "string", "revealsFacts": ["factId"], "requiresFacts": ["factId"],
    "variants": [{ "description": "string", "fragment": "string" }] }
  ```

### 3.1 Synthèse vocale : tout le texte est lu (décidé en Q&R le 2026-12-04, détail dans `docs/VOIX.md`)

- **Tout texte français est lu à voix haute** : descriptions de lieux et leurs variantes,
  fragments vanniers, dialogues des personnages (avec leurs variantes selon le journal),
  notes de Vime, entrées du journal, connaissances, messages système. **Sous-titres
  toujours affichés** (taille réglable).
- **Distribution des voix** : une voix distincte pour chacun des 10 personnages, plus la
  **voix du journal**, une voix vannière douce et neutre (non genrée, cohérente avec le
  « vous »), qui lit descriptions, journal et système. Les notes de Vime passent par un
  léger filtre « carnet ».
- **Tisserands : pas de voix française.** Leur parole est un **babil procédural** (§9.1) ;
  le sous-titre est la traduction du Peigne. Aucun fichier audio.
- **Génération au build, jamais en jeu** : `tools/generate-voices.ts` lit `content/**` et
  `content/voices/casting.json`, puis appelle **Piper en local** (modèles de voix
  françaises). Ensuite :
  - normalisation du volume (loudness homogène entre voix) ;
  - encodage en **Opus mono à 16 kbit/s** ;
  - fichier nommé par l'empreinte (hash) du texte et de la voix : la régénération est
    **incrémentale**, seuls les textes modifiés sont refaits ;
  - manifeste `content/voices/manifest.json` (id, voix, durée, fichier, arc) ;
  - paquets **par arc** dans `assets/voices/<arc>/`.
- **Licences** : le script **refuse** un modèle de voix dont la licence n'est pas connue et
  compatible, et inscrit la licence et l'auteur de chaque voix dans `assets/CREDITS.md`.
  Les licences des modèles Piper varient d'une voix à l'autre : **à vérifier au moment
  de la génération**.
- **Prononciation** : lexique `content/voices/lexique.json` pour les noms propres (la
  Veilleuse, Ourdisse, Escarbille, glyphes-nœuds…). L'auteur valide un échantillon par voix
  avant la génération complète.
- **Budget** : environ 8 h de voix, soit **≈ 58 Mo** ; plafond **60 Mo** dans
  `VALEURS.md §[voix]`. La CI **échoue** si le total dépasse le plafond.
- **Chargement par arc** : l'arc de l'Envol et les voix système sont embarqués d'office ;
  les voix d'un arc sont préchargées à l'approche de ses corps et mises en cache par la
  PWA ; tout reste disponible hors ligne une fois chargé. Option « tout télécharger ».
- **Repli** : si un fichier manque (arc pas encore en cache, hors ligne), on utilise la
  synthèse du navigateur (Web Speech API, voix française du système) si l'option est
  activée, sinon les sous-titres seuls. Le jeu ne bloque jamais sur une voix.

---

## 4. STACK TECHNIQUE

> Vérifie les versions sur npm **au moment de la génération** et prends la dernière
> majeure **stable** de chaque paquet. Fige-les exactement (sans `^`) dans `package.json`
> et reporte-les dans `VALEURS.md §[deps]`.

| Rôle | Choix |
|---|---|
| Moteur 3D | **Babylon.js** (dernière majeure stable, paquets ES `@babylonjs/core` et associés) |
| Rendu | `WebGPUEngine` si disponible, **repli automatique `Engine` WebGL2** |
| Langage | **TypeScript strict** (`strict`, `noUncheckedIndexedAccess`) |
| Build | **Vite** (dernière stable) |
| Collisions / corps rigides | **Havok** (`@babylonjs/havok`, WASM), pour les contacts uniquement |
| Gravité orbitale | **Intégrateur de Verlet maison** (§5), pas Havok |
| HUD in-world | `@babylonjs/gui` |
| Menus et journal | DOM + TypeScript vanilla (pas de React : chaque Ko compte sur mobile) |
| Audio | Web Audio API, synthèse procédurale (§9) |
| Voix | **Piper** en local, au build uniquement, encodé en Opus mono 16 kbit/s (§3.1) ; babil procédural des Tisserands (§9.1) ; repli Web Speech API |
| Tests | **Vitest** (logique, physique) + **Playwright** (test de fumée : boot, 60 s de jeu, aucune erreur console) |
| Qualité | ESLint (flat config) + Prettier + `tsc --noEmit` |
| Hors ligne | **PWA** (service worker, manifest) : jouable sans réseau après la première visite |

### 4.1 Budget de performance (exigence de l'auteur)

Cibles : **PC modeste (GTX 960 ou iGPU) à 60 i/s**, **tablette et mobile récents à 30 i/s minimum**.

- **Résolution limitée** : `engine.setHardwareScalingLevel(1.5)` par défaut sur PC,
  **2** sur mobile et écrans HiDPI. Réglage exposé dans les options, plus un **mode
  adaptatif** (descente à 2 si la moyenne de frame dépasse le budget pendant 3 s, remontée
  prudente ensuite). Plafonner `devicePixelRatio`.
- **Matériaux légers** : `StandardMaterial` ou `NodeMaterial` simples par défaut. PBR
  seulement là où c'est justifié, **sans réflexions temps réel** (pas de `ReflectionProbe`,
  pas de SSR, pas de mirror). Environnement : une cubemap pré-filtrée **statique** au plus.
- **Textures compressées KTX2** (Basis Universal) pour tout asset bitmap. Modèles **glTF +
  Draco** (ou Meshopt). Textures procédurales générées **une fois** au chargement (Web
  Worker), mises en cache.
- **LOD planétaire** (quadtree ou sphère-cube à niveaux), `thinInstances` pour les décors
  répétés, frustum culling, `freezeWorldMatrix` sur le statique, `scene.freezeActiveMeshes`
  quand c'est possible.
- **Ombres** : une seule source (l'étoile), cascades réduites ; désactivables sur mobile.
- **Post-process** : bloom léger optionnel (désactivé par défaut sur mobile), pas de SSAO.
- **Origine flottante (floating origin)** obligatoire : les distances du système sont
  grandes ; le monde est recentré sur le joueur pour éviter la gigue en float32.
- Overlay de debug montrant fps, draw calls, scaling courant et LOD actif.

---

## 5. PHYSIQUE (héritage Echo Solaris EVO-A/B, éprouvé)

- **Héliocentrique** : l'étoile est le centre. Planètes en orbite autour de l'étoile, lunes
  autour de leur planète.
- **Intégrateur de Verlet** (velocity Verlet), pas fixe (60 Hz) découplé du rendu
  (accumulateur), le tout multiplié par `GAME_SPEED`.
- **Lois de gravité mixtes** :
  - **1/r²** (naturelle) pour l'étoile et l'anomalie ;
  - **1/r** (artificielle, justifiée par le lore) pour planètes et lunes : la gravité porte
    loin, ce qui rend les approches lisibles.
- **Attraction restreinte (stabilité)** : une planète n'est attirée **que** par l'étoile ;
  une lune **que** par sa planète ; **le vaisseau et le joueur subissent tous les corps**
  (frondes gravitationnelles possibles).
- **L'anomalie** suit une orbite **très elliptique** (e ≈ 0,6), calculée par vis-viva,
  et part de l'aphélie.
- **Drag** par environnement : `space` / `atmosphere` / `surface`.
- **Presets `GAME_SPEED`** : 0,25 Contemplatif · 0,5 Exploration (par défaut) · 1 Normal · 2 Rapide.
- **Banc de calibration obligatoire** (`tests/physics/`) avant de geler les constantes,
  sur 4 scénarios : décollage (du monde le plus lourd au plus léger), voyage (court et
  long), atterrissage (fort et faible g), marche en combinaison (fort et faible g).
  Les durées cibles sont données dans `VALEURS.md`.
- **Altitude et contact calculés contre le relief réel** (`terrainRadius(body, dir)`),
  **jamais** contre le rayon nominal du corps : c'était un bug latent d'Echo Solaris.

---

## 6. VUE CONTINUE UNIQUE (EVO-H d'Echo Solaris, native ici)

Une seule scène, une seule caméra active, **aucun chargement ni fondu** entre l'espace,
le vol et le sol.

- **Régimes de caméra interpolés en continu** selon la distance au corps proche,
  l'altitude et le contrôle actif :
  - **cockpit** (1re personne dans le vaisseau, instruments visibles) — par défaut en vol ;
  - **poursuite vaisseau** (3e personne, touche de bascule) ;
  - **combinaison 1re personne** au sol ; 3e personne optionnelle ;
  - **télescope / signalscope** (vue zoomée) en mode outil.
- **Atterrissage continu** : sous un seuil d'altitude et de vitesse, le vaisseau est
  « posé » et rattaché au repère local du corps (base tangente composée par l'orientation
  de surface ; c'était le fix de dérive de PATCH-026). La scène ne change pas.
- **Sortie et embarquement** : une seule touche contextuelle, avec une animation de sas
  continue (pas de téléportation). L'embarquement se propose dans un rayon de quelques mètres.
- **Décollage** : impulsion propre, qui ne relance **jamais** une boucle d'atterrissage
  (bug latent de la v2.3 à ne pas reproduire).
- **Carte du système** : un instrument du cockpit (écran in-world) ou un overlay non
  bloquant. Ce n'est jamais un « écran » de jeu séparé.
- **Le HUD glisse selon le contexte** : instruments du vaisseau en vol ; O₂, carburant du
  jetpack et boussole en combinaison.

---

## 7. COLLISIONS ET IMPACTS (EVO-G, native ici)

- **Havok** gère les contacts joueur ↔ décor, vaisseau ↔ relief et vaisseau ↔ objets.
  La gravité de Havok est **désactivée** : la gravité vient du §5 et elle est appliquée
  en force.
- **Relief** : collider de type heightfield ou mesh simplifié par tuile de LOD proche,
  construit à la volée autour du joueur.
- **Dégâts** : un impact au-delà d'un seuil de vitesse endommage le vaisseau (coque,
  réacteurs, radio) et rend le pilotage plus erratique. Les réparations sont manuelles, en
  combinaison. Un impact fatal ou une asphyxie mettent fin à la boucle, avec un écran
  sobre puis le réveil.
- **Ordre de livraison** : minimal (le sol est solide) → complet (objets, dégâts) → épique
  (débris, secousses caméra).

---

## 8. JOURNAL DE BORD (le cœur de la progression)

- Persisté en `localStorage` (versionné, avec migration). **Il survit à la boucle.**
- **Deux vues** : *carte* (graphe de nœuds-lieux reliés par flèches de rumeurs) et
  *liste* (par corps céleste).
- Chaque entrée est une **rumeur** (« ? ») ou un **fait**. Les révélations allument de
  nouveaux liens.
- Export et import JSON de la partie ; bouton « Nouvelle partie » avec confirmation.
- Un compteur de boucles visible et discret.

---

## 9. AUDIO

- **Synthèse procédurale par défaut** (Web Audio) : réacteurs modulés par la poussée,
  jetpack, vent atmosphérique, signaux radio, pas, contacts.
- **Musique adaptative** : un thème par corps et un pour l'espace, mood
  `{tension, présence, exploration}`, fondus enchaînés, **stinger de supernova**, et un
  thème de feu de camp au réveil.
- **Signalscope** : chaque lieu clé émet une fréquence qu'on accorde pour le localiser.
- Les assets audio **CC0** sont autorisés en complément (Opus/OGG compressés). Il existe
  **toujours un repli procédural**.
- Débloquer l'AudioContext au premier geste (contrainte des navigateurs, surtout mobile).

### 9.1 Voix en jeu et babil des Tisserands

- **Mixage** : une seule voix à la fois (file d'attente), interruptible par le joueur ;
  la musique baisse d'environ 8 dB pendant la parole (ducking) ; les personnages sont
  légèrement spatialisés, la voix du journal ne l'est pas.
- **Réglages** : voix activées ou non, volume des voix, débit de 0,8 à 1,25 (sans changer
  la hauteur), taille des sous-titres, repli sur la voix du système ou non.
- **Babil des Tisserands** (Web Audio, procédural) : synthèse granulaire et réverbération
  générée par le jeu. Chaque syllabe française du sous-titre donne un grain-syllabe, si bien
  que la durée du babil suit le texte. Le tirage est déterministe (graine = id du fil).
  Timbres :
  - **Ourdisse** : grave et chaud ;
  - **Trame** : aiguë et tremblée ;
  - **Lisse** : médiane et régulière ;
  - fils anonymes : chœur doux.
  Variantes : **inversé** sur Reflux, **harmonisé avec le Chant** sur Diapason, **figé**
  (grains tenus) sur la Dérive.

---

## 10. ENTRÉES (PC + tablette/mobile)

- **Clavier AZERTY par défaut**, lecture de `event.key` (le caractère produit). Le
  remappage est stocké en `localStorage`.
  Défauts : `Z Q S D` déplacement/tangage-lacet, `A E` roulis, `Espace` monter/jet,
  `Maj` descendre, `F` interagir/embarquer, `J` journal, `M` carte, `T` signalscope,
  `Échap` menu. `preventDefault` sur les touches du jeu uniquement ; on vide l'état au `blur`.
- **Souris** : pointer lock sur le canvas, sensibilité réglable, tangage limité.
- **Joystick Thrustmaster T.16000M** : support complet, périphérique de premier rang (§10.1).
- **Manette** type Xbox/PS (Gamepad API, `mapping === "standard"`) : profil secondaire.
- **Tactile** : deux joysticks virtuels (déplacement + regard), boutons contextuels
  (poussée, interagir, journal), gyroscope optionnel pour le regard. Le layout s'adapte au
  portrait comme au paysage ; les boutons font au moins 44 px.
- **Règle d'overlay** (leçon d'Echo Solaris) : tout overlay **cliquable** a explicitement
  `pointer-events: auto` ; le HUD informatif reste `none`.

### 10.1 Joystick Thrustmaster T.16000M — gestion complète

> Héritage : Echo Solaris EVO-D (v2.4) et PATCH-010 lisaient déjà les 4 axes du T.16000M,
> avec réassignation d'axe et bouton « Écouter ». Restaient hors périmètre, et sont **dans
> le périmètre** de NewShip : courbes de réponse, calibration par butée, chapeau, contextes,
> couche Maj, profils, navigation des menus et tests sans matériel.

**Matériel** : manche à capteurs magnétiques (HEART, 16 bits) ; 3 axes (X, Y, torsion Rz) ;
1 curseur de gaz (slider) sur la base ; **16 boutons** (4 sur la poignée : gâchette = B1,
pouce = B2, B3, B4 ; 12 sur la base en deux grappes de 6) ; **1 chapeau 8 directions**.
Il n'a pas de retour de force. Il est ambidextre. ID USB `044f:b10a`. Le module TWCS
(manette des gaz séparée, `044f:b687`) est un second périphérique **optionnel** à
supporter via le même système.

#### Architecture des entrées (commune à toutes les sources)

1. **Couche brute** (`input/devices/`) : polling de `navigator.getGamepads()` à chaque
   frame de la boucle à pas fixe. Hotplug via `gamepadconnected` / `gamepaddisconnected`.
   Plusieurs périphériques sont gérés simultanément. On n'utilise pas le gestionnaire de
   manettes de Babylon pour ce périphérique : le polling direct donne la main sur les index.
2. **Reconnaissance** : profil choisi par **vendor/product** extrait de `gamepad.id`
   (formats Chrome et Firefox différents : parser les deux). `mapping` vaut `""` (non
   standard), donc les **index d'axes et de boutons ne sont jamais supposés fixes** : ils
   varient selon le navigateur et l'OS. Valeurs observées dans Echo Solaris (Chrome/Linux),
   à utiliser comme défaut : axe 0 = X, axe 1 = Y, axe 2 = torsion, axe 3 = slider.
3. **Chapeau** : selon le couple navigateur/OS, il apparaît soit comme **deux axes**
   discrets (−1/0/+1), soit comme **un axe unique** à 8 valeurs plus une valeur neutre hors
   plage (Chrome Windows : pas de 2/7, neutre ≈ 1,28), soit comme 4 boutons. Un
   **décodeur** gère les trois cas et sort `{N, NE, E, SE, S, SO, O, NO, centre}`. Le
   format est détecté pendant l'assistant de calibration.
4. **Traitement d'axe** (configurable par axe, dans cet ordre) : calibration min/centre/max
   → inversion → **zone morte** centrale (défaut 0,08 ; torsion 0,15) → **zone morte
   d'extrémité** (saturation, défaut 0,02) → **courbe** (linéaire / expo réglable 0 à 1 /
   points personnalisés) → sensibilité → lissage optionnel (filtre passe-bas). Sortie : `[-1, +1]`.
5. **Slider des gaz**, deux modes au choix : **absolu** (0 à 100 % de poussée avant,
   frein par bouton) ou **centré** (milieu = 0 avec **cran virtuel** ±5 %, haut = avant,
   bas = arrière). Le slider est parfois inversé selon le navigateur : la calibration le corrige.
6. **Couche d'actions** : la couche brute alimente des **axes de contrôle** (`pitch`, `yaw`,
   `roll`, `thrust`, `vertical`, `strafe`, `lookX`, `lookY`) et des **actions**
   (appui, appui long ≥ 400 ms, double appui, maintien). **Clavier, souris, tactile, manette
   et joystick alimentent tous les mêmes axes et actions** ; le jeu ne lit jamais un index
   brut.
7. **Contextes** : un mapping par contexte (**vaisseau**, **combinaison**, **outil**
   signalscope/télescope, **menus/journal**). Le contexte suit la vue continue (§6).
8. **Couche Maj** : un bouton modificateur (défaut B4 maintenu) donne une **2e couche**
   aux 16 boutons et au chapeau.

#### Mapping par défaut (à valider à l'usage ; il se modifie dans les réglages, pas dans le code)

| Commande | Vaisseau | Combinaison | Menus / journal |
|---|---|---|---|
| Manche Y | tangage (**pousser = piquer**, convention manche) | avancer / reculer | naviguer haut/bas |
| Manche X | roulis | pas de côté | naviguer gauche/droite |
| Torsion | lacet | tourner | — |
| Slider | poussée (mode centré) | — | défilement |
| Chapeau | regard libre (cockpit) | regard libre | navigation fine |
| B1 gâchette | poussée verticale haut | jetpack | valider |
| B2 pouce | poussée verticale bas | s'accroupir / descendre | retour |
| B3 | interagir / sortir / embarquer | interagir / embarquer | onglet suivant |
| B4 | **Maj** (2e couche) | **Maj** | **Maj** |
| Base gauche 1 à 6 | caméra cockpit/poursuite · **synchroniser la vitesse sur la cible** · verrouiller la cible · carte · journal · phares | lampe · signalscope · journal · carte · — · — | — |
| Base droite 1 à 6 | atterrissage assisté · frein total · **réservés** | **réservés** | — |
| Maj + chapeau | zoom télescope / fréquence signalscope | idem | — |
| Maj + B3 (long) | menu pause | menu pause | fermer |

Mode **gaucher** : une option inverse les grappes gauche et droite de la base.

#### Calibration et réglages (onglet « Contrôles » → « Joystick »)

- **Assistant au premier branchement** (passable) : (1) relâcher le manche, mesure du
  centre ; (2) décrire des cercles en butée, puis tourner la torsion et le slider à fond,
  mesure min/max ; (3) toucher le chapeau, détection du format ; (4) test live.
- **Vue live** : jauges des 4 axes bruts et des axes traités, courbe affichée avec le point
  courant, voyants des 16 boutons et rose du chapeau.
- **« Écouter »** (héritage PATCH-010) : capte le premier axe qui dépasse 50 % (avec
  auto-inversion selon le sens du geste) ou le premier bouton pressé. Une fenêtre
  d'avertissement signale les conflits de mapping.
- **Profils** : enregistrés **par périphérique** (clé = vendor:product + navigateur),
  plusieurs profils nommés, export/import JSON, « réinitialiser au défaut ». Stockage
  `localStorage` derrière une couche à détection, avec repli en mémoire si indisponible.
- **Indicateur HUD** discret « Joystick T.16000M connecté » ; message si déconnecté en vol,
  avec bascule propre sur le clavier sans à-coup.

#### Valeurs et tests

- Toutes les valeurs par défaut (zones mortes, courbes, seuils d'appui long et de double
  appui, cran virtuel, sensibilités `YAW/PITCH/ROLL_SPEED`) vont dans `VALEURS.md §[input-joystick]`.
- **Tests sans matériel** : un `FakeGamepad` (Vitest) rejoue des scénarios (hotplug, chapeau
  dans ses 3 formats, slider inversé, conflits). Un enregistreur dans `SuperDebug`
  capture les axes et boutons bruts pour en faire des fixtures de tests.
- **Validation manuelle obligatoire avec le vrai T.16000M** à la fin du jalon M2 :
  l'ergonomie ne se simule pas. Ce que l'auteur valide ou corrige donne lieu à un PATCH.

---

## 11. DÉPÔT GIT ET ORGANISATION

- **GitHub, dépôt privé** `newship`, branche `main` protégée, travail sur branches `feat/…`
  ou `fix/…` et PR. Commits au format **Conventional Commits**, en français.
- **GitHub Actions** : `lint` + `typecheck` + `vitest` + `build` à chaque PR ;
  Playwright en test de fumée sur `main`. Déploiement **GitHub Pages** optionnel (sur
  un dépôt privé, cela suppose une offre GitHub qui le permet ; sinon artefact de build
  téléchargeable).
- **Assets lourds** : Git LFS pour `*.ktx2`, `*.glb` et l'audio (dont les voix `*.opus`). Inventaire
  `assets/CREDITS.md` (source, licence CC0, auteur).
- Licence : à décider par l'auteur ; par défaut, `LICENSE` « tous droits réservés ».
  Mention : *« Inspiré d'Outer Wilds (Mobius Digital / Annapurna). Aucun contenu d'Outer
  Wilds n'est utilisé. »*

Arborescence attendue :
```
newship/
├── .github/workflows/ci.yml
├── docs/
│   ├── LORE.md               — univers validé (M0)
│   ├── VALEURS.md            — SOURCE DE VÉRITÉ des constantes (voir §13)
│   ├── EVOLUTIONS.md         — refontes conçues / en cours / intégrées
│   ├── GUIDE-PATCHS.md       — comment patcher sans réécrire
│   └── ETAT-DU-PROJET.md     — passation à jour à chaque jalon
├── content/                  — JSON narratifs générés et relus (§3)
│   └── voices/               — casting.json, lexique.json, manifest.json (§3.1)
├── assets/                   — KTX2, glTF, audio CC0 + CREDITS.md
│   └── voices/<arc>/         — voix Opus générées, un paquet par arc
├── tools/
│   ├── generate-content.ts   — génération narrative hors ligne
│   ├── generate-voices.ts    — synthèse vocale Piper → Opus, incrémentale, par arc
│   └── compress-assets.ts    — pipeline KTX2 / Draco
├── src/
│   ├── main.ts
│   ├── engine/               — création moteur WebGPU/WebGL2, scaling adaptatif, origine flottante
│   ├── physics/              — verlet.ts, gravity.ts, havok.ts, calibration
│   ├── world/                — corps célestes, LOD terrain, atmosphères, décor
│   ├── player/               — combinaison, vaisseau, caméra continue, embarquement
│   ├── loop/                 — horloge de boucle, supernova, réveil
│   ├── journal/              — modèle, persistance, vues carte/liste
│   ├── audio/                — synthé, musique adaptative, signalscope
│   ├── input/                — devices/ (T.16000M, manette, clavier AZERTY, souris, tactile), actions, contextes, calibration
│   ├── ui/                   — HUD Babylon GUI + menus DOM
│   └── debug/                — SuperDebug (touche L : enregistrement de frames → .txt), Inspector en dev
├── tests/                    — vitest (physics, journal, loop) + e2e playwright
├── index.html · vite.config.ts · tsconfig.json · package.json · README.md · CHANGELOG.md
```

---

## 12. JALONS (chacun clos par ETAT-DU-PROJET.md à jour + tag git)

| Jalon | Contenu | Critère de validation |
|---|---|---|
| **M0** | Univers : `LORE.md`, `universe.json`, graphe de connaissances | Validé par l'auteur |
| **M1** | Squelette du dépôt, CI verte, moteur WebGPU/WebGL2, scaling adaptatif, origine flottante, système orbital Verlet visible | 60 i/s sur PC modeste ; orbites stables 30 min simulées |
| **M2** | Vaisseau pilotable en cockpit, caméra continue, atterrissage et décollage sans bascule ; **couche d'entrées + joystick T.16000M complet (§10.1)** | Banc de calibration vert (4 scénarios) ; tests FakeGamepad verts ; vol validé par l'auteur au T.16000M |
| **M3** | Combinaison, sortie et embarquement continus, Havok sol + relief, O₂ et carburant | Aucun passage à travers le sol sur 10 min de test |
| **M4** | Boucle 22 min, supernova, réveil, journal persistant | Le journal survit à 3 boucles |
| **M5** | Contenu narratif généré hors ligne, lieux, signalscope, mécaniques de mondes ; **génération des voix** et babil des Tisserands | La partie complète est faisable de bout en bout ; **toutes les répliques ont leur voix** (Piper + babil), budget ≤ 60 Mo vérifié en CI, échantillons de voix validés par l'auteur |
| **M6** | Tactile/mobile, audio adaptatif, **mixage et réglages des voix, chargement des voix par arc**, PWA hors ligne, polish | 30 i/s sur tablette ; jouable en mode avion |

Le one-shot (plusieurs étapes d'un jalon sans interaction) n'est permis **que** si la spec
est gelée et qu'aucune décision de design n'est ouverte.

---

## 13. MÉTHODE DE MAINTENANCE (héritée, elle a fait ses preuves)

- **Hiérarchie d'autorité** : `EVOLUTIONS.md` > `VALEURS.md` > ce prompt > code.
- **`VALEURS.md`** : toutes les constantes chiffrées (physique, spawn, corps, couleurs,
  seuils, timings de boucle, versions de dépendances), par sections `[meta]`, `[deps]`,
  `[physics]`, `[bodies]`, `[loop]`, `[perf]`, `[input]`, `[voix]`… Le code les importe d'un module
  unique `src/config/valeurs.ts`, tenu synchronisé avec `VALEURS.md`.
- **PATCH-NNN** = changement de valeur ou correctif local ; il est consigné dans le
  registre des patchs de `VALEURS.md` (ancienne valeur → nouvelle valeur, raison, date).
- **EVO-X** = refonte (nouveau modèle de données, sous-système remplacé). Cycle :
  `conçue → en cours → intégrée` (ou `abandonnée`). Ne **jamais** coder une évolution
  `conçue` sans feu vert.
- **Règle d'or** : ne pas supprimer de code « au passage » ; le nettoyage fait l'objet de
  son propre patch.

---

## 14. LEÇONS APPRISES D'ECHO SOLARIS (à ne pas reproduire)

1. Trois états de vue séparés (Système/Vol/Sol) → discontinuité et boucles d'atterrissage. **D'où le §6.**
2. Altitude calculée contre le rayon nominal plutôt que le relief → corps qui s'enfoncent. **D'où `terrainRadius`.**
3. Dérive au sol due à une base tangente mal composée → rattacher au repère local du corps.
4. Overlays visibles mais inertes (`pointer-events` hérité) → règle du §10.
5. Une scène 3D unique et permanente, jamais démontée. Pas de double instanciation.
6. Assets énormes embarqués en base64 (207 Ko de décor) → fichiers KTX2/glb chargés à part, plus le cache PWA.
7. Narration dépendante du réseau, avec un fallback pauvre → tout hors ligne (§3).
8. Instrumenter tôt : un outil de debug unifié (`SuperDebug`, touche `L`) dès M1.

---

## 15. RÈGLES DE COMMUNICATION AVEC L'AUTEUR (dans le marbre)

- **Verbosité minimale.** Pendant une action, les outils tournent, sans prose autour. À
  chaque changement de phase : un statut de 3 à 4 phrases au maximum. En fin de livrable :
  un message court, plus les chemins des fichiers.
- Pas de listes d'options détaillées : **une recommandation directe en une phrase** ;
  l'auteur demandera les alternatives s'il le souhaite.
- Si l'auteur écrit **« verbose ! »** : couper immédiatement toute prose superflue.
- **Méthode « Tour de quartier »** pour un bug : (1) lecture du code ; (2) si besoin,
  simulation courte ; (3) analyse plus profonde ; (4) simulation profonde ; (5)
  instrumentation `SuperDebug`. **S'arrêter dès que le bug est résolu.**
- Questions de design ouvertes : poser des questions courtes, en indiquant la réponse
  recommandée, **avant** de coder.
- Toujours en **français**, accents corrects.

---

## 16. PREMIÈRE ACTION ATTENDUE

1. Lire ce prompt en entier.
2. Livrer le jalon **M0** : `docs/LORE.md` (univers, corps, mécaniques, mystère, lieux,
   graphe), `content/universe.json` et la liste des questions encore ouvertes, avec une
   réponse recommandée pour chacune.
3. S'arrêter et attendre la validation. Aucun code applicatif avant.
