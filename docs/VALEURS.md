# VALEURS — source de vérité des constantes

> Hiérarchie d'autorité : `EVOLUTIONS.md` > **`VALEURS.md`** > prompt > code.
> Le code importe ces valeurs depuis `src/config/valeurs.ts`. Le test
> `tests/config/valeurs.test.ts` vérifie que chaque ligne « clé → valeur » ci-dessous
> correspond au code : modifier l'un sans l'autre fait échouer la CI.
> Unités : mètres, secondes de jeu, m/s².

## [meta]

| Clé | Valeur |
|---|---|
| Version | 0.3.0 (EVO-06, sprint S0 : outillage) |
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
| @babylonjs/loaders | 9.38.1 | **S0** : chargeur glTF (enregistrement dynamique) |
| @babylonjs/ktx2decoder · babylonjs-ktx2decoder | 9.38.1 | **S0** : transcodeurs KTX2, copiés dans `public/decodeurs/` (aucun CDN) |
| @gltf-transform/core · extensions · functions | 4.5.1 | **S0** : optimisation et inspection des glb (outils) |
| meshoptimizer | 1.3.0 | **S0** : compression meshopt (outils) et décodeur servi au jeu |
| ktx2-encoder | 0.6.0 | **S0** : encodeur Basis en WebAssembly (outils) ; `toktx` exige glibc ≥ 2.34, absent d'actob |
| sharp | 0.35.6 | **S0** : décodage des images pour l'encodage KTX2 (outils) |

Aucune dépendance ajoutée en M2–M6 : collisions par formes SDF maison (EVO-05), interface en DOM
et DynamicTexture, audio en Web Audio. Havok reste réservé aux futurs objets libres (EVO-05 §7).
Outils système du sprint S0 : `git-lfs` 3.8.1 (assets versionnés en LFS).

## Lecture

- **Corps sur rails** (EVO-04 §3.4) : chaque corps suit une trajectoire analytique de t, réglée sur
  les rendez-vous de `universe.json` (tests « lore » à ±2 s dans `tests/monde/rails.test.ts`).
  `cercle` : orbite circulaire autour du parent ; `lune` : rayon en multiples du rayon du parent ;
  `kepler` : ellipse autour de l'étoile, périastre daté par le lore (Errante 600 s, Graine 1215 s) ;
  `navette`, `maille`, `gresil`, `cendre`, `bulle`, `balise`, `coorbital` : rails scénarisés.
- **Gravité** : étoile en 1/r² partout ; planètes et lunes en 1/r dans leur zone d'influence,
  pleine jusqu'à `SOI.pleinR` rayons, fondue jusqu'à `SOI.finR` ; une lune ne déborde jamais au-delà
  de 45 % de la distance à son parent. Les champs locaux (`CHAMPS`) sont datés par l'horloge.
- **GAME_SPEED_DEFAUT** est un index dans `GAME_SPEED_PRESETS` : 2 = « Normal » ×1 (EVO-04 Q-MOT-03).
- **Relief** (EVO-05) : une forme SDF par corps, source unique du rendu et des collisions.
  Les clés à majuscules internes (`tolerancePxPC`…) sont listées mais non vérifiées par le test.
- **Préréglages** (EVO-06 §6) : `haut` = GTX 960 de 2 Go (pcob), `moyen` = S25 Ultra. Les valeurs
  `bloom` et `ssao` valent 1 (actif) ou 0. Seuls `scaling` et `budgetMs` agissent en S0 ; les
  autres seront lus par le rendu à partir de S1.
- **Joueur** : un Vannier de 1,2 m (EVO-06 Q-ART-05), œil à 1,05 m, saut d'environ 1 m.

## [physics]

| Clé | Valeur |
|---|---|
| `PHYSIQUE.hz` | 60 |
| `PHYSIQUE.pasMaxParFrame` | 12 |

## [game_speed]

| Clé | Valeur |
|---|---|
| `GAME_SPEED_DEFAUT` | 2 |

## [bodies]

| Clé | Valeur |
|---|---|
| `MU_ETOILE` | 21000000 |
| `RAYON_PAR_TAILLE.geante` | 2000 |
| `RAYON_PAR_TAILLE.grande` | 600 |
| `RAYON_PAR_TAILLE.moyenne` | 400 |
| `RAYON_PAR_TAILLE.petite` | 120 |
| `RAYON_PAR_TAILLE.minuscule` | 45 |
| `G_SURFACE_PAR_TAILLE.geante` | 5.25 |
| `G_SURFACE_PAR_TAILLE.grande` | 12 |
| `G_SURFACE_PAR_TAILLE.moyenne` | 9 |
| `G_SURFACE_PAR_TAILLE.petite` | 4 |
| `G_SURFACE_PAR_TAILLE.minuscule` | 1.5 |
| `RAYON_SPECIFIQUE.cendre` | 180 |
| `RAYON_SPECIFIQUE.graine` | 60 |
| `RAYON_SPECIFIQUE.bille` | 130 | Lune d'école |
| `G_SPECIFIQUE.graine` | 6 |
| `G_SPECIFIQUE.bille` | 2.5 | Lune d'école |

## [rails]

| Clé | Valeur |
|---|---|
| `RAILS.veilleuse.type` | centre |
| `RAILS.cendre.type` | cendre |
| `RAILS.cendre.a0` | 4000 |
| `RAILS.cendre.phase_deg` | 20 |
| `RAILS.lisiere.type` | cercle |
| `RAILS.lisiere.a` | 7000 |
| `RAILS.lisiere.phase_deg` | 140 |
| `RAILS.escarbille.type` | lune |
| `RAILS.escarbille.aR` | 7 |
| `RAILS.escarbille.phase_deg` | 0 |
| `RAILS.escarbille.incl_deg` | 8 |
| `RAILS.osier.type` | cercle |
| `RAILS.osier.a` | 11000 |
| `RAILS.osier.phase_deg` | 250 |
| `RAILS.bobine.type` | lune |
| `RAILS.bobine.aR` | 6.5 |
| `RAILS.bobine.phase_deg` | 30 |
| `RAILS.pelote.type` | lune |
| `RAILS.pelote.aR` | 8.5 |
| `RAILS.pelote.phase_deg` | 200 |
| `RAILS.pelote.incl_deg` | -6 |
| `RAILS.fanal.type` | cercle_cine |
| `RAILS.fanal.r` | 900 |
| `RAILS.fanal.periode_s` | 120 |
| `RAILS.fanal.phase_deg` | 90 |
| `RAILS.fanal.incl_deg` | 20 |
| `RAILS.diapason.type` | cercle |
| `RAILS.diapason.a` | 14500 |
| `RAILS.diapason.phase_deg` | 10 |
| `RAILS.harmonique.type` | lune |
| `RAILS.harmonique.aR` | 7 |
| `RAILS.harmonique.phase_deg` | 120 |
| `RAILS.navette.type` | navette |
| `RAILS.navette.marge` | 1500 |
| `RAILS.soufflet.type` | cercle |
| `RAILS.soufflet.a` | 18500 |
| `RAILS.soufflet.phase_deg` | 75 |
| `RAILS.bulle.type` | bulle |
| `RAILS.bulle.altitudeR` | 1.3 |
| `RAILS.bulle.amplitudeR` | 0.12 |
| `RAILS.bulle.periode_s` | 400 |
| `RAILS.fuseau.type` | cercle |
| `RAILS.fuseau.a` | 22000 |
| `RAILS.fuseau.phase_deg` | 300 |
| `RAILS.devidoir.type` | cercle |
| `RAILS.devidoir.a` | 23300 |
| `RAILS.devidoir.phase_deg` | 160 |
| `RAILS.devidoir.incl_deg` | 2 |
| `RAILS.quenouille.type` | cercle |
| `RAILS.quenouille.a` | 23600 |
| `RAILS.quenouille.phase_deg` | 50 |
| `RAILS.quenouille.incl_deg` | -2 |
| `RAILS.rouet.type` | coorbital |
| `RAILS.rouet.de` | devidoir |
| `RAILS.rouet.ecart` | 1500 |
| `RAILS.reflux.type` | cercle |
| `RAILS.reflux.a` | 28000 |
| `RAILS.reflux.phase_deg` | 120 |
| `RAILS.remous.type` | lune |
| `RAILS.remous.aR` | 6 |
| `RAILS.remous.phase_deg` | 0 |
| `RAILS.ourlet.type` | cercle |
| `RAILS.ourlet.a` | 32500 |
| `RAILS.ourlet.phase_deg` | 330 |
| `RAILS.maille.type` | maille |
| `RAILS.maille.aR` | 7.2 |
| `RAILS.ganse.type` | lune |
| `RAILS.ganse.aR` | 9 |
| `RAILS.ganse.phase_deg` | 300 |
| `RAILS.ganse.incl_deg` | 16 |
| `RAILS.ganse.axe_deg` | 26.1 |
| `RAILS.frimas.type` | cercle |
| `RAILS.frimas.a` | 38000 |
| `RAILS.frimas.phase_deg` | 190 |
| `RAILS.gresil.type` | gresil |
| `RAILS.gresil.aR` | 8 |
| `RAILS.gresil.ecart_deg` | 60 |
| `RAILS.gresil.rampe_s` | 25 |
| `RAILS.balise.type` | balise |
| `RAILS.balise.r` | 42000 |
| `RAILS.balise.y` | 1500 |
| `RAILS.errante.type` | kepler |
| `RAILS.errante.e` | 0.86 |
| `RAILS.errante.omega_deg` | 40 |
| `RAILS.errante.incl_deg` | 10 |
| `RAILS.errante.altitudePeriastre` | 1000 |
| `RAILS.ombrelle.type` | fixe |
| `RAILS.ombrelle.r` | 3200 |
| `RAILS.ombrelle.angle_deg` | 120 |
| `RAILS.ombrelle.y` | 3200 |
| `RAILS.carene.type` | fixe |
| `RAILS.carene.r` | 45000 |
| `RAILS.carene.angle_deg` | 300 |
| `RAILS.carene.y` | -2000 |
| `RAILS.derive.type` | fixe |
| `RAILS.derive.r` | 1500 |
| `RAILS.derive.angle_deg` | 0 |
| `RAILS.derive.y` | 200 |
| `RAILS.graine.type` | kepler |
| `RAILS.graine.e` | 0.6 |
| `RAILS.graine.omega_deg` | 250 |
| `RAILS.graine.incl_deg` | 6 |
| `RAILS.bille.type` | cercle_cine | Apprentissage seulement |
| `RAILS.bille.r` | 1700 |
| `RAILS.bille.periode_s` | 40000 | Presque immobile |
| `RAILS.bille.phase_deg` | 0 |
| `RAILS.bille.incl_deg` | 0 |
| `ORIENTATION_DEG.osier` | -133 |
| `ORIENTATION_DEG.gresil` | 60 |
| `ROTATION_PROPRE_S.pelote` | 120 |
| `ROTATION_PROPRE_S.fuseau` | 30 | Culbute bout sur bout (EVO-12) |
| `ROTATION_PROPRE_S.rouet` | 60 |

## [lisiere]

EVO-07. Le manteau de givre suit l'heure solaire du lieu ; formule partagée entre le contact
(`src/monde/mondes/lisiere.ts`) et le shader (`src/rendu/materiaux/lisiere.ts`).

| Clé | Valeur | Remarque |
|---|---|---|
| `LISIERE.fonte_s` | 200 | fonte complète après le premier rayon |
| `LISIERE.gel_s` | 600 | retour du givre après le dernier |
| `LISIERE.braise_s` | 180 | le verre rougeoie après le coucher |
| `LISIERE.givre` | 0,8 à 8 m | 24 m dans la cuvette de la Cité |
| `LISIERE.semelles` | 0,8 | marche ralentie sur le verre brûlant du jour |
| `LISIERE.nu_m` | 13 | sol à nu autour des lieux tisserands |
| `LISIERE.cite.profondeur_m` | 26 | |

## [escarbille]

| Clé | Valeur | Remarque |
|---|---|---|
| `ESCARBILLE.colonne_m` | 30 | hauteur de la colonne de gaz qui pousse |
| `ESCARBILLE.annonce_s` | 15 | les bouches rougeoient avant le jet |
| Vitesse du jet | 20 m/s | 30 m/s dans la fiche : bond de 470 m, trop déporté |
| Plateau de l'Aiguille | 76 m | amarré par trois fils |

## [etoile]

| Clé | Valeur |
|---|---|
| `ETOILE.gonflement17h` | 0.08 |
| `ETOILE.gonflement20h` | 0.4 |
| `ETOILE.gonflementFinal` | 0.6 |
| `ETOILE.t17h` | 1020 |
| `ETOILE.t20h` | 1200 |

## [soi]

| Clé | Valeur |
|---|---|
| `SOI.pleinR` | 10 |
| `SOI.finR` | 15 |
| `SOI.structuresR` | 8 |
| `SOI.solR` | 1.1 |

## [champs]

| Clé | Valeur |
|---|---|
| `CHAMPS.harmoniqueChant` | 2 |
| `CHAMPS.harmoniqueRepos` | 0.5 |
| `CHAMPS.fanalRayonApesanteur` | 120 |
| `CHAMPS.bobineRayonFil` | 6 |
| `CHAMPS.osierBrise` | 2.5 |

## [vaisseau]

| Clé | Valeur |
|---|---|
| `VAISSEAU.pousseePrincipale` | 14 |
| `VAISSEAU.pousseeLaterale` | 7 |
| `VAISSEAU.pousseeBoost` | 2 |
| `VAISSEAU.vitesseRotation` | 1.4 |
| `VAISSEAU.amortissementRotation` | 3 |
| `VAISSEAU.carburant_s` | 600 |
| `VAISSEAU.rayonCoque` | 3 |
| `VAISSEAU.hauteurPatins` | 2.2 |
| `VAISSEAU.vitessePoseMax` | 3.5 |
| `VAISSEAU.penteMax_deg` | 20 |
| `VAISSEAU.vitesseImpactDegats` | 12 |
| `VAISSEAU.vitesseImpactMort` | 35 |
| `VAISSEAU.altitudeRecapture` | 6 |
| `VAISSEAU.vitesseMaxAssistance` | 18 |
| `VAISSEAU.vitesseMinAssistance` | 2 |
| `VAISSEAU.rayonSiege` | 1.5 |
| `VAISSEAU.ouverture_s` | 1.6 | Durée d'ouverture de la porte et de la passerelle |

