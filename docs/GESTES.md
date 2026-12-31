# Gestes et objets en main (EVO-18a)

Les gestes des habitants sont écrits **par code**, sur l'ossature existante : quelques poses clés, une
durée, un cycle. Ils se posent par-dessus les huit animations de fond, avec un fondu. Aucun fichier
d'animation n'est ajouté.

| Fichier | Rôle |
|---|---|
| `src/pnj/gestes/types.ts` | le vocabulaire : on y ajoute, on n'y change rien |
| `src/pnj/gestes/catalogue.ts` | les gestes |
| `src/pnj/gestes/outils.ts` | les objets, et où les mains les prennent |
| `src/pnj/gestes/pose.ts`, `squelette.ts` | le calcul de la pose, sans moteur 3D |
| `src/pnj/journee.ts` | qui fait quoi, où, à quelle heure |
| `src/pnj/priorite.ts` | qui l'emporte, et le rattrapage |
| `src/rendu/gestes.ts`, `habitants.ts` | l'affichage |
| `content/pnj/*.json` | les données ; schémas dans `src/content/schemaGestes.ts` |

## La règle

**La pose se déduit de l'heure, et de rien d'autre.** Même heure, même pose, à chaque boucle. Un geste ne
garde rien d'une image à l'autre. Le caractère de chacun (`Profil`) joue quand même : `tempo` règle la vitesse
du cycle, `amplitude` l'ampleur autour de la pose moyenne, `voute` le dos.

## Le repère

Celui de l'habitant : x à sa droite, y en haut, z devant lui, origine entre ses pieds. En mètres pour
quelqu'un d'échelle 1 ; un enfant rétrécit le tout, objet compris. Debout : bassin à 0,46 m, épaules à
0,84 m, tête à 0,91 m. Un bras porte à 0,45 m, paume comprise.

Les angles sont en degrés, `[flexion, lacet, roulis]`, depuis la pose debout : penché en avant, tourné à droite,
côté droit levé.

## Ajouter un geste

Écris-le dans `GESTES_ECRITS`. `verifierGeste` rend ses défauts, en français ; les tests l'appellent sur tout
le catalogue.

| Champ | Sens |
|---|---|
| `corps` | `entier` : le geste décide du dos et des jambes. `bras` : le corps suit l'animation de fond |
| `cles` | poses clés ; un canal présent dans l'une l'est dans toutes |
| `bassin`, `os`, `pieds` | bassin déplacé, os par angles, chevilles visées |
| `mains` | paumes visées : dans le repère de l'objet tenu, sinon dans celui du corps |
| `doigts` | 0 ouverts, 1 fermés |
| `tenu` | place de l'objet devant soi |
| `suitLeBuste` | en marchant, l'objet suit le balancement et reste d'aplomb |
| `siege` | outil posé dessous pour toute la boucle |
| `porteuse` | la main à laquelle l'objet est accroché ; l'autre suit |
| `saisie` | où l'objet attend devant l'habitant (`repos`), et comment on se baisse |

Les coudes et les genoux se calculent tout seuls : donne la place des mains et des pieds, pas les angles.

## Ajouter un objet

Une recette dans `OUTILS`, avec l'établi de `docs/OBJETS.md` : 0,6 m au plus, base à y = 0. On passe au
travers. `prises` dit où va chaque main : le creux de la paume, la direction des doigts, celle que regarde la
paume, et combien les doigts se ferment.

L'objet est accroché à la main porteuse. Si le bras est trop court pour l'atteindre au sol, il **sauterait**
au moment d'être pris : un test refuse plus de 3 cm. Baisse alors `saisie.bassin`, penche le dos, ou rapproche `repos`.

## Ajouter une étape

Deux sortes, dans `metiers.json`, dans `foyers.json` ou dans une scène de `scenes.json` :

- `poste` : être à `lieu` et y faire `geste`, de `de` à `a`. L'habitant part à temps pour y être à `de`.
- `portage` : prendre `objet` à `depuis` à l'heure `de`, et le reposer à `vers`. L'heure d'arrivée se calcule.

