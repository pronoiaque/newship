<div align="center">

# 🧺🚀 NewShip

### *Le système de la Veilleuse revit sans fin ses 22 dernières minutes.*
### *D'une boucle à l'autre, tu ne gardes qu'une chose : ce que tu as compris.*

[![CI](https://github.com/pronoiaque/newship/actions/workflows/ci.yml/badge.svg)](https://github.com/pronoiaque/newship/actions/workflows/ci.yml)
![Babylon.js](https://img.shields.io/badge/Babylon.js-9-bb464b?logo=babylondotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![WebGPU](https://img.shields.io/badge/WebGPU-repli%20WebGL2-005a9c)
![Hors ligne](https://img.shields.io/badge/narration-100%25%20hors%20ligne-6b8e23)
![Jalon](https://img.shields.io/badge/jalons-M0%20%C3%A0%20M6%20livr%C3%A9s-ff9a5a)
![Voix](https://img.shields.io/badge/voix-658%20r%C3%A9pliques-8c3b32)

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

> 📸 *Captures du jeu du 24 décembre 2026, en qualité « Moyen » et sans carte graphique (rendu
> logiciel). Aucune surimpression : l'heure, l'air et le cap se lisent sur le bracelet.*

![Le réveil au Hamac](docs/img/hamac.jpg)
<div align="center"><sub>🌅 Le réveil au Hamac. La Nasse attend, et les pancartes rappellent les gestes.</sub></div>

### 🏘️ Claie, le village des Vanniers

Les Vanniers y vivent leur journée, la même à chaque boucle. Les neuf personnages nommés ont leur
voix, et leurs rumeurs à confier.

| 🧺 Claie, sous les saules géants | 💬 Liane, sur la place |
|---|---|
| ![Claie vue du ciel](docs/img/claie.jpg) | ![Liane](docs/img/liane.jpg) |

### 🛸 La Nasse

On y monte à pied et on s'assoit aux commandes. Tous les instruments sont des objets de la cabine.

| 🧭 Le cockpit | 💎 En vue de poursuite, devant Diapason |
|---|---|
| ![Cockpit](docs/img/cockpit.jpg) | ![La Nasse près de Diapason](docs/img/nasse-diapason.jpg) |

### 🪐 Des mondes à lire

| 🌇 Lisière : la Cité givrée sort de la glace à l'aube | 🌬️ Lisière : la Girouette solaire, 52 m |
|---|---|
| ![Cité givrée](docs/img/lisiere-cite.jpg) | ![Girouette solaire](docs/img/lisiere-girouette.jpg) |

![Le Compas-pont d'Ourlet](docs/img/ourlet-compas.jpg)
<div align="center"><sub>🌉 Ourlet : le Compas-pont. Une roue ferme ses bras, et l'on passe dessus.</sub></div>

### 📖 Ce que tu gardes en main

| 🗺️ La carte et les rendez-vous de la boucle | 📖 Le carnet, seule chose qui survit au réveil |
|---|---|
| ![Carte](docs/img/carte.jpg) | ![Carnet](docs/img/carnet.jpg) |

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
| 🗣️ Voix | **658 répliques enregistrées** (30 min, 3,75 Mo) : habitants et carnet, générées hors ligne avec Piper ; babil procédural en repli |
| 🔊 Sons | **synthétisés** en Web Audio, sans fichier : réacteurs, vent, ambiances, Chant de Diapason, musique adaptative |
| 📴 Hors ligne | narration pré-générée, PWA : **aucun appel réseau en jeu** |

## 🚀 Lancer

```bash
npm install
npm run dev     # 🌌 réveil au Hamac, sur Osier
npm run ci      # ✅ types, lint, univers, assets, 1082 tests, build
npm run banc    # 📈 banc de performance (après npm run build && npx vite preview)
```

> Les modèles 3D sont en **Git LFS** : `git lfs install` une fois, avant de cloner.

| 🎮 | Commande |
|---|---|
| 🖱️ | **clic** : capturer la souris et viser |
| ⌨️ | **ZQSD** (ou WASD selon le clavier) : marcher / poussée · **Espace / Ctrl** : monter / descendre · **A / E** : roulis · **C** : vue de poursuite (en vaisseau) · **Maj** : courir / boost |
| ✋ | **F** : interagir (s'asseoir aux commandes, lire, écouter, tisser) · **T** : lampe · **B** : bracelet · **V** : pose aidée |
| 🗺️ | **M** : carte et rendez-vous · **J** : carnet · **G** : cornet d'écoute · **L** : planter un repère · **R** : Peigne |
| 🧭 | **H** : accrocher une cible · **Y** : la rejoindre · **U** : caler la vitesse · **P / N** : changer de cible |
| ⚙️ | **Échap** : menu (apprentissage, qualité graphique, vitesse, accessibilité) · **F1** : réglage des commandes, en trois niveaux · **F3** ou `?debug` : debug |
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
| 📜 | **M5** Contenu narratif et voix | ✅ livré, voix enregistrées |
| 📱 | **M6** Mobile, audio, PWA | ✅ livré |
| 🏘️ | **EVO-06** Monde vivant : Claie, 49 habitants, itinéraires, Nasse habitable | ✅ livré, finitions en cours |
| 🌇 | **EVO-07** Lisière, l'aube que l'on suit à pied, et Escarbille | ✅ livré |
| ⚙️ | Onze mécanismes, onze monuments, apprentissage, pilotage assisté | ✅ livré |
| 💎 | **EVO-08** Diapason | 🔧 sprint 2 sur 3 livré |
| 🪐 | **EVO-09 à 16** Les autres mondes | 📝 conçus |
| 🎵 | Musique adaptative | 🔧 Osier, l'espace, Lisière et Diapason livrés, les autres mondes à venir |

## 📚 Documentation

| 📄 | Contenu |
|---|---|
| [`PROMPT_NEWSHIP_v1.md`](docs/PROMPT_NEWSHIP_v1.md) | 🎯 spec maître : vision, stack, méthode, jalons |
| [`LORE.md`](docs/LORE.md) | 🧺 peuples, mondes, mystère, palette, chronologie |
| [`LIEUX.md`](docs/LIEUX.md) · [`GRAPHE.md`](docs/GRAPHE.md) | 📍 les 262 lieux et les graphes de savoir |
| [`MOTEUR-UX.md`](docs/MOTEUR-UX.md) | ⚙️ moteur et UX : leçons d'Echo Solaris, audit du lore |
| [`PILOTAGE.md`](docs/PILOTAGE.md) | 🧭 pilote d'appoint et Quêteur : conflits, calculs, scénarios, calibration |
| [`JOYSTICK.md`](docs/JOYSTICK.md) | 🕹️ T.16000M : quatre modes, boutons et axes par défaut |
| [`APPRENTISSAGE.md`](docs/APPRENTISSAGE.md) | 🎓 seize leçons, jusqu'à la première pose |
| [`MONDE-VIVANT.md`](docs/MONDE-VIVANT.md) · [`OBJETS.md`](docs/OBJETS.md) | 🏘️ Claie, ses habitants et ses objets |
| [`MECANISMES.md`](docs/MECANISMES.md) · [`MONUMENTS.md`](docs/MONUMENTS.md) | ⚙️ machines à taille d'homme et constructions géantes |
| [`PLAN-EVO-07-MONDES.md`](docs/PLAN-EVO-07-MONDES.md) | 🪐 plan des mondes suivants |
| [`RELIEF.md`](docs/RELIEF.md) | ⛰️ corps modelés, transitions de l'espace au sol, marche |
| [`VOIX.md`](docs/VOIX.md) | 🗣️ voix enregistrées : casting, prononciation, génération |
| [`VALEURS.md`](docs/VALEURS.md) | 🔢 toutes les constantes, synchronisées au code par un test |
| [`EVOLUTIONS.md`](docs/EVOLUTIONS.md) · [`GUIDE-PATCHS.md`](docs/GUIDE-PATCHS.md) | 🔧 refontes et méthode de patch |
| [`ETAT-DU-PROJET.md`](docs/ETAT-DU-PROJET.md) | 🧭 où en est le projet |

---

<div align="center">
<sub>🌱 Successeur d'<i>Echo Solaris</i>. Inspiré d'Outer Wilds (Mobius Digital / Annapurna Interactive) ;
aucun contenu d'Outer Wilds n'est utilisé. Crédits des assets et des voix : <a href="CREDITS.md">CREDITS.md</a>. Tous droits réservés.</sub>
</div>
