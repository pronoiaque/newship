# MOTEUR & UX — vue d'ensemble avant M2 (EVO-04, **feu vert le 2026-12-04**)

> But : capitaliser **avant** de coder M2 tout ce qu'Echo Solaris (v2.2 → v2.3, PATCH-001 à
> 029, EVO-A à H) et Âtrebois/Timber Hearth (r178) ont coûté en tâtonnements : physique,
> référentiels, atterrissage, marche sur sphère, atmosphères, collisions, UX en jeu. Puis
> confronter le socle M1 au lore et proposer un moteur **cohérent d'un seul tenant**.
>
> Statut : **conçue** : rien n'est codé tant que l'auteur n'a pas validé le Q&R du §8.
> Sources lues : `02_Telechargements/files (11)/EVOLUTIONS.md` (EVO-A/B/D/E),
> `01_…/v "alpha3"/files/echo-solaris-v2.3/SUPERPROMPT/{VALEURS,EVOLUTIONS}.md`
> (registre PATCH-001→020, EVO-E/F/G/H), `files-29/ETAT-DU-PROJET.md` (PATCH-021→029),
> `PASSATION-COLLISIONS-VUE-CONTINUE_v2.md`, `PROMPT IA — Propositions Techniques EVO-H G`,
> `PROMPT_ECHO_SOLARIS_v4_3_1.md` (cockpit, zone basse, radar), `03_TimberHearth/src/TimberHearth_r178.jsx`.

---

## 1. Ce que l'historique nous apprend (les 12 leçons)

Chaque leçon a coûté au moins un patch, souvent plusieurs, parfois un changement de projet.

