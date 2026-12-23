# PLAN EVO-07 et suivantes : les autres mondes

> **Statut : conçu le 2026-12-23. Rien n'est codé**, et rien ne se code sans le feu vert d'Olivier.
> Demande d'origine : « Commence à réfléchir à une design 3d aussi évolué sur les principales autres
> planètes et lieux importants à visiter. Ajouter des EVO de génération 3D "externes" (peu voir pas
> de personnage, mais "surfaces" hyper spécifiques avec les mécanismes stellaires correspondantes. »
>
> Le niveau visé est celui d'Osier. « Externes » est compris comme « les paysages extérieurs, hors
> d'Osier ». Ces mondes sont vides ou presque : leur intérêt vient du sol, des volumes, et de ce que
> l'astre fait subir au terrain pendant les 22 minutes de la boucle.

Une fiche par monde principal se trouve dans `docs/mondes/`. Ce document donne l'ordre, les briques
communes, les budgets et les risques.

## 1. L'essentiel

1. **Le sol devient une horloge.** Sur chaque monde, un phénomène daté transforme la surface sous les
   pieds du joueur. Il doit pouvoir lire l'heure en regardant par terre.
2. **Dix EVO**, de EVO-07 (Lisière) à EVO-16 (les Confins). Les six premières couvrent 33 des
   43 lieux du chemin critique.
3. **Huit briques techniques**, construites une seule fois. La première, la _déformation datée_, sert
   à presque tous les mondes : c'est elle qui justifie de commencer par Lisière.
4. **Les données actuelles contiennent des incohérences physiques** qu'il vaut mieux corriger avant de
   modeler quoi que ce soit (§7). La plus nette : le crépuscule de Lisière n'atteint jamais la Cité
   givrée.
5. **Quatre mondes ou objets ressemblent trop à Outer Wilds**, ainsi que la structure même de la boucle
   (§6). Une autre piste est proposée pour chacun, avec les horaires du lore conservés.

## 2. Ce qui existe aujourd'hui

| Sujet | État réel dans le code |
|---|---|
| Relief | `Ecorce` (`src/monde/forme/formes.ts`) : une sphère et un bruit, avec 11 styles. L'amplitude est faible : de −9 à +8 m sur Reflux, de −36 à +25 m sur Soufflet. Aucun monde n'a encore de vrai canyon ni de grotte. |
| Relief daté | `hauteur(d, t)` et `sdf(p, t)` reçoivent déjà le temps. Trois formes s'en servent : les îles de Frimas, le sas de Maille et le cocon de la Graine. |
| Évènements | `src/monde/evenements.ts` calcule tout (Chant, souffle, éruptions, Pont, chutes…), mais `souffle()`, `eruption()`, `pontReflux()`, `citeGivree()` et `ombrelleRetrecit()` ne sont **lus par personne** hors des tests. Le Chant ne change que la gravité d'Harmonique et le son. |
| Matières | Toutes les écorces partagent `sol_details.ktx2` (herbe, argile, roche, mousse). Un sol de cristal reçoit donc de la mousse d'Osier : ces mondes _sont_ des Osier recolorés. |
| Ombres | La Veilleuse éclaire tout. Ni l'anneau d'Ourlet, ni la voile de l'Ombrelle, ni une planète ne projettent d'ombre à distance. |
| Creusements | `creusements.ts` est en cours dans le lot « creusements » (sommets, tranchées, cavités), pour Osier seulement et **sans dimension temporelle**. Lu le 2026-12-23, non fusionné. |

## 3. Quels mondes comptent le plus

Données de `content/universe.json` : 43 lieux critiques (`critique: true`) et les savoirs qu'un
**autre** corps exige pour avancer.

| Monde (avec ses satellites) | Lieux | Critiques | Savoirs exigés ailleurs |
|---|---|---|---|
| La Bourre (Fuseau, Dévidoir, Rouet, Quenouille) | 26 | **9** | carte des fils, accroche, voyage par fil |
| L'Exode (Carène, Dérive) | 26 | **6** | qui sont les Tisserands, le débat |
| Lisière et Escarbille | 19 | **5** | lecture à rebours, nature de la Graine, règle de Maille |
| Diapason, Harmonique, Navette | 26 | **5** | accord de cristal |
| Reflux et Remous | 26 | **5** | accord à rebours, le témoin |
| Ourlet, Maille, Ganse | 26 | **5** | le cocon, le créneau du périastre |
| Soufflet et Bulle | 26 | **4** | accord de souffle, horaire de la Navette |
| La Graine | 6 | **2** | (la fin) |
| Osier | 12 | 2 | (traité par EVO-06) |
| Les Confins (Frimas, Grésil, Balise, Errante) | 26 | 0 | fin secrète |
| Le Cœur (Ombrelle, Veilleuse) et Cendre | 29 | 0 | nuance du choix final |
| Bobine, Pelote, Fanal | 14 | 0 | aucun |

Trois enseignements :

- **Bobine n'est plus critique.** `PLAN-EVO-06.md` la plaçait en tête. Ses cinq lieux sont
  aujourd'hui facultatifs, et sa gravité filaire marche déjà : elle devient un petit lot joint à la
  Bourre.
- **La Bourre et l'Exode manquaient à la liste d'EVO-06.** Ils portent pourtant 15 lieux critiques,
  soit un tiers du chemin.
- Un joueur passe plus de temps sur une planète que sur un astéroïde. L'ordre retenu combine donc les
  lieux critiques, la surface à parcourir et les briques disponibles.

## 4. Les EVO, dans l'ordre

| EVO | Contenu | Critiques | Le sol y est… | Briques construites ici | Fiche |
|---|---|---|---|---|---|
| **EVO-07** | **Lisière** et Escarbille | 5 | une aube que l'on suit à pied | B1, B2, B3 (soleil) | [lisiere](mondes/lisiere.md) |
| **EVO-08** | **Diapason** et Harmonique | 5 | une plaque vibrante dont la poussière dessine les passages | B7 | [diapason](mondes/diapason.md) |
| **EVO-09** | **Soufflet** et Bulle | 4 | une marée de brume qui respire | B4 | [soufflet](mondes/soufflet.md) |
| **EVO-10** | **Reflux** et Remous | 5 | un éboulement qui remonte | B6 | [reflux](mondes/reflux.md) |
| **EVO-11** | **Ourlet**, Maille et Ganse | 5 | une étoffe trouée par la chute de son anneau | B3 (occulteurs), B5, B8 | [ourlet](mondes/ourlet.md) |
| **EVO-12** | **La Bourre**, avec Bobine | 9 | du fil, que l'on enroule et déroule | (aucune) | [bourre](mondes/bourre.md) |
| **EVO-13** | **Carène et Dérive** | 6 | un tambour qui roule, puis une explosion à l'arrêt | (aucune) | [carene](mondes/carene.md) |
| **EVO-14** | **La Graine** | 2 | la boucle elle-même, tissée en direct | (aucune) | [graine](mondes/graine.md) |
| **EVO-15** | **Cendre et l'Ombrelle** | 0 | une nuit qu'il faut suivre en courant, une ombre qui se referme | (aucune) | [cendre](mondes/cendre.md), [ombrelle](mondes/ombrelle.md) |
| **EVO-16** | **Frimas** et les Confins | 0 | un labyrinthe de givre poussé par les aurores | (aucune) | [frimas](mondes/frimas.md) |

### Pourquoi cet ordre

- **Lisière d'abord** : elle a besoin de la brique la plus réutilisée (B1) sous sa forme la plus
  simple, un front qui avance. Son savoir sert ensuite à Reflux (`F-REFLUX-SENS`) et à Maille
  (`F-MAILLE-OMBRE`).
- **Reflux avant Ourlet**, à l'inverse d'EVO-06 : les pierres qui remontent (B6) sont plus simples que
  l'anneau, qui cumule pièces mobiles, creusements datés et ombres portées.
- **La Graine après la Bourre** : son Seuil exige le voyage par fil.
- Les deux dernières EVO n'ont aucun lieu critique. Elles peuvent changer de place sans rien bloquer.

### Dépendances

```
lot « creusements » (EVO-06 S5) ──────────────┐
                                              v
EVO-07 ──> EVO-08 ──> EVO-09        B5 dans EVO-11 ──> EVO-12 ──> EVO-14
  │ B1 B2 B3                                  ^            └────> EVO-13
  ├──> EVO-10 (B6) ───────────────────────────┘
  └──> EVO-15, EVO-16 (demandent aussi B4)
```

### Découpage type d'une EVO

Une EVO tient en quatre sprints, une PR chacun, avec la définition de « fini » d'EVO-06 (CI verte,
fumée, banc, planche de captures, état du projet à jour).

