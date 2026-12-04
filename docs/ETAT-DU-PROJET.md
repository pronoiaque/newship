# ETAT-DU-PROJET — NewShip

> Document de passation. Il est mis à jour à chaque jalon.

## Jalon courant : M1 — Socle et système orbital (**livré, en attente de validation**)

| Jalon | Statut |
|---|---|
| M0 Univers | **validé** (2026-12-04) : choix C-1 à C-4 confirmés, réponses Q-M0-01 à 10 adoptées |
| M1 Squelette + système orbital | **livré le 2026-12-04**, à valider par l'auteur (critère 60 i/s à mesurer sur sa machine) |
| M2 Vaisseau + vue continue + joystick T.16000M | à faire |
| M3 Combinaison + collisions | à faire |
| M4 Boucle + journal | à faire |
| M5 Contenu narratif hors ligne (+ voix) | à faire |
| M6 Mobile, audio, PWA | à faire |

Univers : **30 corps · 262 lieux · 301 connaissances · 10 arcs + finale · chemin critique de
43 lieux · 3 fins**. Synthèse vocale spécifiée (`docs/VOIX.md`), mise en œuvre en M5–M6.

## Ce que fait M1

- `npm run dev` ouvre le **système de la Veilleuse en mouvement** : les 30 corps, leurs
  orbites, un fond étoilé, des étiquettes. On vise un corps au clic (ou Tab, ou boutons
  ◀ ▶ sur tablette), on règle la distance à la molette ou au pincement, la vitesse avec
  1 à 4, la pause avec Espace. F3 affiche le debug (i/s, draw calls, scaling, temps,
  recentrages de l'origine), L les noms, O les orbites.
- **Moteur** : WebGPU, repli WebGL2 au démarrage **et en cours de partie** (PATCH-002).
- **Scaling** : 1,5 sur PC, 2 sur mobile/HiDPI, adaptatif (descente au bout de 3 s
  au-dessus du budget, remontée par pas de 0,25).
- **Origine flottante** : physique en double précision, rendu recentré sur la cible.
- **Physique** : velocity Verlet à 60 Hz, accumulateur × GAME_SPEED, lois mixtes 1/r et
  1/r², attraction restreinte, Graine elliptique (e = 0,6) au périastre à 20:15.
- **Outillage** : TypeScript strict, ESLint, Prettier, Vitest, Playwright, CI GitHub Actions.

## Contrôles faits en M1

| Contrôle | Résultat |
|---|---|
| `tsc --noEmit`, ESLint, Prettier | OK |
| Validateur TS de l'univers (`npm run check:universe`) | OK : mêmes chiffres que le générateur Python |
| Tests unitaires (Vitest) | 65 / 65 |
| **30 min simulées à 60 Hz** | rayons < 0,1 %, énergie < 1e-6, lunes liées, Navette jamais sous 438 m d'altitude |
| Périastre de la Graine | t = 1215,0 s (20:15), r = 5 858 m |
| VALEURS.md ⇄ valeurs.ts | 36 valeurs synchronisées (test bloquant) |
| Test de fumée Playwright (60 s, Chrome headless) | OK, aucune erreur console |
| Build Vite | OK : 1,58 Mo (388 Ko gzip) pour le bundle principal |

**Pas encore mesuré** : les 60 i/s sur un « PC modeste ». En Chrome headless, en rendu
logiciel (sans GPU), on obtient 10 à 20 i/s au scaling 2 : ce chiffre ne dit rien du GPU réel.
**À mesurer par l'auteur** (F3) sur sa machine, en WebGPU et en `?rendu=webgl2`.

## Fichiers de référence

- `docs/PROMPT_NEWSHIP_v1.md` : la spec maître.
- `docs/VALEURS.md` : constantes (source de vérité) et registre des patchs.
- `docs/EVOLUTIONS.md` : refontes (EVO-01 socle M1, EVO-02 voix, EVO-03 portage du générateur).
- `docs/GUIDE-PATCHS.md` : comment patcher, commandes utiles.
- `docs/LORE.md`, `docs/LIEUX.md`, `docs/GRAPHE.md`, `docs/QUESTIONS-M0.md`, `docs/VOIX.md`.
- `content/universe.json` : données (générées par `tools/m0/`, validées par `tools/validate-universe.ts`).

## Arborescence du code

- `src/config/valeurs.ts` : constantes (miroir de VALEURS.md).
- `src/physics/` : `vec3`, `gravity` (lois mixtes, champ total pour M2), `verlet` (intégrateur,
  pas fixe), `orbits` (éléments orbitaux), `orbitalSystem` (système hiérarchique).
- `src/engine/` : `createEngine` (WebGPU/WebGL2), `adaptiveScaling`, `floatingOrigin`.
- `src/world/` : `systemDef` (corps de universe.json + VALEURS), `systemView` (rendu Babylon).
- `src/ui/` : overlay de debug, étiquettes.
- `tests/` : `physics/`, `engine/`, `content/`, `config/`, `smoke/`.

## Écarts et dettes connus

- Le **générateur** d'univers reste en Python ; seul le validateur est porté (EVO-03, conçue).
- Les orbites et gravités sont un **premier calibrage** : le banc de calibration (4 scénarios)
  arrive en M2 avec le vaisseau.
- Le bundle importe Babylon par chemins profonds ; une passe d'allègement est prévue en M6.

## EVO-04 (moteur et UX d'ensemble) : **feu vert le 2026-12-04**

`docs/MOTEUR-UX.md` tire les leçons d'Echo Solaris et de Timber Hearth (12 leçons), audite M1
face au lore (10 rendez-vous datés sur 11 non respectés ; champ de gravité du vaisseau dominé par
les planètes dans l'espace profond) et propose : corps sur rails, horloge unique, sphères
d'influence, repères explicites, machine d'états du contact, cockpit et casque diégétiques.
**Validé** : les 17 réponses recommandées du Q&R (§8) sont adoptées. Conséquence : la
partie orbitale de M1 (Verlet pour les corps célestes) sera remplacée par des rails analytiques
à l'étape 1 de M2 ; le reste du socle M1 (moteur, scaling, origine flottante, outillage) reste.

## EVO-05 (relief modelé) : **feu vert le 2026-12-04**

`docs/RELIEF.md` relit le relief, le LOD et la marche d'Echo Solaris et de Timber Hearth (10 constats),
mesure ce que le lore exige (81 lieux intérieurs sur 262, formes non sphériques, relief daté, petits
mondes où courir à 10 m/s satellise le joueur) et propose une **forme SDF unique par corps**, des
transitions point → imposteur → globe → sol par erreur en pixels, et un contrôleur de personnage sur
relief. **Validé** : les 13 réponses recommandées sont adoptées (forme SDF hybride, Veilleuse observée en vol,
Frimas océan + îles + banquise). L'étape A entre dans M2.

## Prochaine action

1. L'auteur fusionne les PR dans l'ordre : #1 (M0), #2 (voix), puis la PR M1.
2. L'auteur lance `npm run dev`, regarde le système, mesure les i/s (F3) et valide M1.
3. **M2** : vaisseau pilotable en cockpit, caméra continue, couche d'entrées et joystick
   T.16000M complet (§10.1), banc de calibration.