Les lieux sont les points de `content/pnj.json`. L'étape se glisse dans la routine, puis la journée reprend ;
les visites que l'habitant n'a plus le temps de faire sautent. Le démarrage refuse, en disant pourquoi, une
étape impossible : trop loin pour l'heure, deux gestes à la fois, portage coupé par une scène.

Le même `id` d'objet dans deux étapes désigne le même objet : il doit être repris là où il a été reposé.

Un geste avec objet demande au moins deux fois le temps de s'installer, prendre et lever :
4,2 s debout, 6,4 s assis.

## Qui l'emporte

Parler au joueur, puis réaction, puis scène, puis métier, puis attente (`arbitrer`).

- **Scènes et métiers** font partie de la journée. Une scène coupe un métier : l'habitant repose son
  ouvrage, y va, puis revient et le reprend.
- **Parler et réagir** suspendent la journée (`Fil`). L'habitant garde ce qu'il tient, puis rattrape son
  retard. Assis ou penché, il ne tourne que la tête.

Une réaction se branche par une fonction ajoutée à `VueHabitants.reactions` : elle reçoit l'habitant,
l'heure, sa place et le joueur, et rend une `Proposition` ou `null`. À elle de donner les dates de sa `couche`.
Une main qui tient un objet ne le lâche pas pour une réaction.

## Premier exemple : tresser, assis

La main gauche tient l'ébauche par le bord ; la droite passe un brin devant, derrière, puis serre.

```ts
tresser: {
  id: 'tresser', duree: 3.6, boucle: true, fondu: 1.1,
  corps: 'entier', siege: 'tabouret', porteuse: 'g',
  saisie: { repos: [0, 0, 0.33], bassin: [0, -0.175, 0.03], os: { spine_01: [46, 0, 0] /* … */ } },
  cles: [ /* six poses : bassin, dos, tête, pieds, main droite, doigts, tenu */ ],
}
```

```json
{ "type": "poste", "habitant": "villageois_8", "lieu": "place_3", "de": 4, "a": 420,
  "geste": "tresser", "objet": { "id": "ebauche-place", "outil": "ebauche" } }
```

## Second exemple : porter un panier

`corps: 'bras'` : les jambes viennent de l'animation de marche. Aucune `mains` : les deux suivent les prises.

```ts
porter: {
  id: 'porter', duree: 2, boucle: true, fondu: 0.6,
  corps: 'bras', suitLeBuste: true, porteuse: 'd',
  saisie: { repos: [0, 0, 0.3], bassin: [0, -0.27, -0.08], os: { spine_01: [40, 0, 0] /* … */ } },
  cles: [ /* deux poses : dos un peu en arrière, panier devant le ventre */ ],
}
```

```json
{ "type": "portage", "habitant": "villageois_1", "depuis": "jardins", "vers": "place_1", "de": 20,
  "geste": "porter", "objet": { "id": "panier-jardins", "outil": "panier" } }
```

## Les voir

![La tresseuse, sur la place](img/geste-tresser.jpg)
![Le porteur, en route vers la place](img/geste-porter.jpg)

La tresseuse est sur la place, près de Raphia, de 0:04 à 7:00. Le porteur quitte les jardins à 0:22 et pose
son panier sur la place vers 1:30.

## Choix faits en codant

- **La foule fait aussi les gestes**, par paliers comme ses animations : sinon le panier disparaîtrait des bras à
  dix mètres. Seuls les plus proches les ont à chaque image.
- **Le panier n'est pas un enfant de l'os**, il est placé d'après la main calculée. Le résultat est le même,
  sans l'effet miroir du modèle.
- **Le porteur et la tresseuse sont des villageois anonymes** : les personnages nommés restent libres pour 18b.
  Leur journée d'origine dépend des sentiers : si on les refait, un poste de début de journée peut devenir trop
  lointain, et le village refuse de se construire. Choisir quelqu'un qui commence sur place (la tresseuse est
  passée de `villageois_40` à `villageois_8`, même visage, quand 17b a refait les allées).

