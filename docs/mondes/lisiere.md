# Lisière, l'aube que l'on suit à pied (EVO-07)

> Planète, R = 400 m, g = 9 m/s², à 7 000 m de la Veilleuse. 13 lieux, 3 critiques (li1, li2, li3).
> Avec sa lune **Escarbille**, 6 lieux, 2 critiques (es1, es2).

**Aujourd'hui dans le code** : relief `lisiere` de −7 à +15 m, sans grotte. La planète tourne déjà avec
une lente dérive du crépuscule (`Rails.rotation`), mais rien ne dépend de l'ombre ou de la lumière, et
la dérive va dans le mauvais sens. Tout ce qui suit est proposé.

## En deux secondes

Une bille coupée en deux : **un hémisphère de verre noir**, **un hémisphère hérissé de plumes
blanches**, et entre les deux une **bague rose** de 230 m de large. C'est la seule planète dont on lit
l'heure depuis l'orbite.

## Le mécanisme : la bande où le soleil est coupé

Vue de Lisière, la Veilleuse est énorme : son disque occupe **33° au réveil, 47° à 20:00, 54° à la
fin**. Il lui faut plusieurs minutes pour se lever. La bande vivable a donc une définition géométrique
exacte, sans réglage : **les endroits d'où l'on voit l'horizon couper le disque**.

| Heure | Largeur de la bande |
|---|---|
| 0:00 | 232 m |
| 17:00 | 251 m |
| 20:00 | 329 m |
| 21:59 | 379 m |

La planète dérive de 7° par minute (phase de +44° au réveil). Le front avance à **0,81 m/s à
l'équateur** : on le dépasse en marchant, mais il ne s'arrête jamais. L'élargissement final est un
signal : quand la bague déborde, l'étoile est malade.

### Ce que l'aube fait au sol

1. **Nuit : le givre.** Un manteau de plumes de glace, de 2 m sur les crêtes à 26 m dans les cuvettes.
2. **Aube : la fonte.** En 200 s, le manteau s'affaisse (0,13 m/s), les rigoles coulent, les volumes
   enfouis sortent. C'est le canal 1 de B1, courbe `front`.
3. **Jour : le verre.** Le sol sec cloque (+1,5 m) puis se vitrifie en plaques craquelées. Canal 2.
4. **Soir : la braise.** Après le coucher, le verre rayonne encore. Son rougeoiement s'éteint en
   trois minutes environ : on peut dater le passage du soir à la couleur du sol.

### Minute par minute

| Horloge | Ce qui se passe | Ce que cela ouvre ou ferme |
|---|---|---|
| 0:00 | Le Mausolée de verre et la Crevasse chaude viennent de quitter le jour, encore tièdes | li12 et li10 sont accessibles sans risque de froid jusqu'à 2:00 environ |
| 2:40 → 7:32 | L'aube est sur la Bande du crépuscule (li5) | on y apprend la règle, à l'air vivable |
| 4:26 → 10:50 | Le soir passe sur l'Observatoire (li9) | sa porte glisse du côté du jour au côté de la nuit (EVO-17c) |
| **8:02 → 13:04** | **L'aube est sur la Cité givrée (li2)** : 26 m de glace fondent, neuf tours sortent | la ville se parcourt ; avant, ses rues sont pleines de glace ; après, elles brûlent |
| 10:26 → 16:18 | L'aube atteint le Camp de Vime (li1, position corrigée) | avant 10:26, on y va dans le froid, avec une réserve d'air qui baisse deux fois plus vite |
| 9:54 → 16:46 | L'aube est sur la Dernière borne (li13) | |
| 15:02 → fin | L'aube touche la Chambre des plis (li3) | l'ombre annonciatrice y devient visible |
| 15:22 → 21:54 | L'aube touche les Tours de fil (li7) | elles chantent en se dilatant |

Ces horaires viennent d'un calcul sur les rails actuels, avec la phase et la vitesse proposées. Le lore
annonçait 8:00 et 13:00 pour la Cité : le texte de Vime reste juste.

## Surface, volumes, fluides

- **Bassin de la Cité** : cuvette de 120 m de diamètre et 30 m de profondeur, trois terrasses.
- **Falaise de verre**, au bord du jour : 18 m de haut, en orgues fondues, avec des coulées figées.
- **Crevasse chaude** : faille de 2 à 5 m de large et 25 m de profondeur. Un tunnel de 730 m rejoint la
  Cité basse sous la glace (praticable à toute heure, `F-LISIERE-RACCOURCI`).
