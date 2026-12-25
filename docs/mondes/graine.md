# La Graine, la boucle tissée en direct (EVO-14)

> Anomalie, R = 60 m, g = 6 m/s², sur une orbite très allongée. 6 lieux, 2 critiques (gr1, gr2).

**Aujourd'hui dans le jeu** : le cocon qui s'ouvre et se referme, la pesanteur vers la paroi, les trois
accords au cornet, le Métier et ses passerelles, et les lieux de la paroi en formes simples. Le détail est
dans « Fait », ce qui s'écarte de la proposition dans « Choix faits en codant ».

## En deux secondes

Une **pelote de fils ivoire sur un noyau noir**, qui se desserre à mesure qu'elle approche de l'étoile.
On voit battre une lueur violette entre les brins.

## Le mécanisme : la chaleur desserre, la Graine referme

La Graine passe au plus près de la Veilleuse à 5 858 m et file alors à 76 m/s. Voici la lumière qu'elle
reçoit, en multiples de celle d'Osier au réveil :

| Horloge | Éclairement | Cocon |
|---|---|---|
| avant 19:00 | moins de 4,6 | 60 anneaux de fil serrés, coque lisse |
| **19:00** | 4,6 | les brins se détendent, un passage de 8 m s'ouvre au Seuil |
| 20:15 | 6,9 | cocon gonflé, fentes partout, le Métier se voit du dehors |
| **21:30** | 6,0 | **la Graine se referme elle-même**, d'un geste, brin par brin |
| 21:59 | (non calculé) | elle replie la boucle |

À 21:30, elle reçoit encore plus de lumière qu'à l'ouverture. La chaleur explique donc l'ouverture, mais
pas la fermeture. C'est une bonne nouvelle pour le récit : **la fermeture est un acte**, le seul du
système qui ne soit pas mécanique.

## L'intérieur : honnête

L'intérieur est exactement aussi grand que l'extérieur le laisse croire : une centaine de mètres. Pas de brume, pas de porte qui mène
ailleurs, pas d'espace replié. C'est ce qui l'éloigne des lieux finaux déjà vus dans d'autres jeux.

Au centre se trouve **le Métier**. Il tisse, en direct, **la boucle en cours** : un fil par astre, dont la
position vient de `Rails`. Le joueur reconnaît Osier, voit Maille passer, retrouve le fil tendu de
Dévidoir à Rouet et le trou laissé par Cendre depuis 15:00. **Tout ce qu'il a appris est là, sous sa
main**, et chaque pan de tissu correspond à une minute vécue.

- Pesanteur : 2 m/s², tournée vers la paroi. On marche sur la face interne du cocon, tout autour du
  Métier.
- Le tissu avance de 1 cm par seconde : 13,2 m pour la boucle entière.
- Son propre trajet y figure, en fil vert : le témoin est dans l'étoffe.

## Lieux

| Lieu | Forme 3D | Accès | Secret porté |
|---|---|---|---|
| ★ **gr1**, le Seuil | iris de 60 anneaux de fil | de 19:00 à 21:30, en jouant les trois accords | elle s'ouvre au témoin |
| ★ **gr2**, le Métier | cadre circulaire de 40 m, 30 fils, un peigne | trois passerelles de fil | semer ou dénouer |
| **gr3**, Chambre des témoins | alcôve tapissée de motifs, un par boucle | paroi interne | les boucles passées |
| **gr4**, le Fil d'au-delà | un fil unique qui traverse la coque et s'en va | derrière le Métier | vers une autre Graine |
| **gr5**, Cocon intérieur | brins épais, chacun parcouru d'une lueur lente | en marchant sur la paroi | les Tisserands endormis |

## Air, lumière, dangers

- **Son** : les trois accords, joués par le Métier lui-même, au rythme des passages d'astres.
- **Lumière** : le violet des fils, et les rais de l'étoile qui tournent par les fentes.
- **Danger** : aucun à l'intérieur. Approcher, en revanche, est le plus dur du jeu : une cible à 76 m/s,
  près d'une étoile gonflée.

## Génération

- Cocon : 60 tores inclinés de façon déterministe (`sdTore`), dont le rayon et l'écart suivent
  l'éclairement calculé. Rendu en tubes instanciés, déformés dans le shader.
- Métier : lignes tirées de `Rails.position`, projetées sur le cadre ; un tampon de 1 320 points par
  astre, calculé une fois. La révélation suit l'horloge dans le shader.
- Trajet du joueur : une position enregistrée par seconde.
- `graviteLocale` remplace la loi en 1/r² à l'intérieur.

## Budget

350 000 triangles et 60 draw calls en Haut, 180 000 et 45 en Moyen. Tubes à six côtés, quatre de loin.
CPU : 2 ms.

