# L'Ombrelle, le cône qui se referme (EVO-15, avec Cendre)

> Station tisserande. 14 lieux, dont 11 intérieurs, aucun critique. Fiche courte : c'est un ouvrage, pas
> un monde.

**Fait dans le code** (EVO-15) : la station est placée à `r = 3 200 m, angle = 120°, y = 3 200 m` (soit
**4 525,48 m** de la Veilleuse), voile tournée vers l'étoile (`orientationOmbrelle`). La voile (240 m,
16 nervures, toile tissée, déchirure `om9` de 9 m), le mât, le Canal de matière (`om5`), le pendule
(`om14`), la nacelle à trois niveaux maillée par blocs (`Volume.blocs`) et la **seule fonction**
`eclairementOmbrelle` (image, joueur, vaisseau et lumière à l'œil) sont en place.

### Choix faits en codant et mesures

- **Éloignement minimal** (mesuré sur toute la boucle `0..1 320 s`, pas de 1 s) : corps le plus proche
  **Cendre** à `t = 355 s` (`3 206,1 m` centre à centre, `2 906,1 m` surface à surface), bien au-delà
  des `1 000 m` exigés et des `2 800 m` visés.
- **Rayons d'ombre pleine mesurés à `z = 156 m`** (identiques entre `rayonOmbrePleine` et `eclairementOmbrelle`) :
  `0:00` → **55,19 m** · `17:00` → **49,68 m** · `18:00` → **43,96 m** · `20:00` → **27,62 m** ·
  `21:59` → **14,06 m** (tous à moins de 0,4 m du tableau).
- **Déchirure `om9` entre deux nervures** : les 16 nervures sont décalées d'un demi-pas (`π / 16`) pour
  que la déchirure de 9 m (centrée à `(0, 112 m)` sur le bord de la toile) s'ouvre librement sans être
  traversée par une nervure. La plateforme de lecture `om9` est à `(0, 102, 2,0)`, juste à l'abri derrière
  la voile ; `om14` (`r ≤ 8 m`) reste en sécurité sous `OMBRELLE.seuilSoleil` (`0,004`) jusqu'à `21:59`.
- **Voile paramétrique, nacelle par blocs** : la nacelle à trois niveaux (`z = 148, 156, 164 m`), les
  quatre bras jusqu'à `55 m`, le Quai d'ombre (`om2` à `44 m`), la salle `om14`, les rampes et le mât
  passent par `Volume.blocs` (`32³`, `pas_m = 1,0`). La voile fine (240 m) garde un maillage paramétrique
  propre (`VueOmbrelle`) partageant la courbe exacte `zVoile(r)` avec le champ physique.
- **WebGPU** : `PluginOmbrelle` n'ajoute qu'une seule entrée pixel (`vSolLocal`), soit `14 ≤ 16`.
  L'éclairage intérieur passe par `PluginLampes` (16 lanternes fixes, zéro lumière dynamique ajoutée).
- **Rendu à distance** : le Canal de matière et les maillages dédiés sont masqués au-delà de `2 400 m`
  pour ne pas traverser le ciel de Cendre (`3 206 m`).
- **Exposition thermique et décor** : la morsure thermique (`Ombrelle.expose`) s'applique à la station
  (`z ∈ [-2, 182] m`, `r ≤ 128 m`) pour ne pas cuire la Nasse en approche spatiale devant la voile,
  tandis que `eclairementOmbrelle` continue de piloter l'image partout. Le semis décoratif
  (`src/monde/decor.ts`) se centre sur la nacelle (`z = 156 m, r = 60 m`) et exclut la voile, `om14`
  et le Quai d'ombre (`om2`), laissant la face solaire noire nue.
- **Tests** (`tests/monde/ombrelle.test.ts`) : place, orientation, distance minimale, tableau des rayons
  à ±1 m, déchirure, appui des lieux `om1/om9/om5/om14/om2`, intégrité SDF, vrai `Joueur` qui survit
  dans `om14` jusqu'à `21:59` (et jusqu'à `r = 7,5 m`), mort au soleil hors de l'ombre, et vraie `Nasse`
  posée sur `om2` qui reste froide avant `17:00`, chauffe après `18:00` et brûle à `20:00`.

### Reste

- Sons d'ambiance de l'Ombrelle (toile tendue, ligne de feu qui approche, pendule).
- Parcours complet à pied des liaisons `om14` ↔ `om5` ↔ `om1` ↔ `om9` dans les tests automatiques.
- Vérification visuelle WebGPU sur vraie carte graphique.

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