## Reste

- Passer d'un geste au suivant sans pause revient un instant à l'animation de fond.

## Métiers de Claie (EVO-18b)

| Fichier | Rôle |
|---|---|
| `src/pnj/metiers/types.ts` | boîtes pleines, établis, ouvrages évolutifs, contrôles de contact |
| `src/pnj/metiers/outils.ts` | les 16 outils d'artisanat, jardinage, cuisine, pêche et observation (< 0,6 m, y = 0) |
| `src/pnj/metiers/gestes.ts` | les 16 nouveaux gestes (avec `tresser` repris d'EVO-18a) |
| `src/pnj/metiers/ouvrages.ts` | les 17 ouvrages évolutifs, `METIERS`, `METIERS_PAR_QUARTIER`, `CONTACTS_OUTILS` |
| `src/pnj/metiers/suivi.ts` | placement déterministe des établis (`metier-*`), avancement monotone `0 → 1` |
| `src/rendu/ouvrages.ts` | rendu léger : 1 matériau partagé, 0 ombre, création à la volée ≤ 32 m, cache par stade |
| `content/pnj/metiers.json` | 61 étapes pour les 47 habitants de Claie |

### Fait
- **Dix métiers de village** avec outil en main et résultat évolutif : tresser un panier, marteler le cuivre, touiller la résine, puiser l'eau, jardiner, balayer, réparer un toit, tourner un pot, étendre une toile, soigner les ruches.
- **Sept métiers des nommés de Claie** : Jonc (`reparer_nasse` à `rampe` et `atelier_jonc`), Clisse (`epousseter` à `hune` et `musee`), Alfa (`cueillir`, `soigner_ruches`, `jardiner`), Raphia (`preparer_recit` à `place_3`), Jute (`regler_moteur` à `rampe_pied` et `rampe`), Chanvre (`observer_ciel` à `hune` et `place_4`), Liane (`pecher` au `gue`).
- **Avancement continu** : `ebauche-place` est à 0 à `0:00`, à 0,506 (stade 4/8) à `5:00` et fini (1,000, stade 8/8 avec bordure et anse) à `15:00`. Tous les 52 ouvrages suivis avancent de façon monotone sans jamais reculer.
- **Village complet** : les 40 villageois ont un métier selon leur quartier (`villageois_1` garde le portage `panier-jardins` de 18a), aucun voisin à moins de 8 m ne fait le même geste en même temps sur toute la boucle, 43/47 habitants travaillent à `10:00`, et les 10 métiers sont actifs à `0:25`, `5:00`, `10:00` et `15:00`.

### Choix faits en codant
- **Préfixe `metier-*`** pour les établis posés afin d'éviter toute collision avec les grands ouvrages orbitaux (`ouvrage-*`).
- **Jonc sur la rampe** travaille sur un établi de réparation (`rustine_nasse`) posé à `rampe` (son lieu dans `pnj.json`) et à `atelier_jonc` : la Nasse elle-même reste posée au Hamac (`os12`) au réveil.
- **Un seul matériau partagé** (`gestes-objets`), **0 ombre ajoutée**, établis masqués/non créés au-delà de **32 m** (`+10` établis et `+2 096` triangles visibles depuis `place_1` à `5:00`).

### Reste
- Abaisser `GESTES.objetVisible_m` (actuellement `90 m`, soit `+52` outils tenus et `+8 336` triangles depuis `place_1` contre `16` outils et `3 332` triangles à `32 m`) si le banc Claie sur Intel HD 520 demande plus de marge.
- Les `villageois_8` et `villageois_14` étant posés près d'autres points de passage, les scènes `scenes.json` (EVO-18c) pourront reprendre leurs créneaux librement.

## Scènes à plusieurs (EVO-18c)

| Fichier | Rôle |
|---|---|
| `content/pnj/scenes.json` | les quinze scènes : places, étapes, phrases, réactions |
| `src/pnj/scenes/donnees.ts` | lit une scène, et refuse en français celle qui ne se jouerait pas |
| `src/pnj/scenes/places.ts` | ajoute les places au réseau des sentiers |
| `src/pnj/scenes/echange.ts` | qui parle, qui regarde qui, qui réagit : fonction pure de l'heure |
| `src/pnj/scenes/duo.ts` | deux porteurs au même pas |
| `src/pnj/scenes/suite.ts` | le joueur : saluer, se taire, attendre, reprendre, entendre |
| `src/pnj/scenes/{gestes,outils}.ts` | 15 gestes et 3 objets, tous nommés `scene_…` |
| `src/rendu/scenes.ts`, `src/jeu/scenes.ts` | la perche dessinée ; le ruban, le babil et le carnet |

| Heure | Scène | Où | Qui |
|---|---|---|---|
| 0:45 | Avant le grand vol | place | trois voisins |
| 1:58 | Une longue perche, portée à deux | des ateliers à la place | deux porteurs |
| 3:35 | Le jeu des trois coins | près du gué | Liane et trois enfants |
| 4:10 | Ce que dit la rivière | berge | deux voisins |
| 5:30 | La leçon de tressage | place | la tresseuse et trois élèves |
| 6:00 | La fuite du toit | sous la maison 3 | trois voisins |
| 6:44 | La poussière du musée | musée | Clisse et un balayeur |
| 7:12 | La dispute du nœud | ateliers | les deux porteurs et un enfant |
| 8:20 | Trois avis sur une ruche | ruches | Alfa et deux voisins |
| 9:00 | Le rocher de Jute **(R-REMOUS)** | place | Jute et Chanvre |
| 10:40 | La bouillie partagée | place | quatre voisins, assis |
| 12:00 | La limace et le chou | jardins | Alfa et un ancien |
| 13:58 | Le joint de Jonc | pied de la rampe | Jonc et un ancien |
| 16:40 | Le récit de Raphia **(R-CARENE)** | place | Raphia et quatre auditeurs |
| 18:05 | La chanson à plusieurs **(R-BERCEUSE)** | place | Liane et trois voisins |

![La longue perche, portée à deux](img/scene-perche.jpg)
![La chanson à plusieurs](img/scene-chanson.jpg)
![Le récit de Raphia](img/scene-recit.jpg)

### Écrire une scène

- `cercle` : `centre` depuis un point au sol, `places` depuis le centre (x, z en m). Il en sort les points
  `<scène>.<nom>` et `<scène>`, que les étapes citent. `ouvert` relie les places entre elles, pour les jeux.
- Aucune place à moins de 30 cm d'un meuble, même d'un meuble sans contact : un test le vérifie.
- `etapes` : comme partout. **Tous les membres commencent et finissent à la même heure.**
- `repliques` : `a` (à qui), `ton` (geste de celui qui parle, `TONS`), `reagit` (qui fait quoi quand la phrase finit,
  `REACTIONS`), `apprend` (une rumeur). Durée d'une phrase : 1,4 s, plus un quatorzième de seconde par caractère ;
  0,8 s de silence au moins avant la suivante.
- `duo` : deux `porteurs`, le premier devant, en route de `de` à `a`.
- `accueil` : `saluer` (par qui, avec quels mots) ou `taire`.

### Ce que fait le joueur

- À moins de 3,2 m, une fois par scène : on le salue 4 s, ou l'on se tait 5 s en le regardant. Puis la scène reprend, même s'il reste.
- S'il parle à l'un, tous attendent. La réponse finie, ils reprennent. Une phrase coupée avant 60 % est redite.
- Un retardataire est attendu 40 s en tout, pas plus.
- À moins de 6,5 m, il entend les phrases, sur le ruban de parole.
- Une rumeur se retient à la troisième phrase entendue d'affilée, à la fin de celle qui la porte, et aux mêmes conditions que si
  le personnage la lui avait dite. Le texte est mot pour mot celui de `content/pnj.json`.

### Choix faits en codant

- **Les places sont des points du réseau**, pas des décalages : trajets, durées et contrôles existants servent tels quels, et
  aucun autre habitant ne change de place.
- **La parole n'est pas une étape** : un geste court se pose par-dessus celui de l'étape. Un habitant assis reste donc assis.
- **Des mains prises ne gesticulent pas** : à la leçon et au repas, seuls la tête et le regard répondent.
- **La perche fait 2,9 m**, au-delà des 0,6 m d'un objet : elle est dessinée à part, tendue d'une main à l'autre. Elle ne s'allonge
  pas dans les virages, elle dépasse.
- **La fuite du toit se discute en bas** : le seuil de la maison 3 est trois mètres au-dessus du sol.
- Une conversation avec quelqu'un d'une scène se termine toute seule ; ailleurs, elle dure encore tant que le joueur reste près.

### Mesures

Sous Node, sur la boucle entière (13 190 instants), le joueur au milieu de chaque scène :

| Par image | Médiane | 99 % |
|---|---|---|
| Où est chacun, sans les scènes | 17 µs | 62 µs |
| Où est chacun, avec les scènes | 21 µs | 70 µs |
| Suivi des scènes | 31 µs | 83 µs |
| Une pose, geste seul | 13 µs | 79 µs |
| Une pose, geste et réaction | 19 µs | 80 µs |

Une scène de cinq coûte donc environ 0,15 ms par image, pour un budget de 1 ms. Quelques pointes isolées le dépassent :
6,5 ms sur les journées, 16 ms sur une pose. Leur cause n'a pas été cherchée.

### Reste

- Les phrases des scènes n'ont pas de voix enregistrée, sauf les trois rumeurs et l'accueil de Raphia, déjà enregistrés.
- De 5:30 à 12:00 environ, il fait nuit à Claie : les scènes s'y lisent mal hors des lanternes.
- Rien n'a été vu en WebGPU ni sur une vraie carte graphique : les captures viennent d'un rendu logiciel, à une image par seconde.
  Le rythme des échanges et la marche à deux sont vérifiés par les tests, pas à l'œil.
- Les personnages peuvent encore frôler un meuble sans contact en chemin : seules les places sont vérifiées.

## Réactions et dernier soir (EVO-18d)

| Fichier | Rôle |
|---|---|
| `content/pnj/reactions.json` | qui réagit à quoi, par quel geste ; les étapes, tableaux et répliques du dernier soir |
| `src/pnj/reactions/moteur.ts` | `Reactions` : déclencheurs, écart daté, retour |
| `src/pnj/reactions/terrain.ts` | où l'on peut mettre le pied ; chemins vers la Nasse posée |
| `src/pnj/reactions/ciel.ts` | les dates du ciel : chant du puits, éclats, lever et coucher |
| `src/pnj/reactions/soir.ts` | `Soir` : la journée après 20:00, fonction pure du temps |
| `src/pnj/reactions/gestes.ts` | 14 gestes, et la main tendue à la taille de chacun |
| `src/jeu/reactions.ts` | ce que le village sait du joueur ; les répliques du soir |

### Ajouter une réaction
Une entrée dans `reactions.json` : `quand` (`nasse_pres`, `bouscule`, `lampe`, `nasse_posee`, `decollage`, `cornet`,
`travail`, `eclat`, `lumiere`, `puits`, du plus au moins urgent), `qui` (`enfant`, `ancien`, `bourru`, `vif`, `doux` ;
absent : tout le monde), un `geste` et une `duree`. Un nouveau déclencheur s'ajoute dans `Reactions.stimuli`.

### Fait
- **La Nasse** : on lève la tête et l'on salue quand elle décolle ; trop près (7 m), on pose son outil, on recule et l'on
  proteste ; posée, les enfants à moins de 48 m accourent et en restent à 4,6 m.
- **Le joueur** : le heurter en courant, la lampe dans les yeux (la troisième fois, on tourne le dos), rester à regarder
  travailler, jouer du cornet.
- **Le monde** : le chant du puits, les éclats du ciel, le lever et le coucher.
- **Le dernier soir**, de 20:00 à 22:00 : un panier fini sur la place, Raphia et Liane main dans la main, deux anciens qui
  rentrent, une enfant qui demande pourquoi il fait si chaud. Personne ne sait.
- **Tests avec le vrai `Joueur`** (`tests/pnj/reactions.test.ts`) : personne dans le vide ni dans l'eau, chacun revient à sa
  journée, le soir est le même si l'on arrive au milieu.

### Choix faits en codant
- **Un écart met la journée en retard**, elle se rattrape ensuite. On ne réagit plus si ce retard ne pouvait pas être
  rattrapé avant 20:00.
- **Aucune réaction pendant le dernier soir** : c'est ce qui le fait se jouer en entier.
- **Une étape qui finit après 20:00 l'emporte sur le soir** pour cet habitant : une scène peut donc y prendre place.
- **La recherche de chemins compte en secondes**, pas en images : à 30 i/s, les enfants viennent d'aussi loin qu'à 60.
- **Une main qui tient un outil ne le lâche pas** pour un geste ; l'outil ne se pose que si l'on doit partir.

### Reste
- Les dix répliques du soir n'ont **pas de voix enregistrée** : ruban et babil seulement.
- Une journée peut traverser la Nasse si elle est posée sur un sentier.
- Coût des poses quand 43 habitants réagissent (conteneur, rendu logiciel) : médiane 0,60 ms, mais 2,7 ms au 95ᵉ centile,
  au-dessus du budget de 1 ms ; à mesurer sur la HD 520.
- Vu en WebGL2 seulement, en rendu logiciel ; ni WebGPU ni téléphone.

## La vie chez soi (EVO-18e)

| Fichier | Rôle |
|---|---|
| `content/pnj/foyers.json` | 16 foyers : maison, lit, siège et rôle de chacun, qui borde qui, ce qu'on dit au visiteur |
| `src/monde/batir/vanniers/panier.ts` | l'intérieur des 11 maisons-paniers et de la Hune |
| `content/pnj/interieurs.json` | chemins des maisons, **généré** par `npx tsx tools/pnj/composer-foyers.ts` (30 s) : à relancer si un plan change, ou si `foyers.json` change de maison |
| `src/pnj/foyers/interieur.ts` | lecture de ces chemins, seuils, places |
| `src/pnj/foyers/soiree.ts` | la soirée d'un foyer, calculée depuis les rôles |
| `src/pnj/foyers/portes.ts` | heures des portes, tirées des trajets ; portes rouvertes par un retardataire |
| `src/pnj/foyers/gestes.ts`, `outils.ts` | 14 gestes, 4 objets (louche, bol, cuiller, carnet) |
| `src/pnj/foyers/adapter.ts` | porte un geste assis sur le siège de la maison, à la taille de chacun |
| `src/pnj/foyers/accueil.ts` | le siège offert, la gronderie |
| `src/rendu/foyers.ts` | le globe de la lanterne, éteint puis allumé ; la couverture des dormeurs |

**Ajouter un moment à la main** : une étape dans `etapes` du foyer, avec un lieu « maison/place »
(`panier-maison_1/cote-g.assise`). Les places sont celles du plan, plus un `.chevet` par lit et un `.devant` par
fenêtre, coffre et étagère. Un geste assis demande une place `assise`.

![19:20, chez Liane : on lit, on regarde dehors, on refait un lit, on cuisine](img/foyer-retour.jpg)
![20:28, le repas, lanterne allumée](img/foyer-repas.jpg)
![20:30, la maison où l'on attend quelqu'un](img/foyer-temoin.jpg)
![21:50, tout le monde dort](img/foyer-nuit.jpg)

### Fait

- **Chacun a un chez-soi** : 47 habitants, 16 maisons, un lit et un siège à soi.
- **Ils entrent** : sentier, seuil, porte ouverte puis refermée, escalier, étage. On monte à sa droite.
- **La soirée** : retours dès 18:16, un à un ; cuisine, lecture, fenêtre, lit refait ; lanterne à 19:44, repas à
  20:04, petits bordés chez les cinq bols, chacun couché à la fin, sauf ceux que le dernier soir garde dehors. Quelques passages à midi (Raphia, Jonc et
  Jute, Clisse, `villageois_1`).
- **On te reçoit** : un siège offert par visite, une phrase par maison ; grondé dans une réserve ou près d'un
  coffre. Un dormeur ne répond pas.

### Choix faits en codant

- **Le bâti de 17b ne loge pas tout le monde** : quatre maisons s'habitent, à neuf en tout. Les onze maisons-paniers et
  la Hune, creuses et nues, ont donc reçu un intérieur. Un troisième petit lit a été ajouté chez les cinq bols.
- **Dans un panier, le lit sert de banc** : la pièce fait 1,85 m de rayon.
- **Les portes suivent l'horloge** ; `Portier` n'intervient que pour un habitant en retard, ou si le joueur a refermé.
- **Personne ne s'arrête sur le point `maison_N`** : c'est le seuil. Les places de 18b y sont décalées de 0,6 m ou plus.
- **On ne traverse pas la maison d'un autre** pour couper, même quand ce serait plus court.
- **Une couverture dessinée à part** couvre chaque dormeur : sans elle, les jupes se dressaient, couchées.
- **Bols et carnets attendent au bord du lit**, le dormeur est côté mur ; à table, ils sont sur la table.
- **La soirée est la même recette pour tous**, décalée de 0 à 14 s d'une maison à l'autre.

### Réunir les scènes, les réactions et les foyers

- **Qui a un rôle dans le dernier soir reste dehors** : huit habitants, lus dans `reactions.json`
  (`src/pnj/foyers/dehors.ts`), et Jonc par `soir.dehors`. Les 38 autres rentrent. Une maison sans son cuisinier en trouve
  un autre ; celle de Jonc et Jute reste vide, lanterne éteinte.
- **Moins de mains tenues** : 18d en formait aussi sur les seuils, entre voisins. Ces voisins sont maintenant à table ;
  restent les deux paires écrites, Raphia et Liane, et les deux anciens de l'allée.
- **Une réaction n'interrompt une scène à plusieurs** que pour la Nasse trop près, une bousculade, la lampe ou le
  cornet. Deux porteurs ne lâchent jamais leur perche, un dormeur ne réagit pas.
- **Chez soi, on réagit sur place** : on ne sort pas à travers le mur pour fuir ou voir la Nasse.
- **La chanson de 18:05 finit à 19:02** : `villageois_2` y remplace `villageois_38`, qui habite trop loin.
  `villageois_36` rentre le dernier, vers 21:20, et se couche sans dîner ; `villageois_39`, qui écoutait Raphia, passe sa
  porte vers 20:45.
- **La bouillie partagée** s'est décalée de 0,4 m, à l'écart d'un établi.
- **« Pourquoi la porte est chaude ? »** se dit maintenant à table, chez les cinq bols.

### Reste

- Le joueur ne peut pas s'asseoir sur le siège offert.
- Les dormeurs gardent un peu de blanc de l'œil : la paupière des modèles ne se ferme pas en entier.
- Le geste de pousser la porte ne se fait que les mains libres, et on le devine à peine.
- Dans une maison-panier, on se frôle : 0,27 m entre celui qui passe et celui qui est assis, 0,19 m une fois chez Jonc.
- Coût des gestes le soir chez Liane, dans le jeu : 0,50 à 0,60 ms par image en médiane, 1,00 ms au plus (machine sans carte
  graphique). Pas mesuré sur Intel HD 520.
- Les maisons sont vides presque toute la journée : les métiers de 18b occupent tout le monde jusque vers 16:00.
- La lanterne n'éclaire pas la pièce : c'est un globe lumineux, sans source de lumière.
- Les phrases d'accueil n'ont pas de voix enregistrée.