| Sprint | But | Fini quand |
|---|---|---|
| **A. Le sol** | recette de relief, matières, silhouette vue de l'espace | on reconnaît le monde en deux secondes sur une capture sans légende |
| **B. L'horloge** | mécanisme daté, collision et visuel d'accord, exposition | le test « visuel = collision » passe à 20 instants de la boucle |
| **C. Les lieux** | formes 3D, accès, itinéraires des lieux critiques | le vrai `Joueur` atteint chaque lieu critique dans sa fenêtre |
| **D. L'air** | sons, lumière, particules, dangers, banc | budget tenu sur GTX 960 et S25 Ultra |

### EVO-07 en détail

| Tâche | Fichiers |
|---|---|
| Canaux de déformation, côté calcul | `src/monde/forme/deformation.ts` (nouveau), `formes.ts` (`Ecorce.hauteur`) |
| Attributs de sommet `deforme` et `normaleB`, écrits par le worker | `src/monde/forme/tuileAtelier.ts`, `maillage.ts` |
| Mêmes courbes en GLSL et en WGSL | `src/rendu/materiaux/deformation.ts` (nouveau), `sol.ts` |
| Matières propres à chaque monde | `src/monde/matieres.ts`, `src/rendu/materiaux/matieres.ts` (nouveaux) |
| Élévation de l'étoile, température, givre | `src/monde/exposition.ts` (nouveau), `src/physique/joueur.ts` |
| Rotation de Lisière : phase et sens | `src/monde/rails.ts`, `valeurs.ts` |
| Vaisseau posé qui suit un sol mobile | `src/physique/vaisseau.ts` |
| Relief et lieux de Lisière et d'Escarbille | `src/monde/mondes/lisiere.ts`, `escarbille.ts` (nouveaux) |
| Banc `?banc=lisiere` | `src/outils/banc.ts` |

