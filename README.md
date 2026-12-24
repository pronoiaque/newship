<div align="center">

# 🧺🚀 NewShip

### *Le système de la Veilleuse revit sans fin ses 22 dernières minutes.*
### *D'une boucle à l'autre, tu ne gardes qu'une chose : ce que tu as compris.*

[![CI](https://github.com/pronoiaque/newship/actions/workflows/ci.yml/badge.svg)](https://github.com/pronoiaque/newship/actions/workflows/ci.yml)
![Babylon.js](https://img.shields.io/badge/Babylon.js-9-bb464b?logo=babylondotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![WebGPU](https://img.shields.io/badge/WebGPU-repli%20WebGL2-005a9c)
![Hors ligne](https://img.shields.io/badge/narration-100%25%20hors%20ligne-6b8e23)
![Jalon](https://img.shields.io/badge/jalon-M1%20livr%C3%A9-ff9a5a)

🌌 **30 corps célestes** · 📍 **262 lieux** · 🧠 **301 connaissances** · 🧵 **10 arcs** · ⏳ **boucle de 22 min** · 🎬 **3 fins** (dont une secrète)

</div>

---

## ✨ Le pitch

Tu te réveilles sur **Osier**, chez les **Vanniers**. Ton vaisseau, **la Nasse**, est fait
d'osier et de toile. Au-dessus de toi, **la Veilleuse**, ton étoile, s'éteindra dans 22 minutes.

Puis tu te réveilles. Encore. Au même endroit.

Entre les mondes, les **Tisserands**, un peuple disparu, ont laissé des fils, des
glyphes-nœuds et une **Graine**. Le **Peigne** te permet de lire leurs écrits, et ton
**journal** relie les rumeurs entre elles. Il n'y a ni niveau, ni objet à ramasser, ni arbre
de compétences : **seulement du savoir**.

## 🎮 À quoi ça ressemble

> 📸 *Captures réelles du jeu (M2–M6), en Chrome sans GPU : le panneau de debug est visible en haut à gauche.*

| 🛸 Le cockpit de la Nasse, posée près du Hamac | 🧶 Le tore de Rouet, dans la ceinture |
|---|---|
| ![Cockpit](docs/img/m2_cockpit.png) | ![Rouet](docs/img/m2_rouet.png) |

| 🗺️ La carte et les rendez-vous de la boucle | 📖 Le journal, après la visite de La Hune |
|---|---|
| ![Carte](docs/img/m2_carte.png) | ![Journal](docs/img/m2_journal.png) |

> 📸 *Captures du jalon M1 : le système orbital en mouvement, rendu par Babylon.js.*

| 🪐 Osier, côté jour, avec ses lunes et le satellite Fanal | 🌑 Bobine en orbite autour d'Osier |
|---|---|
| ![Osier côté jour](docs/img/m1_osier_cote-jour.png) | ![Bobine](docs/img/m1_bobine.png) |

### 🛸 Le cockpit de la Nasse *(maquette, M2)*

Les instruments sont **dans la cabine, en 3D**. La surimpression se limite au strict nécessaire.

```
╔══════════════════════════════════════════════════════════════╗
║   ·        ✦            HUBLOT D'OSIER           ·      ✧    ║
║        ·        ◯ Osier          ·                           ║
║   ✧          ↗ vecteur vitesse         ◇ cible : Bobine      ║
║                    ·        ✦                    ·           ║
╠════════════╦══════════════════════════════╦══════════════════╣
║ ⛽ ▰▰▰▰▱▱  ║  🧭 ALT  1 240 m   ⬇ -12 m/s ║  🕯️ lanterne     ║
║ 🛡️ coque ok ║  ⟳ V rel. Osier   86 m/s     ║  🗺️ carte prédite ║
║ 📻 radio ✓  ║  ⚠️ approche : 18 s           ║  📖 journal       ║
╚════════════╩══════════════════════════════╩══════════════════╝
```

### 👨‍🚀 Le casque du scaphandre *(maquette, M3)*

```
   N ─────── NE ─────── E ──▲ Nasse 320 m ─── SE ─────── S
                                                    ◐ mini-globe
   O₂ ▰▰▰▰▰▰▰▱▱     jetpack ▰▰▰▱▱▱▱
                           ✛
                 « Fil tisserand détecté »
```

### 📖 Le journal de bord *(maquette, M4)*

Le journal se lit comme un graphe : chaque rumeur mène à des faits, et les faits à une révélation.

```
  ❓ « Trois chants ouvrent la porte du ciel »            (rumeur, Doyenne Clisse)
     ├──► ✅ Diapason : la croûte s'ouvre 12 s toutes les 90 s   (fait)
     ├──► ✅ Reflux : le Pont n'est entier que de 15:00 à 19:00  (fait)
     └──► ❔ ……………………………………                                (à découvrir)
                         ▼
                 🌱 LA GRAINE : cocon ouvert de 19:00 à 21:30
```

## 🌌 L'univers en chiffres

| | |
|---|---|
| ☀️ Étoile | **la Veilleuse**, géante en fin de vie |
| 🪐 Corps | **30** : planètes, lunes, une ceinture, une comète, des stations, une épave et **la Graine** |
| 📍 Lieux | **262**, dont **43** sur le chemin critique et environ **120** d'ambiance |
| 🧠 Connaissances | **301** : 260 faits, 27 rumeurs, 11 révélations, 3 accords |
| 🧵 Arcs | **10**, plus la finale |
| 🎬 Fins | **Semer** · **Dénouer** · *Transmettre* 🤫 |

> 🧪 **L'univers est vérifié par un programme** : en partant du premier réveil, tous les
> lieux et toutes les fins sont atteignables par propagation du savoir
> (`npm run check:universe`, lancé en CI).

## 🛠️ Sous le capot

| | |
|---|---|
| 🎨 Rendu | Babylon.js · **WebGPU**, avec repli automatique sur **WebGL2** (au démarrage et en cours de partie) |
| 🌍 Échelle | **origine flottante** : physique en double précision, aucune gigue à 45 km du soleil |
| 🪐 Orbites | Verlet à 60 Hz, gravités mixtes 1/r et 1/r² · ensuite, **rails calés sur le lore** (EVO-04) |
| ⛰️ Relief | **une forme procédurale (SDF) par corps** : rendu, collisions et marche à partir de la même source (EVO-05) |
| 📱 Performance | scaling adaptatif de 1,5 à 2 · PC modeste **60 i/s**, tablette **30 i/s** |
| 🕹️ Entrées | clavier, souris, tactile, et **joystick Thrustmaster T.16000M** complet |
| 🗣️ Voix | **tout le texte est lu** (Piper en local), **babil procédural** pour les Tisserands |
| 📴 Hors ligne | narration pré-générée, PWA : **aucun appel réseau en jeu** |

## 🚀 Lancer

```bash
npm install
npm run dev     # 🌌 réveil au Hamac, sur Osier
npm run ci      # ✅ types, lint, univers, assets, 220 tests, build
npm run banc    # 📈 banc de performance (après npm run build && npx vite preview)
```

> Les modèles 3D sont en **Git LFS** : `git lfs install` une fois, avant de cloner.

| 🎮 | Commande |
|---|---|
| 🖱️ | **clic** : capturer la souris et viser |
| ⌨️ | **ZQSD** (ou WASD selon le clavier) : marcher / poussée · **Espace / Ctrl** : monter / descendre · **A / E** : roulis · **C** : vue de poursuite (en vaisseau) · **Maj** : courir / boost |
| ✋ | **F** : interagir (s'asseoir aux commandes, lire, écouter, tisser) · **T** : lampe · **V** : assistance à l'atterrissage |
| 🗺️ | **M** : carte et rendez-vous · **J** : journal · **G** : signalscope · **L** : enregistreur · **R** : Peigne |
| ⚙️ | **Échap** : menu (qualité graphique, vitesse, accessibilité, remappage, joystick) · **F3** ou `?debug` : debug |
| 📈 | `?preset=bas\|moyen\|haut\|ultra` : qualité graphique · `?banc=claie\|temoin\|orbite` : banc de performance |
| 🕹️ | Thrustmaster **T.16000M** reconnu tout seul ; manette standard et écran tactile aussi |

## 🗺️ Feuille de route

| | Jalon | Statut |
|---|---|---|
| 🧵 | **M0** Univers à l'échelle ×10 | ✅ validé |
| 🪐 | **M1** Socle et système orbital | ✅ livré |
| 🛸 | **M2** Rails orbitaux, vaisseau, cockpit, relief SDF, T.16000M | ✅ livré |
| 👨‍🚀 | **M3** Scaphandre, marche sur relief, grottes | ✅ livré |
| ⏳ | **M4** Boucle, supernova, journal | ✅ livré |
| 📜 | **M5** Contenu narratif et voix | ✅ livré (voix Piper : outil prêt, fichiers à générer) |
| 📱 | **M6** Mobile, audio adaptatif, PWA | ✅ livré |
| 🏘️ | **EVO-06** Monde vivant (village de la Claie, PNJ, itinéraires) | 🔧 S0 outillage livré |

## 📚 Documentation

| 📄 | Contenu |
|---|---|
| [`PROMPT_NEWSHIP_v1.md`](docs/PROMPT_NEWSHIP_v1.md) | 🎯 spec maître : vision, stack, méthode, jalons |
| [`LORE.md`](docs/LORE.md) | 🧺 peuples, mondes, mystère, palette, chronologie |
| [`LIEUX.md`](docs/LIEUX.md) · [`GRAPHE.md`](docs/GRAPHE.md) | 📍 les 262 lieux et les graphes de savoir |
| [`MOTEUR-UX.md`](docs/MOTEUR-UX.md) | ⚙️ moteur et UX : leçons d'Echo Solaris, audit du lore |
| [`PILOTAGE.md`](docs/PILOTAGE.md) | 🧭 pilote d'appoint et Quêteur : conflits, calculs, scénarios, calibration |
| [`JOYSTICK.md`](docs/JOYSTICK.md) | 🕹️ T.16000M : quatre modes, boutons et axes par défaut |
| [`RELIEF.md`](docs/RELIEF.md) | ⛰️ corps modelés, transitions de l'espace au sol, marche |
| [`VOIX.md`](docs/VOIX.md) | 🗣️ synthèse vocale |
| [`VALEURS.md`](docs/VALEURS.md) | 🔢 toutes les constantes, synchronisées au code par un test |
| [`EVOLUTIONS.md`](docs/EVOLUTIONS.md) · [`GUIDE-PATCHS.md`](docs/GUIDE-PATCHS.md) | 🔧 refontes et méthode de patch |
| [`ETAT-DU-PROJET.md`](docs/ETAT-DU-PROJET.md) | 🧭 où en est le projet |

---

<div align="center">
<sub>🌱 Successeur d'<i>Echo Solaris</i>. Inspiré d'Outer Wilds (Mobius Digital / Annapurna Interactive) ;
aucun contenu d'Outer Wilds n'est utilisé. Tous droits réservés.</sub>
</div>
