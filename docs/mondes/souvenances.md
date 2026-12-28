# Les Souvenances (EVO-17f)

> Des silhouettes d'un seul fil, qui refont un geste de ceux qui vivaient là. Le principe est au
> `docs/LORE.md`, § 3.3. Données : `content/souvenances.json` ; règles : `src/monde/souvenances/` ;
> dessin : `src/rendu/souvenances.ts` ; tests : `tests/monde/souvenances.test.ts`.

![La famille de la Cité basse, à table](../img/evo-17f/table.jpg)

## Fait

- **La silhouette** : une vingtaine de points, un fil continu de 856 points, une couronne de treize
  filaments. Un seul dessin par silhouette. Elle se tisse en 1,5 s depuis son attache, et se défait en 2 s.
- **Douze gestes** : tendre, hésiter, enrouler, nouer, bercer, mettre la table, être assis, attendre, se
  détourner, marcher, couper, partager un fil. Les trois premiers sont ceux d'Ourdisse, de Trame et de Lisse.
- **Six écrits** : lire le nœud tisse son auteur à côté.
- **Quatre scènes muettes**, à heure fixe.
- **L'exception de la Graine** : une fois les trois accords joués, Lisse est au bord du Métier, et tourne
  la tête vers le joueur.

| Écrit | Auteur | Geste |
|---|---|---|
| es5, la Pointe de l'Aiguille | Ourdisse | tend un fil à bout de bras et vise |
| ou3, le premier métier | Ourdisse | de même |
| so14, les Archives du vent | Trame | tient deux bouts, n'ose pas les nouer |
| om13, la Mémoire de Trame | Trame | de même |
| li7, les Tours de fil | Lisse | enroule son fil autour de sa main |
| gr2, le Métier (Graine) | Lisse | de même, puis tourne la tête |

| Scène | Lieu | Heure | Durée | Figures | État |
|---|---|---|---|---|---|
| La table quittée | li11, la salle à la table mise | 11:35 | 33 s | 4 | jouée |
| Le fil coupé | ca11 | 8:46 | 28 s | 1 | jouée |
| La rue qui traverse | ou7 | 18:15 | 60 s | 7 | jouée |
| Celle qui attend | ba5 | 19:45 | 40 s | 1 | jouée |
| Le fil entre deux | bu4 | 5:00 | 25 s | 2 | **en attente** : la salle n'est pas bâtie |
| La berceuse | bu8 | 7:00 | 40 s | 1 | **en attente** : ni la chambre, ni la piste sonore |

### Règles tenues

- La pose ne dépend que de l'heure. Ne dépendent du joueur que la naissance, l'effilochage (à moins de
  1,5 m, jusqu'à la boucle suivante) et la tête de la Graine.
- Rien ne naît à moins de 3 m de lui, ni dans son dos à moins de 7 m : la naissance attend, la pose reste
  celle de l'heure.
- Ni touche, ni étiquette, ni contact, ni son. Aucun savoir.

## Choix faits en codant

- **Douze en tout, exception comprise.** Celle de la Graine est l'auteure du sixième écrit (gr2). Elle est là
  dès que le voile se lève, et non à la lecture.
- **« Une seule fois » veut dire une fois par boucle** : tout s'efface au réveil.
- **L'auteur se tisse à côté de la page.** Le carnet couvre 39° de part et d'autre du regard, l'image 47°.
  Il se place donc vers 43°, et reste 4 s une fois le carnet baissé : c'est là qu'on le voit le mieux.
- **Pendant la lecture, l'horloge du monde est arrêtée** : l'auteur suit sa propre horloge.
- **La famille de li11 se défait devant la porte**, au lieu de la franchir : la porte peut être fermée, et
  un fil ne traverse pas un mur. Elle est dans la salle à la table mise, pas à l'endroit de l'écrit de li11,
  qui est dehors, tout en bas.
- **Dans la rue d'ou7**, chacun reste d'un côté des portes, pour la même raison.
- **ca11 à 8:46** : la Carène roule, et la face de cette chambre n'est le sol que toutes les six minutes
  (3:00, 9:00, 15:00, 21:00). La scène encadre 9:00.
- **Les enfants font 1,65 à 1,75 m**, la même silhouette en plus petit.
- **La largeur du fil** ne descend pas sous 0,22 % de la distance, sans quoi il clignote de loin ; contre
  l'œil, il s'amincit.

## Reste

- bu4 et bu8 : leurs gestes sont écrits. Une fois la Bulle bâtie, recaler les places, puis passer `etat` à
  « jouée ». La reprise de la berceuse demande une piste dans `src/audio/`.
- Voir les scènes sur une vraie puce, en WebGPU : elles n'ont été vues qu'en WebGL2 logiciel.
- ca11 est très sombre : la silhouette y est claire, la pièce à peine visible.
