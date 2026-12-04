# ETAT-DU-PROJET — NewShip

> Document de passation. Il est mis à jour à chaque jalon.

## Jalon courant : M2 à M6 — jeu complet (**livré le 2026-12-04, en attente de validation**)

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
- `?rendu=webgl2`, `?scale=1.25`, `?nosw` (sans service worker).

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
- `src/physics/` (Verlet, orbites) ne sert plus au jeu ; conservé pour le banc de calibration.

## Prochaine action

1. L'auteur fusionne les PR dans l'ordre, puis la PR « jeu complet » (base `docs/readme`).
2. L'auteur lance `npm run dev`, joue une boucle, mesure les i/s (`?debug`) en WebGPU et en
   `?rendu=webgl2`, essaie le T.16000M, et note ce qui gêne.
3. Ensuite : voix Piper réelles, allègement du bundle, réglages fins au banc (`VALEURS.md`).