**Prototype à faire en premier, avant tout le reste** : une seule tuile de Lisière qui dégèle, sur
WebGPU et sur WebGL2, avec son ombre. S'il échoue, les fiches suivantes changent.

## 5. Les briques communes

Fichiers **proposés**, qui n'existent pas encore : `src/monde/mondes/<id>.ts` (un par monde),
`src/monde/forme/deformation.ts`, `src/monde/matieres.ts`, `exposition.ts`, `ombres.ts`, `mobiles.ts` et
`chant.ts`. Tous les autres fichiers cités dans ce plan et dans les fiches existent aujourd'hui, sauf
`creusements.ts`, en cours dans le lot voisin.

### B1. Déformation datée (EVO-07)

**Le problème.** La SDF sait changer avec le temps : `hauteur(d, t)` est relue à chaque pas de
physique. Le visuel ne sait pas. Une tuile est maillée une fois, à l'instant de sa demande, puis
gardée. La seule parade actuelle est `VueCorps.invalider()`, qui jette toutes les tuiles du corps.
Une tuile coûte 25 à 37 ms (mesure sur le PC de développement, chargé par d'autres lots) : un sol
qui bouge en continu demanderait des centaines de tuiles par seconde. C'est exclu.

**La solution.** On ne refait pas le maillage, on l'écrit avec sa règle de mouvement :

```
hauteur(d, t) = h0(d) + somme sur 2 canaux de  A(d) × F(t − τ(d))
```

- `A(d)` est l'amplitude locale en mètres et `τ(d)` l'heure locale de passage. Le worker les calcule
  une fois par sommet et les range dans un attribut `deforme` (A1, τ1, A2, τ2).
- `F` est une courbe parmi trois : `front` (une fois, montée lissée), `pouls` (périodique) et
  `fenetre` (monte, tient, redescend).
- Le CPU et le vertex shader évaluent la même formule. **La collision et l'image sont d'accord par
  construction**, à la précision des sommets près.
- La normale de l'état déformé (`normaleB`) est cuite elle aussi, puis mélangée selon `F`.

Coût : environ 20 octets par sommet, soit 6 Mo pour 400 tuiles, et aucun maillage refait.

Points de vigilance :

- `construireTuile` abaisse chaque sommet de sa « flèche » pour ne jamais dépasser le vrai sol. Il
  faut la calculer dans les deux états extrêmes et garder la plus grande.
- `Ecorce.facteur` (Lipschitz) doit tenir compte de la pente ajoutée. Au-delà de 60°, on passe par
  les zones du lot « creusements », qui écrivent leur propre champ.
- Le commentaire de `sol.ts` signale qu'en WebGPU un uniforme _par maillage_ n'atteint pas ce shader.
  L'heure sera donc un uniforme _de matériau_. Repli si cela échoue : une texture d'un pixel, puisque
  les textures passent déjà.
- L'ombre portée doit suivre la même déformation. À vérifier avec le `ShadowDepthWrapper` de Babylon ;
  repli : le relief déformé reçoit les ombres sans en projeter.

**Un sol qui bouge sous les pieds.** D'après `joueur.ts`, la dépénétration et le collage de 0,3 m
suffisent pour un mouvement **vertical** de moins de 2 m/s. En revanche `Vaisseau.pas` sort tout de
suite quand il est `POSE` : un vaisseau posé resterait en l'air ou serait enterré. Il faut le reposer
sur le sol à chaque pas. Les déplacements **horizontaux** demandent B6.

### B2. Matières par monde (EVO-07)

Chaque monde tire 3 ou 4 matières d'une bibliothèque **dessinée par code** : verre craquelé, givre en
plumes, facettes irisées, étoffe tissée, argile en strates, craie, cendre feuilletée, fibre, basalte
en colonnes. L'atlas de détail (512², quatre canaux, environ 1,4 Mo) est généré dans un worker à
l'approche du monde, puis libéré au départ. Trois effets de shader complètent le lot : irisation,
émission par la chaleur et fausse profondeur. `sol_details.ktx2` reste réservé à Osier.

### B3. Exposition et ombres d'astres (EVO-07, complétée dans EVO-11)

`exposition(corps, p, t)` rend l'élévation de l'étoile, la fraction visible de son disque, la
température et la pression. Le disque compte : vu de Lisière, il occupe 33° au réveil et 54° à la
fin. Une liste d'au plus quatre occulteurs (sphères, anneau percé, voile) donne les éclipses, avec la
même fonction pour la physique et pour le shader. Aucune shadow map n'est nécessaire à cette échelle.

Le joueur lit son exposition **sur sa combinaison et dans le décor** : givre au bord de la visière,
toile qui roussit, fil de cuivre qui se dilate à la manchette. Jamais par une jauge.

### B4. Voiles et météo (EVO-09)

- **Nappe** : une coquille dont l'altitude suit l'horloge, avec un fondu selon la profondeur et un
  brouillard analytique quand la caméra est dessous.
- **Averse** : 2 000 à 6 000 éléments instanciés dans une boîte qui suit la caméra. Leur position se
  calcule dans le shader à partir de l'horloge : un draw call, aucun coût CPU, et la même averse à
  chaque boucle.

Deux couches transparentes en plein écran au maximum. C'est le vrai plafond de la GTX 960 et du S25.

### B5. Creusements datés (EVO-11)

Quand un trou s'ouvre, la topologie change : B1 ne suffit plus. La cavité existe depuis le début de
la boucle, avec son maillage, mais un **bouchon** la ferme jusqu'à l'heure dite. Comme l'heure est
connue d'avance, le worker prépare les tuiles « après » 20 secondes plus tôt. L'échange se fait dans
la poussière de l'impact.

Il faut deux ajouts à `creusements.ts` : une date d'ouverture par `Cavite`, et une invalidation
**par zone** au lieu de `invalider()`. Un puits de 45 m touche environ 70 tuiles fines.

### B6. Pièces mobiles (EVO-10)

Une pièce est une primitive SDF (boîte, capsule, cylindre) dont la pose est une fonction de `t`.

- **Rendu** : thin instances. Le shader interpole entre deux poses et deux dates.
- **Collision** : `composites.ts` indexe des primitives fixes. On y ajoute un index par tranche de
  30 s, où chaque pièce occupe tout le volume qu'elle balaie pendant la tranche.
- **Entraînement** : `vitesseSol(p, t)` donne la vitesse de la pièce sous les pieds, ajoutée à celle
  du joueur. C'est ce qui permet de monter sur une dalle comme sur un ascenseur.

### B7. Mondes creux (EVO-08)

La loi en 1/r devient absurde à l'intérieur d'un corps : le champ actuel donne **36 m/s² à 100 m du
centre de Diapason et 48 m/s² à 10 m du moyeu de Rouet**. Chaque corps creux reçoit une
`graviteLocale`, comme Bobine, Fuseau et la Carène en ont déjà une. La cavité de Diapason demande
aussi une **écorce retournée** : les mêmes tuiles, vues de l'intérieur, sans élimination par
l'horizon.

### B8. Structures par blocs (EVO-11)

`surfaceNets` maille aujourd'hui un corps entier d'un seul coup, sur le fil principal : 0,3 à 2 s
selon la forme, avec des cellules de 2 à 9,6 m. Un sas de Maille qui s'ouvre fige donc l'image, et
une coque de 7 m y tient à peine. On passe à des blocs de 16³ cellules, maillés en worker, avec des
cellules de 0,6 m près du joueur (la valeur du lot « creusements »).

### Règle pour les actes du joueur

Bloquer la Grande Valve ou enflammer Quenouille change le monde. Pour rester une fonction pure, l'acte
est enregistré comme **une date de plus** : l'état devient f(horloge, dates des actes). La boucle
suivante efface les dates.

## 6. Ressemblances avec Outer Wilds

NewShip garde ses mécaniques propres. Voici ce qui, dans le contenu **actuel**, serait reconnu par un
joueur d'Outer Wilds, avec la piste proposée.

| Élément actuel | Ce qu'il rappelle | Degré | Piste proposée |
|---|---|---|---|
| **Frimas** : océan, îles flottantes, vortex permanent | la géante d'océan à cyclones | **fort** | plus d'océan ni de vortex : une banquise solide où les aurores dressent des murs de givre |
| **L'Errante** : comète qui frôle l'étoile, grotte dans la glace | la comète que la chaleur ouvre | **fort** | aucune entrée ouverte par le périhélie : le sujet devient la queue, que l'on chevauche |
| **L'Ombrelle** : station près de l'étoile, journal d'équipe | la station solaire | **fort** | tout miser sur l'ombre conique qui rétrécit ; pas de téléportation, pas d'arme contre l'étoile |
| **La Graine** : anomalie rare, repli de l'espace, nouvelle étoile à la fin | l'œil final et le monde végétal replié | **fort** | un intérieur honnête, à sa vraie taille, sans brume ni portes vers ailleurs : un métier qui tisse la boucle en direct |
| **Boucle de 22 min**, supernova, relique au musée, codes de vol, _signalscope_ | la structure même du jeu | **fort** | voir le §9 : c'est une décision d'auteur |
| **Cendre** : proche de l'étoile, monde qui s'épluche | la jumelle dont le sable découvre des tours | moyen | Cendre **ne découvre rien, elle perd** ; le jeu est de courir avec la nuit |
| **Diapason** : croûte, cavité, cœur | la planète creuse qui s'effondre | moyen | rien ne tombe, rien n'est aspiré ; on ressort debout sur la face interne |
| **Dévidoir et Rouet** : deux corps reliés | les jumelles au sable | faible | aucune matière ne passe de l'un à l'autre : c'est un pont qui se tend |
| **Escarbille** : lune volcanique | la lune qui bombarde sa planète | faible | aucun projectile ; des jets de gaz, réguliers, dont on se sert |
| **Soufflet** : « Colonnes de vent », « Œil de la tempête » | les cyclones | faible | des cheminées qui soufflent à l'expiration, et un point mort entre deux vents |
| **Voyage par fil** à heures fixes | les plateformes à alignement | faible | on voyage le long d'un fil visible, sans téléportation (à corriger : `voyagerParFil` téléporte aujourd'hui) |