- **Rigoles** : des rubans d'eau de 0,5 à 3 m de large, présents seulement dans la bande.
- **Matières** : givre en plumes, verre craquelé, argile mouillée rose. Aucune herbe, aucune mousse :
  seulement la **mpoutochj**, un lichen argenté qui vit dans la bande de l'aube (EVO-19, `docs/FAUNE.md`).

## Lieux

| Lieu | Forme 3D | Accès | Secret porté |
|---|---|---|---|
| ★ **li1**, Camp de Vime | tente d'osier effondrée sous une coque de givre de 3 m, corde nouée menant à un traîneau | à pied, en portant sa lumière | carnet collé par la glace : la fenêtre de la Cité |
| ★ **li2**, Cité givrée | neuf tours en hyperboloïde, faites de fils tendus, de 18 à 35 m ; rues en étoile | par les terrasses, pendant la fonte | toutes les rues convergent vers une dalle qui désigne li3 |
| ★ **li3**, Chambre des plis | salle ronde de 14 m, toit percé, une aiguille de pierre au centre | 356 m depuis la Cité, en avance sur l'aube | l'ombre se dessine avant que l'aiguille ne se dresse : lire à rebours |
| **li7**, Tours de fil | cinq harpes de 40 m, cordes de 2 cm | base libre, sommet au jetpack | leur note monte avec la température |
| **li9**, Observatoire du terminateur | coupole de 16 m en deux moitiés, jour et nuit, dans un anneau tournant | porte face au soir jusqu'à 4:26, à l'opposé après 10:50 | Lisière lue comme une horloge |
| **li12**, Mausolée de verre | silhouettes de fil, debout dans une plaque transparente de 6 m | corniche | ceux qui ont refusé la Graine |

**Escarbille.** Sept bouches : une grande, la Bouche-catapulte, et six en ligne (es3) ; basalte en colonnes hexagonales de 1 à 9 m. Toutes les
3 minutes, un jet de 8 s : gonflement du sol de 40 cm (canal `pouls`), sifflement, puis colonne de gaz.
À 30 m/s, le joueur atteint 186 m et peut saisir l'**Aiguille** (es2), une flèche de 60 m amarrée à
150 m d'altitude. Manquer la prise, c'est retomber à plus de 20 m/s : le jetpack est obligatoire.

## Air, lumière, dangers

- **Son** : la nuit craque, l'aube goutte puis ruisselle, le jour bourdonne. On doit pouvoir suivre la
  bande les yeux fermés.
- **Lumière** : rasante en permanence dans la bande, avec des ombres de plusieurs dizaines de mètres.
- **Froid** : givre qui gagne la visière depuis les bords, souffle court. **Chaleur** : la toile de la
  combinaison roussit, les semelles collent (vitesse réduite de 20 %).
- L'oxygène baisse deux fois plus vite hors de la bande. Le lore le prévoit.

## Génération

- `Ecorce.brute`, style `lisiere`, réécrit dans `src/monde/mondes/lisiere.ts` : relief sec, cuvettes,
  falaise. L'épaisseur de givre est une fonction du creux local, donc plate en surface.
- **Retard τ(d)** : pour chaque sommet, on cherche par dichotomie l'instant où l'élévation de l'étoile
  vaut l'opposé de son demi-angle. On utilise `Rails.position` et `Rails.rotation`, sans formule
  approchée.
- Tours et harpes : capsules (`sdCapsule`) et tores (`sdTore`) dans un index comme `composites.ts` ;
  rendu en tubes instanciés.
- Crevasse, tunnel, Chambre des plis : `Tranchee` et `Cavite` du lot « creusements ».
- Plumes de givre : cellules déterministes de `src/monde/vegetation.ts`, avec un autre gabarit. Leur
  échelle suit la courbe de fonte dans le shader.

**Limite actuelle** : la glace fond, mais la tour enfouie est un solide fixe. Tant que le manteau la
recouvre, on ne la voit ni ne la touche ; aucun cas particulier n'est nécessaire.

## Budget

620 000 triangles et 120 draw calls en Haut, 260 000 et 90 en Moyen. Relief : 400 000. Tours et harpes :
90 000. Plumes : 100 000 dans un rayon de 60 m. CPU : 2,5 ms par image, surtout le contact du joueur.
La dichotomie de τ ajoute environ 10 % au coût d'une tuile, une seule fois.

## Tests automatiques

