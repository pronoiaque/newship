# VALEURS — source de vérité des constantes

> Hiérarchie d'autorité : `EVOLUTIONS.md` > **`VALEURS.md`** > prompt > code.
> Le code importe ces valeurs depuis `src/config/valeurs.ts`. Le test
> `tests/config/valeurs.test.ts` vérifie que chaque ligne « clé → valeur » ci-dessous
> correspond au code : modifier l'un sans l'autre fait échouer la CI.
> Unités : mètres, secondes de jeu, m/s².

## [meta]

| Clé | Valeur |
|---|---|
| Version | 0.1.0 (jalon M1) |
| Univers | `content/universe.json` 0.1.0, échelle ×10, validé le 2026-12-04 |

## [deps]

Versions figées exactement (sans `^`), relevées sur npm le 2026-12-04.

| Paquet | Version | Remarque |
|---|---|---|
| @babylonjs/core | 9.38.1 | |
| vite | 8.4.1 | |
| typescript | 6.0.3 | La 7.0.2 existe, mais typescript-eslint 8.74 exige < 6.1 |
| typescript-eslint | 8.74.0 | |
| eslint / @eslint/js | 10.16.0 / 10.0.1 | |
| vitest | 5.1.2 | |
| @playwright/test | 1.65.2 | |
| prettier | 3.10.2 | |
| zod | 4.6.7 | outils et tests uniquement (non embarqué dans le jeu) |
| tsx | 4.23.15 | |
| @types/node / globals | 26.6.11 / 17.15.0 | |

Havok (`@babylonjs/havok`) et `@babylonjs/gui` seront ajoutés quand ils serviront (M3, M2).

## [physics]

| Clé | Valeur | Rôle |
|---|---|---|
| `PHYSIQUE.hz` | 60 | Pas fixe (Hz, temps de jeu), découplé du rendu |
| `PHYSIQUE.pasMaxParFrame` | 12 | Au-delà, le retard est abandonné (pas de spirale de la mort) |

Lois : 1/r² pour la Veilleuse et la Graine, 1/r pour planètes et lunes, aucune pour stations,
épaves et satellites artificiels. Attraction restreinte : une planète ne subit que l'étoile,
une lune que sa planète ; le vaisseau et le joueur (M2) subissent tous les corps.

## [game_speed]

| Preset | Valeur |
|---|---|
| Contemplatif | 0,25 |
| Exploration (défaut) | 0,5 |
| Normal | 1 |
| Rapide | 2 |

| Clé | Valeur |
|---|---|
| `GAME_SPEED_DEFAUT` | 1 |

