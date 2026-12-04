# NewShip

Jeu d'exploration spatiale 3D dans le navigateur. Le système de la **Veilleuse** revit
sans fin ses **22 dernières minutes**. À bord de **la Nasse**, un vaisseau d'osier et de
toile, on explore trente corps célestes, 262 lieux et une Graine. La seule progression
est **ce que l'on comprend**.

- **Statut :** M0 (univers) validé ; **M1** (socle et système orbital) livré, en validation.
- **Technologie :** Babylon.js (WebGPU, repli WebGL2), TypeScript, Vite ; Havok à venir ;
  PC, tablette et mobile ; joystick Thrustmaster T.16000M (M2).
- **Narration :** pré-générée hors ligne ; aucun appel réseau en jeu.

## Lancer

```bash
npm install
npm run dev        # ouvre le système de la Veilleuse (F3 : debug)
npm run ci         # types, lint, format, univers, tests, build
```

## Où lire

| Fichier | Contenu |
|---|---|
| [`docs/PROMPT_NEWSHIP_v1.md`](docs/PROMPT_NEWSHIP_v1.md) | Spec maître : vision, stack, méthode, jalons |
| [`docs/LORE.md`](docs/LORE.md) | Univers : peuples, mondes, mystère, lieux, palette |
| [`docs/LIEUX.md`](docs/LIEUX.md) | Les 262 lieux et 301 connaissances, par arc |
| [`docs/GRAPHE.md`](docs/GRAPHE.md) | Graphes des dépendances de savoir, par arc |
| [`docs/QUESTIONS-M0.md`](docs/QUESTIONS-M0.md) | Décisions de M0 |
| [`docs/VOIX.md`](docs/VOIX.md) | Synthèse vocale : tout est lu (Piper, Opus 16 kbit/s), babil des Tisserands |
| [`docs/VALEURS.md`](docs/VALEURS.md) | Constantes (source de vérité) et registre des patchs |
| [`docs/EVOLUTIONS.md`](docs/EVOLUTIONS.md) | Refontes |
| [`docs/GUIDE-PATCHS.md`](docs/GUIDE-PATCHS.md) | Patcher sans réécrire, commandes utiles |
| [`docs/ETAT-DU-PROJET.md`](docs/ETAT-DU-PROJET.md) | Passation, état des jalons |
| [`content/universe.json`](content/universe.json) | Données de l'univers |

---

Inspiré d'Outer Wilds (Mobius Digital / Annapurna Interactive). Aucun contenu d'Outer
Wilds n'est utilisé. Tous droits réservés.
