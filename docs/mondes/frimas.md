# Frimas, le labyrinthe des aurores (EVO-16)

> Géante de glace, R = 600 m, g = 12 m/s², à 38 000 m de la Veilleuse. 10 lieux, aucun critique ; arc de
> la fin secrète. Avec **Grésil**, la **Balise** et l'**Errante** (voir les petits corps du plan).

**Aujourd'hui dans le code** : un océan non portant, des îles flottantes qui coulent à 18:00 et une
banquise polaire. C'est le seul relief daté du jeu. **C'est aussi la ressemblance la plus forte avec
Outer Wilds** : géante, océan, îles errantes, tempête permanente. Cette fiche propose de garder les noms,
les horaires et les secrets, et de changer le monde. Elle revient sur une décision validée (Q-REL-13) :
l'accord d'Olivier est nécessaire.

## En deux secondes

Une boule **bleu nuit striée de crêtes blanches**, comme un labyrinthe, sous trois rideaux verts qui
tournent. Les crêtes suivent les rideaux.

## Le mécanisme : les aurores dressent des murs

Les aurores de Frimas sont des fils (`K-fr2`). Là où un rideau touche la banquise, il attire le givre :
le sol se dresse. Le rideau passe, le mur retombe.

- **Trois rideaux**, qui font le tour en 12 minutes. Un lieu donné en voit passer un **toutes les
  4 minutes**.
- Au passage, le givre monte en 20 s, tient 60 s, puis s'affaisse en 40 s.
- Hauteur : de 10 à 25 m. Un mur de 25 m a une base de 46 m, donc une pente de 60° au plus raide : on ne
  le grimpe pas, on le contourne, ou on **se laisse porter par lui**.
- Vitesse d'un rideau : 5,2 m/s à l'équateur, 2,6 m/s à 60° de latitude. Près du pôle, on marche avec lui.

Le ciel est donc le plan du labyrinthe : on lève les yeux pour savoir où sera le prochain mur.

### Dans la boucle

| Horloge | Ce qui se passe | Ce que cela ouvre ou ferme |
|---|---|---|
| toute la boucle | un mur toutes les 4 minutes en chaque point | un mur au bon endroit est une **rampe** vers la Station de glace (fr4) |
| 10:00 → 12:00 | Grésil sort de l'ombre et brille | seul moment où l'on voit loin sur la banquise |
| **18:00** | l'étoile gonflée a trop chauffé la glace : elle **cède** sous les cristaux | l'Île de cristal (fr3) s'enfonce de 40 m, avec tout ce qui n'a pas été lu |
| 18:00 → 21:59 | la banquise se fend en plaques, l'eau noire suinte | les sphères noires (fr7) deviennent visibles dans les fentes |

L'éclairement passe de 0,08 à 0,10 fois celui d'Osier entre le réveil et 18:00, puis à 0,21. C'est peu,
mais c'est bien un **réchauffement** : la phrase du lore (« tant qu'il fait doux ») est à inverser.

## Surface, volumes, fluides

- **Banquise** : plaques de 30 à 90 m, crêtes de compression de 2 à 5 m, failles bleues de 1 à 4 m de
  large et 30 m de profondeur.
- **Aucun océan ouvert.** L'eau n'apparaît qu'au fond des failles.
- **Cristaux échoués** : cinq blocs de 40 à 70 m, pris dans la glace, penchés.
- **Haute atmosphère** : voile de givre. La Nasse s'alourdit, 90 s au plus (règle conservée).
- **Matières** : glace noire à bulles, givre en écailles, neige soufflée par bandes. Le givre frais est
  vert pâle sous l'aurore, puis bleu.

## Lieux

| Lieu | Forme 3D | Accès | Secret porté |
|---|---|---|---|
| **fr3**, l'Île de cristal | bloc penché de 70 m, échoué dans la banquise | avant 18:00 | il tient tant qu'il fait froid |
| **fr4**, Station de glace | trois coupoles suspendues à 22 m du sol | portée par un mur d'aurore | elle écoutait au-delà du système |
| **fr8**, Cimetière de graines | 30 sphères sombres dans un amphithéâtre de glace | 283 m depuis fr2 | toutes les Graines ne germent pas |
| **fr9**, à renommer « Nœud d'aurores » | les trois rideaux se croisent, le givre y forme une coupole tressée de 60 m | à l'arrivée d'un rideau | un fil vers Grésil |
| **fr10**, Pôle chantant | forêt d'aiguilles creuses de 5 à 18 m | pied sec | le Chant, une octave plus bas |

fr7 deviendrait « la Banquise aux sphères ».

## Air, lumière, dangers

- **Son** : la glace travaille en notes graves ; un mur qui pousse crisse comme de la neige serrée.
- **Lumière** : l'étoile ne fait que 6° de large. L'aurore éclaire autant qu'elle, et en vert.
- **Danger** : le froid (visière prise en 90 s sans abri), une faille masquée par la neige, un mur qui
  vous enferme pendant deux minutes.

## Génération

- Murs : canal `pouls` de B1, période 240 s, avec τ proportionnel à la longitude autour du pôle
  magnétique (fr2). Amplitude modulée par `Bruit` pour laisser des brèches.
- Enfoncement de 18:00 : second canal, `front`. Il remplace le code particulier des îles
  (`Evenements.ilesFrimas`), avec la même date.
- Rideaux : trois bandes verticales transparentes, la même formule que τ. **Le mur et l'aurore ne peuvent
  pas se désaccorder.**
- Failles : `Tranchee`. Station : `Volume` par blocs. `src/monde/mondes/frimas.ts`.
- La montée d'un mur (1,25 m/s en moyenne, 1,9 au plus fort) reste juste sous la limite de 2 m/s : le
  joueur est porté sans code spécial.

## Budget

650 000 triangles et 110 draw calls en Haut, 280 000 et 85 en Moyen. Une couche transparente pour les
rideaux, une pour le givre d'altitude, jamais davantage. CPU : 3 ms.

## Tests automatiques

- Chaque point de la banquise voit passer un rideau toutes les 240 s, et le mur est sous le rideau.
- La pente ne dépasse jamais 60°.
- Un `Joueur` immobile au pied de fr4 est porté à hauteur de la station.
- Il reste toujours un passage entre fr2 et fr8 (parcours de graphe à 20 instants).
- fr3 est accessible à 17:59, englouti à 18:01 + 20 s.

## Acceptation visuelle

- Vue de l'espace, la planète est un labyrinthe, pas un océan.
- On anticipe un mur en regardant le ciel, dès le deuxième passage.
- Personne ne cite Outer Wilds.
