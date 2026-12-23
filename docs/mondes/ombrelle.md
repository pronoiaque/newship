# L'Ombrelle, le cône qui se referme (EVO-15, avec Cendre)

> Station tisserande. 14 lieux, dont 11 intérieurs, aucun critique. Fiche courte : c'est un ouvrage, pas
> un monde.

**Aujourd'hui dans le code** : une calotte, un mât et une nacelle, à 9 000 m de l'étoile, donc plus loin
que Lisière. La voile est de profil, elle ne fait d'ombre à personne, et **Bobine passe au travers à
17:36**. `ombrelleRetrecit(t)` n'est lu par rien. Tout ce qui suit est proposé.

## En deux secondes

Un **pétale noir devant le feu**, bordé d'un liseré blanc, avec une lampe minuscule dans son ombre.

## Le mécanisme : une ombre qui rétrécit toute seule

La station se place à **4 525 m** de la Veilleuse, au-dessus du plan des orbites (3 200 m de côté, 3 200 m
de haut), voile tournée vers l'étoile. Aucun corps n'en approche alors à moins de 2 800 m.

L'étoile est plus large que la voile. L'ombre pleine est donc un **cône**, dont la pointe se rapproche
quand l'étoile gonfle. À la nacelle, 156 m derrière la voile :

| Horloge | Rayon de l'ombre pleine | Ce qui sort de l'ombre |
|---|---|---|
| 0:00 | 55 m | rien |
| 17:00 | 50 m | le bout des bras |
| 18:00 | 44 m | le Quai d'ombre (om2) : le vaisseau posé là se met à chauffer |
| 20:00 | 28 m | les ateliers |
| 21:59 | 14 m | tout, sauf la salle centrale |

Le lore dit que l'ombre rétrécit après 17:00 : **la géométrie le donne, sans rien régler**. À 9 000 m,
elle ne serait passée que de 87 à 67 m, sans danger pour personne.

Le bord de l'ombre se voit : une ligne de feu sur les planchers, qui avance vers le centre
de 10 à 13 cm par seconde après 17:00. On recule de pièce en pièce, et la dernière salle est celle de la Mesure finale (om14).

## Lieux

| Lieu | Forme 3D | Accès | Secret porté |
|---|---|---|---|
| **om1**, la Voile | pétale de 240 m, 16 nervures, toile tissée | par le mât, face noire | on ne vit que derrière elle |
| **om9**, Voile déchirée | déchirure de 9 m, un rai de feu qui traverse la station | en longeant la toile | elle perd un fil par boucle, et se refait |
| **om5**, Canal de matière | filament rouge qui sort de l'étoile et s'éloigne | hublot de la nacelle | la Graine boit |
| **om14**, Mesure finale | salle ronde de 8 m, un pendule | au centre, seule encore à l'ombre après 21:00 | sans la Graine, pas de supernova |

La ressemblance avec une station stellaire connue tient surtout au « laboratoire près du soleil ». La
fiche s'en écarte : ni machine contre l'étoile, ni téléportation, ni couloirs effondrés. C'est un
**observatoire en toile et en cordage**, dont le seul ennemi est une ligne de lumière.

## Génération, budget, tests

- `Volume` par blocs (B8) : calotte (`coque` et `sdSphere`), nervures (`sdCapsule`), nacelle à trois
  niveaux.
- Ombre : `src/monde/ombres.ts` (B3), la voile comme disque. **Une seule fonction** pour le shader, la
  chaleur et le vaisseau.
- Rail `fixe` avec une hauteur : le champ `y` existe déjà. L'orientation vers l'étoile est à ajouter.
- Budget : 250 000 triangles et 60 draw calls en Haut, 130 000 et 45 en Moyen ; CPU 1,5 ms.
- Tests : rayons du tableau à 1 m près ; aucun corps à moins de 1 000 m sur toute la boucle ; om14 à
  l'ombre jusqu'à la fin.

## Acceptation visuelle

- À l'approche, tout est aveuglant ; en passant dans l'ombre, l'image se pose et l'on respire.
- La ligne de feu au sol se comprend sans un mot.