## 7. Cohérence physique : ce que disent les données

Vérifié en rejouant `Rails` et `Champ` sur toute la boucle, avec un script jetable. Les contrôles
utiles deviendront des tests dans chaque EVO.

### Ce qui tombe juste

- **Lisière.** Avec une étoile qui dérive de 7° par minute, la bande où l'horizon coupe le disque
  solaire atteint la Cité givrée à **8:02** et la quitte à **13:04**. Le lore dit 8:00 et 13:00.
- **Maille.** Un anneau de 600 à 1 172 m de rayon, incliné de 16°, l'éclipse toutes les 5 min pendant
  28 à 43 s. Le lore et le code disent 40 s, imposés aujourd'hui par un angle fixe.
- **L'Ombrelle.** L'ombre rétrécit d'elle-même quand l'étoile gonfle, sans rien ajouter.
- **La Dérive.** Le parcours critique (de1, de2, de5, de7) s'éloigne régulièrement du front de lumière.
- **Grésil** reste bien dans l'ombre de Frimas, même quand l'étoile atteint 1,6 fois sa taille.
- **Anneau d'Ourlet.** S'il tourne avec Ganse (377 s), il est bien trop lent pour tenir en orbite (il
  faudrait 92 s à cette hauteur). Il est donc **suspendu**, et tout pan lâché tombe en 15 s.

