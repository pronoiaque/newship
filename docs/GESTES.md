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

- `reactions.json` n'est lu par rien : ses déclencheurs viendront avec 18d. De même `repliques` (scènes) et
  `membres` (foyers).
- Passer d'un geste au suivant sans pause revient un instant à l'animation de fond.
