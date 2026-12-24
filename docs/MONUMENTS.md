# Monuments

Onze constructions géantes, d'après le cahier d'Olivier, modelées dans Claude 3D Builds.

| Monument | Où | Ce que l'on fait |
| --- | --- | --- |
| Le Grand Diapason (35 m) | Diapason, Orgues de quartz | lâcher le maillet : les branches vibrent |
| La Girouette solaire (52 m) | Lisière, Bande du crépuscule | pousser le cabestan ; le cliquet le retient |
| Le Cadran à volets (28 m) | Pelote, Cadran solaire | deux volants ouvrent les volets |
| L'Entonnoir de cendre (14 m) | Cendre, Rivage | vanne et deux tamis |
| Le Pendule habité (42 m) | Reflux, Horloge à rebours | le balancier hisse la nacelle à 17 m |
| L'Orgue des vents (28 m) | Soufflet, Colonnes de vent | huit pédales, huit clapets |
| Le Compas-pont (29 m) | Ourlet, Métiers géants | la roue ferme les bras : on passe dessus |
| La Toupie-phare (26 m) | Grésil, Fresques de lumière | trois chariots l'inclinent |
| Le Chapelet de basalte (38 m) | Escarbille, Coulée froide | gong et sphère à libérer |
| Le Sas de pesanteur (15 m) | Harmonique, Sauts longs | deux manivelles ôtent le poids |
| La Balise d'éclipse (44 m) | Osier, près du Hamac | deux cordes retiennent les disques |

Pages 3D : [diapason, girouette, cadran, balise](https://claude.ai/artifact/KjjsYALbcxVv62FJYyvx1U) ·
[entonnoir, pendule, toupie, sas](https://claude.ai/artifact/Fq39z8zZfPNec8z4dHdQ71) ·
[orgue, compas, chapelet](https://claude.ai/artifact/B34ztm9ENBDyKyE7fdcGyx)

- **Refaire un modèle** : `npx tsx tools/objets/mecanismes.ts <dossier> monuments`, puis
  `npx tsx tools/assets/credits.ts --ecrire` et `npx tsx tools/monuments/placer.ts`.
- **Place** (`tools/monuments/placer.ts` → `content/monuments-places.json`) : la plus douce à 30 m ou plus du lieu, loin des grottes, des
  rivières et des autres lieux. `Ecorce.aplanir` taille une terrasse vraiment plane, avant tout
  maillage ; la dalle est enterrée à fleur de sol.
- **Commandes** : maintien (tant que l'on tient la touche), bascule, impulsion. Tout revient au départ
  à chaque boucle.
- **Rendu** : `src/rendu/monuments.ts`, vu à 1 500 m, animé à 500 m. Le modèle est droitier, le jeu
  gaucher : `versCorps` retourne l'axe X.