### Ce qui ne tient pas

| Constat | Correction recommandée |
|---|---|
| Lisière : le crépuscule **s'éloigne** de la Cité givrée (étoile à −29° puis −48°). Le Camp de Vime, « figé dans le givre », est en plein jour. | `vitesse_deg_min` : −7, phase de +44° ; li1 déplacé à la longitude −139° |
| Bobine **traverse l'Ombrelle** à 17:36 (94 m entre centres, rayons de 120 m). Escarbille la frôle à 12:00. | Ombrelle à 4 525 m de l'étoile, hors du plan des orbites |
| La voile de l'Ombrelle regarde +Y : elle est **de profil** par rapport à l'étoile. | orienter la station vers la Veilleuse |
| « Tout près de la Veilleuse » : l'Ombrelle (9 000 m) est **plus loin** que Lisière (7 000 m). | même correction |
| Navette et Harmonique **se traversent** à 21:07 (163 m entre centres). | phase d'Harmonique : 70° (738 m au plus près) |
| Le câble de Ganse vers l'anneau **passe au travers de Maille** à 4:19. | incliner Ganse dans le plan de l'anneau, phase 300° (156 m au plus près du centre de Maille, dont la coque fait 120 m) |
| Les trois puits d'Ourlet ne sont pas sous un même anneau : écart de 10° au mieux, avec une inclinaison absurde de 72°. | déplacer ou4 et ou6 (fiche Ourlet) |
| Fuseau tourne sur son grand axe : la centrifuge plaque vers la taille, **à l'inverse** du lore (« vers les pointes »). | le faire basculer bout sur bout, en 30 s |
| La Carène se retourne de 180° **en 1,5 s** : ses extrémités dépassent 1 300 m/s. | roulis continu de 360 s, la pesanteur reste fixe dans l'espace |
| La tranchée de Cendre tiendrait « jusqu'à 15:30 », après l'engloutissement (15:00). Et la surface touche l'étoile dès **12:20**. | texte de `K-ce6` : 12:00 |
| Frimas : « les îles flottent tant qu'il fait doux ». Or elles coulent quand il se met à faire **plus chaud**. | « tant qu'il fait froid » |
| Le cocon de la Graine se refermerait à 21:30, alors qu'il reçoit plus de chaleur qu'à 19:00. | la chaleur l'ouvre, la Graine le referme pour replier |
| re14, « ce qui reste du pont », est à 887 m du pont. | placer re14 sous re2 |
| Le souffle suit `abs(sin)` : la brume repartirait d'un coup sec à chaque cycle. | courbe à quatre temps (fiche Soufflet) |

