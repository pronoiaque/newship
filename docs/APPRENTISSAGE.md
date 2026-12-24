# Apprentissage

Bouton « Apprentissage » du menu, ou `?ecole` dans l'adresse. C'est une partie à part :

- pas de boucle ni de supernova : à 18:00, le ciel revient à 0:30 ;
- rien n'est enregistré : ni savoir, ni lieux, ni épingles. Les réglages, eux, sont communs ;
- une lune de plus, **la Bille** (130 m, 2,5 m/s², presque lisse), presque immobile au-dessus du
  Hamac. Elle n'existe pas dans `content/universe.json` ni dans la vraie partie.

La leçon est écrite sur une **ardoise pendue à la ceinture** : consigne, touches réglées par le
joueur, aiguille vers le but, boulier qui se remplit. Seize leçons, dans l'ordre : regarder, marcher,
courir, sauter, le jet, le bracelet, agir, la Nasse, le siège, décoller, stabiliser, prendre de la
hauteur, viser la Bille, y aller, se poser, un petit pas. Toutes tiennent dans le niveau de commandes
Basique ; à la fin, le niveau Simple s'ouvre. Au menu : passer la leçon, ou revenir à la précédente.

Code : `src/jeu/ecole.ts` (leçons, logique pure), `src/ui/ardoiseEcole.ts` (dessin),
`src/rendu/diegese/ardoise.ts` (objet), `ECOLE` dans `src/config/valeurs.ts`. Tests :
`tests/jeu/ecole.test.ts`, dont un vol complet d'Osier à la Bille.