## [nasse]

| Clé | Valeur |
|---|---|
| `NASSE_VUE.bascule_s` | 1.4 |
| `NASSE_VUE.recul_m` | 15 |
| `NASSE_VUE.hauteur_m` | 4.4 |
| `NASSE_VUE.plongee_rad` | 0.12 |
| `NASSE_VUE.retard_s` | 0.22 |
| `NASSE_VUE.pulsation` | 4 |
| `NASSE_VUE.gain_recul` | 1.4 |
| `NASSE_VUE.marge_sol_m` | 1.2 |
| `NASSE_VUE.redescente_ms` | 5 |
| `NASSE_VUE.raccord_s` | 0.7 |
| `NASSE_VUE.verriere_y_m` | 0.28 |
| `NASSE_VUE.verriere_z_m` | 3.25 |
| `NASSE_VUE.verriere_s` | 0.55 |
| `BORD.entree_m` | 0.3 |
| `BORD.sortie_m` | 0.15 |
| `BORD.pesanteur` | 9 |
| `BORD.marche` | 2.6 |
| `BORD.course` | 4 |
| `BORD.saut` | 2.2 |
| `BORD.rotation_max` | 0.15 |
| `BORD.fondu_s` | 0.8 |
| `BORD.lanterne` | 6 |
| `BORD.coupure_hz` | 420 |
| `BORD.dehors_volume` | 0.4 |
| `PERISCOPE.taille_px` | 256 |
| `PERISCOPE.cadence_hz` | 15 |
| `PERISCOPE.altitude_m` | 150 |
| `PERISCOPE.altitude_repli_m` | 180 |
| `PERISCOPE.deploiement_s` | 0.9 |
| `PERISCOPE.champ_deg` | 62 |
| `PERISCOPE.portee_m` | 700 |
| `MAQUETTE.cadence_hz` | 10 |
| `MAQUETTE.rayon_m` | 0.22 |
| `MAQUETTE.exposant` | 0.62 |
| `MAQUETTE.portee_m` | 47000 |
| `NASSE_LOIN.distance_m` | 46 |
| `NASSE_LOIN.retour_m` | 42 |
| `NASSE_LOIN.detail` | 0.32 |

## [joueur]

| Clé | Valeur |
|---|---|
| `JOUEUR.rayonCapsule` | 0.3 |
| `JOUEUR.hauteur` | 1.2 |
| `JOUEUR.marche` | 5 |
| `JOUEUR.course` | 8.5 |
| `JOUEUR.froude` | 0.7 |
| `JOUEUR.saut` | 4.5 |
| `JOUEUR.controleAir` | 0.2 |
| `JOUEUR.penteMarche_deg` | 35 |
| `JOUEUR.penteGlisse_deg` | 50 |
| `JOUEUR.marcheAuto` | 0.35 |
| `JOUEUR.collage` | 0.3 |
| `JOUEUR.jetpack` | 7 |
| `JOUEUR.jetpack_s` | 12 |
| `JOUEUR.o2_s` | 360 |
| `JOUEUR.atterrissageDegats` | 12 |
| `JOUEUR.atterrissageMort` | 20 |
| `JOUEUR.rotationVerticale_degs` | 90 |

## [atmospheres]

| Clé | Valeur |
|---|---|
| `ATMOSPHERES.osier.epaisseurR` | 0.35 |
| `ATMOSPHERES.osier.echelle` | 50 |
| `ATMOSPHERES.osier.trainee` | 0.35 |
| `ATMOSPHERES.osier.respirable` | true |
| `ATMOSPHERES.osier.couleur` | #9fc7e8 |
| `ATMOSPHERES.lisiere.epaisseurR` | 0.25 |
| `ATMOSPHERES.lisiere.echelle` | 40 |
| `ATMOSPHERES.lisiere.trainee` | 0.25 |
| `ATMOSPHERES.lisiere.respirable` | false |
| `ATMOSPHERES.lisiere.couleur` | #e8a27a |
| `ATMOSPHERES.diapason.epaisseurR` | 0.3 |
| `ATMOSPHERES.diapason.echelle` | 45 |
| `ATMOSPHERES.diapason.trainee` | 0.3 |
| `ATMOSPHERES.diapason.respirable` | false |
| `ATMOSPHERES.diapason.couleur` | #cdeefa |
| `ATMOSPHERES.soufflet.epaisseurR` | 0.5 |
| `ATMOSPHERES.soufflet.echelle` | 90 |
| `ATMOSPHERES.soufflet.trainee` | 0.4 |
| `ATMOSPHERES.soufflet.respirable` | false |
| `ATMOSPHERES.soufflet.couleur` | #e7b57a |
| `ATMOSPHERES.reflux.epaisseurR` | 0.25 |
| `ATMOSPHERES.reflux.echelle` | 40 |
| `ATMOSPHERES.reflux.trainee` | 0.25 |
| `ATMOSPHERES.reflux.respirable` | false |
| `ATMOSPHERES.reflux.couleur` | #b8bcc8 |
| `ATMOSPHERES.ourlet.epaisseurR` | 0.2 |
| `ATMOSPHERES.ourlet.echelle` | 35 |
| `ATMOSPHERES.ourlet.trainee` | 0.2 |
| `ATMOSPHERES.ourlet.respirable` | false |
| `ATMOSPHERES.ourlet.couleur` | #f2ead8 |
| `ATMOSPHERES.frimas.epaisseurR` | 0.45 |
| `ATMOSPHERES.frimas.echelle` | 80 |
| `ATMOSPHERES.frimas.trainee` | 0.5 |
| `ATMOSPHERES.frimas.respirable` | false |
| `ATMOSPHERES.frimas.couleur` | #35618f |
| `ATMOSPHERES.frimas.givrante` | true |

## [relief]

| Clé | Valeur |
|---|---|
| `RELIEF.tuilesEnVolMax` | 16 |
| `RELIEF.segmentsTuile` | 24 |
| `RELIEF.tolerancePxPC` | 2 |
| `RELIEF.tolerancePxMobile` | 4 |
| `RELIEF.resolutionPC` | 0.5 |
| `RELIEF.resolutionMobile` | 1 |
| `RELIEF.budgetMs` | 5 |
| `RELIEF.tuilesMaxPC` | 400 |
| `RELIEF.tuilesMaxMobile` | 200 |
| `RELIEF.horizonCreux_rad` | 0.4 |
| `RELIEF.cellulesVolume` | 56 |
| `BLOCS.tolerancePxPC` | 9 |
| `BLOCS.tolerancePxMobile` | 18 |
| `BLOCS.enVolMax` | 4 |
| `BLOCS.oubli_images` | 600 |

## [creusements]

Montagnes, canyons et grottes d'Osier (EVO-06 S5, `src/monde/forme/creusements.ts`).

| Clé | Valeur |
|---|---|
| `CREUSEMENTS.facteurSommet` | 0.53 |
| `CREUSEMENTS.facteurCavite` | 0.86 |
| `CREUSEMENTS.reliefRoche_m` | 0.4 |
| `CREUSEMENTS.frequenceRoche` | 0.33 |
| `CREUSEMENTS.frequenceParoi` | 0.09 |
| `CREUSEMENTS.talusMax_m` | 6 |
| `CREUSEMENTS.raccord_m` | 1 |
| `CREUSEMENTS.limiteHerbe_m` | 30 |
| `CREUSEMENTS.degagement_m` | 1.5 |
| `CREUSEMENTS.cellule_m` | 0.6 |
| `CREUSEMENTS.debord_m` | 1.3 |
| `CREUSEMENTS.decoupe_m` | 0.35 |
| `CREUSEMENTS.decoupeEspacement_m` | 2 |
| `CREUSEMENTS.jourPortee_m` | 8 |
| `CREUSEMENTS.jourMin` | 0.14 |
| `CREUSEMENTS.visible_m` | 700 |

## [nacelle]

| Clé | Valeur |
|---|---|
| `NACELLE.portee_m` | 2.5 |
| `NACELLE.trajet_s` | 9 |
| `NACELLE.seuil_s` | 0.8 |

## [supports]

Objets physiques qui portent les secrets (EVO-06 S5, `src/monde/supports.ts`).

| Clé | Valeur |
|---|---|
| `SUPPORTS.portee_m` | 3 |
| `SUPPORTS.porteeStructure_m` | 8 |
| `SUPPORTS.hauteurFresque_m` | 1.15 |
| `SUPPORTS.paroiMax_m` | 14 |
| `SUPPORTS.couleurSigne` | #ffc268 |
| `SUPPORTS.couleurLu` | #7fa3b5 |

## [lieux]

| Clé | Valeur |
|---|---|
| `LIEUX.rayonDecouverte` | 14 |
| `LIEUX.altitudeObservationEtoile` | 1500 |
| `LIEUX.angleObservationEtoile_deg` | 18 |

## [perf]

| Clé | Valeur |
|---|---|
| `PERF.scalingMax` | 2 |
| `PERF.degradationApres_s` | 3 |
| `PERF.remonteeApres_s` | 10 |
| `PERF.remonteeRatio` | 0.75 |
| `PERF.pasRemontee` | 0.25 |
| `PERF.lissage` | 0.1 |
| `PERF.frameIgnoreeMs` | 250 |

## [prereglages]

| Clé | Valeur |
|---|---|
| `PREREGLAGES.bas.scaling` | 2 |
| `PREREGLAGES.bas.budgetMs` | 33.33333333 |
| `PREREGLAGES.bas.cascades` | 0 |
| `PREREGLAGES.bas.tailleOmbre` | 1024 |
| `PREREGLAGES.bas.vegetation` | 0.25 |
| `PREREGLAGES.bas.squelettesMax` | 4 |
| `PREREGLAGES.bas.distancePnjComplet` | 10 |
| `PREREGLAGES.bas.bloom` | 0 |
| `PREREGLAGES.bas.ssao` | 0 |
| `PREREGLAGES.moyen.scaling` | 1.5 |
| `PREREGLAGES.moyen.budgetMs` | 22.22222222 |
| `PREREGLAGES.moyen.cascades` | 2 |
| `PREREGLAGES.moyen.tailleOmbre` | 1024 |
| `PREREGLAGES.moyen.vegetation` | 0.5 |
| `PREREGLAGES.moyen.squelettesMax` | 8 |
| `PREREGLAGES.moyen.distancePnjComplet` | 15 |
| `PREREGLAGES.moyen.bloom` | 1 |
| `PREREGLAGES.moyen.ssao` | 0 |
| `PREREGLAGES.haut.scaling` | 1 |
| `PREREGLAGES.haut.budgetMs` | 16.66666667 |
| `PREREGLAGES.haut.cascades` | 3 |
| `PREREGLAGES.haut.tailleOmbre` | 2048 |
| `PREREGLAGES.haut.vegetation` | 0.8 |
| `PREREGLAGES.haut.squelettesMax` | 12 |
| `PREREGLAGES.haut.distancePnjComplet` | 25 |
| `PREREGLAGES.haut.bloom` | 1 |
| `PREREGLAGES.haut.ssao` | 0 |
| `PREREGLAGES.ultra.scaling` | 1 |
| `PREREGLAGES.ultra.budgetMs` | 16.66666667 |
| `PREREGLAGES.ultra.cascades` | 3 |
| `PREREGLAGES.ultra.tailleOmbre` | 2048 |
| `PREREGLAGES.ultra.vegetation` | 1 |
| `PREREGLAGES.ultra.squelettesMax` | 16 |
| `PREREGLAGES.ultra.distancePnjComplet` | 30 |
| `PREREGLAGES.ultra.bloom` | 1 |
| `PREREGLAGES.ultra.ssao` | 1 |

## [rendu]