**Les marées gravitationnelles ne sont pas un moteur crédible ici.** Sur les planètes, la plus forte est
celle de Bulle sur Soufflet, 4 % de la pesanteur ; les autres sont sous 1,5 %. Seule Cendre fait
exception, juste avant sa fin (20 %). Les mécanismes reposent donc sur la lumière, l'ombre, la rotation
et la tension des fils.

## 8. Changements recommandés dans `universe.json`

Rien n'a été modifié. Liste à valider, par EVO :

- **EVO-07** : `lisiere.mecanique.vitesse_deg_min` = −7 et nouvelle clé `phase_deg` = 44 ; `li1` vers
  (30.9, −139).
- **EVO-08** : `F-DIAPASON-CHANT` précise « là où la poussière s'écarte ».
- **EVO-09** : renommer so9 « Les Cheminées de souffle » et so13 « Le Point mort » ; `K-so13` assorti.
- **EVO-10** : `re14` sous le pont, vers (50, 158).
- **EVO-11** : `ou4` vers (3.6, −76.6), `ou6` vers (−6.9, −39), `ou7` vers (−10, −33), `ou12` vers
  (24, 150) ; `K-ma2` sans durée exacte (la première éclipse ne dure que 28 s).
- **EVO-12** : `fuseau.mecanique.rotation_s` = 30.
- **EVO-13** : `F-CARENE-ROULIS` devient « la coque roule : toutes les 3 minutes, le plafond est devenu
  le sol ».