(`GAME_SPEED_DEFAUT` est l'index du preset : 1 = Exploration.)

## [loop]

Durée de la boucle : 1320 s (22 min), avertissement à 1200 s, réveil à Osier (`os12`) —
valeurs lues dans `content/universe.json`. La boucle elle-même arrive en M4.

## [bodies]

| Clé | Valeur | Rôle |
|---|---|---|
| `MU_ETOILE` | 21000000 | mu de la Veilleuse (1/r²) |
| `RAYON_PAR_TAILLE.geante` | 2000 | rayon (m) |
| `RAYON_PAR_TAILLE.grande` | 600 | |
| `RAYON_PAR_TAILLE.moyenne` | 400 | |
| `RAYON_PAR_TAILLE.petite` | 120 | |
| `RAYON_PAR_TAILLE.minuscule` | 45 | |
| `RAYON_SPECIFIQUE.cendre` | 180 | planète naine |
| `RAYON_SPECIFIQUE.graine` | 60 | |
| `G_SURFACE_PAR_TAILLE.grande` | 12 | g de surface (m/s²) ; mu = g·R (1/r) |
| `G_SURFACE_PAR_TAILLE.moyenne` | 9 | |
| `G_SURFACE_PAR_TAILLE.petite` | 4 | |
| `G_SURFACE_PAR_TAILLE.minuscule` | 1.5 | |
| `G_SPECIFIQUE.graine` | 6 | mu = g·R² (1/r²) |

### Orbites (calibrage M1, révisable au banc de calibration de M2)

| Clé | Valeur | Période obtenue |
|---|---|---|
| `ORBITES.cendre.a` | 4000 | 5,8 min |
| `ORBITES.lisiere.a` | 7000 | 13,4 min |
| `ORBITES.osier.a` | 11000 | 26,4 min |
| `ORBITES.diapason.a` | 14500 | 39,9 min |
| `ORBITES.soufflet.a` | 18500 | 57,5 min |
| `ORBITES.fuseau.a` | 22000 | 74,6 min (ceinture : Fuseau, Dévidoir, Quenouille, Rouet) |
| `ORBITES.rouet.a` | 24500 | 87,6 min |
| `ORBITES.reflux.a` | 28000 | 107 min |
| `ORBITES.ourlet.a` | 32500 | 134 min |
| `ORBITES.frimas.a` | 38000 | 169 min |
| `ORBITES.errante.a` | 21500 | comète, e = 0,86, 72 min |
| `ORBITES.errante.e` | 0.86 | |
| `ORBITES.graine.e` | 0.6 | |
| `ORBITES.graine.periastre_s` | 1215 | **Périastre à 20:15** : cocon ouvert 19:00–21:30 (LORE) ; a ≈ 14 645 m, calculé |
| `ORBITES.navette.periode_s` | 600 | huit guidé Diapason ↔ Soufflet (cinématique) |
| `ORBITES.bulle.r` | 760 | flotte dans l'atmosphère de Soufflet (cinématique) |
| `ORBITES.fanal.r` | 700 | satellite artificiel d'Osier (cinématique), 90 s |

Lunes (orbites circulaires en 1/r, période = 2πa/√mu) : 1,6 min (Remous) à 3,1 min
(Pelote, Ganse). Stations et épaves (Balise, Ombrelle, Carène, Dérive) : positions fixes.
Le détail complet est dans `src/config/valeurs.ts` (`ORBITES`).

## [perf]

| Clé | Valeur | Rôle |
|---|---|---|
| `PERF.scalingPC` | 1.5 | setHardwareScalingLevel par défaut sur PC |
| `PERF.scalingMobile` | 2 | mobile, tablette, écran HiDPI |
| `PERF.scalingMax` | 2 | plancher de résolution |
| `PERF.degradationApres_s` | 3 | descente au max si moyenne > budget pendant 3 s |
| `PERF.remonteeApres_s` | 10 | remontée d'un pas après 10 s sous 75 % du budget |
| `PERF.remonteeRatio` | 0.75 | |
| `PERF.pasRemontee` | 0.25 | |
| `PERF.lissage` | 0.1 | moyenne exponentielle de la durée de frame |
| `PERF.frameIgnoreeMs` | 250 | frames plus longues ignorées (onglet en veille) |

Budgets : 16,7 ms (60 i/s) sur PC, 33,3 ms (30 i/s) sur mobile.
`devicePixelRatio` plafonné à 1 (`adaptToDeviceRatio: false`). `?scale=1.25` force un niveau
(et coupe l'adaptatif), `?rendu=webgl2` force WebGL2.

## [origin]

| Clé | Valeur | Rôle |
|---|---|---|
| `ORIGINE_FLOTTANTE.seuil` | 1000 | recentrage du rendu quand la cible s'éloigne de 1 km |

## [camera]

| Clé | Valeur |
|---|---|
| `CAMERA.minZ` | 0.5 |
| `CAMERA.maxZ` | 400000 |
| `CAMERA.distanceMax` | 150000 |
| `CAMERA.champ_deg` | 60 |
| `CAMERA.decalageJour_rad` | 0.6 |

Profondeur inversée (`useReverseDepthBuffer`) pour garder la précision de 0,5 m à 400 km.

## Registre des patchs

| Patch | Date | Changement | Raison |
|---|---|---|---|
| PATCH-001 | 2026-12-04 | `doNotSyncBoundingInfo` retiré des corps | Boîtes englobantes figées à la position de départ : le frustum culling cachait les corps qui avaient bougé (Bobine invisible). Vu au test de fumée. |
| PATCH-002 | 2026-12-04 | Repli WebGL2 **en cours de partie** après 3 pertes du périphérique WebGPU | En Chrome headless (WebGPU logiciel), le périphérique se perdait en boucle et le rendu s'arrêtait. Le repli n'existait qu'au démarrage. |
| PATCH-003 | 2026-12-04 | La caméra vise le **côté jour** du corps choisi | Les corps apparaissaient presque noirs (côté nuit). |