| # | Leçon | Payée par | Ce que NewShip en fait |
|---|---|---|---|
| L1 | **Calibrer hors jeu avant de jouer.** Les ordres de grandeur étaient faux d'un facteur 10 à 200 (poussée 0,022 → 0,20 → 44 ; vitesse d'atterrissage 0,35 → 3,5 ; drag 0,975 « par frame » = −78 %/s). | PATCH-001→004 | Banc de calibration **automatisé** (Vitest) avant toute prise en main ; valeurs exprimées en unités physiques (m, s, m/s²), jamais « par frame ». |
| L2 | **Changer d'échelle casse tout.** Deux EVO pensées à deux échelles : Echo orbitait 650 m **sous** la surface de l'étoile, l'Anomalie 1,7 km dedans. | EVO-A rectifiée | Un **seul** tableau d'échelle (§5) + tests de dégagement (aucune orbite, aucun périastre sous une surface, y compris l'étoile qui gonfle). |
| L3 | **La position d'un joueur au sol vit dans le repère du corps, pas du monde.** Stockée en monde, la rotation propre faisait « défiler » le sol : « attractif magnétique », 8,6 m de dérive par minute. | PATCH-013, 014, 019, 026 | Hiérarchie de repères explicite (§3.1) ; tout ce qui est posé est en **coordonnées locales du corps**. |
| L4 | **Marcher sur une sphère = composer des rotations**, pas re-projeter un déplacement cartésien (résidu → glissade, singularité aux pôles). | PATCH-006 | Locomotion par **quaternion d'orientation** local au corps ; tests de passage des pôles. |
| L5 | **Le sol réel, jamais le rayon nominal.** Pieds enterrés, objets lévitants, altitude fausse : le relief monte de 15 à 44 u au-dessus du rayon nominal. | PATCH-007, 014, 029 ; bug latent n°3 | Une seule fonction `terrainRadius(corps, dir)` ; altitude, contact, pose d'objets et de lieux l'utilisent **toutes**. Le LOD est purement visuel. |
| L6 | **Un seul système de coordonnées pour les lieux.** Décor et lieux narratifs étaient placés par deux formules différentes : « F » ne déclenchait jamais rien. | PATCH-008 | Lieux et décor posés depuis `universe.json` (lat/lon) par la même fonction. |
| L7 | **Pas d'état périmé réutilisé.** Un mesh joueur gardait sa position de vol : le joueur démarrait en altitude « jetpack » et traversait la planète. | PATCH-009, 013 | Chaque transition reconstruit l'état d'arrivée depuis des données sources ; tests de séquence. |
| L8 | **Les transitions doivent avoir de l'hystérésis.** Atterrissage récapturé à chaque frame → vaisseau enterré ; décollage qui retombe dans la fenêtre d'atterrissage → re-atterrissage en boucle. | PATCH-016, 018, 020, 021 ; bug latent n°1 | **Machine d'états du contact** (§3.3) avec seuils d'entrée ≠ seuils de sortie, capture unique, décollage hors fenêtre par construction. |
| L9 | **Rien ne doit se passer « pendant un fondu ».** Pendant 900 ms de transition, la planète avançait de 38 m et le vaisseau continuait de s'enfoncer. | PATCH-016, 019 ; EVO-H | **Vue continue unique** (déjà acquise dans le prompt) : aucune scène ne se démonte, aucune physique ne s'arrête. |
| L10 | **Caméra : suivre en repère local, pas par lerp absolu** d'une cible qui file à 42 m/s (flottement). | PATCH-005 | Caméra rattachée au repère de son porteur (vaisseau, casque) ; lissage seulement sur l'orientation. |
| L11 | **Une touche = une action, par contexte.** Q/D faisaient à la fois tourner et glisser (trajectoire en arc) ; flèches qui « emballent » tout. | PATCH-017, 019, 027 | Couche d'entrées à **contextes exclusifs** (§10.1 du prompt), tests de non-double-mapping. |
| L12 | **Le joueur doit toujours pouvoir retrouver son vaisseau et comprendre où il est.** « 5 minutes en arcade ×4 sans retrouver le vaisseau. » | PATCH-015, 028 ; Timber Hearth (mini-globe) | Repères permanents (§6) : boussole avec vaisseau et ▲/▼, mini-globe, balise du vaisseau. |

Et deux leçons de méthode :
- **Outil d'enregistrement en jeu** (`__SuperDebug`, touche L : capture frame par frame, export `.txt`) : c'est lui qui a débloqué les bugs que la simulation Node ne voyait pas (PATCH-017→027). → À reprendre dès M2.
- **Le changement de projet (Timber Hearth)** a montré ce qui marchait mieux en simplifiant : un **corps dominant** par position, une gravité **atténuée avec l'altitude**, un **atterrissage assisté** (touche G : redressement + freinage + descente régulée), un HUD de vol minimal mais juste (ALT / VITESSE / VERT, alerte d'approche). Ces idées génériques sont reprises ; aucun contenu d'Outer Wilds ne l'est.

---

## 2. Audit du socle M1 face au lore (mesuré, pas estimé)

Mesures obtenues en simulant les 1320 s d'une boucle avec le code de M1.

| Exigence du lore (`universe.json` / LORE §10) | M1 actuel | Écart |
|---|---|---|
| Graine au périastre, cocon ouvert 19:00–21:30 | périastre à 20:15 | **OK** |
| L'Errante au périhélie à 10:00 | jamais pendant la boucle (s'éloigne dès t = 0) | ❌ |
| Navette au plus près de Diapason à 05:00, de Soufflet à 16:00 | 04:10 et 00:47 (huit de 600 s) | ❌ |
| Éclipse de Maille toutes les 5:00, sas ouvert ≈ 40 s | toutes les 2:18, ≈ 13 s | ❌ |
| Grésil éclairée seulement de 10:00 à 12:00 (nuit polaire) | éclairée 19 min sur 22 | ❌ |
| Cendre avalée par la Veilleuse à 15:00 | reste à 4 km, jamais avalée | ❌ |
| L'ombre de l'Ombrelle rétrécit après 17:00 ; la Veilleuse se boursoufle à 20:00 | étoile de rayon fixe | ❌ |
| Balise alignée sur la Graine à 20:30 | alignée à 19:01 (par hasard) | ❌ |
| Pelote « jour éclair » : rotation 120 s ; Fuseau 20 s ; Carène bascule 180 s | 45 s ; 60 s ; 240 s | ❌ |
| Bulle suit la respiration de Soufflet (cycle 240 s) | balancement de 120 s indépendant | ❌ |
| Fil de Dévidoir qui atteint Rouet à 14:00 | les deux astéroïdes sont à des km l'un de l'autre, sans lien | ❌ |
| Trajet entre mondes voisins : 60 à 120 s (prompt §Q-M0-06) | non évaluable (pas de vaisseau) | — |