- **EVO-15** : `K-ce6` à 12:00 ; `ombrelle` : rien dans le JSON, sa position est dans `RAILS`.
- **EVO-16** : fr3, fr7 et fr9 renommés (fiche Frimas) ; `K-fr3` corrigé.

`RAILS` et `ROTATION_PROPRE_S` (`valeurs.ts`) changent pour Lisière, l'Ombrelle, Harmonique, Ganse et
Fuseau, avec `VALEURS.md` en miroir.

## 9. À trancher par Olivier

1. **La boucle de 22 minutes.** Même durée, même supernova, relique au musée, codes de vol : c'est la
   ressemblance la plus visible, et elle ne se règle pas par le décor. Le moins coûteux serait de
   renommer le _signalscope_ (par exemple « l'écoutoir ») et de remplacer les codes de vol par un nœud
   à apprendre. Passer à 24 minutes est possible, en allongeant le dernier acte, mais touche les textes
   et les tests.
2. **Frimas sans océan** : la fiche abandonne une décision validée le 2026-12-04 (Q-REL-13).
3. **Diapason** : la croûte ne s'ouvrirait plus partout, seulement au creux des figures de poussière.
4. **Lisière** : le crépuscule irait sept fois plus vite que prévu, et dans l'autre sens.

## 10. Budgets

Référence mesurée le 2026-12-11 sur la GTX 960 : Claie tourne à 57–60 i/s avec 840 000 à
970 000 triangles et 135 à 206 draw calls. La marge est faible. Les autres mondes doivent donc rester
**en dessous**. Les chiffres suivants sont des plafonds de conception, hors vaisseau, à confirmer au
banc.

| Monde | Haut : triangles / draw calls | Moyen : triangles / draw calls | CPU par image |
|---|---|---|---|
| Lisière | 620 000 / 120 | 260 000 / 90 | 2,5 ms |
| Escarbille | 250 000 / 60 | 130 000 / 45 | 1,5 ms |
| Diapason | 700 000 / 130 | 290 000 / 95 | 3 ms |
| Soufflet | 650 000 / 120 | 280 000 / 90 | 2,5 ms |
| Reflux | 600 000 / 110 | 260 000 / 85 | 3,5 ms |
| Ourlet (Maille : 300 000 / 80) | 680 000 / 130 | 290 000 / 95 | 3 ms |
| Un astéroïde de la Bourre | 300 000 / 70 | 150 000 / 50 | 2 ms |
| Carène et Dérive | 650 000 / 140 | 280 000 / 100 | 3 ms |
| La Graine | 350 000 / 60 | 180 000 / 45 | 2 ms |
| Cendre | 400 000 / 70 | 200 000 / 50 | 2,5 ms |
| L'Ombrelle | 250 000 / 60 | 130 000 / 45 | 1,5 ms |
| Frimas | 650 000 / 110 | 280 000 / 85 | 3 ms |

Le relief seul plafonne déjà à 538 000 triangles sur PC (400 tuiles de 1 344) et 269 000 sur mobile.
Le GPU intégré du PC de développement sert à compter triangles et draw calls, pas à juger les i/s.

## 11. Lunes et petits corps

Ils ne sont pas des mondes entiers : **une idée, une matière, un sprint au plus**. Avec 45 à 120 m de
rayon, l'horizon est à 10 ou 16 m : la courbure suffit à faire paysage.

| Corps | L'idée unique | Forme et matière | EVO |
|---|---|---|---|
| **Escarbille** | un jet de gaz toutes les 3 min vous lance : à 30 m/s, on monte de 186 m | 14 bouches en ligne, basalte en colonnes hexagonales. L'Aiguille est **amarrée** par trois fils à 150 m : en orbite libre, elle ferait un tour en 77 s et manquerait presque toujours le jet | 07 |
| **Harmonique** | la pesanteur double pendant le Chant et tombe à la moitié ensuite | cratère accordé et fourche de cristal ; la poussière retombe d'un bloc à chaque Chant | 08 |
| **Navette** | on monte à bord d'un monde et on descend sur un autre | fuseau d'ivoire ; à l'intérieur, un métier et un hublot en huit | 08 |
| **Bulle** | une peau qu'on enfonce en marchant | membrane irisée. Le bas pointe vers Soufflet (9 m/s²), pas vers son propre centre | 09 |
| **Remous** | chaque zone rejoue ses 30 secondes | poussière en spirale ; un rocher tombe, encore et encore (B6 en `pouls`) | 10 |
| **Maille** | on n'entre que dans l'ombre | coque hexagonale ajourée, nid d'abeilles de cellules | 11 |
| **Ganse** | un treuil grand comme une lune | tambours, câbles tendus vers l'anneau, qui claquent à chaque chute | 11 |
| **Bobine** | le bas suit le fil | cinq fils existent déjà ; il manque la matière, l'Écheveau et la chambre centrale | 12 |
| **Quenouille** | se poser moteur coupé, ou tout brûler | manteau de fibres de 2 m. Le feu part d'une date enregistrée | 12 |
| **Pelote** | un jour de deux minutes | cadran solaire de pierre et trois cabanes ; l'ombre court à vue d'œil | 12 |
| **Fanal** | apprendre à flotter | cage d'osier et lanterne verte | 12 |
| **Grésil** | deux minutes de jour dans toute la boucle (10:00 à 12:00) | glace noire gravée ; les fresques n'apparaissent que sous une lumière rasante | 16 |
| **La Balise** | elle s'oriente, et n'émet qu'à 20:30 | tour annulaire ; tout le bâtiment pivote lentement vers la Graine | 16 |
| **L'Errante** | chevaucher la queue | noyau sombre à jets, côté étoile ; au périhélie, l'éclairement atteint 13,7 fois celui d'Osier | 16 |
| **La Veilleuse** | la voir vieillir | granulation, taches et arches, vues en vol. Rayon de 2 000 à 3 200 m | 15 |

## 12. Tests communs à toutes les EVO

- **Visuel = collision** : pour 500 sommets et 20 instants, écart de moins de 5 cm entre la position
  déformée et `sdf(p, t) = 0`.
- **Fonction pure** : `hauteur(d, t)` identique quel que soit l'ordre des appels, et d'une boucle à
  l'autre.
- **Lipschitz daté** : `|sdf(p) − sdf(q)| ≤ |p − q|` sur 2 000 paires, à 20 instants.
- **Rejeu** : le vrai `Joueur` parcourt chaque itinéraire critique dans sa fenêtre, puis **échoue** hors
  de la fenêtre.
- **Non-collision des corps** : aucun couple de corps sans lien ne se rapproche à moins de la somme de
  ses rayons. Ce test aurait attrapé Bobine et l'Ombrelle.
- **Silhouette** : les images de deux mondes rendues à 64 px diffèrent au-delà d'un seuil, en niveaux
  de gris. Un monde qui ne se distingue que par sa couleur échoue.

## 13. Risques

| Risque | Parade |
|---|---|
| B1 ne passe pas avec les ombres ou en WebGL2 | prototype d'une tuile avant toute autre tâche ; relief non projeteur d'ombre |
| Le lot « creusements » change encore d'interface | B5 n'arrive qu'en EVO-11 ; rien avant n'en dépend |
| Transparences trop coûteuses sur mobile (brume, voile, membrane) | deux couches au plus ; nappe opaque au loin |
| `jeu.ts` et `formes.ts` deviennent des carrefours | un fichier par monde dans `src/monde/mondes/`, enregistré dans une table |
| Un mécanisme beau mais illisible | critère du sprint B : un testeur doit deviner la règle sans texte en deux cycles |
| Les déplacements de lieux cassent des itinéraires | faire les changements du §8 au début de chaque EVO, avant les itinéraires |
