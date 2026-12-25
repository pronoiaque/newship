# RELIEF — corps modelés, transitions et déplacement au sol (EVO-05, **feu vert le 2026-12-04**)

> Demande de l'auteur : reprendre et améliorer nettement le relief et la physique du déplacement
> sur le relief, surtout à pied ou en scaphandre. Éviter « une sphère avec des polygones posés
> dessus » et des collisions non gérées : les corps doivent être **modelés** (procéduralement).
> L'approche depuis l'espace passe d'un point au corps modelé par des transitions, méthode
> décrite dans un ancien livrable (EVO-E §E.1), **à améliorer**.
>
> Complète `docs/MOTEUR-UX.md` (EVO-04) : repères, machine d'états du contact, horloge.
> Rien n'est codé ; le Q&R du §9 attend l'auteur.

**Sources relues** :
- Echo Solaris v2.3 :
  - EVO-E (§E.0 à E.8) ;
  - registre PATCH-006 à 014 ;
  - résumé PATCH-021 à 029 et bugs latents (ETAT après PATCH-029) ;
  - EVO-G et EVO-H ;
  - passation « collisions et vue continue » v2 et propositions EVO-G/H ;
  - prompt v4.2 (`BiomeTerrain`).
- Timber Hearth r178 : `terrainHeight`, `groundR`, puits zéro-G, boucle de déplacement.
- `content/universe.json` et `docs/LORE.md` §4.

---

## 1. Ce que les anciens livrables ont appris (et ce qu'ils n'ont pas résolu)