- La bande atteint li2 à 8:00 ± 10 s et la quitte à 13:00 ± 10 s.
- À 7:00, `sdf` est négatif au milieu des rues ; à 11:00, il est positif sur tout l'itinéraire.
- Rejeu de li1 → li2 → li3 dans une seule boucle, sans manquer d'air.
- Le Camp de Vime est dans la nuit de 0:00 à 10:00.
- Une éruption lancée à 30 m/s passe à moins de 6 m de l'Aiguille.

## Acceptation visuelle

- Depuis l'orbite, à 64 px, les trois zones se distinguent en niveaux de gris.
- Accéléré de 7:30 à 13:30 depuis la terrasse haute : la ville sort de la glace sans saut ni fissure.
- Personne ne doit pouvoir confondre une capture de Lisière avec une colline d'Osier.

## EVO-17c : la Cité que l'on habite

### Fait

- **La tour habitée** (`cite-tour`, première tour de li2) : cinq niveaux tous les 6 m, reliés par une
  rampe hélicoïdale : la salle commune, le réfectoire, le dortoir, l'atelier et la salle de veille. Au
  réveil, son dernier étage dépasse d'une glace de 24 m. On y entre à pied par le glacier et un
  débarcadère, face au Camp de Vime. Une passerelle va du troisième étage à la tour voisine.
- **La Cité basse** (`cite-basse`, li11) : trois salles sous la rue, sur 20,7 m de descente : une table
  mise dont un siège est resté repoussé, un métier arrêté en plein ouvrage, une salle de malles jamais
  parties. On y descend au sec par la tour, à toute heure.
- **L'Observatoire du terminateur** (`observatoire`, li9) : deux moitiés sans porte entre elles, un
  cadran au sol côté jour, quatre couches côté nuit. L'unique porte est dans un anneau qui tourne.
- **La maison aux quatre alvéoles** (`maison-alveoles`, sur la place de li2) : salle où l'on mange,
  chambre des parents, chambre des enfants, pièce de l'ouvrage. Les choses des enfants sont les seules à
  la taille du joueur ; la toise porte leurs traits.

Le code : `src/monde/mondes/lisiere{Cite,Tour,Mobilier,Maison,Observatoire}.ts`, `src/rendu/lisiereCite.ts`.
Les tests : `tests/monde/lisiereCite.test.ts` et `lisiereDemeures.test.ts`, avec le vrai `Joueur`.

### Choix faits en codant

- **La glace ne revient jamais sur li2 dans la boucle.** Mesuré à la tour : 24 m jusque vers 8:20,
  19,8 m à 9:10, 11,3 m à 10:00, 3,1 m à 10:50, rien à 11:30. « Avant que le givre ne referme » est donc
  lu comme la fenêtre de la fiche, qui se ferme à 13:00 (780 s) : le test aller-retour s'y tient.
  En courant, du haut de la tour à li11 : 34 s ; aller et retour : 69 s.
- **La tour garde sa tiédeur** : la glace l'entoure sans entrer. C'est un puits sec, au dessin comme au
  contact. Une chemise de glace, vue par les fenêtres, descend avec la fonte.
- La première tour passe de 34 à 24 m de treillis et s'élargit à 8,6 m au pied, pour tenir une vraie tour
  dedans. Un fil qui barrerait une porte ou la passerelle n'est pas tendu.
- **La porte de l'Observatoire suit le soleil, pas une horloge** : son angle est la part du disque passée
  sous l'horizon. Mesuré : 0° jusqu'à 4:26, 19° à 5:00, 95° à 7:40, 180° à 10:50. Entre les deux, elle est
  devant un mur plein. Le test entre côté jour à 1:00, nulle part à 7:40, côté nuit à 12:40.
- L'ancienne demi-coupole de fils et son rail sont retirés : la nouvelle prend leur place. li9 est devant
  la porte du jour, à 13 m de l'axe : son récit se lit à toute heure, et son moulin reste au vent.
- **La maison dort sous la glace** jusque vers 11:50 : on la découvre avec la fonte.

### Reste

- Triangles : tour 211 000, Cité basse 105 000, maison 75 000, Observatoire 58 000. C'est bien au-dessus du
  repère de 40 000 par bâtiment de `docs/BATIR.md` : les grands murs ronds sont découpés pour leur lumière
  peinte. L'intérieur n'est dessiné que de près ; un maillage plus lâche des murs reste à faire.
- La cadence sur une vraie carte graphique n'est pas mesurée.
- La glace vue par les fenêtres est une surface peinte, sans épaisseur.
- Les bornes du récit de li9, sur la plaine, ne sont pas posées : seules les encoches du rail le sont.