## Tests automatiques

- Aucun passage de plus de 1 m avant 19:00 ni après 21:30 ; un passage d'au moins 6 m entre les deux.
- Sur le Métier, la position de chaque astre coïncide avec `Rails` à toute heure.
- La pesanteur intérieure ne dépasse pas 2,5 m/s².
- Rejeu complet : entrée à 19:30, Seuil, Métier, choix, avant 21:30.

## Acceptation visuelle

- On reconnaît le système solaire dans le tissu **sans qu'on le dise**.
- La fermeture de 21:30 paraît volontaire.
- Aucun testeur ne cite un autre jeu en découvrant l'intérieur.

## Fait

- **Cocon** (`src/monde/mondes/graine.ts`, `ouvragesGraine.ts`, `src/rendu/graine.ts`) : 60 anneaux, en
  instances fines. Le Seuil passe de 0,4 m à 8 m en quinze secondes à partir de 19:00, puis se noue dans
  les dix secondes qui précèdent 21:30. Ni bascule ni remaillage : seules les matrices changent, et le
  contact lit les mêmes anneaux.
- **Pesanteur** : nulle au centre, 2 m/s² à la paroi, vers la paroi. On entre à pied par le Seuil, on se
  retourne, on marche partout sur la face interne.
- **Trois accords** (`src/jeu/cornet.ts`, `src/jeu/seuil.ts`) : cornet en main, on tient la touche d'action
  pour souffler. Le regard règle la note ; avant et arrière montent ou descendent d'une note. Le voile du
  Seuil se lève quand les trois accords sont joués, dans n'importe quel ordre.
- **Métier** (`src/monde/mondes/tissu.ts`) : un fil par astre depuis `Rails`, un peigne qui monte d'un
  centimètre par seconde, le fil vert du témoin. Trois passerelles de fil et un balcon. Le nœud de gr2
  propose les fins, comme avant.
- **gr3 à gr6** (`chambresGraine.ts`) : voûte aux vingt rosaces, dont une s'éclaire par boucle vécue ;
  œillet du Fil d'au-delà, qu'on suit des yeux sur 340 m dehors ; brins épais où passe une lueur lente,
  sous des fuseaux ; grand nœud de trèfle.

## Choix faits en codant

- **48 sangles et 12 cordes**, au lieu de 60 tores inclinés au hasard : ces tores ne ferment pas une
  sphère. Les sangles sont parallèles et se touchent ; les cordes obliques les nouent.
- **La face interne ne bouge jamais** (57 m). Le cocon gonfle vers l'extérieur : ce qui est posé dedans
  reste posé.
- **Les fentes sont tendues d'une trame** visible, un fil tous les 60 cm. Sans elle, on rebondissait d'une
  fente à l'autre : au sol 16 % du temps seulement en courant. La lumière passe, le marcheur aussi.
- **Deux portes, deux causes** : la chaleur ouvre le cocon à 19:00 ; les accords lèvent un voile de dix
  anneaux, juste dessous. On joue donc debout dans un sas, à l'abri.
- **Trois bandes du voile répondent**, une par accord, et gardent l'or de ce qu'elles ont reconnu. Une
  fausse note n'annule rien.
- **Aucun savoir n'est exigé pour jouer** les accords : qui les connaît par cœur peut les jouer. gr1 et gr2
  gardent leurs `requis` pour ce qu'ils révèlent.
- **gr1 est derrière le voile**, hors de portée de main tant qu'il est baissé.
- **Passerelles à pente constante (28°), sommet arrondi** : à 0,8 m/s², une crête nette envoyait le coureur
  à trois mètres du sol.
- **Un point de tissu toutes les trois secondes**, et des perles à la place exacte de chaque astre.
- **Tomber du balcon ne blesse pas** : 9,7 m/s à l'arrivée, sous le seuil de 12.

## Reste

- Une voix propre au cornet : il emprunte celle du Chant, dont l'attaque (0,3 s) mange les notes brèves.
- Le Métier ne joue pas encore les trois accords au passage des astres.
- Au niveau de commandes « Basique », le cornet n'existe pas : le bracelet le dit, mais on ne peut pas finir.
- Dedans, supports et petits objets restent presque noirs sans lampe.
- Budget : 309 000 triangles dedans, 369 000 au ras du Seuil, dehors (mesurés), et le même maillage à tous
  les préréglages. C'est la cible du Haut, pas les 180 000 du Moyen ; le tissu en prend 97 000 à 20:15.
- gr3 à gr6 sont des formes simples.
- La porte so3 de Soufflet peut reprendre `Ecoute(['A-SOUFFLE'])` ; elle n'a pas été touchée.
- Acceptation visuelle par un testeur : à faire.