**Le champ de gravité que subira le vaisseau est faux.** Le prompt dit « le vaisseau subit tous
les corps ». Avec des planètes en 1/r (qui ne s'éteint jamais) :

| Point | Étoile | Somme des 1/r des 25 corps | Total |
|---|---|---|---|
| Entre Osier et Diapason (espace « vide ») | 0,13 m/s² | 5,6 m/s² (en norme) | 1,08 m/s², orienté vers un mélange de planètes |
| À 3 km d'Osier | 0,32 | 3,7 | 2,2 |

Dans l'espace profond, les planètes tirent **8 fois plus fort** que l'étoile, dans des directions
qui changent avec les orbites : pilotage illisible, aucune « chute » lisible vers la Veilleuse.
C'était déjà latent dans Echo Solaris (κ des planètes ≈ μ de Solhar à 3 km), jamais testé faute
de vol long. **Verdict : M1 tient ses tests, mais son calibrage ne doit pas être gelé.**

---

## 3. Architecture du moteur proposée

### 3.1 Référentiels (le cœur de tous les anciens échecs)

```
Système (double précision, origine = la Veilleuse, axes fixes)
 └── Repère d'un corps C (translaté avec C, NON tournant)      ← vol proche, orbite basse
      └── Repère de surface de C (tournant avec C : rotation propre)   ← posé, à pied, décor, lieux
           ├── Vaisseau posé  : position + orientation LOCALES à la surface
           └── Scaphandre     : quaternion d'orientation local (L4) + hauteur au-dessus du sol réel (L5)
Vaisseau (repère propre) ── cabine : le joueur assis y est figé, sans physique propre
Rendu : origine flottante recentrée sur la caméra (acquis M1)
```

Règles :
1. **Corps dominant** : chaque mobile libre (vaisseau, scaphandre en vol, sonde) est rattaché au
   corps dont la sphère d'influence le contient (la plus petite) ; sinon à la Veilleuse.
2. **Changer de repère conserve la vitesse monde** (transformation de Galilée ; + ω×r quand on
   entre ou sort du repère tournant de surface). Jamais de « téléportation » d'état.
3. Dans le repère d'un corps, on intègre : gravité du corps + **marée** des autres
   (a_autres(mobile) − a_autres(corps)), presque nulle : la planète « n'avance plus » sous le
   joueur, c'est ce qui supprime les dérives de 38 m (L9) et les tunnels.
4. **Tout ce qui est posé (vaisseau, joueur, décor, lieux) est en coordonnées de surface.** Les
   positions monde en sont *déduites* à chaque frame, jamais l'inverse (L3).

### 3.2 Gravité ressentie par le joueur

- **Corps** (planètes, lunes, étoile) : *sur rails* (voir 3.4) ; aucune force ne les déplace.
- **Mobiles** : velocity Verlet 60 Hz (acquis), champ = étoile en 1/r² **partout** + chaque
  planète/lune en 1/r **dans sa sphère d'influence**, avec un fondu (`smoothstep`) entre
  `SOI_PLEIN = 10 R` et `SOI_FIN = 15 R` (à caler au banc ; la zone pleine doit englober les orbites des lunes). Résultat attendu : dans le vide,
  une douce chute vers la Veilleuse (0,1 à 0,3 m/s²) ; près d'un monde, sa gravité domine nettement.
- **Champs locaux** (mécaniques du lore, en plus de la gravité centrale) : un registre de
  « sources de champ » datées par l'horloge :
  - Harmonique : μ × 2 pendant le Chant (12 s toutes les 90 s), × 0,5 au repos ;
  - Bobine : gravité **filaire** (attraction vers le fil le plus proche, rayon 6 m) ;
  - Escarbille : impulsion de catapulte (8 s toutes les 180 s) ;
  - Osier : brises porteuses (champ de vent ascendant, période 40 s, en atmosphère) ;
  - Fanal : zone d'apesanteur (gravité locale nulle, flottaison visqueuse façon grotte zéro-G) ;
  - Fuseau : pesanteur **centrifuge** (on marche à l'intérieur ; ω²r, rotation 20 s).

### 3.3 Machine d'états du contact (vaisseau et scaphandre)

```
ESPACE ─(entre dans l'atmosphère)→ ATMOSPHÈRE ─(alt < 150 m)→ APPROCHE ─(contact patins, |v_rel| < 3,5 m/s)→ POSÉ
  ↑                                     ↑                         │ contact trop rapide → IMPACT (dégâts, rebond)
  └──────(sortie SOI)──────────────────┘                          │
POSÉ ─(décollage : poussée > poids ET alt > 6 m)→ APPROCHE          (hystérésis : la fenêtre de sortie est au-dessus
                                                                     de la fenêtre d'entrée ; capture UNIQUE)
POSÉ ─(sas)→ À PIED ⇄ JETPACK ⇄ APESANTEUR (Fanal, espace) ─(proximité 4 m + touche)→ EMBARQUÉ
```

- Contact et altitude **toujours** contre `terrainRadius` (L5) ; collision continue (balayage)
  pour le vaisseau rapide (fini les vaisseaux enterrés à 110 m/s, PATCH-016).
- **Havok** sert aux contacts **dans le repère de surface** du corps dominant : le terrain y est
  un collider statique, donc pas de collider qui file à 40 m/s ni de tunnel. Les stations et les
  épaves ont leur propre repère.
- **Atterrissage assisté** (repris de Timber Hearth, touche maintenue) : redressement sur la
  verticale locale + annulation de la vitesse horizontale relative + descente régulée
  (2 à 18 m/s selon l'altitude). Désactivable (option « pilotage pur »).

### 3.4 Horloge et temps (pas seulement « la boucle »)

- **Une seule horloge de boucle** `t ∈ [0, 1320[`, source de vérité de tous les événements ;
  réinitialisée au réveil.
- **Corps sur rails analytiques** : position(t) calculée exactement (Kepler pour les ellipses
  autour de l'étoile, cercles en 1/r pour les lunes, trajectoires scénarisées pour la Navette, la
  Bulle, Grésil, Cendre…). Avantages décisifs :
  - déterminisme parfait d'une boucle à l'autre (le joueur peut **compter** sur 16:00) ;
  - on peut évaluer le système à n'importe quel t : prédiction de trajectoire sur la carte,
    **tests « lore »** automatiques, débogage « aller à 19:00 » ;
  - les mécaniques temporelles locales deviennent simples : **Reflux** (temps à rebours :
    évaluer t' = 2·t₀ − t dans la zone), **Remous** (micro-boucles de 30 s : instantané du joueur
    réappliqué), **Dérive** (supernova figée : rendu de l'instant 1320).
  - Le M1 garde Verlet pour les *mobiles* ; ses corps dynamiques passent sur rails (refonte locale
    de `orbitalSystem.ts`, les tests de stabilité deviennent des tests d'exactitude).
- **Rayon de la Veilleuse R★(t)** : constant jusqu'à 17:00, gonflement lent (ombre de l'Ombrelle
  qui rétrécit), **boursouflure** nette à 20:00 (avertissement), flash à 22:00. Cendre suit une
  spirale scénarisée et est avalée à 15:00.
- **GAME_SPEED** : la boucle et tout le système tournent au même facteur (sinon le lore se
  désynchronise). **Par défaut 1** : une boucle = 22 minutes réelles. Les presets restent des
  options d'accessibilité, affichées comme telles.
- **Table des rendez-vous** (`content/horloge.json`, générée depuis `universe.json`) consommée par
  le moteur, la musique, la carte et les tests.

### 3.5 Atmosphères

Bloc `physique.atmosphere` par corps : épaisseur, densité au sol (profil exponentiel), traînée,
portance (Osier), respirable ou non, **son** (étouffé dans le vide, plein en atmosphère : E.5 d'Echo),
couleur du ciel. Mécaniques datées : Soufflet respire (l'atmosphère enfle et désenfle sur 240 s, la
Bulle suit) ; Frimas givre (90 s maximum en atmosphère) ; le drag est en **1/s**, jamais par frame (L1).

---

## 4. Ce que M2 doit livrer en plus de son périmètre actuel

1. Rails analytiques et horloge (§3.4) + `horloge.json`.
2. Sphères d'influence et champs locaux (§3.2).
3. Repères et machine d'états du contact (§3.1, 3.3), atterrissage assisté.
4. **Tests « lore »** (§5) bloquants en CI.
5. Banc de calibration des 4 scénarios (prévu) **+ 2** : approche avec vitesse relative à annuler,
   marche au pôle et sur Fuseau (centrifuge).
6. Enregistreur de frames (touche L, export).

---

## 5. Calibrage orbital compatible avec le lore (proposition)

Les rayons et distances M1 sont conservés (échelle « Outer Wilds » : petits mondes, horizon
proche) ; on ajuste ce que le lore date.

| Corps | Proposition | Justification (lore) |
|---|---|---|
| Errante | ellipse e = 0,86, **périhélie à 600 s** (même calcul que la Graine), périhélie à 1 km de la surface | « périhélie 10:00 » |
| Navette | huit guidé de **période 1320 s**, phase : au plus près de Diapason à 300 s, de Soufflet à 960 s | 960 − 300 = 660 s = demi-huit : cohérent avec une seule figure par boucle |
| Maille | orbite de **300 s** autour d'Ourlet ; l'éclipse est celle de **l'anneau** (ombre ≈ 2,4 km de large → ≈ 40 s) | « sas à éclipse, 300 s / 40 s » ; l'anneau d'Ourlet existe déjà dans le lore |
| Grésil | **lune captive de l'ombre** de Frimas (cinématique, côté nuit), qui en sort de 600 à 720 s | « nuit polaire, jour 10:00 → 12:00 » |
| Cendre | spirale scénarisée de 4 km à la surface de l'étoile, **avalée à 900 s** | « Engloutissement 15:00 » |
| Veilleuse | R★(t) : 2 km → +8 % à 17:00 → +40 % à 20:00 → flash à 22:00 | Ombrelle (17:00), avertissement (20:00), Cendre (15:00) compatibles |
| Balise | placée sur la direction Veilleuse → Graine **à 1230 s** (calculée) | « alignement 20:30 » |
| Dévidoir / Rouet | co-orbitaux (même orbite, 1,5 km d'écart) ; le fil croît jusqu'à Rouet à 840 s | « jonction 14:00 » |
| Lunes | rayons d'orbite portés à 6–9 R : périodes de **4 à 7 min** au lieu de 1,6–3 min (T = 2πa/√μ) | moins de « lunes-toupies », atterrissage sur une lune jouable |
| Rotations | Pelote 120 s, Fuseau 20 s, Rouet 60 s, Carène bascule 180 s, Lisière : terminateur à 1°/min **par rapport à l'étoile** | valeurs du lore |
| Bulle | altitude liée à la respiration de Soufflet (cycle 240 s, expiration 0–120 s) | « suit la respiration » |

Tests « lore » associés : chaque ligne devient un test (instant mesuré ± 2 s), plus : aucune
orbite ni périastre sous une surface (étoile gonflée comprise), dégagement entre mondes voisins,
temps de trajet 60–120 s au banc (vaisseau à 110 m/s max, comme le PATCH-004 d'Echo).

---

## 6. UX en jeu (pas un texte en bas à gauche)

Principe : **diégétique d'abord** (instruments d'osier, de cuivre et de lanternes côté Vanniers ;
lumière géométrique côté Tisserands), surimpression minimale ensuite. Les anciens livrables
donnent déjà le vocabulaire ; on le reprend en l'unifiant.

### 6.1 Cockpit de la Nasse (en vol)
- **Instruments 3D dans la cabine** (repris du cockpit v4 : hublot, consoles, jauge en arc,
  voyants, écran phosphore, cadrans) :
  - **altimètre** et **variomètre** relatifs au **corps dominant** (sol réel) ; zone rouge de
    vitesse verticale ;
  - **vitesse relative** au corps ou à la cible verrouillée (jamais la vitesse absolue, qui ne
    veut rien dire quand tout bouge) ;
  - jauges carburant, coque, O₂ cabine ; voyants « atmosphère », « posé », « assisté » ;
  - **horizon artificiel** du corps dominant ;
  - la **lanterne-horloge** : sa flamme rougit et vacille à mesure que la boucle avance.
- **Surimpression (casque de pilote)** : réticule ; **marqueur de vecteur vitesse relative** ;
  cible verrouillée (nom, distance, **vitesse d'approche**, **temps d'arrivée**) ; alerte
  « APPROCHE RAPIDE » clignotante (Timber Hearth) ; couloir de descente pendant l'assistance ;
  « carburant épuisé : dérive balistique ».
- **Carte de bord** (écran du cockpit, jamais un écran séparé) : orrery du système à l'instant
  t (rails), **trajectoire prédite** du vaisseau sur 2 min, lieux connus et pressentis (rumeurs en
  pointillé), fils de voyage appris, chronologie des rendez-vous connus (« 16:00 Navette ↔
  Soufflet » une fois découvert).

### 6.2 Casque du scaphandre (à pied, en apesanteur)
- Vignette de casque + **liseré à la couleur du monde** (v4.3.1).
- **Boussole en bandeau** : cap, nord du corps, **vaisseau**, lieux connus ; ▲/▼ si la cible est
  plus haute ou plus basse (PATCH-028).
- **Mini-globe orthographique** (Timber Hearth) : soi, le vaisseau, les lieux, le terminateur
  jour/nuit.
- Jauges O₂ et jetpack courbées dans la visière ; indicateur de **gravité locale** (en g, flèche)
  et d'**atmosphère** (respirable / vide / givrante, son qui s'étouffe).
- Invites contextuelles uniques (une seule action par touche, glyphe du dernier périphérique
  utilisé : clavier, T.16000M, tactile).

### 6.3 Outils
- **Signalscope** : vignette, fréquences par arc, force du signal (barre + son), verrouillage.
- **Peigne** : lecture des fils tisserands (traduction + babil, `VOIX.md`).

### 6.4 Journal de bord
- **Carte des rumeurs** en graphe : nœuds connus, silhouettes « ??? » pour ce qui est pressenti
  (Timber Hearth), onglets par arc (10 arcs), mode liste ; ouvert depuis le cockpit **et** le
  casque, sans mettre le jeu en pause s'il est ouvert dans le cockpit (choix à faire, Q-UX-04).

### 6.5 La boucle vue par le joueur
- Réveil : **paupières** qui s'ouvrent dans le hamac (Timber Hearth), texte d'introduction court.
- Le temps se **voit** : la Veilleuse qui grossit et rougit, musique qui change à 20:00, ciel.
  Un compteur discret reste disponible en option d'accessibilité.
- Mort : fondu, réveil, journal intact (Q-M0-04).

### 6.6 Transverse
- Annonces lisibles (3,5 s minimum, PATCH-003), sous-titres des voix.
- Menu Échap : contrôles remappables, calibration du T.16000M (§10.1), accessibilité.
- Outils de développement : F3 (déjà en M1) + enregistreur L.

---

## 7. Ce qui ne change pas

Vision, lore, univers ×10, vue continue unique, joystick §10.1, budget de performance, méthode
VALEURS / EVOLUTIONS / PATCHS. Le M1 reste valable comme socle (moteur, scaling, origine flottante,
outillage) ; seule sa partie « orbites » est refondue (rails).

---

## 8. Q&R à valider avec l'auteur

> **Décision de l'auteur (2026-12-04)** : les 17 réponses recommandées sont **adoptées**.
> Réponses explicites : rails analytiques, zone d'influence, GAME_SPEED ×1 par défaut, journal en pause selon la situation ; les 13 autres acceptées en bloc.

| # | Question | Réponse recommandée |
|---|---|---|
| Q-MOT-01 | Les corps célestes passent-ils **sur rails analytiques** (déterministes, réglables à l'instant près) au lieu d'être intégrés par Verlet ? | **R : oui.** Verlet reste pour le vaisseau, le scaphandre et les objets libres. |
| Q-MOT-02 | Gravité des planètes : 1/r **limitée à une sphère d'influence** (fondu entre 10 R et 15 R) ? | **R : oui.** Sinon l'espace « vide » tire dans toutes les directions (mesuré : 8× l'étoile). |
| Q-MOT-03 | GAME_SPEED : par défaut **1** (boucle = 22 min réelles), presets en option d'accessibilité qui ralentissent **tout** ? | **R : oui.** |
| Q-MOT-04 | Le moteur doit-il **respecter chaque rendez-vous daté** du lore (tableau §5), vérifié par des tests bloquants ? | **R : oui.** |
| Q-MOT-05 | Maille : l'éclipse vient de **l'anneau** d'Ourlet (40 s) plutôt que de la planète (13 s) ? | **R : oui.** |
| Q-MOT-06 | Grésil : lune **captive de l'ombre** de Frimas, qui n'en sort que de 10:00 à 12:00 ? | **R : oui** (alternative : axe incliné, plus difficile à lire pour le joueur). |
| Q-MOT-07 | Cendre avalée par **spirale** (son orbite décroît) et la Veilleuse qui gonfle surtout après 17:00 ? | **R : oui.** |
| Q-MOT-08 | Lunes plus lentes (périodes de 4 à 7 min, orbites à 6–9 R) ? | **R : oui.** |
| Q-MOT-09 *(précisée par EVO-05, `docs/RELIEF.md` Q-REL-03)* | Contacts : Havok **dans le repère de surface** du corps dominant, et balayage continu pour le vaisseau rapide ? | **R : oui.** |
| Q-MOT-10 | Atterrissage **assisté** disponible (touche maintenue), désactivable ? | **R : oui.** |
| Q-MOT-11 *(précisée par EVO-05, Q-REL-05 : plafond 0,7·√(gR) sur petits corps)* | Marche : 6 m/s, course 10 m/s, saut ≈ 2 m de haut sous 9 m/s², jetpack calé au banc ? | **R : oui, comme cibles de départ du banc.** |
| Q-UX-01 | Instruments du cockpit **dans la cabine (3D)**, surimpression réduite au strict nécessaire ? | **R : oui.** |
| Q-UX-02 | Vitesses toujours affichées **relatives** au corps dominant ou à la cible ? | **R : oui.** |
| Q-UX-03 | Carte de bord avec **trajectoire prédite** et chronologie des rendez-vous découverts ? | **R : oui.** |
| Q-UX-04 | Le journal ouvert met-il le jeu en pause ? | **R : non dans le cockpit posé ou en orbite stable ; oui à pied** (sécurité). À trancher. |
| Q-UX-05 | Compteur de boucle visible en permanence ? | **R : non par défaut** (le temps se voit dans le monde) ; option d'accessibilité. |
| Q-UX-06 | Boussole en bandeau + mini-globe au casque, balise du vaisseau toujours visible ? | **R : oui.** |

## 9. Phasage proposé

| Étape | Contenu | Jalon |
|---|---|---|
| 0 | Validation de ce document (Q&R) | maintenant |
| 1 | Rails + horloge + R★(t) + `horloge.json` + tests « lore » ; recalibrage §5 (PATCH sur VALEURS) | début M2 |
| 2 | Repères, sphères d'influence, champs locaux, machine d'états, vaisseau + atterrissage assisté, banc 6 scénarios | M2 |
| 3 | Cockpit diégétique, surimpression, carte de bord, enregistreur L | M2 |
| 4 | Scaphandre : marche quaternion, jetpack, apesanteur, casque, boussole, mini-globe | M3 |
| 5 | Atmosphères complètes, mécaniques locales datées (Reflux, Remous, Soufflet, Frimas…) | M3–M4 |
| 6 | Journal-graphe, réveil, signalscope, Peigne | M4–M5 |