| Clé | Valeur |
|---|---|
| `RENDU.ombreDistance` | 220 |
| `RENDU.ombreLambda` | 0.85 |
| `RENDU.ombreBiais` | 0.0008 |
| `RENDU.ombreBiaisNormal` | 0.02 |
| `RENDU.ombreCascadesRelief` | 1 |
| `RENDU.ombreAngleMin` | 0.012 |
| `RENDU.ombreAnglePnj` | 0.03 | le même, pour un habitant (ombre jusqu'à 35 m environ) |
| `RENDU.exposition` | 1.05 |
| `RENDU.contraste` | 1.12 |
| `RENDU.vignette` | 1.4 |
| `RENDU.bloomSeuil` | 0.82 |
| `RENDU.bloomPoids` | 0.32 |
| `RENDU.ssaoDistance` | 120 |

## [ciel]

| Clé | Valeur |
|---|---|
| `CIEL.rayonDome` | 3000 |
| `CIEL.intensite` | 1.4 |
| `CIEL.demiAngleMin` | 0.012 |
| `CIEL.ambiantNuit` | 0.1 |
| `CIEL.ambiantGrotte` | 0.4 |
| `CIEL.ambiantJour` | 0.55 |
| `CIEL.veilleuseDebut` | #fff0d8 |
| `CIEL.veilleuseFin` | #ff8a50 |

## [sol]

| Clé | Valeur |
|---|---|
| `SOL.echelle_m` | 2.5 |
| `SOL.plage_m` | 7 | plages où le carreau garde le même sens |
| `SOL.poses` | 8 | poses différentes du carreau |
| `SOL.distanceFondu_m` | 260 |
| `SOL.intensite` | 0.65 |

## [vegetation]

| Clé | Valeur |
|---|---|
| `VEGETATION.cellule_m` | 8 |
| `VEGETATION.parCellule` | 45 |
| `VEGETATION.rayonVue_m` | 70 |
| `VEGETATION.penteMin` | 0.82 |
| `VEGETATION.partFougeres` | 0.12 |
| `VEGETATION.altitudeRoseaux` | -1 |
| `VEGETATION.budgetMs` | 2.5 |
| `VEGETATION.vent` | 0.12 |

## [mecanismes]

| Clé | Valeur | Rôle |
| --- | --- | --- |
| `MECANISMES.recul_m` | 2.2 | Recul minimal au lieu, en plus du rayon |
| `MECANISMES.portee_m` | 8.5 | Distance maximale au lieu |
| `MECANISMES.chute_m` | 3 | Hauteur d'où l'on cherche le sol |
| `MECANISMES.denivele_m` | 0.35 | Dénivelé toléré sous le socle |
| `MECANISMES.vue_m` | 140 | Distance de chargement et d'animation |
| `MECANISMES.solide` | 0.75 | Part du rayon qui arrête le joueur |

## [monuments]

| Clé | Valeur | Rôle |
| --- | --- | --- |
| `MONUMENTS.recul_m` | 30 | Du lieu au bord du monument, au plus près |
| `MONUMENTS.loin_m` | 95 | Au plus loin |
| `MONUMENTS.voisin_m` | 24 | Vide gardé jusqu'aux autres lieux |
| `MONUMENTS.main_m` | 2.6 | Allonge pour saisir une commande |
| `MONUMENTS.vue_m` | 1500 | Distance de vue |
| `MONUMENTS.anime_m` | 500 | Distance d'animation |
| `MONUMENTS.poidsMin` | 0.06 | Poids gardé dans le sas, manivelles à fond |

## [ecole]

| Clé | Valeur | Rôle |
| --- | --- | --- |
| `ECOLE.debut_s` | 30 | Heure à laquelle le ciel d'école revient |
| `ECOLE.fin_s` | 1080 | Fin de la journée d'école |
| `ECOLE.arret_s` | 1 | Arrêt à tenir pour savoir stabiliser |
| `ECOLE.espace_m` | 350 | Hauteur où Osier devient rond |
| `ECOLE.visee_rad` | 0.12 | Écart toléré vers la Bille |
| `ECOLE.visee_s` | 1.5 | Temps de visée |
| `ECOLE.souffle_s` | 1.6 | Silence entre deux leçons |

## [decor]

| Clé | Valeur |
|---|---|
| `DECOR.variantes` | 2 |
| `DECOR.cellule_m` | 20 |
| `DECOR.parCellule` | 10 |
| `DECOR.parVolume` | 160 |
| `DECOR.rayonVue_m` | 150 |
| `DECOR.lod_m` | 45 |
| `DECOR.lodTriangles` | 70 |
| `DECOR.porteePetits` | 0.5 |
| `DECOR.petit_m` | 1 |
| `DECOR.penteMin` | 0.85 |
| `DECOR.enterre` | 0.3 |
| `DECOR.lieu_m` | 9 |
| `DECOR.claie_m` | 20 |
| `DECOR.budgetMs` | 2 |

## [etalonnage]

| Clé | Valeur |
|---|---|
| `ETALONNAGE.espace.saturation` | 0 |
| `ETALONNAGE.espace.teinte` | 30 |
| `ETALONNAGE.espace.densite` | 0 |
| `ETALONNAGE.espace.exposition` | 1 |
| `ETALONNAGE.osier.saturation` | 12 |
| `ETALONNAGE.osier.teinte` | 45 |
| `ETALONNAGE.osier.densite` | 8 |
| `ETALONNAGE.osier.exposition` | 1 |
| `ETALONNAGE.lisiere.saturation` | 6 |
| `ETALONNAGE.lisiere.teinte` | 25 |
| `ETALONNAGE.lisiere.densite` | 18 |
| `ETALONNAGE.lisiere.exposition` | 0.95 |
| `ETALONNAGE.diapason.saturation` | -6 |
| `ETALONNAGE.diapason.teinte` | 200 |
| `ETALONNAGE.diapason.densite` | 10 |
| `ETALONNAGE.diapason.exposition` | 1.05 |
| `ETALONNAGE.soufflet.saturation` | 8 |
| `ETALONNAGE.soufflet.teinte` | 35 |
| `ETALONNAGE.soufflet.densite` | 20 |
| `ETALONNAGE.soufflet.exposition` | 0.95 |
| `ETALONNAGE.reflux.saturation` | -10 |
| `ETALONNAGE.reflux.teinte` | 210 |
| `ETALONNAGE.reflux.densite` | 6 |
| `ETALONNAGE.reflux.exposition` | 1 |
| `ETALONNAGE.ourlet.saturation` | -4 |
| `ETALONNAGE.ourlet.teinte` | 40 |
| `ETALONNAGE.ourlet.densite` | 4 |
| `ETALONNAGE.ourlet.exposition` | 1.05 |
| `ETALONNAGE.frimas.saturation` | 4 |
| `ETALONNAGE.frimas.teinte` | 210 |
| `ETALONNAGE.frimas.densite` | 14 |
| `ETALONNAGE.frimas.exposition` | 1.1 |

## [assets]

| Clé | Valeur |
|---|---|
| `ASSETS.triangles.prop` | 1500 |
| `ASSETS.triangles.maison` | 8000 |
| `ASSETS.triangles.batiment` | 25000 |
| `ASSETS.triangles.personnage` | 12000 |
| `ASSETS.triangles.arbre` | 30000 |
| `ASSETS.triangles.decor` | 4000 |
| `ASSETS.texturePx.prop` | 1024 |
| `ASSETS.texturePx.maison` | 1024 |
| `ASSETS.texturePx.batiment` | 2048 |
| `ASSETS.texturePx.personnage` | 1024 |
| `ASSETS.texturePx.arbre` | 2048 |
| `ASSETS.texturePx.decor` | 1024 |
| `ASSETS.texturePx.texture` | 2048 |
| `ASSETS.materiauxMax` | 2 |
| `ASSETS.totalMo` | 300 |

## [banc]

| Clé | Valeur |
|---|---|
| `BANC.echauffement_s` | 4 |
| `BANC.segment_s` | 20 |
| `BANC.tourHorizon_s` | 20 |

Mesures du banc Claie sur pcob (GTX 960, WebGPU, Haut, 1920×1080 ; cible tenue si i/s ≥ 57 et
p95 ≤ 20,8 ms) :

- S2 (2026-12-11) : 59,4 / 59,9 i/s, 114 à 134 draw calls ;
- S3 (2026-12-11) : 57,2 / 59,7 i/s, p95 20,3 / 19,6 ms, 135 à 156 draw calls (trois passages
  sur trois au-dessus de la cible, marge de 0,2 à 0,4 i/s) ; `docs/bancs/2026-12-11_pcob_claie_haut_s3.json`.

## [village]

Claie, la structure (EVO-06 S2) : combe, gradins, prefabs, collisions, marchabilité, eau.

| Clé | Valeur | Rôle |
|---|---|---|
| `VILLAGE.rayonCombe_m` | 110 | rayon de la combe jusqu'à la crête (diamètre ≈ 220 m) |
| `VILLAGE.profondeur_m` | 35 | profondeur du fond sous la crête (la courbure d'Osier en reprend ~15 m) |
| `VILLAGE.rayonFond_m` | 22 | rayon du fond plat (Hamac, Place, Grand Saule) |
| `VILLAGE.raccord_m` | 30 | raccord crête → relief brut |
| `VILLAGE.palierTerrasse_m` | 3.5 | hauteur d'un palier de terrasse |
| `VILLAGE.partTerrasse` | 0.15 | part des terrasses dans le versant |
| `VILLAGE.grainConserve` | 0.03 | part du relief brut gardée dans la combe |
| `VILLAGE.rehausseCrete_m` | 4 | crête au-dessus du relief au centre |
| `VILLAGE.creteRampe_m` | 1 | bosse de la crête sous la Rampe |
| `VILLAGE.creteRampeLargeur_deg` | 16 | demi-largeur angulaire de la bosse |
| `VILLAGE.creteRampeRadial_m` | 20 | demi-largeur radiale de la bosse |
| `VILLAGE.litDemiLargeur_m` | 4 | demi-largeur du lit de la rivière |
| `VILLAGE.litProfondeur_m` | 1.1 | profondeur du lit au milieu |
| `VILLAGE.pente_berge` | 0.5 | pente des berges |
| `VILLAGE.eauSousSol_m` | 0.15 | l'eau affleure sous le sol le plus bas depuis la source |
| `VILLAGE.penteEau` | 0.35 | pente la plus forte de la rivière : au-delà, l'aval entaille les berges |
| `VILLAGE.facteurSdfOsier` | 0.85 | facteur de Lipschitz de l'écorce d'Osier (pente ≤ 0,62) |
| `VILLAGE.celluleComposite_m` | 8 | cellule de la grille de hachage des collisions |
| `VILLAGE.margeComposite_m` | 8 | borne du champ composite hors des primitives (> rayon de coque) |
| `VILLAGE.enfouissementMax_m` | 0.9 | enfouissement maximal d'un pied |
| `VILLAGE.flottementMax_m` | 0.05 | flottement toléré d'un pied |
| `VILLAGE.interpenetrationMax_m` | 0.02 | interpénétration tolérée entre prefabs non liés |
| `VILLAGE.toleranceVisuel_m` | 0.05 | coïncidence collision / visuel (planchers) |
| `VILLAGE.aireVaisseau_m` | 7 | aire libre autour du vaisseau au réveil |
| `VILLAGE.grilleMarche_m` | 0.5 | pas de la grille de marchabilité |
| `VILLAGE.degagement_m` | 0.6 | hauteur de sondage du dégagement |
| `VILLAGE.lod1_m` | 40 | bascule LOD0 → LOD1 (distance d'un secteur) |
| `VILLAGE.lod2_m` | 100 | bascule LOD1 → LOD2 |
| `VILLAGE.majLod_images` | 12 | rafraîchissement des niveaux (images) |
| `VILLAGE.fusion_ms` | 30 | temps par image pour fusionner le décor à l'arrivée |
| `VILLAGE.visibleJusqua_m` | 3000 | au-delà, le village n'est plus tenu à jour |
| `VILLAGE.budgetDrawCalls` | 120 | budget de draw calls du village (hors ombres) |
| `VILLAGE.eauVitesse_ms` | 0.35 | vitesse du courant |
| `VILLAGE.galets.gros_m` | 0.36 | demi-axe du plus gros galet de la rivière |
| `VILLAGE.galets.bord_m` | 4.6 | demi-largeur du lit de gravier |
| `VILLAGE.galets.pres_m` | 16 | galets : forme complète et ombre jusque-là |
| `VILLAGE.galets.angleMin` | 0.004 | plus petit que cette part de sa distance, un galet n'est pas dessiné |
| `VILLAGE.galets.pas_m` | 1.5 | déplacement de l'œil qui refait le tri des galets |

Claie, la vie (EVO-06 S3) : props, lanternes, faune légère, brises porteuses, ambiances sonores.

| Clé | Valeur | Rôle |
|---|---|---|
| `VILLAGE.propPetit_m` | 1 | emprise sous laquelle un prop disparaît au-delà du LOD1 |
| `VILLAGE.secteursProps` | 4 | secteurs de fusion des props (en plus du fond) |
| `VILLAGE.propsLod1_m` | 22 | bascule LOD0 → LOD1 des props |
| `VILLAGE.propsLod2_m` | 55 | bascule LOD1 → LOD2 des props (petits props masqués) |
| `VILLAGE.propsVisibles_m` | 110 | au-delà, les props ne sont plus affichés |
| `VILLAGE.lanternes.bas` | 0 | lumières de lanternes en préréglage Bas |
| `VILLAGE.lanternes.moyen` | 6 | … en Moyen (S25 Ultra) |
| `VILLAGE.lanternes.haut` | 16 | … en Haut (GTX 960) : les 16 plus proches |
| `VILLAGE.lanternes.ultra` | 16 | … en Ultra |
| `VILLAGE.lanternePortee_m` | 9 | portée d'une lanterne |
| `VILLAGE.lanterneIntensite` | 1.4 | intensité d'une lanterne la nuit |
| `VILLAGE.lanternesMaj_images` | 15 | réaffectation des lumières (images) |
| `VILLAGE.lanternesParMaillage` | 5 | lanternes au plus par maillage (limite des blocs d'uniformes) |
| `VILLAGE.faune.oiseaux` | 10 | oiseaux-navettes (vol en huit) |
| `VILLAGE.faune.insectes` | 60 | insectes-lanternes |
| `VILLAGE.faune.papillons` | 36 | papillons de pollen (le jour) |
| `VILLAGE.faune.poissons` | 18 | poissons-rubans |
| `VILLAGE.faune.rongeurs` | 8 | rongeurs-pelotes |
| `VILLAGE.faune.escargots` | 12 | escargots de résine |
| `VILLAGE.fauneVisible_m` | 90 | au-delà, la faune n'est plus animée |
| `VILLAGE.brises.particules` | 260 | particules par colonne de brise |
| `VILLAGE.brises.hauteur_m` | 18 | hauteur d'une colonne |
| `VILLAGE.brises.vitesse_ms` | 1.6 | vitesse de montée du pollen |
| `VILLAGE.ambianceVolume` | 0.5 | volume général des ambiances |
| `VILLAGE.ambiancePortee_m` | 35 | portée d'une source d'ambiance |

## [diegese]

Informations portées par des objets (bracelet, carnet, ruban, verrière, étiquettes).

| Clé | Valeur | Rôle |
|---|---|---|
| `DIEGESE.o2Bas_s` | 60 | oxygène restant (s) où l'alerte commence |
| `DIEGESE.o2Critique_s` | 20 | oxygène restant (s) où elle presse |
| `DIEGESE.essenceBasse` | 0.1 | part du plein sous laquelle le voyant s'allume |
| `DIEGESE.perlesJauge` | 12 | perles de chaque jauge du bracelet |
| `DIEGESE.reperesMax` | 14 | repères au plus sur la couronne |
| `DIEGESE.porteeReperes_m` | 600 | portée des repères de la couronne |
| `DIEGESE.viseeBoussole_deg` | 12 | écart au cap sous lequel un repère est nommé |
| `DIEGESE.lueurTextes` | 0.62 | part de lumière propre des textes |
| `DIEGESE.geste_s` | 0.35 | durée du geste (bras, carnet, carte) |
| `DIEGESE.coupOeil_s` | 3.5 | bracelet levé pour un message |
| `DIEGESE.apercu_s` | 7 | carnet qui dépasse de la sacoche |
| `DIEGESE.encre_s` | 2.2 | durée d'écriture d'une note |
| `DIEGESE.rubanPolice_px` | 46 | corps du texte du ruban (px sur 1024) |
| `DIEGESE.rubanLargeur` | 0.94 | largeur du ruban (m par m de distance) |
| `DIEGESE.inviteLargeur` | 0.46 | largeur de l'invite (m par m de distance) |
| `DIEGESE.lecture_cps` | 17 | vitesse de lecture (caractères par s) |
| `DIEGESE.verriereRetrait_m` | 0.2 | retrait des traits sous la vitre |
| `DIEGESE.viseur_rad` | 0.024 | rayon apparent des traits |
| `DIEGESE.plaque_rad` | 0.42 | largeur apparente de la plaque de cible |

### Brume (`BRUME`)

| Clé | Valeur | Rôle |
| --- | --- | --- |
| `BRUME.portee_R` | 0.6 | distance où 63 % du relief est voilé, en rayons |
| `BRUME.fin_R` | 3 | au-delà, plus de voile (lunes, planètes) |
| `BRUME.nuit` | 0.35 | part gardée la nuit |

### Corps du joueur (`CORPS`)

| Clé | Valeur | Rôle |
| --- | --- | --- |
| `CORPS.pas_m` | 0.45 | longueur d'un pas à l'arrêt |
| `CORPS.pasVitesse_s` | 0.2 | allongement par m/s |
| `CORPS.pasGravite_ms2` | 8 | gravité où le pas garde sa longueur |
| `CORPS.hauteur_m` | 0.034 | haut-bas de l'œil à pleine course |
| `CORPS.cote_m` | 0.018 | balancement de côté |
| `CORPS.roulis_deg` | 0.45 | roulis de la foulée |
| `CORPS.jambes_rads` | 13 | ressort des jambes |
| `CORPS.jambesAmorti` | 0.62 | amorti des jambes |
| `CORPS.reception` | 0.42 | part de la chute encaissée |
| `CORPS.detente_ms` | 0.9 | détente du saut |
| `CORPS.flexionMax_m` | 0.26 | flexion la plus basse |
| `CORPS.jet_deg` | 2.6 | inclinaison sous le jetpack |
| `CORPS.jet_m` | 0.0022 | tremblement du jetpack |
| `CORPS.geste_s` | 0.24 | aller ou retour de la main droite |
| `CORPS.tenue_s` | 0.4 | tenue minimale du geste |
| `CORPS.allonge_m` | 0.5 | allonge depuis l'œil |

## [origin]

| Clé | Valeur |
|---|---|
| `ORIGINE_FLOTTANTE.seuil` | 1000 |

## [camera]

| Clé | Valeur |
|---|---|
| `CAMERA.minZ` | 0.1 |
| `CAMERA.maxZ` | 400000 |
| `CAMERA.champ_deg` | 70 |
| `CAMERA.sensibiliteSouris` | 0.0022 |

## [input-joystick]

| Clé | Valeur |
|---|---|
| `ENTREES.zoneMorte` | 0.08 |
| `ENTREES.zoneMorteTorsion` | 0.15 |
| `ENTREES.zoneMorteExtremite` | 0.02 |
| `ENTREES.expo` | 0.35 |
| `ENTREES.cranSlider` | 0.05 |
| `ENTREES.appuiLong_ms` | 400 |
| `ENTREES.doubleAppui_ms` | 300 |
| `ENTREES.regardJoystick_rads` | 2.2 |
| `ENTREES.modes.videDebut_ms2` | 0.8 |
| `ENTREES.modes.videFin_ms2` | 1.2 |
| `ENTREES.modes.saut_s` | 1 |


## [habitants]

| Clé | Valeur |
|---|---|
| `PNJ.marche_ms` | 1 |
| `PNJ.course_ms` | 1.9 |
| `PNJ.clipMarche_ms` | 0.75 |
| `PNJ.clipCourse_ms` | 1.8 |
| `PNJ.retour_s` | 1140 |
| `PNJ.ecartPlaces_m` | 0.62 |
| `PNJ.placesMax` | 80 |
| `PNJ.fonduPlace_m` | 4 |
| `PNJ.parler_m` | 2.6 |
| `PNJ.finParler_m` | 5 |
| `PNJ.replique_s` | 7 |
| `PNJ.regard_m` | 7 |
| `PNJ.regardMax_rad` | 1.1 |
| `PNJ.rattrapage` | 0.4 |
| `PNJ.fouleVisible_m` | 260 |
| `PNJ.clipIps` | 60 |
| `PNJ.hysteresis_m` | 3 |
| `PNJ.appointNuit` | 0.05 |
| `PNJ.appointJour` | 0.3 |

## [recits]

| Clé | Valeur | Rôle |
|---|---|---|
| `RECITS.apresMidi_s` | 600 | les habitants changent de propos |
| `RECITS.rouge_s` | 1140 | le ciel rougit, les villageois rentrent |
| `RECITS.descriptionMin` | 20 | mots |
| `RECITS.descriptionMax` | 45 | mots |
| `RECITS.fragmentMin` | 25 | mots |
| `RECITS.fragmentMax` | 70 | mots |
| `RECITS.descriptionCar` | 300 | caractères, page gauche du carnet |
| `RECITS.fragmentCar` | 460 | caractères, page droite |
| `RECITS.titreCar` | 44 | caractères, une ligne |
| `RECITS.repliqueCar` | 170 | caractères, ruban de parole |
| `RECITS.finCar` | 420 | caractères, une page de fin |

## [voix]

| Clé | Valeur |
|---|---|
| `VOIX.debit_kbits` | 16 |
| `VOIX.plafond_mo` | 60 |
| `VOIX.marge_s` | 0.8 |

## [musique]

| Clé | Valeur |
|---|---|
| `MUSIQUE.niveau` | 0.9 |
| `MUSIQUE.parole` | 0.4 |
| `MUSIQUE.chant` | 0.2 |
| `MUSIQUE.bourdon` | 0.35 |
| `MUSIQUE.fondu_s` | 4 |
| `MUSIQUE.avance_s` | 0.6 |
| `MUSIQUE.espaceR` | 0.6 |
| `MUSIQUE.solR` | 0.4 |
| `MUSIQUE.village_m` | 90 |
| `MUSIQUE.villageFondu_m` | 150 |
| `MUSIQUE.repos_s` | 95 |
| `MUSIQUE.silenceFin_s` | 10 |
| `MUSIQUE.harpes_m` | 160 |
| `MUSIQUE.presHarpes` | 0.25 |

## Pilotage assisté (`PILOTAGE`)

Calcul et réglage : `docs/PILOTAGE.md`.

| Clé | Valeur |
|---|---|
| `PILOTAGE.actif` | true |
| `PILOTAGE.verrou.cone_rad` | 0.175 |
| `PILOTAGE.verrou.prime` | 0.15 |
| `PILOTAGE.verrou.primeTaille` | 0.15 |
| `PILOTAGE.verrou.primeProche` | 0.1 |
| `PILOTAGE.verrou.periode_s` | 0.1 |
| `PILOTAGE.arret.astre_m` | 90 |
| `PILOTAGE.arret.structure_m` | 60 |
| `PILOTAGE.arret.etoileR` | 2.2 |
| `PILOTAGE.arret.tournantMax_ms2` | 4 |
| `PILOTAGE.marge` | 0.5 |
| `PILOTAGE.gainArret` | 0.35 |
| `PILOTAGE.gainVitesse` | 1.2 |
| `PILOTAGE.vitesseMax_ms` | 220 |
| `PILOTAGE.recul_ms` | 12 |
| `PILOTAGE.phaseMin_s` | 1.5 |
| `PILOTAGE.alignement.sortie_rad` | 0.14 |
| `PILOTAGE.alignement.retour_rad` | 0.5 |
| `PILOTAGE.derive.entree_ms` | 18 |
| `PILOTAGE.derive.sortie_ms` | 5 |
| `PILOTAGE.tenue.entree_m` | 4 |
| `PILOTAGE.tenue.entree_ms` | 0.8 |
| `PILOTAGE.tenue.sortie_m` | 15 |
| `PILOTAGE.urgence.entree` | 0.85 |
| `PILOTAGE.urgence.sortie` | 0.5 |
| `PILOTAGE.degagement.altitude_m` | 70 |
| `PILOTAGE.degagement.vitesse_ms` | 14 |
| `PILOTAGE.reprise.poussee` | 0.15 |
| `PILOTAGE.reprise.rotation` | 0.35 |
| `PILOTAGE.evitement.actif` | true |
| `PILOTAGE.evitement.margeR` | 1.15 |
| `PILOTAGE.evitement.etoileR` | 1.08 |
| `PILOTAGE.evitement.marge_m` | 60 |
| `PILOTAGE.evitement.hysteresis` | 1.08 |
| `PILOTAGE.evitement.large` | 1.05 |
| `PILOTAGE.evitement.freinage_ms2` | 5 |
| `PILOTAGE.evitement.prevision_s` | 60 |
| `PILOTAGE.evitement.portee_m` | 6000 |
| `PILOTAGE.evitement.periode_s` | 0.2 |
| `PILOTAGE.evitement.dureeMin_s` | 4 |
| `PILOTAGE.barriere.freinage_ms2` | 4 |
| `PILOTAGE.barriere.marge_m` | 15 |
| `PILOTAGE.perturbation.borne_ms2` | 8 |
| `PILOTAGE.perturbation.constante_s` | 0.8 |
| `PILOTAGE.accelerationCibleMax_ms2` | 12 |
| `PILOTAGE.adaptateur.gainCap` | 1.6 |
| `PILOTAGE.adaptateur.avanceCap` | 0.8 |
| `PILOTAGE.adaptateur.roulisDebut_ms2` | 1 |
| `PILOTAGE.adaptateur.roulisPlein_ms2` | 3 |
| `PILOTAGE.adaptateur.seuilHaut` | 0.02 |
| `PILOTAGE.adaptateur.seuilBas` | 0.008 |
| `PILOTAGE.adaptateur.montee_s` | 0.25 |

### [facettes] et [diapason] — EVO-08

Le Chant, la croûte à deux faces, la cavité. Figures et seuils : `docs/mondes/diapason.md`.

| Clé | Valeur |
|---|---|
| `FACETTES.creux` | 0.3 |
| `FACETTES.facteur` | 0.45 |
| `FACETTES.ras_m` | 3 |
| `DIAPASON.basDepuis_s` | 1080 |
| `DIAPASON.graveDepuis_s` | 1260 |
| `DIAPASON.glisse_s` | 20 |
| `DIAPASON.frisson_s` | 8 |
| `DIAPASON.assouplit_s` | 0.3 |
| `DIAPASON.croute_m` | 14 |
| `DIAPASON.bosses_m` | 9 |
| `DIAPASON.traversee_s` | 5 |
| `DIAPASON.prise_m` | 0.3 |
| `DIAPASON.graviteInterne` | 4 |
| `DIAPASON.coeur_m` | 20 |
| `DIAPASON.graviteCoeur` | 3 |
| `DIAPASON.racine_m` | 1 |
| `DIAPASON.souleve_m` | 0.3 |
| `DIAPASON.ouvrages.fourches` | 12 |
| `DIAPASON.ouvrages.salle_m` | 31 |
| `DIAPASON.gouffre.large_m` | 48 |
| `DIAPASON.gouffre.profond_m` | 28 |
| `DIAPASON.breche.large_m` | 3 |
| `DIAPASON.breche.long_m` | 10 |
| `DIAPASON.breche.levre_m` | 4 |
| `DIAPASON.breche.margelle_m` | 12 |
| `DIAPASON.breche.plat_m` | 16 |
| `DIAPASON.breche.fondu_m` | 24 |
| `DIAPASON.breche.vue_m` | 60 |
| `DIAPASON.prisonnier.pas_m` | 6 |
| `DIAPASON.prisonnier.pan_m` | 3.2 |
| `DIAPASON.prisonnier.fond_m` | 3 |
| `DIAPASON.objets.essais` | 9000 |
| `DIAPASON.objets.dur` | 0.86 |
| `DIAPASON.objets.ras` | 0.12 |
| `DIAPASON.objets.penteMin` | 0.9 |
| `DIAPASON.objets.case_m` | 6 |
| `DIAPASON.objets.marge_m` | 2 |
| `DIAPASON.cavite.cannelures` | 16 |
| `DIAPASON.cavite.cannelure_m` | 1 |
| `DIAPASON.cavite.facteurCoeur` | 0.9 |
| `DIAPASON.cavite.perle_m` | 3.4 |
| `DIAPASON.cavite.oculus_m` | 7 |
| `DIAPASON.cavite.oculusHaut_m` | 7.5 |
| `DIAPASON.cavite.gradins` | 5 |
| `DIAPASON.cavite.gradin_m` | 2.8 |
| `DIAPASON.cavite.scene_m` | 5 |
| `DIAPASON.cavite.penteGradins` | 0.3 |
| `DIAPASON.cavite.fondBreche_m` | -20 |
| `DIAPASON.cavite.piedRacine_m` | 3 |
| `DIAPASON.cavite.brume` | 0.0013 |
| `DIAPASON.lieux.prismes` | 70 |
| `DIAPASON.lieux.repos` | 0.55 |
| `DIAPASON.lieux.cadres` | 7 |
| `DIAPASON.lieux.cenotaphe_m` | 7 |

### [harmonique] — EVO-08

Poussière, Écho inversé, Diapason géant, Grotte du silence.

| Clé | Valeur |
|---|---|
| `HARMONIQUE.poussiere.periode_s` | 90 |
| `HARMONIQUE.poussiere.chant_s` | 12 |
| `HARMONIQUE.poussiere.montee_s` | 26 |
| `HARMONIQUE.poussiere.haut_m` | 9 |
| `HARMONIQUE.poussiere.cellule_m` | 9 |
| `HARMONIQUE.poussiere.parCellule` | 44 |
| `HARMONIQUE.poussiere.vue_m` | 46 |
| `HARMONIQUE.echo.pas_m` | 4 |
| `HARMONIQUE.echo.dalle_m` | 1.3 |
| `HARMONIQUE.echo.avance_s` | 0.8 |
| `HARMONIQUE.echo.annonce_s` | 9 |
| `HARMONIQUE.fourche.haut_m` | 60 |
| `HARMONIQUE.fourche.branches_m` | 6 |
| `HARMONIQUE.fourche.ecart_m` | 16 |
| `HARMONIQUE.grotte.azimut` | 2 |
| `HARMONIQUE.grotte.profond_m` | 7.5 |

### [navette] — EVO-08

Fuseau, quais, escales. Les horaires sont dans `NAVETTE.escales` : 288 → 342 s et 945 → 1015 s.

| Clé | Valeur |
|---|---|
| `NAVETTE.coque.x` | 24 |
| `NAVETTE.coque.y` | 18 |
| `NAVETTE.coque.z` | 112 |
| `NAVETTE.epaisseur_m` | 1 |
| `NAVETTE.sol_m` | -6 |
| `NAVETTE.gravite` | 6 |
| `NAVETTE.porte.demi_m` | 2.5 |
| `NAVETTE.porte.haut_m` | 4.5 |
| `NAVETTE.porte.course_s` | 3 |
| `NAVETTE.quai.long_m` | 12 |
| `NAVETTE.quai.large_m` | 5 |
| `NAVETTE.quai.pente_deg` | 24 |
| `NAVETTE.quai.recul_m` | 12 |
| `NAVETTE.quai.garde_m` | 1.5 |
| `NAVETTE.quai.sec_m` | 1.5 |

### [reflux] — EVO-10

Pièces mobiles, gorge et Pont, Cité, Archive, rougeoiement. Raisons : `docs/mondes/reflux.md`.

| Clé | Valeur |
|---|---|
| `REFLUX.terrasse_m` | 9 |
| `REFLUX.bord` | 0.28 |
| `REFLUX.facteur` | 0.42 |
| `REFLUX.empreinte_m` | 0.3 |
| `REFLUX.chute_ms2` | 9 |
| `REFLUX.glisse_s` | 1.2 |
| `REFLUX.levage_ms` | 1.2 |
| `REFLUX.elan_s` | 1 |
| `REFLUX.annonce_s` | 4 |
| `REFLUX.tranche_s` | 30 |
| `REFLUX.gorge.large_m` | 64 |
| `REFLUX.gorge.long_m` | 112 |
| `REFLUX.gorge.rampe_m` | 76 |
| `REFLUX.gorge.profond_m` | 30 |
| `REFLUX.gorge.paroi_m` | 13 |
| `REFLUX.gorge.marche_m` | 10 |
| `REFLUX.gorge.plateauX_m` | 108 |
| `REFLUX.gorge.plateauZ_m` | 80 |
| `REFLUX.gorge.fondu_m` | 40 |
| `REFLUX.gorge.tour_deg` | 128 |
| `REFLUX.gorge.facteur` | 0.19 |
| `REFLUX.gorge.clarte` | 2.5 |
| `REFLUX.pont.rangs` | 24 |
| `REFLUX.pont.rang_m` | 2.56 |
| `REFLUX.pont.depart_m` | -34 |
| `REFLUX.pont.epais_m` | 0.6 |
| `REFLUX.pont.piles_m` | 12 |
| `REFLUX.pont.piles_s` | 300 |
| `REFLUX.pont.arches_s` | 600 |
| `REFLUX.pont.tablier_s` | 700 |
| `REFLUX.pont.demonte_s` | 46 |
| `REFLUX.pont.trajet_s` | 14 |
| `REFLUX.cite.tours` | 24 |
| `REFLUX.cite.plateau_m` | 68 |
| `REFLUX.cirque.talus_m` | 6 |
| `REFLUX.cirque.volee_s` | 40 |
| `REFLUX.cirque.volees` | 32 |
| `REFLUX.cirque.premiere_s` | 20 |
| `REFLUX.horloge.ecart_m` | 21 |
| `REFLUX.horloge.plateau_m` | 42 |
| `REFLUX.horloge.rayon_m` | 15 |
| `REFLUX.archive.profond_m` | 20 |
| `REFLUX.archive.salle_m` | 12 × 8 × 12 |
| `REFLUX.rougeoiement.debut_s` | 1200 |
| `REFLUX.rougeoiement.front_s` | 75 |
| `REFLUX.rougeoiement.montee_s` | 65 |
| `REFLUX.usureAir` | 3 |

### [bourre] — EVO-12

Les outils géants de la ceinture, tournés comme du bois. Choix et mesures : `docs/mondes/bourre.md`.

| Clé | Valeur |
|---|---|
| `BOURRE.fuseau.long_m` | 117 |
| `BOURRE.fuseau.rayon_m` | 44 |
| `BOURRE.fuseau.paroi_m` | 3 |
| `BOURRE.fuseau.pointe_m` | 86 |
| `BOURRE.fuseau.anneaux` | 7 |
| `BOURRE.devidoir.rayon_m` | 40 |
| `BOURRE.devidoir.demi_m` | 18 |
| `BOURRE.devidoir.joue_m` | 46 |
| `BOURRE.devidoir.tours` | 6 |
| `BOURRE.devidoir.tour_s` | 140 |
| `BOURRE.devidoir.fil_m` | 0.5 |
| `BOURRE.devidoir.noyau_m` | 16 |
| `BOURRE.devidoir.fil_ms` | 1.8 |
| `BOURRE.rouet.jante_m` | 112.8 |
| `BOURRE.rouet.demi_m` | 8 |
| `BOURRE.rouet.dedans_ms2` | 3 |
| `BOURRE.rouet.moyeu_m` | 22 |
| `BOURRE.rouet.noeud_m` | 8 |
| `BOURRE.rouet.patin_m` | 1.8 |
| `BOURRE.quenouille.masse_m` | 38 |
| `BOURRE.quenouille.manteau_m` | 2 |
| `BOURRE.quenouille.enfonce_m` | 0.9 |
| `BOURRE.quenouille.feu_ms` | 0.8 |
| `BOURRE.quenouille.arc_m` | 45 |
| `BOURRE.quenouille.souffle_m` | 4 |
| `BOURRE.quenouille.brulure` | 0.35 |
| `BOURRE.quenouille.pesanteur_ms2` | 1.7 |

### [torrent] — EVO-10

L'eau qui remonte la paroi de la gorge de Reflux. Raisons : `docs/mondes/reflux.md`.

| Clé | Valeur | Sens |
|---|---|---|
| `TORRENT.lit_m` | 1.1 | demi-largeur du lit |
| `TORRENT.fond_m` | 30 | profondeur de la gorge |
| `TORRENT.vasque_m` | 3.6 | vasque au pied de la paroi |
| `TORRENT.creux_m` | 0.95 | profondeur du lit |
| `TORRENT.berge` | 0.6 | pente des berges |
| `TORRENT.z_m` | 34 | milieu de la nappe, dans le plan du Pont |
| `TORRENT.demi_m` | 3.2 | demi-largeur de la nappe |
| `TORRENT.haut_m` | 20.2 | hauteur remontée |
| `TORRENT.pente` | 3.7 | paroi |
| `TORRENT.flanc` | 2.9 | flancs de la gouttière et du bassin |
| `TORRENT.levre_x_m` | 31.5 | arête du haut |
| `TORRENT.bassin_x_m` | 42 | centre du bassin |
| `TORRENT.bassin_m` | 8 | rayon du bassin |
| `TORRENT.prise_m` | 1.4 | l'eau prend le corps à cette distance |
| `TORRENT.porte_ms` | 4 | vitesse de l'eau qui porte |
| `TORRENT.air` | 40 | air rendu, en secondes par seconde |
| `TORRENT.soin` | 0.12 | blessure effacée par seconde |

### [chantiers] — EVO-10

Échafaudages de 19:00 et dalle gravée de Reflux. Raisons : `docs/mondes/reflux.md`.

| Clé | Valeur | Sens |
|---|---|---|
| `ECHAFAUD.etages` | 6 | étages, du fond de la gorge au tablier |
| `ECHAFAUD.bois_m` | 0.2 | côté des poteaux et des traverses |
| `ECHAFAUD.planche_m` | 0.1 | épaisseur d'un plancher |
| `ECHAFAUD.large_m` | 4.8 | largeur |
| `ECHAFAUD.profond_m` | 1.6 | d'un rang de poteaux à l'autre |
| `ECHAFAUD.recul_m` | 3 | premier rang, depuis l'axe du Pont |
| `ECHAFAUD.pied_m` | 0.4 | les premiers poteaux s'enfoncent d'autant |
| `ECHAFAUD.plancher_m` | 2.4 | longueur d'un plancher |
| `ECHAFAUD.depot_z_m` | -19 | premier rang du dépôt, au fond de la gorge |
| `ECHAFAUD.pas_s` | 0.25 | un départ tous les |
| `ECHAFAUD.trajet_s` | 9 | trajet d'un bois |
| `ECHAFAUD.fin_s` | 1200 | ils repartent (20:00) |
| `GRAVURE.z_m` | 5 | la dalle passe à cette distance de re1 |
| `GRAVURE.course_m` | 13 | de part et d'autre |
| `GRAVURE.leve_m` | 0.8 | levée |
| `GRAVURE.premiere_s` | 10 | premier passage |
| `GRAVURE.pas_s` | 60 | un passage tous les |
| `GRAVURE.passage_s` | 26 | durée d'un passage |

### [traces et pilier] — EVO-10

Pas à rebours (re5) et Pilier du temps (re15) de Reflux. Raisons : `docs/mondes/reflux.md`.

| Clé | Valeur | Sens |
|---|---|---|
| `TRACES.entree_m` | 45 | les pas sont posés à cette distance de re5 |
| `TRACES.sortie_m` | 60 | ils sont oubliés |
| `TRACES.pas_m` | 0.72 | longueur d'un pas |
| `TRACES.cote_m` | 0.13 | écart d'un pied à l'axe |
| `TRACES.pied_m` | 0.45 | une trace s'efface à cette distance des pieds |
| `TRACES.ecart_m` | 6 | au-delà, les pas suivent un autre chemin |
| `TRACES.fondu_s` | 0.6 | apparition et disparition |
| `PILIER.haut_m` | 22 | longueur visible |
| `PILIER.racine_m` | 3 | partie enfouie |
| `PILIER.large_m` | 2.2 | côté |
| `PILIER.cote_m` | 7 | pied à côté de re15 |
| `PILIER.recul_m` | 5 | et en retrait |
| `PILIER.eclats` | 12 | éclats qui tombent pendant la boucle |
| `PILIER.haut_eclat_m` | 13 | place du plus haut, le long du pilier |
| `PILIER.premier_s` | 45 | premier éclat |
| `PILIER.pas_s` | 105 | un éclat tous les |

### [demeures de reflux] — EVO-17d

Bibliothèque des fins (re9), Tour d'écoute inverse (re7), maison de la Cité (re4). Raisons :
`docs/mondes/reflux.md`.

| Clé | Valeur | Sens |
|---|---|---|
| `DEMEURES_REFLUX.biblio.x_m` | -56 | place dans le plan de la Cité |
| `DEMEURES_REFLUX.biblio.z_m` | -3 | |
| `DEMEURES_REFLUX.biblio.etage_m` | 5.4 | hauteur d'un étage |
| `DEMEURES_REFLUX.biblio.hauteurs` | 10 | franchie en tant de marches |
| `DEMEURES_REFLUX.biblio.fil_m` | 15 | sommet du fil central |
| `DEMEURES_REFLUX.biblio.devant_deg` | 42 | aucun tas de pierres à moins de cet angle de l'entrée |
| `DEMEURES_REFLUX.biblio.escalier_bas_s` | 780 | les marches du bas se lèvent (13:00) |
| `DEMEURES_REFLUX.biblio.escalier_haut_s` | 1150 | celles du haut (19:10) |
| `DEMEURES_REFLUX.biblio.marche_s` | 3 | une marche toutes les |
| `DEMEURES_REFLUX.maison.x_m` | 57 | place dans le plan de la Cité |
| `DEMEURES_REFLUX.maison.z_m` | -23 | au bout d'une rue, hors du chemin vers le Pont |
| `DEMEURES_REFLUX.maison.repas_debut_s` | 90 | premier objet du repas de retour sur la table |
| `DEMEURES_REFLUX.maison.repas_fin_s` | 1245 | dernier objet |
| `DEMEURES_REFLUX.tour.claque_m` | 2.6 | une porte se ferme quand on arrive à cette distance |
| `DEMEURES_REFLUX.tour.claque_s` | 0.4 | en tant de temps |

`biblio.milieu_s` (120 à 760 s) et `biblio.debut_s` (800 à 1130 s) : l'étage du milieu, puis le dernier.

### [remous] — EVO-10

Zones de 30 secondes de Remous. Raisons : `docs/mondes/reflux.md`.

| Clé | Valeur | Sens |
|---|---|---|
| `REMOUS.zone_m` | 11.5 | rayon d'une zone |
| `REMOUS.galets` | 44 | galets qui tournent à rm1 |
| `REMOUS.assises` | 6 | assises de la tour de rm2 |
| `REMOUS.depart_s` | 8 | le rocher se met à glisser |
| `REMOUS.retour_s` | 27 | il est de nouveau en haut |

### [soufflet] — EVO-09

La respiration, les gorges, la Valve du nord. Choix et mesures : `docs/mondes/soufflet.md`.

| Clé | Valeur |
|---|---|
| `SOUFFLET.plein_m` | 22 |
| `SOUFFLET.vide_m` | -108 |
| `SOUFFLET.pression_s` | 10 |
| `SOUFFLET.relache_s` | 14 |
| `SOUFFLET.vue_m` | 15 |
| `SOUFFLET.plaine` | 0.65 |
| `SOUFFLET.gorge.fond_m` | -108 |
| `SOUFFLET.voie.pente` | 0.48 |
| `SOUFFLET.voie.demi_m` | 2.2 |
| `SOUFFLET.butte.corniche_m` | 34 |
| `SOUFFLET.butte.abris_m` | 35 |
| `SOUFFLET.butte.valve_m` | 34 |
| `SOUFFLET.butte.refuge_m` | 36 |
| `SOUFFLET.valve.lames` | 12 |
| `SOUFFLET.valve.rayon_m` | 16 |
| `SOUFFLET.valve.ouverture_deg` | 78 |

### [cendre] — EVO-15

La nuit qui accélère, les feuillets, le plein soleil : `docs/mondes/cendre.md`. Coutures des deux couches :
`coutureHaut_deg` = −40, `coutureBas_deg` = 620. Bornes du relief : `creuxMax_m` = 12, `sommetMax_m` = 20.

| Clé | Valeur | Sens |
|---|---|---|
| `CENDRE.mortel_s` | 6 | plein soleil : temps mortel |
| `CENDRE.apaisement_s` | 10 | refroidir à l'ombre |
| `CENDRE.seuil` | 0.15 | part du disque sans effet |
| `CENDRE.plein` | 0.5 | part du disque qui vaut plein soleil |
| `CENDRE.feuillet_m` | 1.8 | épaisseur d'un feuillet |
| `CENDRE.marche` | 0.34 | part de la montée entre deux feuillets |
| `CENDRE.levre_m` | 0.18 | bord retroussé |
| `CENDRE.facteur` | 0.45 | champ sûr jusqu'à 63° de pente |
| `CENDRE.haut_m` | 2.3 | couche du dessus, première aube |
| `CENDRE.bas_m` | 2 | couche du dessous, troisième aube |
| `CENDRE.couture_deg` | 14 | amincissement au méridien de couture |
| `CENDRE.chute_deg` | 10 | largeur de l'effritement |
| `CENDRE.fondu_m` | 18 | fondu autour des lieux |
| `CENDRE.nu_m` | 9 | sol nu autour d'un lieu |
| `CENDRE.tranchee.profond_m` | 14 |  |
| `CENDRE.tranchee.voute_m` | 33 | demi-longueur de la voûte |
| `CENDRE.tranchee.large_m` | 2.6 | demi-largeur |
| `CENDRE.tranchee.pente` | 0.42 | rampes |
| `CENDRE.puits.lat` | 0 | à l'équateur : l'étoile passe dans l'axe |
| `CENDRE.puits.lon` | 132 |  |
| `CENDRE.puits.rayon_m` | 3 |  |
| `CENDRE.puits.profond_m` | 34 |  |
| `CENDRE.puits.thermometre_m` | 20 |  |

### [ombrelle] — EVO-15

Le pétale noir devant le feu et son cône d'ombre qui rétrécit : `docs/mondes/ombrelle.md`.

| Clé | Valeur | Sens |
|---|---|---|
| `OMBRELLE.voileRayon_m` | 120 | rayon de la voile (240 m de large) |
| `OMBRELLE.voileFleche_m` | 8 | flèche au centre vers l'étoile |
| `OMBRELLE.nervures` | 16 | nervures rayonnantes |
| `OMBRELLE.toileEpais_m` | 1.2 | épaisseur de la toile |
| `OMBRELLE.dechirureDist_m` | 112 | distance de la déchirure (om9) à l'axe |
| `OMBRELLE.dechirureRayon_m` | 4.5 | rayon de la déchirure (9 m de large) |
| `OMBRELLE.nacelle_m` | 156 | pont principal derrière la voile |
| `OMBRELLE.etageHaut_m` | 148 | galerie haute (hublot om5) |
| `OMBRELLE.etageBas_m` | 164 | salle basse |
| `OMBRELLE.bras_m` | 55 | portée des bras |
| `OMBRELLE.quai_m` | 44 | centre du Quai d'ombre (om2) |
| `OMBRELLE.quaiRayon_m` | 10 | rayon du Quai d'ombre |
| `OMBRELLE.ateliersMin_m` | 22 | bord intérieur de la couronne des ateliers |
| `OMBRELLE.ateliersMax_m` | 34 | bord extérieur de la couronne des ateliers |
| `OMBRELLE.salleRayon_m` | 8 | rayon de la Mesure finale (om14) |
| `OMBRELLE.graviteNacelle_ms2` | 4.5 | pesanteur vers +Z (compense aussi l'étoile) |
| `OMBRELLE.seuilSoleil` | 0.004 | part visible du disque sans effet |
| `OMBRELLE.pleinSoleil` | 0.08 | part visible du disque qui vaut plein échauffement |
| `OMBRELLE.mortel_s` | 6 | plein soleil : temps mortel |
| `OMBRELLE.apaisement_s` | 10 | refroidir à l'ombre |
| `OMBRELLE.matRayon_m` | 2.6 | rayon du mât central |

### [frimas] — EVO-16

| Clé | Valeur |
| --- | --- |
| `FRIMAS.tour_s` | 720 |
| `FRIMAS.rideaux` | 3 |
| `FRIMAS.monte_s` | 20 |
| `FRIMAS.tient_s` | 60 |
| `FRIMAS.baisse_s` | 40 |
| `FRIMAS.murMin_m` | 10 |
| `FRIMAS.murMax_m` | 25 |
| `FRIMAS.salle_m` | 135 |
| `FRIMAS.murBase` | 1.5 |
| `FRIMAS.murParVitesse` | 5 |
| `FRIMAS.plaque_m` | 58 |
| `FRIMAS.crete_m` | 4.5 |
| `FRIMAS.creteDemi_m` | 10 |
| `FRIMAS.houle_m` | 7 |
| `FRIMAS.failleDemi_m` | 2 |
| `FRIMAS.failleTard_m` | 1.5 |
| `FRIMAS.faillePente` | 12 |
| `FRIMAS.fente_s` | 45 |
| `FRIMAS.facteur` | 0.5 |
| `FRIMAS.ras_m` | 3 |
| `FRIMAS.visiere` | 0.4 |
| `FRIMAS.visiere_s` | 90 |
| `FRIMAS.gouffre_s` | 30 |
| `FRIMAS.gouffre_m` | 3 |
| `FRIMAS.ile.rayon_m` | 30 |
| `FRIMAS.ile.jeu_m` | 0.5 |
| `FRIMAS.ile.enfonce_m` | 40 |
| `FRIMAS.ile.enfonce_s` | 20 |
| `FRIMAS.ile.puits_m` | 46 |
| `FRIMAS.station.haut_m` | 22 |
| `FRIMAS.station.rayon_m` | 10 |
| `FRIMAS.station.petit_m` | 7.5 |
| `FRIMAS.station.plat_m` | 6 |
| `FRIMAS.station.talus_m` | 30 |
| `FRIMAS.cimetiere.graines` | 30 |
| `FRIMAS.cimetiere.talus_m` | 7 |
| `FRIMAS.noeud.rayon_m` | 30 |
| `FRIMAS.noeud.haut_m` | 19 |
| `FRIMAS.aiguilles` | 44 |
| `FRIMAS.aiguilleMin_m` | 5 |
| `FRIMAS.aiguilleMax_m` | 18 |
| `FRIMAS.rideauBas_m` | 28 |
| `FRIMAS.rideauHaut_m` | 210 |

### [gresil] — EVO-16

| Clé | Valeur |
| --- | --- |
| `GRESIL.steles` | 5 |
| `GRESIL.large_m` | 5 |
| `GRESIL.haut_m` | 4 |
| `GRESIL.epais_m` | 0.6 |
| `GRESIL.pas_m` | 6.4 |
| `GRESIL.retrait_m` | 2.4 |
| `GRESIL.rase_deg` | 3 |
| `GRESIL.rasePas_deg` | 2 |
| `GRESIL.angles_deg.0` | 0.5 |
| `GRESIL.angles_deg.1` | 3 |
| `GRESIL.angles_deg.2` | 11 |
| `GRESIL.angles_deg.3` | 17 |
| `GRESIL.fondu_s` | 6 |

### [balise] — EVO-16

| Clé | Valeur |
| --- | --- |
| `BALISE.ecart_deg` | 110 |
| `BALISE.tour` | 0.17 |
| `BALISE.creux` | 0.11 |
| `BALISE.demi` | 0.72 |
| `BALISE.anneau` | 0.82 |
| `BALISE.section` | 0.075 |
| `BALISE.annonce_s` | 60 |
| `BALISE.montee_s` | 3 |
| `BALISE.faisceau_m` | 9000 |

### [lisiere-cite] — EVO-17c

La Cité givrée et ses demeures : `docs/mondes/lisiere.md`.

| Clé | Valeur | Sens |
|---|---|---|
| `LISIERE_CITE.tour.rayon_m` | 6.1 | axe du mur du dehors |
| `LISIERE_CITE.tour.mur_m` | 0.5 | son épaisseur : la roche du puits s'arrête dedans |
| `LISIERE_CITE.tour.coeur_m` | 4.2 | mur du cœur, autour des pièces |
| `LISIERE_CITE.tour.etage_m` | 6 | d'un étage au suivant ; le quatrième est au ras de la glace |
| `LISIERE_CITE.tour.balcon_m` | 8.2 | bord du balcon |
| `LISIERE_CITE.tour.passerelle_m` | 1.7 | largeur de la passerelle |
| `LISIERE_CITE.tour.belvedere_m` | 2.6 | rayon du belvédère de la tour voisine |
| `LISIERE_CITE.tour.plat_m` | 9.5 | sol plat autour de l'axe |
| `LISIERE_CITE.tour.raccord_m` | 5 | raccord avec la rue |
| `LISIERE_CITE.chemise_m` | 6.65 | glace vue par les fenêtres : distance à l'axe |
| `LISIERE_CITE.observatoire.rayon_m` | 8 | coupole de li9 |
| `LISIERE_CITE.observatoire.tambour_m` | 3.2 | hauteur de son mur |
| `LISIERE_CITE.observatoire.voute_m` | 5 | flèche de ses deux moitiés de voûte |
| `LISIERE_CITE.observatoire.anneau_m` | 8.55 | anneau tournant qui porte la porte |
| `LISIERE_CITE.maison.cellule_m` | 3.5 | rayon d'une alvéole |
| `LISIERE_CITE.maison.mur_m` | 3.1 | hauteur des murs |
| `LISIERE_CITE.maison.seuil_m` | 0.4 | hauteur du seuil : le joueur la monte tout juste |
| `LISIERE_CITE.maison.x_m` | 21 | place depuis li2, vers li3 |
| `LISIERE_CITE.maison.z_m` | -17 | place depuis li2, de côté |

### [batir] — EVO-17

Demeures à plusieurs pièces, portes, échelles : `docs/BATIR.md`.

| Clé | Valeur | Sens |
|---|---|---|
| `BATIR.portee_m` | 1.6 | portée de la main sur une porte, depuis l'œil |
| `BATIR.raccord_m` | 6 | raccord de la terrasse avec le relief |
| `BATIR.tour_m` | 1.2 | tour de maison laissé plat |
| `BATIR.echelle_ms` | 1.5 | vitesse sur une échelle |
| `BATIR.prise_m` | 0.45 | distance où l'on a prise sur l'échelle |
| `BATIR.interieur_m` | 45 | au-delà, l'intérieur n'est plus dessiné |
| `BATIR.vue_m` | 700 | au-delà, la maison n'est plus dessinée |
| `BATIR.maillage_ms` | 3 | temps par image pour mailler une maison qui apparaît |
| `BATIR.parTaille` | 40 | ni au-delà de tant de fois la taille de l'ouverture |

### [gestes] — EVO-18

Gestes écrits par code et objets en main : `docs/GESTES.md`.

| Clé | Valeur | Sens |
|---|---|---|
| `GESTES.prise_s` | 1.2 | tendre les mains vers l'objet (s) |
| `GESTES.leve_s` | 0.9 | le ramener à soi (s) |
| `GESTES.paume_m` | 0.075 | du poignet au creux de la paume (m) |
| `GESTES.paumeEpaisseur_m` | 0.018 | décalage du côté de la paume (m) |
| `GESTES.avance_s` | 1 | marge d'arrivée avant une étape (s) |
| `GESTES.minimum_s` | 12 | plus court geste gardé quand une scène le coupe (s) |
| `GESTES.objetVisible_m` | 90 | portée d'affichage d'un objet posé (m) |
| `GESTES.paliersLoin` | 30 | foule lointaine : une pose toutes les tant d'images |

### [scenes] — EVO-18c

Scènes à plusieurs : `docs/GESTES.md`.

| Clé | Valeur | Rôle |
|---|---|---|
| `SCENES.debit_cps` | 14 | débit d'une phrase (caractères/s) |
| `SCENES.souffle_s` | 1.4 | ajouté à chaque phrase (s) |
| `SCENES.silence_s` | 0.8 | silence entre deux tours de parole (s) |
| `SCENES.reagitAvant_s` | 1.2 | la réaction commence avant la fin de la phrase (s) |
| `SCENES.reagit_s` | 2 | durée d'une réaction (s) |
| `SCENES.approche_m` | 3.2 | on remarque le joueur (m) |
| `SCENES.entendre_m` | 6.5 | il entend les phrases (m) |
| `SCENES.saluer_s` | 4 | on le salue (s) |
| `SCENES.taire_s` | 5 | on se tait (s) |
| `SCENES.reprise_s` | 1.5 | la scène reprend après une conversation (s) |
| `SCENES.ecart_s` | 0.25 | écart d'heure toléré entre participants (s) |
| `SCENES.attente_s` | 40 | attente d'un retardataire au plus (s) |
| `SCENES.ecoute` | 3 | phrases entendues d'affilée avant de retenir une rumeur |
| `SCENES.ecartPorteurs_m` | 2.2 | écart entre deux porteurs (m) |
| `SCENES.depassePerche_m` | 0.35 | dépassement de la perche à chaque bout (m) |
| `SCENES.margePorteurs_m` | 5 | du point du sentier au départ et à l'arrivée (m) |

### [reactions] — EVO-18d

Réactions des habitants : `docs/GESTES.md`.

| Clé | Valeur | Sens |
|---|---|---|
| `REACTIONS.rayonCorps_m` | 0.26 | demi-largeur d'un habitant contre un mur (m) |
| `REACTIONS.nassePres_m` | 7 | Nasse en l'air trop près, à plat (m) |
| `REACTIONS.nasseHaute_m` | 14 | et au-dessus des têtes (m) |
| `REACTIONS.recul_m` | 9 | on s'écarte jusque-là (m) |
| `REACTIONS.ecarte_s` | 45 | attente la plus longue avant de revenir (s) |
| `REACTIONS.hate` | 2.5 | on pose alors son outil tant de fois plus vite |
| `REACTIONS.decollage_m` | 120 | décollage vu jusque-là (m) |
| `REACTIONS.enfants_m` | 48 | enfants appelés par la Nasse posée (m) |
| `REACTIONS.appel_s` | 40 | pendant ce temps après la pose (s) |
| `REACTIONS.rond_m` | 4.6 | rond laissé autour de la Nasse (m) |
| `REACTIONS.maille_m` | 0.75 | maille de la recherche de chemins (m) |
| `REACTIONS.casesParSeconde` | 360 | cases explorées par seconde |
| `REACTIONS.casesParImage` | 12 | et au plus par image |
| `REACTIONS.heurt_m` | 0.75 | le joueur heurte quelqu'un (m) |
| `REACTIONS.course_ms` | 5.5 | en allant plus vite que cela (m/s) |
| `REACTIONS.lampe_m` | 5 | lampe dans les yeux : portée (m) |
| `REACTIONS.lampe_s` | 0.4 | délai avant d'être ébloui (s) |
| `REACTIONS.ebloui_s` | 9 | plus longue gêne (s) |
| `REACTIONS.travail_m` | 4.5 | regarder travailler : portée (m) |
| `REACTIONS.travail_s` | 8 | délai avant qu'on lève les yeux (s) |
| `REACTIONS.cornet_m` | 18 | cornet : portée (m) |
| `REACTIONS.cornet_s` | 14 | plus longue écoute (s) |
| `REACTIONS.etalement_s` | 2.5 | tous ne réagissent pas à la même seconde (s) |

### [soir] — EVO-18d

| Clé | Valeur | Sens |
|---|---|---|
| `SOIR.debut_s` | 1200 | avertissement de la Veilleuse : le soir commence (s) |
| `SOIR.etalement_s` | 2.5 | étalement du premier regard vers le ciel (s) |
| `SOIR.arret_s` | 4.5 | durée de cet arrêt (s) |
| `SOIR.arretPropre_s` | 3 | part propre à chacun (s) |
| `SOIR.entendre_m` | 12 | une réplique s'entend jusque-là (m) |

### [foyers] — EVO-18e

La vie chez soi : `docs/GESTES.md`, « La vie chez soi ».

| Clé | Valeur | Sens |
|---|---|---|
| `FOYERS.retour_s` | 1096 | le premier rentre (s dans la boucle) |
| `FOYERS.ecartRetour_s` | 10 | d'un retour au suivant (s) |
| `FOYERS.dedans_s` | 1240 | chacun est chez lui, jusqu'à la fin (s) |
| `FOYERS.lanterne_s` | 1184 | on allume la lanterne (s) |
| `FOYERS.repas_s` | 1204 | le premier s'assied à table (s) |
| `FOYERS.ecartTable_s` | 5 | d'un convive au suivant (s) |
| `FOYERS.coucher_s` | 1258 | le premier se couche (s) |
| `FOYERS.ecartLit_s` | 7 | d'un coucher au suivant (s) |
| `FOYERS.border_s` | 12 | border un enfant (s) |
| `FOYERS.decalage_s` | 14 | décalage le plus grand entre deux maisons (s) |
| `FOYERS.ouvre_m` | 1.15 | distance du seuil où l'habitant ouvre (m) |
| `FOYERS.ferme_m` | 0.75 | distance du seuil où il referme derrière lui (m) |
| `FOYERS.accueil_s` | 5 | durée de l'accueil (s) |
| `FOYERS.gronde_s` | 4.5 | durée d'une gronderie (s) |
| `FOYERS.fouille_m` | 0.95 | portée d'un coffre fouillé (m) |

### [faune] — EVO-19

Les bêtes des autres mondes : `docs/FAUNE.md`.

| Clé | Valeur | Sens |
|---|---|---|
| `FAUNE.soir_s` | 1200 | les bêtes se couchent (s) ; un test vérifie que c'est l'avertissement |
| `FAUNE.trouvhs.nombre` | 14 | têtes du troupeau |
| `FAUNE.trouvhs.couloir_m` | 3.4 | écart de front (m) |
| `FAUNE.trouvhs.cycle_s` | 14 | marche puis pâture (s) |
| `FAUNE.trouvhs.marche_s` | 8 | dont marche (s) |
| `FAUNE.mpoutochj.maille_m` | 3 | trame du pré (m) |
| `FAUNE.mpoutochj.pousse_s` | 172 | naissance après le premier rayon (s) |
| `FAUNE.mpoutochj.max` | 1000 | touffes au plus |
| `FAUNE.nuee.nombre` | 180 | sansonnets, au réglage Ultra |
| `FAUNE.nuee.brume_m` | 18 | hauteur au-dessus de la brume (m) |
| `FAUNE.nuee.plancher_m` | -62 | altitude la plus basse dans la gorge (m) |
| `FAUNE.nuee.trajet_s` | 170 | va-et-vient (s) |
| `FAUNE.nuee.passage.attente_s` | 60 | à pied dehors sans bête en vue, avant un passage (s) |
| `FAUNE.nuee.passage.repos_s` | 270 | d'un passage vu au suivant, au moins (s) |
| `FAUNE.nuee.passage.vue_m` | 150 | plus loin, le passage ne compte pas (m) |
| `FAUNE.nuee.passage.vitesse_ms` | 12 | vol (m/s) |
| `FAUNE.nuee.passage.haut_m` | 24 | hauteur au-dessus du relief (m) |
| `FAUNE.nuee.passage.pres_m` | 120 | départ caché, au plus près (m) |
| `FAUNE.nuee.passage.loin_m` | 560 | et au plus loin (m) |
| `FAUNE.nuee.passage.vire_rads` | 0.12 | virage le plus vif (rad/s) |
| `FAUNE.nuee.passage.monte_ms` | 7 | montée la plus vive (m/s) |
| `FAUNE.nuee.passage.marge_s` | 75 | aucun départ si près du soir (s) |
| `FAUNE.poissons.nombre` | 12 | poissons du banc |
| `FAUNE.poissons.vitesse_ms` | 4 | nage (m/s) |
| `FAUNE.poissons.sauts` | 7 | points de couture par tour |
| `FAUNE.poissons.saut_m` | 6 | longueur d'un saut (m) |
| `FAUNE.poissons.hauteur_m` | 2.6 | hauteur (m) |
| `FAUNE.curieux.nombre` | 6 | bêtes par famille |
| `FAUNE.curieux.voit_m` | 55 | ils remarquent le joueur (m) |
| `FAUNE.curieux.cercle_m` | 3.4 | rayon du cercle (m) |
| `FAUNE.curieux.suit_m` | 64 | ne suivent pas plus loin du terrier (m) |
| `FAUNE.curieux.peur_ms` | 6.5 | au-delà, ils détalent (m/s) : la marche est à 5, la course à 8,5 |
| `FAUNE.curieux.fuite_s` | 3.5 | durée de la fuite (s) |
| `FAUNE.sons.ecoute_m` | 200 | au-delà, on ne cherche pas ce qu'elles disent (m) |
| `FAUNE.sons.max` | 14 | cris à la fois |
| `FAUNE.sons.meugle_s` | 90 | d'un appel au suivant, pour un trouvh (s) |
| `FAUNE.sons.mache_s` | 0.9 | d'une bouchée à la suivante (s) |
| `FAUNE.sons.ailes_s` | 0.5 | d'un froissement d'ailes au suivant (s) |
| `FAUNE.sons.trille_s` | 0.3 | d'un pépiement possible au suivant (s) |
| `FAUNE.sons.question_s` | 6 | un curieux redemande (s) |

### [petits] — EVO-12, Bobine, Pelote et Fanal

Fiches : `docs/mondes/bourre.md` et `docs/mondes/pelote-fanal.md`.

| Clé | Valeur | Sens |
|---|---|---|
| `PETITS.bobine.echeveau.grand_m` | 8.5 | tore de l'Écheveau |
| `PETITS.bobine.echeveau.petit_m` | 4.8 | écart de la corde au tore |
| `PETITS.bobine.echeveau.corde_m` | 1.5 | rayon de la corde |
| `PETITS.bobine.echeveau.enfoui_m` | 5 | part sous terre |
| `PETITS.bobine.montee_m` | 1 | rayon du fil qui monte du pôle |
| `PETITS.bobine.salle_m` | 9 | demi-largeur de la salle de bo2 |
| `PETITS.bobine.profond_m` | 9.5 |  |
| `PETITS.bobine.rampe_m` | 21 |  |
| `PETITS.bobine.couloir_m` | 26 | vers la Chambre (bo5) |
| `PETITS.bobine.couloir_bas_m` | 11 | dénivelé |
| `PETITS.bobine.chambre_m` | 12 | demi-largeur |
| `PETITS.bobine.mat_m` | 9 | mât de bo4 |
| `PETITS.bobine.rappel_m` | 34 | fil de rappel |
| `PETITS.bobine.battement_m` | 0.14 |  |
| `PETITS.bobine.vibration_hz` | 2.4 |  |
| `PETITS.pelote.chemin_deg` | -42 | latitude où le pas suit le soleil |
| `PETITS.pelote.chemin_demi_m` | 2.2 | demi-largeur |
| `PETITS.pelote.chemin_fondu_m` | 16 | raccord au relief |
| `PETITS.pelote.style_m` | 9 |  |
| `PETITS.pelote.cadran_m` | 8 | cercle des pierres |
| `PETITS.pelote.pas_deg` | 30 | d'une pierre à l'autre |
| `PETITS.pelote.mine_m` | 8 |  |
| `PETITS.pelote.crevasse_m` | 11 |  |
| `PETITS.pelote.crepuscule` | 0.08 | sinus d'altitude du soleil où s'allument les lanternes |
| `PETITS.fanal.allonge_m` | 1.35 | portée de la main |
| `PETITS.fanal.elan_ms` | 3 | vitesse donnée par les bras |
| `PETITS.fanal.traction` | 7 | réponse quand on tire (1/s) |
| `PETITS.fanal.retenue` | 5 | réponse quand on tient (1/s) |
| `PETITS.fanal.perches` | 10 |  |
| `PETITS.fanal.helice_m` | 15 | rayon du parcours |
| `PETITS.fanal.demi_m` | 32 | demi-hauteur du parcours |
| `PETITS.fanal.tours` | 1.25 |  |
| `PETITS.fanal.anneau_m` | 2.8 | rayon |
| `PETITS.fanal.chenillard_s` | 5 | course de l'éclat |

### [graine] — EVO-14

| Clé | Valeur | Sens |
|---|---|---|
| `GRAINE.anneaux` | 60 | 48 sangles et 12 cordes |
| `GRAINE.sangles` | 48 | anneaux plats, côte à côte |
| `GRAINE.paroi_m` | 57 | face interne, immobile |
| `GRAINE.epaisseurFermee_m` | 0.9 | brins serrés |
| `GRAINE.epaisseurOuverte_m` | 1.2 | brins gonflés par la chaleur |
| `GRAINE.fente_m` | 0.3 | entre deux sangles desserrées ; des fils de trame la traversent |
| `GRAINE.arrondi_m` | 0.05 | bord des sangles |
| `GRAINE.passageFerme_m` | 0.4 | Seuil noué |
| `GRAINE.passageOuvert_m` | 8 | Seuil ouvert, de 19:00 à 21:30 |
| `GRAINE.detente_s` | 15 | desserrage, à partir de 19:00 |
| `GRAINE.serrage_s` | 10 | serrage, terminé à 21:30 |
| `GRAINE.vague` | 0.6 | part du geste qui passe d’un pôle à l’autre |
| `GRAINE.corde_m` | 0.3 | rayon des cordes |
| `GRAINE.lacheCorde_m` | 0.1 | soulèvement des cordes |
| `GRAINE.bourrelet_m` | 0.6 | raccord adouci au pied des cordes |
| `GRAINE.gravite_ms2` | 2 | à la paroi ; nulle au centre |
| `GRAINE.voile.anneaux` | 10 | coupole sous le Seuil |
| `GRAINE.voile.rayon_m` | 12 |  |
| `GRAINE.voile.haut_m` | 8 |  |
| `GRAINE.voile.epaisseur_m` | 0.3 |  |
| `GRAINE.voile.leve_m` | 3.2 | jour ouvert au ras de la paroi |
| `GRAINE.voile.leve_s` | 6 | durée de la levée |
| `GRAINE.metier.rayon_m` | 20 | cadre de 40 m |
| `GRAINE.metier.demi_m` | 6.9 | demi-hauteur |
| `GRAINE.metier.balcon_m` | 24 | balcon circulaire |
| `GRAINE.metier.avance_ms` | 0.01 | 1 cm de tissu par seconde |
| `GRAINE.metier.pas_s` | 3 | un point de tissu |
| `GRAINE.metier.fil_m` | 0.05 | rayon d’un fil |
| `GRAINE.passerelle.depart_deg` | 17.5 | depuis l’axe du Seuil |
| `GRAINE.passerelle.pente_deg` | 28 | constante |
| `GRAINE.passerelle.sommet_m` | 24 |  |
| `GRAINE.passerelle.large_m` | 1.1 | demi-largeur |
| `GRAINE.passerelle.garde_m` | 0.75 | garde-fil |
| `GRAINE.ouie_m` | 16 | le Seuil entend le cornet |

### [cornet] — J-1

| Clé | Valeur | Sens |
|---|---|---|
| `CORNET.levres_s` | 1.6 | le cornet reste aux lèvres après un son |
| `CORNET.repos` | 2.4 |  |
| `CORNET.regardParNote_rad` | 0.12 | regard pour une note |
| `CORNET.calage_s` | 0.25 |  |
| `CORNET.calage_parS` | 1.5 |  |
| `CORNET.glisse_parS` | 8 |  |
| `CORNET.justesse_cents` | 45 |  |
| `CORNET.note_s` | 0.3 | plus brève, c’est un passage |
| `CORNET.breve_s` | 0.06 | plus bref, ce n’est rien |
| `CORNET.oubliRythme_s` | 2.5 | silence qui remet le rythme à zéro |
| `CORNET.oubliMelodie_s` | 10 | silence qui remet la mélodie à zéro |

### [ourlet] et [maille] — EVO-11

L'anneau, ses trois chutes, les puits ; la coque de Maille et son sas : `docs/mondes/ourlet.md`.

| Clé | Valeur | Sens |
|---|---|---|
| `OURLET.anneau.dedans_m` | 600 | bord intérieur du ruban |
| `OURLET.anneau.dehors_m` | 1172 | bord extérieur |
| `OURLET.anneau.lest_m` | 875 | axe des lests : 15 s de chute |
| `OURLET.anneau.inclinaison_deg` | 16 | même plan que l'orbite de Ganse |
| `OURLET.anneau.axe_deg` | 26.1 | azimut vers lequel l'axe penche |
| `OURLET.anneau.pan_deg` | 30 | douze pans |
| `OURLET.anneau.calage_deg` | 20 | milieu d'un pan, depuis Ganse |
| `OURLET.anneau.dechire_s` | 8 | effilochage d'un pan lâché |
| `OURLET.anneau.filtre` | 0.12 | jour qui passe à travers la toile |
| `OURLET.lest.rayon_m` | 20 |  |
| `OURLET.lest.enfoui_m` | 13 | son centre, sous le fond du puits |
| `OURLET.rubans_s` | 9 | les rubans finissent de se coucher |
| `OURLET.plis.grand_m` | 11 | grand train de plis |
| `OURLET.plis.petit_m` | 2.2 | petit train, en travers |
| `OURLET.plis.pince` | 0.16 | arrondi du fond des creux |
| `OURLET.plis.facteur` | 0.6 | champ sûr, onde comprise |
| `OURLET.onde.vitesse_ms` | 25 |  |
| `OURLET.onde.duree_s` | 50 |  |
| `OURLET.onde.hauteur_m` | 5 |  |
| `OURLET.onde.large_m` | 18 |  |
| `OURLET.onde.depart_m` | 34 | distance au puits où elle naît |
| `OURLET.puits.rayon_m` | 22.5 |  |
| `OURLET.puits.profond_m` | 60 |  |
| `OURLET.puits.plat_m` | 31 | replat autour de la bouche |
| `OURLET.puits.fondu_m` | 34 | raccord du replat |
| `OURLET.puits.bouchon_m` | 30 | étoffe qui couvre le puits avant l'heure |
| `OURLET.puits.rampe_m` | 25 | axe de la rampe taillée dans la paroi |
| `OURLET.galerie.rayon_m` | 5.6 |  |
| `OURLET.galerie.meandre_m` | 13 |  |
| `OURLET.nef.rayon_m` | 16 |  |
| `OURLET.nef.demi_m` | 52 |  |
| `OURLET.nef.metiers` | 12 |  |
| `MAILLE.coque_m` | 108 | milieu de la coque |
| `MAILLE.noyau_m` | 40 |  |
| `MAILLE.palier_m` | 97 | palier sous le sas |
| `MAILLE.sas.rayon_m` | 12 |  |
| `MAILLE.sas.lames` | 12 |  |
| `MAILLE.sas.course_s` | 3 | ouvrir ou refermer |
| `MAILLE.sas.delai_s` | 5 | soleil continu avant de refermer |
| `MAILLE.sas.seuil` | 0.5 | part du soleil sous laquelle il fait ombre |
| `MAILLE.passerelle.pente` | 0.44 |  |

### [carene] et [derive] — EVO-13

La coque qui roule et l'explosion arrêtée : `docs/mondes/carene.md`. Mètres, dans le repère de chaque corps.

| Clé | Valeur | Sens |
|---|---|---|
| `CARENE.demi_m.x` | 168 | demi-largeur de la coque |
| `CARENE.demi_m.y` | 96 | demi-hauteur |
| `CARENE.demi_m.z` | 420 | demi-longueur, z vers la proue |
| `CARENE.gravite_ms2` | 4 | dans les salles et le puits, vers un bas fixe |
| `CARENE.attirance_ms2` | 0.4 | hors des salles, vers l'épine |
| `CARENE.portee_m` | 60 | au-delà de la coque |
| `CARENE.quai_ms2` | 1.5 | quai de poupe |
| `CARENE.quaiPortee_m` | 45 |  |
| `CARENE.quaiRayon_m` | 24 |  |
| `CARENE.poupe_m` | -384 | début de l'épine |
| `CARENE.section_m` | 120 |  |
| `CARENE.sections` | 6 |  |
| `CARENE.coursive_m` | 4 | demi-largeur |
| `CARENE.fond_m` | 15 | fond des salles, depuis l'axe |
| `CARENE.salle_m` | 21.6 | longueur d'une salle |
| `CARENE.pasSalles_m` | 24 |  |
| `CARENE.puits_m` | 4.5 | rayon du fût |
| `CARENE.chicane_m` | 12 | nulle chute plus haute dans le puits |
| `CARENE.outres_m` | 24 | écart des outres d'air |
| `CARENE.air_m` | 8 | portée d'une outre |
| `CARENE.membrures_m` | 20 | écart |
| `CARENE.bordes` | 96 | rangs autour de la coque |
| `DERIVE.murRayon_m` | 100 | rayon moyen du mur de lumière |
| `DERIVE.relief` | 0.35 | part gardée du relief |
| `DERIVE.plat_m` | 17 | à plat autour du chemin |
| `DERIVE.raccord_m` | 14 |  |
| `DERIVE.vasque_m` | 12.5 | rayon du cratère de la Graine |
| `DERIVE.vasqueFond_m` | 3 |  |
| `DERIVE.maisons` | 14 |  |
| `DERIVE.maison_m` | 4 | rayon |
| `DERIVE.ecart_m` | 10 | du chemin au milieu d'une maison |
| `DERIVE.lanternes_m` | 0 | allumées en deçà de cette abscisse |
| `DERIVE.marches` | 9 | éclats à grimper |
| `DERIVE.marche_m` | 1.5 | un saut en franchit 2,5 |
| `DERIVE.metier_m` | 12 | hauteur du Premier métier |
| `DERIVE.herbes` | 1900 | touffes |

## [ourlet-demeures]

La Salle des plans (ou5) et la Cité enfouie (ou7) (EVO-17e, `docs/mondes/ourlet.md`).

| Clé | Valeur | Unité / rôle |
|---|---|---|
| `OURLET_DEMEURES.couloir_m` | 34 | distance axe du puits → entrée (m) |
| `OURLET_DEMEURES.marche_m` | 0.42 | hauteur d'une marche tisserande (m) |
| `OURLET_DEMEURES.plans.rayon_m` | 8 | rayon de la salle ronde (m) |
| `OURLET_DEMEURES.plans.hauteur_m` | 9.2 | hauteur sous coupole (m) |
| `OURLET_DEMEURES.plans.galerie_m` | 4.2 | altitude de la galerie en hauteur (m) |
| `OURLET_DEMEURES.cite.rue_m` | 3.8 | largeur d'une rue couverte (m) |
| `OURLET_DEMEURES.cite.voute_m` | 7.4 | hauteur de voûte d'une rue (m) |
| `OURLET_DEMEURES.cite.etage_m` | 3.4 | hauteur du second niveau (m) |
| `OURLET_DEMEURES.cite.porte_s` | 1.6 | manœuvre des portes de la Cité (s) |

## [balise-salles]

La Salle d'émission (ba2) et la Chambre de veille (ba5) (EVO-17e, `docs/mondes/frimas.md`).

| Clé | Valeur | Unité / rôle |
|---|---|---|
| `BALISE_SALLES.emission.z_m` | -54 | position Z dans la tour creuse (m) |
| `BALISE_SALLES.emission.y_m` | -12.4 | plancher dans la tour creuse (m) |
| `BALISE_SALLES.emission.rayon_m` | 4.6 | demi-largeur de la salle (m) |
| `BALISE_SALLES.emission.haut_m` | 5.8 | hauteur sous l'arche (m) |
| `BALISE_SALLES.veille.y_m` | 96.8 | plancher sur la paroi de l'anneau (m) |
| `BALISE_SALLES.veille.z_m` | -12.8 | axe Z hors de l'anneau (m) |
| `BALISE_SALLES.veille.rayon_m` | 3.9 | rayon de la chambre (m) |
| `BALISE_SALLES.veille.haut_m` | 4.6 | hauteur sous la voûte (m) |

## [souvenances]

Les silhouettes de fil (EVO-17f, `docs/mondes/souvenances.md`).

| Clé | Valeur | Unité / rôle |
|---|---|---|
| `SOUVENANCES.tissage_s` | 1.5 | le fil se tisse (s) |
| `SOUVENANCES.detissage_s` | 2 | le fil se défait (s) |
| `SOUVENANCES.melange_s` | 1.2 | passage d'un geste au suivant (s) |
| `SOUVENANCES.effiloche_m` | 1.5 | le joueur si près défait la silhouette, jusqu'à la boucle suivante (m) |
| `SOUVENANCES.effiloche_s` | 0.9 | temps qu'elle met alors à se défaire (s) |
| `SOUVENANCES.naissance_m` | 3 | aucune ne naît plus près du joueur (m) |
| `SOUVENANCES.dos_m` | 7 | ni dans son dos à moins de cette distance (m) |
| `SOUVENANCES.vue_m` | 90 | au-delà, elle n'est pas dessinée (m) |
| `SOUVENANCES.auteur_m` | 2.8 | taille de l'auteur d'un écrit (m) |
| `SOUVENANCES.reste_s` | 4 | il reste, une fois le carnet baissé (s) |
| `SOUVENANCES.pres_m` | 6 | du nœud à l'auteur, au plus (m) |
| `SOUVENANCES.fil_m` | 0.011 | largeur du fil (m) |
| `SOUVENANCES.fil_part` | 0.0022 | largeur la plus petite, en part de la distance |
| `SOUVENANCES.graine.place_deg` | 14 | place sur le balcon du Métier, depuis le nœud (°) |
| `SOUVENANCES.graine.regard_m` | 11 | en deçà, elle tourne la tête vers le joueur (m) |
| `SOUVENANCES.graine.tourne_s` | 2.4 | elle met ce temps à la tourner (s) |
| `SOUVENANCES.graine.garde_s` | 6 | elle la garde ainsi (s) |

## Registre des patchs

| Patch | Date | Changement | Raison |
|---|---|---|---|
| PATCH-001 | 2026-12-04 | `doNotSyncBoundingInfo` retiré des corps | Boîtes englobantes figées à la position de départ : le frustum culling cachait les corps qui avaient bougé (Bobine invisible). Vu au test de fumée. |
| PATCH-002 | 2026-12-04 | Repli WebGL2 **en cours de partie** après 3 pertes du périphérique WebGPU | En Chrome headless (WebGPU logiciel), le périphérique se perdait en boucle et le rendu s'arrêtait. Le repli n'existait qu'au démarrage. |
| PATCH-003 | 2026-12-04 | La caméra vise le **côté jour** du corps choisi | Les corps apparaissaient presque noirs (côté nuit). |
| PATCH-004 | 2026-12-04 | Garde-fou de distance sur le huit de la Navette | Diapason et Soufflet se rapprochent en fin de boucle : les lobes frôlaient Soufflet et le passage au plus près tombait à 726 s au lieu de 960 s. |
| PATCH-005 | 2026-12-04 | Zone d'influence d'une lune plafonnée à 45 % de la distance au(x) parent(s) | Bobine (et la Navette à 300 s) « volait » la surface d'Osier (de Diapason) : le joueur changeait de repère et tombait. |
| PATCH-006 | 2026-12-04 | Altitude des écorces = hauteur radiale exacte, pas la SDF | La SDF d'écorce est volontairement sous-estimée (×0,85, tracé sûr) : le vaisseau posé se croyait sous le sol et ne décollait pas. |
| PATCH-007 | 2026-12-04 | Poussée verticale = poussée principale (14 m/s²) | Avec la poussée latérale (7), le vaisseau ne pouvait pas décoller d'un corps à 9 m/s². |
| PATCH-008 | 2026-12-04 | Balises de lieux en losanges flottants (10–14 m) | Au réveil, l'œil était **dans** le pilier du Hamac : écran uniformément beige. |
| PATCH-009 | 2026-12-04 | Enroulement des tuiles inversé (main gauche, Babylon) | Le sol proche était éliminé par le culling : on voyait les étoiles sous ses pieds et l'intérieur de l'autre hémisphère. |
| PATCH-010 | 2026-12-04 | `ORIENTATION_DEG.osier` = −133° | Le réveil au Hamac se faisait en pleine nuit. |
| PATCH-011 | 2026-12-04 | Pose des lieux intérieurs : pas réduit et repli sur le point le plus proche | Le tracé sautait la coque fine percée de Maille (champ non 1-lipschitzien) ; l'entrée est posée au bord d'une ouverture. |
| PATCH-012 | 2026-12-10 | Service worker : cache puis revalidation pour les fichiers sans empreinte (modèles, textures, décodeurs) ; cache `newship-v2` | En « cache d'abord » strict, un modèle mis à jour (même nom) n'aurait jamais été rechargé. |
| PATCH-013 | 2026-12-10 | Scaling de départ et budget de frame tirés du **préréglage** (`PREREGLAGES`) au lieu de `PERF.scalingPC` / `scalingMobile` | EVO-06 : la cible PC est la GTX 960 (Haut, scaling 1) et le S25 Ultra (Moyen, 1,5) ; le joueur peut changer de niveau au menu. |
| PATCH-014 | 2026-12-23 | Tuiles : la plus grande erreur d'écran d'abord, au lieu du parcours en profondeur | Le plafond de 400 tuiles était toujours atteint avant d'arriver au sol proche : au Hamac, aucune tuile du niveau le plus fin. |
| PATCH-015 | 2026-12-23 | Losanges flottants supprimés (annule PATCH-008) | Q-ART-08 : un secret est toujours porté par un objet physique, posé ou accroché à une surface. |
