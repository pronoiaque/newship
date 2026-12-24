# Joystick T.16000M

Tout se règle dans le jeu : **Échap**, onglet **Joystick T.16000M**. Les réglages sont gardés d'une partie
à l'autre. Le clavier et la souris restent actifs en même temps.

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

- Les **16 boutons**, seuls et avec **Maj** : toutes les actions du jeu, ou rien. Maj aussi se déplace.
- Les **quatre axes** : rôle, inversion, zone morte, courbe.
- Le **chapeau**, dans ses deux sens.
- « Trouver un bouton » : appuie dessus, sa ligne s'ouvre. Un bouton pressé s'allume.
- Recopier un mode dans un autre, remettre un mode ou tout le joystick par défaut.

Pour les quatre modes : le curseur des gaz (centré ou absolu) et la lecture du chapeau.

Les étiquettes du cockpit et les pancartes suivent ces réglages.

## Réglages de départ

| | À pied | Astronaute | Vaisseau, sous gravité | Vaisseau, dans le vide |
|---|---|---|---|---|
| B1 | Sauter | Monter / sauter | Boost / courir | Boost / courir |
| B2 | Interagir / embarquer | Interagir / embarquer | Interagir / embarquer | Stabiliser |
| B3 | Carte | Descendre | Carte | Quêteur : accrocher la cible |
| B4 | **Maj** | **Maj** | **Maj** | **Maj** |
| B5 | Cornet d’écoute | Cornet d’écoute | Cornet d’écoute | Quêteur : rejoindre la cible |
| B6 | Lampe | Lampe | Atterrissage assisté | Quêteur : caler la vitesse |
| B7 | Enregistreur | Enregistreur | Enregistreur | Quêteur : cible précédente |
| B8 | Peigne (voyage par fil) | Peigne (voyage par fil) | Stabiliser | Quêteur : cible suivante |
| B9 | Menu | Menu | Menu | Menu |
| B10 | Lever le bracelet | Lever le bracelet | Vue de poursuite | Vue de poursuite |
| B11 | Carnet | Carnet | Quêteur : accrocher la cible | Carte |
| B12 | Courir | Courir | Quêteur : rejoindre la cible | Cornet d’écoute |
| B13 | — | — | Quêteur : caler la vitesse | Enregistreur |
| B14 | — | — | Quêteur : cible précédente | Interagir / embarquer |
| B15 | — | — | Quêteur : cible suivante | Carnet |
| B16 | Joystick : mode suivant | Joystick : mode suivant | Joystick : mode suivant | Joystick : mode suivant |
| B4 + B1 | Courir | — | — | — |
| B4 + B2 | Carnet | Carnet | Stabiliser | Interagir / embarquer |
| B4 + B3 | Carnet | Carte | Carnet | Carte |
| Manche ↔ | Gauche, droite | Gauche, droite | Roulis | Roulis |
| Manche ↕ | Avancer, reculer | Avancer, reculer | Tangage | Tangage |
| Torsion | Regard ↔ | Regard ↔ | Lacet | Lacet |
| Gaz | — | — | Avancer, reculer | Avancer, reculer |
| Chapeau ↔ | Regard ↔ | Regard ↔ | Gauche, droite | Gauche, droite |
| Chapeau ↕ | Regard ↕ | Regard ↕ | Monter, descendre | Monter, descendre |

Si le navigateur donne le chapeau sous forme de boutons, B13 à B16 lui sont réservés : prendre alors K
pour la touche séquentielle.

Code : `src/entrees/joystick.ts` (données), `src/entrees/entrees.ts` (lecture), `src/ui/menuJoystick.ts`
(menu), `tests/entrees/joystick.test.ts`.
