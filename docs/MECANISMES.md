# Mécanismes

Onze machines d'instrument ou de jeu, d'après le cahier d'Olivier, modelées pièce à pièce dans Claude
3D Builds. Elles tournent seules, à l'heure de la boucle : à la même heure, la même pose.

| Machine | Lieux | Pages 3D |
| --- | --- | --- |
| moulin, silence, nébuleuse, télégraphe | li4 li9 · ha6 re13 · so2 so14 · ou9 pe3 | https://claude.ai/artifact/KuabHDgNBGp11kkfQtwXHe |
| boussole, lagrange, toupie, café | ha1 bo1 · na4 fu5 · fu6 ro2 · fa2 os12 | https://claude.ai/artifact/18YxWxZvkUcyS8Fyz2RxdP |
| sismographe, spaghetti, recycleur | er1 es1 · bo3 ca14 · re10 de2 | https://claude.ai/artifact/WiQMzD5DaqLyfjXK9MNAyR |

- **Refaire un modèle** : exporter un dossier par machine (`<groupe>__<rrvvbb>.stl` + `mouvement.json`),
  puis `npx tsx tools/objets/mecanismes.ts <dossier>`. Cela écrit `public/assets/mecanismes/*.glb` et
  `content/mecanismes.json`.
- **Place** : `SITES` et `placerMecanisme` dans `src/monde/mecanismes.ts` cherchent l'endroit le plus
  plat à moins de 8,5 m du lieu, dans la zone que le décor laisse libre.
- **Rendu** : `src/rendu/mecanismes.ts`, chargé à 140 m. Réglages : `MECANISMES`.
