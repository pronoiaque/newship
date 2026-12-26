# Plan de jeu — NewShip (J-5)

> Validation de bout en bout de l'histoire : du réveil au Hamac (`os12`, `00:00`) aux trois fins (`semer`, `denouer`, `transmettre`).
> Données validées par zod (`src/content/planDeJeu.ts`) : `content/plan-de-jeu.json`.
> Tests découpés par boucle : `tests/jeu/rejeu/`.

## Méthode

Chaque boucle est rejouée depuis `t = 0` à `os12` avec :

- le vrai `Monde` (rails analytiques, formes SDF, pièces mobiles, respiration, banquise, cocon) ;
- le vrai `Savoir` (les boucles précédentes chargent uniquement les savoirs réellement révélés par leurs lieux, sans manque) ;
- le vrai `Joueur` et la vraie pesanteur (`src/physique/joueur.ts`) pour tous les parcours à pied, sauts, jetpack, apesanteur et traversées ;
- le vrai `Suiveur` (`src/jeu/itineraires.ts`) sur `content/itineraires.json` pour Osier (`os1`, `os2`, nacelle `NACELLE.trajet_s = 9 s`) ;
- le vrai `ShipAutopilotService` et le vrai `Vaisseau` (`src/pilotage/`) pour tous les trajets interplanétaires, avec une marge explicite `MARGE_POSE_S = 15 s` pour passer de `SETTLE` à posé ;
- un saut suborbital réaliste basé sur `enveloppe` (`src/pilotage/guidage.ts`) et `MARGE_SAUT_S = 12 s` pour les grands déplacements sur un même astre sans mécanisme à pied imposé ;
- le vrai `VoyageFil` (`devidoir → rouet` à `14:00`, `carene → derive` devant `ca14`) ;
- le vrai `SeuilGraine` et le vrai `Cornet` pour jouer les trois accords devant le voile de la Graine.

## Écarts relevés entre le lore/contenu et le moteur

Aucun blocage absolu n'empêche d'atteindre les trois fins, mais cinq écarts factuels ont été relevés et consignés dans `content/plan-de-jeu.json` :

1. **`li2` (La Cité givrée, Lisière)** : `content/universe.json` et `docs/LORE.md` annoncent `08:00 → 13:00` (`480..780 s`), mais la dalle `li2` reste enfouie sous la glace jusqu'à environ **`658 s` (`10:58`)** (`sdf(480) = -12,92 m`, `sdf(600) = -5,81 m`, `sdf(658) = -0,50 m`) et reste dégagée après `780 s` (`gel_s = 600 s`).
2. **`dv2` (Le Mécanisme, Dévidoir)** : la porte est annoncée à `09:20` (`560 s`), et devient libre de collision (`sdf > 0,5`) à **`563 s` (`09:23`)**.
3. **`di2` (La Faille du Chant, Diapason)** : la Faille ne s'ouvre pas à chaque Chant de 90 s, mais à la **figure 0 (`t % 270 ∈ [0, 12]`)** et aux derniers Chants (`1080`, `1175`, `1265 s`), tandis que le Pont de prismes (`di6`) ne porte qu'à la **figure 1 (`t % 270 ∈ [90, 102]`)**.
4. **`fr1` (Frimas, `duree_max_atmo_s: 90`)** : `ATMOSPHERES.frimas.givrante` vaut `true`, mais le froid ne givre que la visière du scaphandre (plafonné à `FRIMAS.visiere`, mortel seulement dans une faille ou le puits de `fr3` après `18:00`) ; la coque de la Nasse (`src/physique/vaisseau.ts`) n'applique pas encore de limite de 90 s dans l'atmosphère de Frimas.
5. **`ba5` (La Chambre de veille, Balise)** : l'alignement sur la Graine et l'émission du faisceau se font bien à `20:30` (`1230 s`), mais le support physique de `ba5` est déjà lisible avant `1230 s`. Le plan et le test attendent tout de même `1230 s` et vérifient l'émission réelle.

