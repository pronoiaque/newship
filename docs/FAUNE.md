# Les bêtes des autres mondes (EVO-19)

> Paisibles : aucun danger, aucune chasse, aucune quête. Chaque espèce suit l'horloge de son astre, si
> bien qu'en la regardant on apprend quelque chose de son monde.

| Astre | Bêtes | Ce qu'elles font | Ce qu'elles disent |
|---|---|---|---|
| **Lisière** | 3 troupeaux de 14 **trouvhs**, dont quelques petits | broutent la **mpoutochj** et marchent avec l'aube | les suivre, c'est rester dans la bande vivable |
| **Soufflet** | des **sansonnets** phosphorescents | vole au ras de la brume, jusque dans le Canyon des souffles | la hauteur de la marée, même la nuit |
| **Reflux** | les mêmes, à rebours | vole à reculons ; posée au réveil, elle s'envole ensuite | ici, le temps va dans l'autre sens |
| **Ourlet** | 4 bancs de 12 **poissons de terre** | filent sous l'étoffe, sautent toujours aux mêmes sept points | en file, ils cousent |
| **Diapason** | 5 familles de 6 **curieux** aux oreilles en diapason | viennent en cercle, penchent la tête, suivent un peu, détalent si l'on court | figés, oreilles droites : le Chant est dans 8 s |

Claie garde sa propre faune (`src/rendu/faune.ts`). Cendre et Frimas n'ont pas de bêtes, pour garder leur
solitude ; Pelote non plus, car un texte y dit qu'il n'y a pas d'oiseau.

**Le dernier soir** (20:00) : les trouvhs s'arrêtent puis se couchent, les sansonnets de Soufflet se posent
près de la Corniche-abri, les poissons s'endorment sous l'étoffe, les curieux se serrent près du terrier.

![Trouvhs](img/faune-trouvhs.jpg) ![Sansonnets](img/faune-nuee.jpg)
![Poissons de terre](img/faune-poissons.jpg) ![Curieux](img/faune-curieux.jpg)

## La mpoutochj

Un lichen argenté, cousin de celui des Vanniers. Il sort du givre à la fonte et grille au plein jour : il
n'existe que dans la bague de l'aube. Il n'est dessiné qu'autour du troupeau.

## Où les croiser

Dans la première version, on ne les voyait que d'un lieu sur dix environ. Désormais, en vue (à moins de
200 m, relief compris, décor non compté) :

| Bêtes | Endroit | En vue depuis |
|---|---|---|
| Trouvhs | trois latitudes (−37°, 3°, 36°), toujours sur l'aube | li1, li2, li3, li5, li13, entre une et trois minutes par boucle |
| Poissons | quatre bassins | ou1, ou3, ou6, ou7, ou8, ou12 |
| Curieux | cinq terriers | di2, di4, di7, di12, di13 ; une famille plus cachée près de di1 |
| Sansonnets | devant so1 (Soufflet), près de re1 (Reflux) | so1, so3, so17, re1 |

**Les curieux accourent** dès que le joueur est à moins de 55 m, et le suivent jusqu'à 64 m de leur terrier.

**Le passage d'une nuée.** Sur Soufflet et Reflux, après une minute à pied dehors sans bête en vue, une
nuée part de derrière l'horizon, passe au-dessus du joueur et s'en va. Elle naît et disparaît hors de vue.
Une fois vue, pas d'autre avant 4 min 30. Aucune quand les sansonnets dorment. C'est le seul rendez-vous
qui dépende du joueur : tout le reste est identique à chaque boucle.

## Leurs voix

Synthétisées, sans aucun fichier. Chaque cri vient de l'endroit où est la bête, et s'étouffe sous terre ou
sous la brume.

| Bêtes | On entend |
|---|---|
| Trouvhs | un « trrr-ouuu-vh » grave, plus aigu chez les petits ; le lichen qui craque sous la dent. Couchés, ils se taisent |
| Sansonnets | le froissement des ailes et des pépiements ; presque rien une fois posés |
| Sansonnets de Reflux | les mêmes, à l'envers : la note enfle, monte et se coupe net |
| Poissons de terre | l'étoffe qui se froisse à la sortie, un coup sourd au plongeon |
| Curieux | deux notes de diapason, « hein ? » ; quatre notes qui dégringolent s'ils ont peur |

**Deux silences** préviennent : les curieux se taisent avant le Chant, les poissons se taisent pendant la
chute d'un pan d'Ourlet.

## Dans le code

- `src/monde/faune/` : les conduites, sans moteur 3D. Trouvhs, nuée et poissons sont des **fonctions pures
  de l'horloge**, donc identiques à chaque boucle. Seuls les curieux ont une mémoire, effacée au réveil.
- `src/modeles/faune.ts` : les modèles, faits par le code. `src/rendu/fauneMondes.ts` : un dessin par
  modèle, en thin instances. Aucun fichier à télécharger, aucun shader maison.
- `src/monde/faune/cris.ts` : qui dit quoi, et quand, d'après l'horloge. `src/audio/faune.ts` : comment ça
  sonne, et d'où. Au plus 14 cris à la fois.
- `src/monde/faune/passage.ts` : la nuée qui vient au joueur.
- Valeurs : `FAUNE` dans `src/config/valeurs.ts`. Tests : `tests/monde/faune.test.ts`,
  `cris.test.ts` et `rencontres.test.ts`, qui recompte les lieux d'où l'on en voit.

## Choix faits en codant

- **Un couloir par trouvh** : aucun ne croise la route d'un autre, sans calcul d'évitement.
- **Les sansonnets de Soufflet luisent** : leur gorge est dans la nuit, une nuée sombre y était invisible.
- **Dans la gorge, la nuée s'aligne sur l'axe** et se resserre en ruban : elle ne traverse pas la roche.
- **Les curieux n'avancent que par bonds** : le sol, cher à calculer sur Diapason, n'est lu qu'à l'arrivée.
- **Les effectifs de la nuée et du lichen** suivent le réglage graphique ; les autres sont fixes.

## Reste

- De nuit, les sansonnets de Reflux restent discrets sur le ciel noir : on les entend mieux qu'on ne les voit.
- Les mesurer sur de vraies machines (Intel HD 520, GTX 960, S25) et les voir en WebGPU.
- Écouter et équilibrer les voix : les volumes ont été calculés et mesurés, jamais entendus.
- On passe au travers des trouvhs : ils n'ont pas de contact avec le joueur.