| # | Constat | Payé par | Conséquence pour NewShip |
|---|---|---|---|
| R1 | **Le « ballon à méridiens »** : chaque corps était une sphère UV (`SphereGeometry 48×36`, puis 128×96 dans Timber Hearth) déformée par un bruit. Résultat : pôles pincés, lignes de latitude visibles, même aspect de près et de loin. | EVO-E §E.0, PATCH-012 | **Aucune sphère UV.** Une sphère-cube subdivisée à la demande (§4), dont les sommets sont des échantillons exacts de la forme. |
| R2 | **Une seule formule de relief pour le rendu et la marche** a supprimé la divergence. Elle n'a pas pu exprimer grottes, arches ni intérieurs : Timber Hearth a dû **désactiver la collision le long d'un axe** pour son puits, puis repousser le joueur contre un cylindre codé à part. | PATCH-007, TH EVO-2 | Garder la source unique, mais en faire un **champ de distance signé** (SDF) capable de volumes (§2). |
| R3 | **Le décor « posé » sur la sphère** (cristaux, monolithes, collines-meshes de TH, GLB d'Echo) était enterré ou lévitait, invisible en approche puis surgissait, et **ne collisionnait pas**. Trois patchs pour le poser, un pour l'afficher à temps. | PATCH-013, 014, 022, 029 | Le **décor naturel fait partie de la forme** (rochers, crêtes, arches). Les objets instanciés ont une **collision SDF** et une apparition par fondu (§5). |
| R4 | **Le LOD à 4 niveaux** (point, sphère unie, sphère texturée, terrain bosselé) **avec seuils en multiples du rayon** : seuils faux d'un facteur 3 sur la géométrie réelle, sprite carré, couleurs qui changent au passage MED → HIGH, « pop » du décor. | PATCH-011, 012, 013 | Bascule à **l'erreur projetée en pixels**, **géomorphing**, et **même fonction de matière** à tous les niveaux (§4). |
| R5 | **La règle « LOD purement visuel »** a été la bonne décision : collision et marche ne dépendent jamais de la géométrie affichée. | EVO-E §E.0.3 | Reprise et **durcie** : la collision ne lit **jamais** un maillage affiché, elle interroge la forme (§6). |
| R6 | **Repère monde / repère du corps** : terrain évalué dans le mauvais repère, ±15 m d'écart après 10 min ; sol qui défile sous le joueur immobile. | PATCH-013, 014, 026 | Déjà réglé par EVO-04 §3.1 : la forme s'évalue **uniquement en coordonnées du corps**. |
| R7 | **La marche par quaternion sur la sphère** (PATCH-006) est saine pour une boule, mais elle suppose que « le haut » est radial. Elle ne marche plus sur Bobine (gravité vers les fils), Fuseau (centrifuge) ou la Carène (pesanteur qui bascule). | PATCH-006, LORE §4 | Le haut est **l'opposé de la gravité locale** (champ), pas le rayon ni la normale du sol (§6.2). |
| R8 | **Timber Hearth** : le joueur est **recollé au rayon du sol à chaque frame** (pas de vraie collision), la vitesse ignore la pente (on gravit une falaise à 7 m/s), la lune n'a pas de relief (rayon nominal). | TH boucle de déplacement | Contrôleur de personnage **à capsule**, pentes, marche, collage au sol (§6). |
| R9 | **Les propositions EVO-G** (GJK/EPA, octree, impulsions séquentielles, Web Workers) n'ont jamais été codées : trop ambitieuses. Leurs exemples supposaient un **sol plat** (`terrain.getHeight(x, z)`, `ship.pos.y`), faux sur une planète. | Passation EVO-G/H | Une **requête de distance** suffit pour le joueur et le vaisseau. Elle est exacte sur une sphère et donne gratuitement la détection continue (§6.4). |
| R10 | **Le prompt v4.2** faisait de la surface une **scène locale plate** (`BiomeTerrain`, plan texturé), en rupture avec la planète vue d'en haut. | v4.2, EVO-E §E.0.4 | Déjà exclu (vue continue). Rappel : **une seule géométrie** du corps, de l'orbite aux pieds. |

**Ce que les anciens livrables n'avaient pas** :
- des volumes (grottes, intérieurs) : 0 ;
- un relief qui change avec le temps ;
- une collision du décor ;
- un critère de LOD fondé sur ce que voit le joueur ;
- un contrôle de pente.

Or NewShip en a besoin :

## 2. Ce que le lore exige du relief (mesuré dans `universe.json`)

- **81 lieux sur 262 (31 %) sont des intérieurs**, sans position de surface : Carène 11, Ombrelle
  11, Bulle 8, Maille 7, Graine 6, Navette 5, Diapason 4, Rouet 4, Balise 4… Une carte de
  hauteurs ne peut pas les porter.
- **Formes non sphériques** :
  - Fuseau (fuseau, pesanteur centrifuge vers les pointes) ;
  - Rouet (roue qui tourne, entrée alignée toutes les 60 s) ;
  - Maille (sphère creuse percée d'hexagones) ;
  - Navette (lune fuselée) ;
  - Bobine (lune **enroulée de fils** sur lesquels on marche, tête en bas compris) ;
  - stations et épaves.
- **Relief qui change avec le temps** :
  - Diapason : croûte de cristal **creuse**, traversable 12 s toutes les 90 s ;
  - Ourlet : des pans d'anneau tombent à 06:30, 12:00 et 17:30 et **creusent des puits** ;
  - Reflux : les structures **se reconstruisent**, le Pont n'est entier qu'entre 15:00 et 19:00 ;
  - Frimas : **des îles coulent** à 18:00 ;
  - Cendre : avalée à 15:00.
- **Petits mondes très courbes** (chiffres de VALEURS M1) :

| Taille | R | g | Vitesse de satellisation √(gR) | Flèche d'une dalle plane de 64 m | Horizon (œil à 1,6 m) |
|---|---|---|---|---|---|
| moyenne (Osier, Diapason…) | 400 m | 9 | 60 m/s | 1,3 m | 36 m |
| petite (lunes) | 120 m | 4 | 22 m/s | 4,3 m | 20 m |
| minuscule (la Bourre) | 45 m | 1,5 | **8,2 m/s** | 11 m | 12 m |

  Trois conséquences :
  - **une collision par carte de hauteurs plane locale (heightfield Havok) est fausse de 4 à 11 m** sur les lunes et la Bourre ;
  - **courir à 10 m/s (EVO-04 Q-MOT-11) satellise le joueur** sur la Bourre ;
  - l'horizon est à quelques dizaines de mètres : la courbure *est* le paysage.

## 3. Principe : une forme par corps, source unique de vérité

Chaque corps a une **recette procédurale** déterministe (graine = id du corps, paramètres du
lore) qui définit un **champ de distance signé** :

```
forme(p, t) → distance signée (m) au solide le plus proche, en coordonnées du corps
              (< 0 dans la matière, > 0 dans le vide) ; t = horloge de boucle (EVO-04 §3.4)
matière(p, t) → { roche, argile, cristal, givre, fibre, bois tressé, … } + poids
gravite(p, t) → vecteur (champ local, EVO-04 §3.2) — séparé de la forme
```

**Tout** interroge ces fonctions, et seulement elles :

| Consommateur | Usage |
|---|---|
| Rendu (tuiles, volumes, imposteur) | sommets = échantillons exacts de `forme`, couleurs = `matière` |
| Joueur, vaisseau | contact, pente, altitude, détection continue (§6) |
| Lieux et décor | pose par requête exacte (projection sur la surface) |
| Instruments | altimètre (« sol réel »), radar, mini-globe, carte |
| Tests | toutes les vérifications du §8 |

### 3.1 Construction d'une recette (bibliothèque `src/world/forme/`)

Une recette **compose des briques** avec des opérations lisses (union, soustraction et
intersection adoucies, `smin`) :

1. **Écorce** (planètes, lunes, Cendre) : `|p| − (R + h(dir))`, avec `h` composé de :
   - bruit fBm **déformé** (domain warping) pour les collines, crêtes en bruit « ridged » ;
   - **terrasses** et paliers (falaises d'argile d'Osier) ;
   - **cratères** avec rebord (repris de Timber Hearth, généralisés) ;
   - **rochers et blocs** : tampons de Worley (voronoï) intégrés à `h`, donc présents à tous les
     niveaux de détail et collisionnables par construction ;
   - **terrasses de gameplay** aplanies (village de Claie, rampe d'envol, lieux) : l'idée des
     `FLAT_SPOTS` de Timber Hearth, avec un raccord lissé ;
   - masques de **biome** par corps (face vitrifiée et face gelée de Lisière, dunes d'Ourlet,
     canyons de Soufflet).
2. **Volumes** (grottes, arches, puits, galeries, cavité de Diapason) : primitives SDF (capsules,
   tores, boîtes arrondies, tubes balayés le long de courbes), **soustraites** de l'écorce avec
   bruit de paroi. Une grotte est un trou dans la forme, pas un décor posé.
3. **Corps et structures non sphériques** :
   - Fuseau : fuseau creux ;
   - Rouet : tore et rayons, en rotation ;
   - Maille : coque sphérique moins un pavage hexagonal ;
   - Navette : ellipsoïde fuselé ;
   - Bobine : noyau plus **fils** (tubes enroulés) ;
   - stations et Carène : CSG de primitives pures pour les Tisserands, tressages balayés pour
     les Vanniers. C'est le style « rustique-cosmique » du prompt, que le SDF rend
     naturellement.
4. **Termes datés** `t` :
   - croûte de Diapason « passable » pendant le Chant ;
   - puits d'Ourlet présents à partir de leur heure de chute ;
   - Pont de Reflux reconstruit selon `t` ;
   - îles de Frimas qui s'enfoncent à 18:00 ;
   - Cendre qui fond.

   Chaque terme a **deux états précalculés** (avant et après), et la bascule passe par la table
   des rendez-vous (`horloge.json`).

Les recettes sont du **code TypeScript** (une recette par corps, `src/world/forme/recettes/`), les
paramètres chiffrés sont dans `VALEURS.md §[relief]`. Le même code tourne dans le jeu, dans les
Web Workers de maillage et dans les tests Node.

### 3.2 Ce qui n'est **pas** dans la forme

Le gazon, la poussière, le pollen et les fibres au vent restent visuels (normal map,
instances sans collision). Leur amplitude est plafonnée à **5 cm**, pour qu'on ne voie jamais un
pied « dans » un détail sans collision.

## 4. Transitions de l'espace au sol (EVO-E §E.1 refondue)

L'ancien découpage (point, sphère unie, sphère texturée, terrain) est gardé dans l'esprit.
Chaque niveau **dérive de la même forme** et la bascule ne se voit plus :

| Niveau | Taille à l'écran | Rendu | Ce qui corrige l'ancien |
|---|---|---|---|
| **N0 Point** | < 3 px | point lumineux rond, **luminosité photométrique** (albédo moyen × phase éclairée), au moins 1 px | sprite carré (PATCH-012) ; le corps a déjà sa vraie couleur |
| **N1 Disque** | 3 à ~96 px | **imposteur** : un quad sur lequel un shader lance un rayon vers une sphère et lit des textures **cuites depuis la recette** (couleur, normale, hauteur ; cube-map 6 × 256² en worker). Terminateur, phase et limbe d'atmosphère justes, parfaitement rond, 2 triangles. | « sphère unie à méridiens » (LOW) ; aucune facette |
| **N2 Globe** | quand le relief dépasse ~1 px | **sphère-cube** : 6 faces de tuiles 33 × 33, sommets = échantillons de `forme`, mêmes textures cuites en couleur de base | même palette que N1 (fini le « coloré de loin, monochrome de près ») |
| **N3 Approche → sol** | — | **quadtree** de tuiles subdivisé par **erreur géométrique projetée** (≤ 1 px sur PC, ≤ 2 px sur mobile), avec **géomorphing** dans le vertex shader et jupes anti-fissures | plus de « pop » ; seuils justes pour toutes les tailles de corps |
| **N4 Volumes** | quand la caméra entre dans la sphère englobante d'une zone volumique | **maillage local** de la forme par *surface nets* (ou dual contouring pour les arêtes vives des structures) en blocs de 16³ cellules, apparition en **fondu tramé** de 0,4 s | grottes, intérieurs, fils, structures |

- **Résolution au sol** : 0,5 m entre sommets au plus fin sur PC, 1 m sur mobile ; le détail
  plus fin passe par les normal maps (pas par la géométrie). Il faut 3 niveaux de quadtree sur la Bourre, 6 sur Osier,
  8 pour la géante.
- **Matière** : `NodeMaterial` triplanaire, textures **KTX2 CC0** (roche, argile, sable, glace,
  cristal, fibre, bois tressé), mélangées par poids de `matière` portés par les sommets. La couleur
  moyenne de chaque matière sert à cuire N0/N1 : **un corps a la même couleur à toutes les distances**.
- **Atmosphère** : un seul shader de diffusion analytique, valable de l'orbite au sol. Il n'y a plus
  de coque d'atmosphère à traverser (le voile soupçonné en PATCH-012).
- **Ombres** : la planète porte son ombre (déjà prévue au budget §4.1 du prompt) ; les grottes sont
  sombres par la forme elle-même (occlusion cuite par tuile, à partir de la SDF : quelques
  échantillons le long de la normale).
- **Budget** : tuiles générées dans 2 Web Workers (1 sur mobile), cache LRU en mémoire et
  imposteurs en IndexedDB. Plafonds : 400 tuiles visibles sur PC et 200 sur mobile, avec une
  génération de tuile sous 4 ms dans un worker. Si un plafond est dépassé, la tolérance en pixels
  se relâche, comme le fait le scaling adaptatif.
- **Précision** : sommets d'une tuile relatifs à son centre (float32 court), tuile placée par
  l'origine flottante (acquis M1). La forme s'évalue en double précision côté CPU.

## 5. Décor et constructions

- **Décor minéral** : dans la forme (rochers, blocs, arches, colonnes de basalte d'Escarbille,
  aiguilles de cristal de Diapason). Il ne peut pas être enterré ni léviter, et il collisionne.
- **Décor végétal et petits objets** (saules géants d'Osier, roseaux, cristaux fins, fibres de
  Quenouille) : **instances** placées par un tirage déterministe (bruit bleu, graine du corps) et
  **projetées sur la surface** par requête exacte. Leur pente maximale et leur biome viennent de
  `matière`.
  - **Gros objets** (troncs, gros cristaux) : une **primitive SDF de collision** ajoutée à la forme
    (une capsule par tronc). On ne traverse plus un saule.
  - **Apparition** : par taille à l'écran, avec fondu tramé, si bien que rien ne « surgit » à
    l'atterrissage.
- **Constructions vannières et tisserandes** (Claie, Hune, ponts de corde, rampe, soufflets de
  Soufflet, Archive de Reflux) : **modelées en SDF** (CSG et tressages balayés) et posées sur des
  **terrasses** que la recette de l'écorce leur réserve. Elles sont maillées par N4 (arêtes
  vives) et collisionnent comme le reste.
- **Lieux** :
  - en surface : posés par `lat/lon` puis projetés sur la forme ;
  - **intérieurs** (81) : une **ancre** dans le repère de leur structure, à ajouter au générateur
    d'univers en M5 (Q-REL-09).

## 6. Se déplacer sur la forme

### 6.1 Contact par requêtes de distance (joueur et vaisseau)

- **Personnage** : capsule (rayon 0,35 m, hauteur 1,8 m).
- **Contrôleur cinématique « collide and slide »** : on applique le déplacement voulu, puis au
  plus 4 itérations :
  - on interroge `forme` aux sphères de la capsule ;
  - en cas de pénétration, on repousse le long du **gradient** de la forme ;
  - on retire la composante de vitesse qui entre dans la paroi.

  C'est exact sur une sphère, dans une grotte, sur un fil ou sous un plafond, et ne coûte
  qu'environ 20 évaluations par pas.
- **Vaisseau** : une douzaine de points de coque plus **3 patins**.
  - **Détection continue** : la forme donne directement la distance de sécurité, donc on avance
    par bonds sûrs le long de la vitesse (sphere tracing). Le vaisseau ne peut pas traverser à
    110 m/s, sans GJK.
  - **Atterrissage** : les patins échantillonnent la forme pour aligner le vaisseau. Il est refusé
    au-delà de 20° de pente, et un témoin de pente s'affiche au cockpit.
- **Havok** reste pour les **corps rigides libres**, ceux qui doivent rouler, rebondir et
  s'empiler : débris, pans d'anneau d'Ourlet qui tombent, blocs de Reflux, objets lâchés. Il
  collisionne avec des **maillages de collision** générés depuis la même forme, à résolution
  fixe et dans le repère de surface. Il n'utilise jamais une dalle plane (§2) ni le maillage
  affiché. *Cela précise EVO-04 Q-MOT-09.*

### 6.2 La verticale

- **Haut = −direction de `gravite(p, t)`**, lissée par slerp (au plus 180°/s, 90°/s par défaut).
  Ce que cela donne selon le corps :
  - sphère : le rayon ;
  - Bobine : la direction du fil le plus proche, si bien qu'on passe d'un fil à l'autre et qu'on
    finit tête en bas ;
  - Fuseau : on est plaqué vers l'extérieur et l'on marche dedans ;
  - Carène : la pesanteur bascule toutes les 3 min (rotation de 180° sur 1,5 s, annoncée par un
    grincement).
- L'**orientation** du joueur reste un quaternion **local au corps** (leçon PATCH-006/014). Il est
  composé avec la nouvelle verticale à chaque pas : il n'y a pas de singularité aux pôles, et rien
  n'est reprojeté.
- Quand la gravité est nulle ou presque (Fanal, espace), le scaphandre passe en **apesanteur** :
  il garde sa dernière orientation, et le roulis devient libre (état APESANTEUR d'EVO-04 §3.3).

### 6.3 Marche, pente, saut, jetpack

| Règle | Valeur de départ (banc M3) | Pourquoi |
|---|---|---|
| Pente marchable | < 35° | au-delà, l'adhérence ne suffit plus |
| Glissade | 35° à 50° (frottement, on peut freiner) | les falaises d'argile se descendent, elles ne se gravissent pas |
| Chute ou décrochement | > 50° | — |
| Vitesse en pente | × cos(pente) en montée, × 1,1 au plus en descente | on ne gravit plus une falaise à 7 m/s (TH) |
| Marche automatique | 0,35 m | bordures, racines, marches de Claie |
| **Collage au sol** | sonde vers le bas, 0,3 m + v·dt·tan(35°) | à faible gravité, sans collage, on décolle sur chaque bosse |
| **Plafond de vitesse au sol** | min(6 m/s marche ou 10 m/s course, **0,7·√(gR)**) | **règle de Froude** : 5,8 m/s sur la Bourre, 15 m/s sur les lunes, 42 m/s sur Osier. On ne se satellise pas en courant. |
| Saut | impulsion de 6 m/s (≈ 2 m sous 9 m/s²) | 4,5 m sous 4 m/s², 12 m sur la Bourre : le contraste est voulu (Harmonique doublée ou divisée par deux) |
| Contrôle en l'air | 20 % | — |
| Jetpack | poussée dans le repère du regard (comme l'EVA de Timber Hearth), carburant | — |
| Atterrissage du joueur | > 12 m/s : dégâts ; > 20 m/s : mort (calé au banc) | — |

### 6.4 Altitude et instruments

L'altitude est la **distance signée à la forme** sous le mobile. C'est le « sol réel », exact même
au-dessus d'une arche ou d'un puits, ce qui règle le bug latent n°3 d'Echo (altitude contre le
rayon nominal). Le radar, le mini-globe et l'altimètre lisent tous cette même valeur.

## 7. Le relief qui change avec le temps (§2)

- **Diapason** : pendant le Chant, le terme « croûte » passe en **non bloquant** pour le joueur et le
  vaisseau, et visuellement translucide et vibrant. Si la fenêtre se ferme alors que le joueur est
  *dans* la croûte, il meurt piégé (lore), et la machine d'états le détecte.
- **Ourlet** : à chaque chute, les tuiles et blocs N4 touchés sont **régénérés** à partir de l'état
  « avec puits », préparé à l'avance en worker. Le pan qui tombe est un corps Havok, qui tue qui
  se trouve dessous.
- **Reflux** : chaque élément reconstructible a une **courbe d'assemblage** `a(t)` ; sa collision
  n'existe qu'à partir de `a ≥ 1` (Pont entier de 15:00 à 19:00).
- **Frimas** : l'« océan » est une surface **non portante** (on s'enfonce, givrage) ; les îles sont des
  volumes SDF dont la hauteur suit `t` (elles coulent à 18:00). *Remplacé par EVO-16 : banquise solide
  et murs d'aurore, voir `mondes/frimas.md`.*
- **Rouet** : la roue est un repère tournant propre ; l'entrée s'aligne toutes les 60 s par
  construction de la rotation.

## 8. Tests bloquants (CI)

1. **Rendu fidèle à la forme** : à chaque niveau N2/N3, l'écart entre la surface affichée (au
   centre des triangles) et la forme reste sous l'erreur visée ; les sommets sont exacts (< 1 mm).
2. **Marche** : 2 000 pas aléatoires par corps (pentes, pôles, fils de Bobine, intérieur de
   Fuseau, grottes), pénétration maximale < 1 cm, aucun passage au travers, aucun décollage
   non voulu à faible gravité.
3. **Vaisseau** : 1 000 atterrissages à vitesses et angles aléatoires, détection continue à 110 m/s,
   aucun enfoncement.
4. **Lieux** : chaque lieu de surface est sur la forme, sur une pente < 30°, hors volume ;
   chaque ancre d'intérieur est dans le vide d'une structure atteignable.
5. **Temps** : la croûte de Diapason n'est passable que pendant les fenêtres du Chant, les puits
   d'Ourlet n'existent qu'après leur chute, le Pont de Reflux n'existe que de 15:00 à 19:00
   (rejoint les « tests lore » d'EVO-04).
6. **Transitions** : un vol enregistré de 40 km jusqu'au sol, sans fissure (étanchéité) et sans
   saut de sommet de plus de 1 px d'une image à l'autre.
7. **Déterminisme** : même graine, même empreinte (hash) des tuiles.
8. **Budget** : génération de tuile, nombre de tuiles et temps de frame sous les plafonds du §4.

## 9. Q&R à valider avec l'auteur

> **Décision de l'auteur (2026-12-04)** : les 13 réponses recommandées sont **adoptées**.
> Réponses explicites : forme SDF hybride (Q-REL-01/02), Veilleuse en lieux observés en vol
> (Q-REL-12), Frimas océan + îles + banquise (Q-REL-13) ; les 9 autres acceptées en bloc.

| # | Question | Réponse recommandée |
|---|---|---|
| Q-REL-01 | Chaque corps est-il défini par **une forme SDF procédurale** (`forme(p, t)`), source unique du rendu, des collisions, de la pose et des instruments ? | **R : oui.** |
| Q-REL-02 | Géométrie **hybride** : sphère-cube en quadtree pour les écorces, maillage volumique local (surface nets) pour les grottes, structures et corps irréguliers, plutôt que des voxels partout ? | **R : oui.** Le tout-voxel coûte trop sur tablette. |
| Q-REL-03 | Contact du joueur et du vaisseau **par requêtes de distance** (collide and slide, détection continue par sphere tracing), et Havok réservé aux objets libres avec des maillages de collision issus de la forme ? | **R : oui.** Cela précise EVO-04 Q-MOT-09 : un heightfield plan est faux de 4 à 11 m sur les petits corps. |
| Q-REL-04 | La verticale suit la **gravité locale** (fils de Bobine, Fuseau, Carène), pas le rayon ? | **R : oui.** |
| Q-REL-05 | Pentes 35°/50°, marche de 0,35 m, collage au sol, **plafond de vitesse 0,7·√(gR)** sur les petits corps ? | **R : oui**, comme cibles du banc. Cela précise EVO-04 Q-MOT-11 : 10 m/s satelliserait le joueur sur la Bourre. |
| Q-REL-06 | Transitions point photométrique → imposteur cuit → globe → quadtree, bascule par **erreur en pixels** avec géomorphing, fondu tramé pour les volumes et le décor ? | **R : oui.** |
| Q-REL-07 | Décor minéral **dans** la forme ; végétation et cristaux en instances projetées, avec collision SDF pour les gros ; gazon et poussière purement visuels (≤ 5 cm) ? | **R : oui.** |
| Q-REL-08 | **Relief daté** (Diapason, Ourlet, Reflux, Frimas, Cendre) avec deux états précalculés et régénération des tuiles touchées ? | **R : oui.** |
| Q-REL-09 | Les 81 lieux intérieurs reçoivent-ils une **ancre** dans le repère de leur structure, ajoutée au générateur d'univers en M5 ? | **R : oui.** |
| Q-REL-10 | Génération **au chargement** (workers, cache IndexedDB) plutôt que des maillages cuits au build ? | **R : oui** : déterministe, léger, hors ligne après la première visite ; seules les textures CC0 sont des fichiers. |
| Q-REL-11 | Résolution au sol de 0,5 m (PC) et 1 m (mobile), détail plus fin en normal maps ? | **R : oui.** |
| Q-REL-12 | La Veilleuse a 8 lieux **avec** une position de surface (Couronne, Protubérances, Tache sombre, Orbite rasante, Vent stellaire…), alors qu'on ne marche pas sur une étoile. Est-ce que ce sont des **lieux d'observation en vol**, déclenchés à une altitude donnée au-dessus de la direction lat/lon ? | **R : oui.** Ils n'ont aucun relief foulable ; l'altitude de déclenchement va dans VALEURS. |
| Q-REL-13 | Frimas (géante de glace) : un **océan de neige fondue non portant** (on s'y enfonce, givrage), des **îles flottantes** (Île de cristal, qui coule à 18:00), une **banquise polaire solide** (Pôle chantant), une haute atmosphère et un vortex en volumes de nuages ? | **R : oui.** *Confirmé par l'auteur le 2026-12-04.* |

## 10. Phasage (s'insère dans celui d'EVO-04)

| Étape | Contenu | Jalon |
|---|---|---|
| A | Bibliothèque SDF, recettes d'Osier et d'une lune, sphère-cube + quadtree + géomorphing, imposteur N1, contact du vaisseau (patins, détection continue), tests 1, 3, 6, 7 | **M2** (le vaisseau doit se poser sur un vrai relief) |
| B | Contrôleur de personnage (§6), verticale par champ, maillage volumique N4 (une grotte d'Osier, fils de Bobine, intérieur de Fuseau), décor instancié, tests 2 et 4 | **M3** |
| C | Relief daté (Diapason, Ourlet, Reflux, Frimas, Cendre), test 5 | **M4** |
| D | Recettes des 30 corps, intérieurs des structures (Carène, Ombrelle, Maille, Navette, Balise, Graine), ancres des 81 lieux | **M5** |
| E | Allègement mobile (plafonds, tolérances, cache) | **M6** |

## 11. Ce qui ne change pas

- Le socle M1 (moteur, scaling adaptatif, origine flottante) et les décisions d'EVO-04
  (repères, rails, horloge, zones d'influence, machine d'états, UX diégétique).
- La règle « LOD purement visuel » d'Echo Solaris, dont c'est la version stricte.