Autre observation de navigation : le fil `carene-derive` dépose le joueur à **97,8 m** de `de1` (en `abscisseFront = 76,6 m`, indice 8/211 du chemin) ; un éclat de roche impose un petit contournement latéral à pied pour atteindre `de1`. Sur Frimas, pour aller de `fr5` à `fr6`, il faut repasser par `fr4` pour rester sur le plancher surélevé de la Station.

## Mesures réelles par plan

### Plan `semer` (9 boucles, 43 lieux critiques, fin `semer`)

| Boucle | Contenu | Fin dans la boucle |
|---|---|---|
| B0 | Osier (`os1`, `os2`) → Escarbille (`es1`, `es2`) | `06:22` (`382,9 s`) |
| B1 | Lisière (`li1`, `li2`, `li3`) | `11:44` (`704,9 s`) |
| B2 | Ourlet (`ou1`, `ou2`, `ou3`) → Maille (`ma2`, `ma1`) | `17:59` (`1079,7 s`) |
| B3 | Diapason (`di1`, `di6`, `di7`, `di2`, `di3`) | `10:42` (`642,5 s`) |
| B4 | Soufflet (`so1`, `so5`, `so6`, `so3`) | `09:52` (`593,0 s`) |
| B5 | Reflux (`re1`, `re4`, `re6`, `re2`, `re3`) | `16:16` (`976,2 s`) |
| B6 | Bourre (`fu1`, `fu4`, `fu5`, `dv1`, `dv2`, `dv4`, fil `14:00`, `ro1`, `ro2`, `ro3`) | `15:43` (`943,2 s`) |
| B7 | Exode (`ca1`, `ca14`, fil, `de1`, `de2`, `de5`, `de7`) | `18:06` (`1086,3 s`) |
| B8 | Graine (`gr1`, `gr2`) → **`semer`** | `20:14` (`1214,2 s`) |

### Plan `denouer` (8 boucles, 43 lieux critiques, fin `denouer`)

| Boucle | Contenu | Fin dans la boucle |
|---|---|---|
| B0 | Osier (`os1`, `os2`) → Soufflet (`so1`, `so5`, `so6`, `so3`) | `13:54` (`834,1 s`) |
| B1 | Bourre (`fu1`, `fu4`, `fu5`, `dv1`, `dv2`, `dv4`, fil `14:00`, `ro1`, `ro2`, `ro3`) | `15:43` (`943,2 s`) |
| B2 | Diapason (`di1`, `di6`, `di7`, `di2`, `di3`) | `10:42` (`642,5 s`) |
| B3 | Escarbille (`es1`, `es2`) → Lisière (`li1`, `li2`, `li3`) | `11:44` (`704,9 s`) |
| B4 | Maille (`ma2`, `ma1`, éclipse de `07:13`) → Ourlet (`ou1`, `ou2`, `ou3`) | `13:33` (`814,0 s`) |
| B5 | Exode (`ca1`, `ca14`, fil, `de1`, `de2`, `de5`, `de7`) | `18:06` (`1086,3 s`) |
| B6 | Reflux (`re1`, `re4`, `re6`, `re2`, `re3`) | `16:16` (`976,2 s`) |
| B7 | Graine (`gr1`, `gr2`) → **`denouer`** | `20:14` (`1214,2 s`) |

### Plan `transmettre` (11 boucles, 57 lieux, fin `transmettre`)

Reprend B0..B7 de `semer` puis ajoute :

| Boucle | Contenu | Fin dans la boucle |
|---|---|---|
| B8 | Frimas (`fr1`, `fr3`, `fr4`, `fr5`, `fr6`) | `05:42` (`342,2 s`) |
| B9 | Grésil (`gs3`, `gs4`, `gs5`) → Balise (`ba1`..`ba5`, alignement `20:30`) | `20:30` (`1230,0 s`) |
| B10 | Graine (`gr1`, `gr2`, `gr4`) → **`transmettre`** | `21:00` (`1260,7 s`) |
