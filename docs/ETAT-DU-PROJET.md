# ETAT-DU-PROJET — NewShip

> Document de passation. Il est mis à jour à chaque jalon.

## Jalon courant : EVO-06 « monde vivant », sprint S1 — rendu de base (**livré le 2026-12-10**)

Le sprint S1 apporte, en GLSL **et** WGSL (WebGPU d'abord, repli WebGL2) :

- **lumière proche** (`src/rendu/lumiere.ts`) : directionnelle de la Veilleuse avec ombres CSM
  (cascades et taille selon le préréglage, PCF), projeteurs filtrés par cascade, relief limité à la
  première cascade ; la végétation reçoit les ombres sans en projeter ;
- **post-traitement** (`src/rendu/post.ts`) : HDR, tonemapping neutre, bloom, FXAA, vignette,
  étalonnage par monde (`ETALONNAGE`) ; MSAA ×4 et SSAO à demi-résolution en Ultra ;
- **ciel** (`src/rendu/ciel.ts`) : dôme Rayleigh + Mie, disque de la Veilleuse qui rougit au fil
  de la boucle, ambiante hémisphérique jour / nuit ;
- **sol triplanaire** (`src/rendu/materiaux/sol.ts`) : quatre matières Poly Haven CC0 (herbe,
  argile, roche, mousse) en un KTX2 UASTC, mélange par pente, altitude et bruit, fondu au loin ;
  position dans le corps en attribut de sommet `solLocal` ;
- **végétation** (`src/monde/vegetation.ts`, `src/rendu/vegetation.ts`) : herbe, roseaux, fougères
  en thin instances (3 dessins), placement déterministe par cellules, vent et fondu tramé ;
- **tuiles en Web Workers** (`src/monde/forme/travailleur.ts`, `src/rendu/atelierTuiles.ts`) :
  1 à 2 workers, tuile parente gardée jusqu'au retour des enfants, `?worker=0` pour le repli.

Banc Claie sur actob (Intel HD 520, WebGPU, Haut, 1280×720, scaling 1) : 41,5 i/s au tour
d'horizon, 50,3 i/s vers le ciel, 246 draw calls en moyenne. La cible de 60 i/s se juge sur la
GTX 960 de pcob.

L'**eau** passe en S2 (pcob). Captures : `/home/taiji/Documents/IA/Claude/Jeux Video 2026/NewShip/captures/s1-*.png`.

### Sprint S0 — outillage (livré le 2026-12-10)

M0 à M6 sont **fusionnés** dans `main` (2026-12-04). EVO-06 est conçue (`docs/MONDE-VIVANT.md`)
et planifiée (`docs/PLAN-EVO-06.md`). Le sprint S0 apporte :

- la chaîne d'assets : chargeur glTF avec décodeurs KTX2 et meshopt **servis en local** (aucun CDN),
  `tools/assets/optimiser.ts`, registre `assets/registre.json` et `npm run check:assets` en CI
  (licences, budgets, orphelins, `CREDITS.md` à jour), Git LFS pour `public/assets/` ;
- un asset témoin généré (`temoin/temoin_caisse.glb`, 512² KTX2, collision `COL_box_caisse`) ;
- les préréglages Bas, Moyen, Haut et Ultra : menu « Qualité graphique », `?preset=`, Haut par
  défaut sur PC (GTX 960), Moyen sur tactile (S25 Ultra) ;
- le banc de performance : `?banc=claie|temoin|orbite`, panneau copiable, `npm run banc` ;
- le joueur Vannier de 1,2 m ;
- les outils Blender de pcob : `tools/blender/newship_export.py` et `budgets.json`.

### Historique des jalons

| Jalon | Statut |
|---|---|
| M0 Univers | **validé** (2026-12-04) |
| M1 Squelette + système orbital | livré ; sa partie orbitale (Verlet des corps) est **remplacée par les rails** (EVO-04) |
| M2 Rails, vaisseau, cockpit, relief SDF, entrées et T.16000M | **livré** (PR « jeu complet ») |
| M3 Scaphandre, marche sur relief, lieux intérieurs | **livré** |
| M4 Boucle de 22 min, supernova, savoir persistant, journal, fins | **livré** |
| M5 Contenu narratif hors ligne, voix | **livré** côté jeu (texte, babil, Web Speech) ; voix Piper : outil en squelette |
| M6 Tactile, audio, PWA hors ligne, accessibilité | **livré** |

Les deux évolutions EVO-04 (moteur et UX) et EVO-05 (relief SDF) sont **intégrées**.

## Ce que fait le jeu

- **Réveil** au Hamac, sur Osier, le matin, le vaisseau (la Nasse) posé à 22 m. Paupières, puis
  liberté totale : 30 corps sur **rails analytiques** réglés sur les rendez-vous du lore (tests à
  ±2 s), horloge unique de 22 min, supernova, réveil suivant.
- **Relief** : une forme SDF par corps (écorces en sphère-cube quadtree avec budget de 5 ms par
  frame, volumes en surface nets : tore de Rouet, Maille percée, Carène, Navette…), source unique
  du rendu, des collisions, de la pose des lieux et des instruments. Relief daté : îles de Frimas,
  cocon de la Graine, pont de Reflux, cité givrée de Lisière.
- **Vaisseau** : cockpit diégétique (vitesse, altitude, gravité, carburant, coque, horloge,
  trajectoire prédite sur 2 min, cible et ETA, alerte d'approche), états ESPACE / ATMOSPHÈRE /
  APPROCHE / POSÉ / IMPACT, assistance à l'atterrissage, collisions continues.
- **Scaphandre** : marche sur relief (capsule, collide-and-slide, verticale = −g), jetpack,
  oxygène, lampe, boussole et mini-globe dans le casque.
- **Savoir** : 262 lieux, 301 connaissances, PNJ tisserands (babil), signalscope, enregistreur,
  Peigne (voyage par le fil Dévidoir ↔ Rouet), **carte** (M) et **journal** en graphe par arc (J),
  3 fins au lieu gr2. Le savoir persiste entre les boucles et les sessions (localStorage).
- **Entrées** : clavier (par position de touche, AZERTY comme QWERTY), souris en pointer lock,
  manette standard, **T.16000M** complet (torsion, slider, chapeau, couche Maj), tactile,
  remappage et calibration au menu (Échap).
- **PWA** : manifest et service worker, jouable hors ligne après une première visite.

## Contrôles faits

| Contrôle | Résultat |
|---|---|
| `npm run ci` : types, ESLint, Prettier, univers, tests, build | OK |
| Tests unitaires (Vitest) | **178 / 178** (rails et lore, formes, physique, entrées, savoir, valeurs) |
| VALEURS.md ⇄ valeurs.ts | 104 valeurs synchronisées (test bloquant) |
| Test de fumée Playwright (Chrome) | OK : réveil, 60 s sans erreur, carte et journal |
| Sonde visuelle (11 scènes) | réveil, cockpit, survol, orbite, Diapason, Frimas, Maille, Rouet, à pied, Carène, Lisière |

**Pas encore mesuré** : la fluidité sur un vrai GPU. En Chrome headless (rendu logiciel), on
obtient 4 à 24 i/s ; ce chiffre ne dit rien du GPU réel. **À mesurer par l'auteur** avec
`?debug` (ou F3).

## Paramètres d'URL (tests et mise au point)

- `?debug` : affiche le panneau de debug au lancement (F3 le bascule).
- `?t=300` : démarre la boucle à 300 s.
- `?aller=corps,lat,lon,alt[,pied]` : téléporte (à bord, ou à pied avec `pied`).
- `?rendu=webgl2`, `?scale=1.25`, `?nosw` (sans service worker), `?worker=0` (tuiles maillées
  sur le fil principal).
- `?preset=bas|moyen|haut|ultra` : force le préréglage graphique (sinon choix du menu, puis détection).
- `?banc=claie|temoin|orbite` : banc de performance (échauffement, deux segments de 20 s, résultat
  dans un panneau avec « Copier le JSON »).

## Arborescence du code

- `src/config/valeurs.ts` : constantes (miroir de VALEURS.md).
- `src/monde/` : `rails` (trajectoires), `evenements` (rendez-vous datés), `champ` (gravité,
  zones d'influence), `forme/` (bruit, SDF, formes, maillage).
- `src/temps/` : horloge de la boucle. `src/physique/` : repères, contact, vaisseau, joueur.
- `src/entrees/` : clavier, souris, manettes, T.16000M, tactile, filtres.
- `src/jeu/` : orchestrateur (`jeu.ts`), savoir, pose des lieux.
- `src/rendu/` : scène, tuiles des corps, cockpit. `src/ui/` : HUD, casque, carte, journal, menu.
- `src/audio/` : drone, souffle, chant, babil, Web Speech.
- `src/engine/` : moteur WebGPU/WebGL2, scaling adaptatif, origine flottante (socle M1).
- `tools/` : validateur de l'univers, squelettes `generate-voices.ts` et `generate-content.ts`.

## Écarts et dettes connus

- **Voix Piper** : `tools/generate-voices.ts` compte et liste les 314 répliques (≈ 26 min, ≈ 3 Mo
  en Opus) mais ne lance pas encore Piper. En attendant : babil procédural et Web Speech (option).
- **Dialogues longs** : `tools/generate-content.ts` est un squelette (EVO-03) ; le jeu utilise
  les indices et textes de `universe.json`.
- Le bundle reste lourd (Babylon par chemins profonds) : passe d'allègement à faire.
- WebGPU : erreur bénigne « Destroyed texture … used in a submit » quand le scaling automatique
  change la résolution avec le pipeline de post-traitement (absente au banc, scaling figé).
- `?t=400` : le joueur démarre en l'air près de Lisière au lieu d'Osier (à vérifier sur main).
- Le placement de la végétation (~0,7 ms par cellule) tourne sur le fil principal, étalé sous
  budget ; à passer dans les workers si le banc le réclame.
- `src/physics/` (Verlet, orbites) ne sert plus au jeu ; conservé pour le banc de calibration.

## Prochaine action

1. pcob lance le banc S1 sur la GTX 960 : `npm run banc -- --scene claie --preset haut --visible`
   (cible ≥ 60 i/s), et le S25 Ultra ouvre `?banc=claie&preset=moyen` (cible ≥ 45 i/s).
2. pcob réalise S2 (Claie, la structure) avec l'eau : `docs/blender/COMMANDE-S2.md`.
