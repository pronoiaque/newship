# Joystick T.16000M

Tout se règle dans le jeu : **Échap**, onglet **Joystick T.16000M**. Les réglages sont gardés d'une partie
à l'autre. Le clavier et la souris restent actifs en même temps.

## Ouvrir les réglages : F1

- **F1** ouvre la page du périphérique en main (joystick si un T.16000M est branché, sinon clavier et
  souris). F1 encore : l'autre page. F1 une troisième fois, ou Échap : retour au jeu.
- **Clavier + Souris** : clavier et souris dessinés, touches allumées quand on les presse, en orange ce
  qui a changé. Deux touches par action ; on presse la nouvelle, ou on la clique sur le dessin. Retour
  arrière libère, Échap annule.
- Par défaut, la souris sert aussi : clic gauche interagir, clic droit bracelet, clic molette vue de
  poursuite, molette cible suivante ou précédente. Elle n'agit qu'une fois captée par le jeu.
- **Trois niveaux**, communs à tous les périphériques : Basique (marcher, agir, piloter), Simple (carte,
  carnet, cornet, repères, roulis, pose aidée, vue du dehors), Complet (Quêteur, Peigne, réglages fins).
  Ce qui est au-dessus du niveau disparaît du menu, des pancartes et des étiquettes, et ne se déclenche
  pas ; l'appui le dit. Une nouvelle partie commence en Basique ; une partie d'avant reste en Complet.
  Table : `src/entrees/niveaux.ts`.
- Code : `src/ui/menuClavier.ts`, `src/ui/clavierSouris.ts`, `src/entrees/entrees.ts` (`lier`).

## Quatre modes

| Mode | Quand |
|---|---|
| À pied | Au sol, à bord, ou pendant un saut |
| Astronaute | Plus d'une seconde sans toucher le sol |
| Vaisseau, sous gravité | Aux commandes, plus de 1,2 m/s² |
| Vaisseau, dans le vide | Aux commandes, moins de 0,8 m/s² |

Entre les deux seuils, le mode en cours reste : il n'hésite pas à la limite.

**Touche séquentielle : B16, ou K au clavier.**

- En jeu, elle impose un mode à la suite : automatique → à pied → astronaute → sous gravité → dans le
  vide → automatique. Le bracelet, ou l'ardoise du cockpit, dit lequel.
- Dans le menu, elle passe d'un onglet à l'autre.

## Ce qui se règle, mode par mode

- Les **16 boutons** : toutes les actions du jeu, ou rien. Un bouton, une action : pas de touche Maj.
- Les **quatre axes** : rôle, inversion, zone morte, courbe.
- Le **chapeau**, dans ses deux sens.
- « Trouver un bouton » : appuie dessus, sa ligne s'ouvre. Un bouton pressé s'allume.
- Recopier un mode dans un autre, remettre un mode ou tout le joystick par défaut.

Pour les quatre modes : le curseur des gaz (centré ou absolu) et la lecture du chapeau.

Les étiquettes du cockpit et les pancartes suivent ces réglages.

## La miniature

En haut de la page, un petit T.16000M vu de dessus porte l'action de chaque bouton.

- **En orange** : ce que tu as changé par rapport au réglage de départ, dans le mode affiché.
- Clique un bouton du dessin pour aller à son réglage ; survole une ligne pour voir où il est.
- Avec le vrai joystick, le manche penche, la poignée tourne, les gaz glissent et les boutons pressés
  s'allument.
- L'interrupteur sous le socle échange les deux groupes de six boutons. « Boutons du socle » fait
  pareil sur le dessin. Il ne change aucun réglage.

Disposition des numéros : manuel du constructeur.

## Réglages de départ

| | À pied | Astronaute | Vaisseau, sous gravité | Vaisseau, dans le vide |
|---|---|---|---|---|
| B1 | Sauter | Monter / sauter | Boost / courir | Boost / courir |
| B2 | Interagir / embarquer | Interagir / embarquer | Interagir / embarquer | Stabiliser |
| B3 | Carte | Descendre | Carte | Quêteur : accrocher la cible |
| B4 | Courir | Carte | Stabiliser | Quêteur : rejoindre la cible |
| B5 | Cornet d’écoute | Cornet d’écoute | Cornet d’écoute | Quêteur : caler la vitesse |
| B6 | Lampe | Lampe | Atterrissage assisté | Atterrissage assisté |
| B7 | Enregistreur | Enregistreur | Enregistreur | Quêteur : cible précédente |
| B8 | Peigne (voyage par fil) | Peigne (voyage par fil) | Carnet | Quêteur : cible suivante |
| B9 | Menu | Menu | Menu | Menu |
| B10 | Lever le bracelet | Lever le bracelet | Vue de poursuite | Vue de poursuite |
| B11 | Carnet | Carnet | Quêteur : accrocher la cible | Carte |
| B12 | — | — | Quêteur : rejoindre la cible | Cornet d’écoute |
| B13 | — | — | Quêteur : caler la vitesse | Enregistreur |
| B14 | — | — | Quêteur : cible précédente | Interagir / embarquer |
| B15 | — | — | Quêteur : cible suivante | Carnet |
| B16 | Joystick : mode suivant | Joystick : mode suivant | Joystick : mode suivant | Joystick : mode suivant |
| Manche ↔ | Gauche, droite | Gauche, droite | Roulis | Roulis |
| Manche ↕ | Avancer, reculer | Avancer, reculer | Tangage | Tangage |
| Torsion | Regard ↔ | Regard ↔ | Lacet | Lacet |
| Gaz | — | — | Avancer, reculer | Avancer, reculer |
| Chapeau ↔ | Regard ↔ | Regard ↔ | Gauche, droite | Gauche, droite |
| Chapeau ↕ | Regard ↕ | Regard ↕ | Monter, descendre | Monter, descendre |

Si le navigateur donne le chapeau sous forme de boutons, B13 à B16 lui sont réservés : prendre alors K
pour la touche séquentielle.

Code : `src/entrees/joystick.ts` (données), `src/entrees/entrees.ts` (lecture), `src/ui/menuJoystick.ts`,
`src/ui/miniatureJoystick.ts`
(menu), `tests/entrees/joystick.test.ts`.
