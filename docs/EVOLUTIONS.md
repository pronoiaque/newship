# EVOLUTIONS — refontes

> Autorité la plus haute (devant `VALEURS.md`, le prompt et le code).
> Cycle : `conçue → en cours → intégrée` (ou `abandonnée`).
> **Une évolution `conçue` ne se code jamais sans le feu vert de l'auteur.**

| EVO | Titre | Statut | Jalon |
|---|---|---|---|
| EVO-01 | Socle M1 : moteur WebGPU/WebGL2, scaling adaptatif, origine flottante, système orbital de Verlet | **intégrée** (en revue, PR M1) | M1 |
| EVO-02 | Synthèse vocale (Piper au build, babil tisserand) | en cours : babil et Web Speech intégrés, 658 répliques Piper enregistrées (`docs/VOIX.md`) | M5–M6 |
| EVO-03 | Portage complet du générateur d'univers en TypeScript (données + rendu de LIEUX.md et GRAPHE.md) | conçue | à décider |
| EVO-04 | Moteur et UX d'ensemble : rails analytiques, horloge et rendez-vous du lore, repères, sphères d'influence, machine d'états du contact, cockpit et casque diégétiques | **intégrée** le 2026-12-04 (PR « jeu complet » ; Q&R : 17 R, `docs/MOTEUR-UX.md`) | M2–M5 |
| EVO-05 | Relief modelé : forme SDF unique par corps (rendu, collision, pose, instruments), sphère-cube en quadtree + volumes, transitions point → imposteur → globe → sol, contrôleur de personnage sur relief, relief daté | **intégrée** le 2026-12-04 (PR « jeu complet » ; Q&R : 13 R, `docs/RELIEF.md`) | M2–M5 |
| EVO-06 | Monde vivant : direction artistique 3D, village de Claie (≈ 140 constructions, 8 quartiers), PNJ incarnés avec personnalité de mouvement et routines, secrets ancrés et itinéraires générés par seed et testés, intérieur de la Nasse, pipeline d'assets libres ; cible GTX 960 | **conçue** le 2026-12-10 (Auto Q&R : 15 R, `docs/MONDE-VIVANT.md`), attend le feu vert | M7+ |

## EVO-01 — Socle M1

- **Modèle physique** : système héliocentrique hiérarchique. Chaque corps dynamique est
  intégré (velocity Verlet, 60 Hz, accumulateur × GAME_SPEED) **relativement à son
  parent**, qui est la seule gravité qu'il subit. Corps cinématiques (Navette en huit, Bulle,
  Fanal, stations, épaves) : trajectoires imposées.
- **Rendu** : coordonnées physiques en double précision, rendu relatif à une origine
  flottante recentrée sur la cible au-delà de 1 km ; profondeur inversée.
- **Vérifié** : 30 min simulées sans dérive (rayon < 0,1 %, énergie < 1e-6), périastre de la
  Graine à 20:15 ± 2 s, test de fumée de 60 s sans erreur console.
- **Non fait en M1** (prévu) : vaisseau, caméra continue, entrées et joystick (M2) ; Havok
  et collisions (M3) ; LOD planétaire (M2–M3) ; PWA (M6).

## EVO-03 — Portage du générateur (conçue)

En M1, seul le **validateur** a été porté en TypeScript (`tools/lib/universeCheck.ts`,
exécuté en CI). Les données source (`tools/m0/univers_data.py`) et le rendu des documents
restent en Python : les porter n'apporte rien tant que l'univers ne bouge pas. À décider
le jour où l'on modifie l'univers (M5 au plus tard).

## EVO-07 à EVO-16 — Les autres mondes (conçues)

Voir [PLAN-EVO-07-MONDES.md](PLAN-EVO-07-MONDES.md) et `docs/mondes/`. Feu vert requis.

## EVO-19 — Les bêtes des autres mondes (en cours)

Feu vert le 2026-12-31. Cinq astres, une conduite par espèce, réglée sur l'horloge du lieu : voir
[FAUNE.md](FAUNE.md). Codée et testée ; reste à la mesurer sur de vraies machines.
