# Tâches restantes

État au 31/12/2026. Relevé dans les fiches (`docs/mondes/`), le plan (`docs/PLAN-EVO-07-MONDES.md`),
les rapports des trois derniers chantiers et le code. À tenir à jour : on coche ici, on raconte dans
`docs/ETAT-DU-PROJET.md`.

**Priorité** : P1 bloque le jeu ou la suite · P2 grande valeur · P3 confort · P4 un jour.
**Taille** : S (un point précis) · M (une PR) · L (plusieurs PR).
**Qui** : _moi_ (cette instance) · _audio_ (l'autre instance) · _Olivier_.

## 1. Vue d'ensemble

| Astres | État | Lieux critiques faits |
| --- | --- | --- |
| Osier et Claie | vivant, à compléter | 2 / 2 |
| Lisière, Escarbille | faits, à compléter | 5 / 5 |
| Diapason | fait, à compléter | 5 / 5 |
| Soufflet | jouable, fin à faire | 4 / 4, porte de so3 fermée |
| Reflux, Remous | faits, à compléter | 5 / 5 |
| Cendre | faite, sons et WebGPU à vérifier | aucun |
| Ourlet, Maille | jouables, fonds de puits et sons à finir | 5 / 5 |
| La Bourre (4 astéroïdes) | jouable, sons et fil à chevaucher | 9 / 9 |
| Carène, Dérive | jouables, décors et sons à finir | 6 / 6 |
| La Graine | jouable, éclairage et son à finir | 2 / 2 |
| Frimas, Grésil, Balise | jouables, à alléger | aucun |
| Ombrelle | jouable, sons et WebGPU à vérifier | aucun |
| Bobine, Pelote, Fanal | jouables | aucun |
| Harmonique, Navette | jouables | aucun |
| Bulle, Ganse, Errante | forme simple et objets | aucun |

« Forme simple » : l'astre existe, on s'y pose, ses lieux se lisent, mais ils n'ont ni leur vraie forme ni
leur mécanisme complet. **Les 43 lieux critiques sont habillés ou jouables.**

### L'ordre conseillé

```text
1. Intégrer Cendre, Soufflet, Reflux          (§2)
2. Alléger les images, essais sur vraies machines   (§3)
3. Les trois accords jouables, porte de so3    (§4)
4. Ourlet et Maille  ──► Bourre  ──► Graine    (§6)  ← le jeu se finit de bout en bout
        └──────────────► Carène et Dérive
5. Éléments naturels, secrets de rivière       (§5)  en parallèle, par petites PR
6. Frimas, Ombrelle, petites lunes             (§6)
7. Audio                                       (§8)  autre instance, sans attendre
```

## 2. En cours : intégrer les trois astres

- [x] **I-1** — **Rivière d'Osier** : PR 39 fusionnée.
- [x] **I-2** — **Cendre** : intégrée, vue en WebGL2 et en WebGPU.
- [x] **I-3** — **Soufflet** : intégré ; gorge et nappe vues en WebGPU.
- [x] **I-4** — **Reflux** : intégré ; Pont et Archive vus en WebGPU, sol mobile relu.
- [x] **I-5** — Monuments replacés après les trois astres.
- [x] **I-6** · P2 · S · _moi_ — Copier les décodeurs (`tools/assets/copier-decodeurs.ts`)
      automatiquement : sans eux, le sol n'est pas dessiné, sans message clair.
- [ ] **I-7** · P3 · S · _moi_ — Retirer les trois copies de travail et leurs branches.

**Fini quand** : on enchaîne Osier → Cendre → Soufflet → Reflux dans une seule partie, tests verts.

## 3. Technique et fluidité

- [ ] **T-1** _(la mesure par famille est faite, `?banc`)_ · P1 · L · _moi_ — **Alléger les images.** On relève 300 à 440 dessins par image au sol, là
      où les fiches en visent 70 à 130. Pistes, dans l'ordre : compter par famille (`?banc`), fusionner les
      objets lointains, regrouper les matériaux, couper plus tôt ce qui est caché.
      _Fini quand_ : moins de 150 au sol en réglage Moyen sur les six astres faits.
      Mesuré le 2026-12-25 sur actob (HD 520, WebGPU, Haut, 1280×720, serveur de développement) : Reflux 11,
      Diapason 12, Frimas 16, Remous 26, Harmonique 32. **Claie d'abord** : elle tournait à 41 i/s avant le
      village et ses habitants. Les 5,6 i/s annoncés étaient pris pendant le chargement du village ; une fois
      tout chargé, 14,2 i/s, puis **17,6** après un premier allègement (pistes de clip immobiles, ombres
      minuscules, lumières, boîtes des objets en masse). Le réglage Moyen et la version construite ne vont pas
      plus vite : le frein est le nombre d'objets que traite le processeur (environ 40 ms par image). La suite :
      moins de dessins (tuiles : 180 à l'écran et 105 dans la première cascade d'ombre), objets fusionnés. Frimas dépasse
      aussi son budget de triangles (297 000 à 422 000).
- [x] **T-1c** — Ombres et galets de Claie (2026-12-25) : 70,6 → 59,2 ms par image sur actob (WebGPU, Haut, quatre
      prises de 3 s de chaque). Coûts mesurés ensuite, en alternant avec et sans : ombres 18 ms, tuiles du sol 12,
      village 9, habitants 4, herbe 1,5. **Essai à ne pas refaire** : des tuiles de 48 segments au lieu de 24 (9,7 i/s
      au lieu de 15,8, le sol passe de 195 000 à 444 000 triangles). Restent les ombres (coque de la Nasse,
      18 à 30 000 triangles dans chaque cascade ; habitants, 91 000 dans la première).
- [ ] **T-1d** · P1 · S — **Mesurer la vie de Claie** (EVO-18) sur la HD 520 : scènes, réactions et foyers ensemble
      n'ont été mesurés que séparément, sans carte graphique. Pire cas : la Nasse posée près de la place.
- [ ] **T-1b** · P1 · M · _moi_ — **Claie met encore 30 à 40 s à se remplir** sur actob, à 4 ou 5 i/s, et le jeu
      lui-même 15 à 20 s à démarrer (serveur de développement). Les gels de l'arrivée (jusqu'à 2,8 s) sont levés :
      il en reste de 0,5 à 0,8 s. Fait : maisons dans les Workers, textures peintes en mémoire ordinaire, un
      shader par image pour les objets nouveaux, limite de lumières stable (109 shaders → 77), décor du village
      fusionné par tranches de 30 ms. Reste : la première image (1,4 s de shaders), et le démarrage.
- [ ] **T-2** · P1 · S · _Olivier_ — **Mesurer sur la GTX 960 (pcob)** : `?banc=lisiere`, puis Claie, la
      rivière, Soufflet. Rien n'y a été mesuré depuis la mi-décembre.
- [ ] **T-3** · P1 · S · _Olivier_ — **Mesurer sur le S25** : chauffe, fluidité, commandes tactiles.
      Avec et sans « Résolution verrouillée » : cochée, Moyen calcule 2,25 fois plus de pixels.
- [ ] **T-4** · P2 · M · _moi_ — **Erreur « uniform buffer too small » en WebGL2.** Un objet est refusé
      pendant une image à l'arrivée sur un astre. Vue sur Cendre, Soufflet et Reflux, et déjà auparavant.
      Le tampon en cause est celui des lumières. Hypothèse à vérifier : l'ordre des lumières change avant
      que le shader soit recompilé.
- [x] **T-5** — Reflux et Soufflet vus en WebGPU.
- [x] **T-5b** — **Écran noir en WebGPU** sur Lisière et Cendre : 17 entrées par pixel pour 16 permises.
      Corrigé, et un test l'interdit (`tests/rendu/entreesPixels.test.ts`).
- [ ] **T-6** · P2 · S · _moi_ — **Coût de la rivière** : eau, galets et lanternes n'ont pas été mesurés.
- [ ] **T-7** · P2 · S · _moi_ — **Réveil inexpliqué** : sur une capture à 2 ou 3 images/s, le joueur est
      passé en « boucle 2 ». À reproduire avec un frein artificiel.
- [x] **T-8** · P3 · S · _moi_ — Seize leçons d'affilée : jamais jouées d'une traite.
- [ ] **T-9** · P3 · S · _moi_ — Trois images `*_imposteur.png` inutilisées (3,7 Mo) dans
      `public/assets/osier/`.
- [ ] **T-10** · P3 · S · _moi_ — Silhouettes d'objets en 64 pixels : visibles de près, à affiner.
- [ ] **T-11** · P4 · L — EVO-03 : porter le générateur d'univers en TypeScript. À décider, rien n'en dépend.

## 4. Jouer du début à la fin

Le but : qu'un joueur puisse **finir l'histoire** en ne faisant que des gestes du monde.

- [x] **J-1** — **Les trois accords se jouent au cornet** (`src/jeu/cornet.ts`, `src/jeu/seuil.ts`), sur le voile
      placé sous le Seuil. L'ordre est libre et une fausse note n'annule rien.
- [ ] **J-1b** · P2 · S — **Une voix propre au cornet** : il emprunte celle du Chant, dont l'attaque de
      0,3 s mange les notes brèves. Vibration de la manette à essayer sur une vraie manette.
- [ ] **J-2** · P1 · S · _moi_ — **Porte de so3** (Soufflet) : l'ouvrir quand on bat le bon rythme. C'est
      la première utilisation de J-1 : `new Ecoute(['A-SOUFFLE'])` est prêt et testé.
- [x] **J-3** _(branché en M5)_ · P1 · M · _moi_ — **Lecture à rebours** sur Reflux : les textes de l'Archive sont noués à
      l'envers, le Peigne doit offrir l'autre sens une fois `F-REFLUX-SENS` connu.
- [ ] **J-4** · P2 · S · _moi_ — **Voyage par fil** : trajet continu fait entre Dévidoir et Rouet, et de la
      Carène à la Dérive. Reste Frimas–Grésil : son fil n'est pas encore dessiné dans le ciel.
- [x] **J-5** — **Rejeu complet automatique** (`content/plan-de-jeu.json`, `docs/PLAN-DE-JEU.md`,
      `tests/jeu/rejeu/`) : trois plans complets rejoués dans la boucle de 22 min avec les vrais `Joueur`,
      `Vaisseau`, `VoyageFil` et `Cornet` (`semer` 9 boucles, `denouer` 8 boucles sur 43 lieux critiques ;
      `transmettre` 11 boucles sur 57 lieux). Six écarts relevés dans `docs/PLAN-DE-JEU.md` (`li2` 658 s,
      `dv2` 563 s, `di2` figure 0 et `di6` figure 1 du Chant, `fr1` limite de 90 s non appliquée à la coque
      de la Nasse, `ba5` support lisible avant 1230 s).
- [ ] **J-6** · P2 · S · _moi_ — **Rôle des monuments dans le récit** : les onze se manœuvrent, aucun ne
      sert encore à apprendre quelque chose.
- [ ] **J-7** · P2 · M · _moi_ — **Les fins** : aujourd'hui, une page du carnet et un résumé. Chaque fin
      mérite une scène, même courte (semer, dénouer, transmettre).

## 5. Éléments naturels

Demande d'Olivier : le même soin que la rivière d'Osier, « au propre comme au figuré », pour tous.

### 5.1 De vrais reflets

Le code ne contient aucune réflexion de l'environnement : l'eau ne prend que la couleur du ciel.

- [ ] **N-1** _(brique prête : `src/rendu/reflets.ts`, à brancher)_ · P2 · M · _moi_ — **Sonde de reflets** commune : le ciel et le relief proche, en basse
      définition, rafraîchis rarement. Coupée en réglage Bas.
- [ ] **N-2** · P2 · S · _moi_ — **Eau** : reflet des rives et du soleil, et **lisible la nuit** (elle est
      presque noire).
- [ ] **N-3** · P2 · S · _moi_ — **Glace** de Lisière et Frimas : reflet flou, épaisseur bleutée, bulles.
- [ ] **N-4** · P2 · S · _moi_ — **Verre** de Lisière (jour) et du Mausolée : reflet net, bord vert.
- [ ] **N-5** · P2 · M · _moi_ — **Cristal** de Diapason : arcs-en-ciel, le lieu di4 n'existe que pour cela.
      Miroir de quartz (di13).
- [ ] **N-6** · P3 · S · _moi_ — **Lac d'Ourlet** : fibre fondue où l'anneau se reflète.

### 5.2 Ce qui manque au ciel et à l'air

- [ ] **N-7** _(ciel fait ; reste l'ombre dessinée au sol)_ · P2 · M — **Nuages d'Osier** : il n'y en a aucun. Leur ombre doit glisser sur les collines.
- [x] **N-8** — **Aurores de Frimas** : elles portent le mécanisme de l'astre (§6.5).
- [x] **N-9** · P2 · M — **La Veilleuse** : granulation, taches, arches ; la voir gonfler et vieillir.
- [ ] **N-10** · P3 · S — **Neige et givre** qui tombent (Lisière la nuit, Frimas).
- [ ] **N-11** · P3 · S — **Poussière** : sable qui file sur Ourlet, craie sur Reflux.
- [ ] **N-12** · P3 · S — **Vent visible** : herbes et saules qui plient ensemble au passage d'une rafale.

### 5.3 Sol, roche, plantes

- [ ] **N-13** · P2 · M — **Matières propres** à chaque astre qui n'en a pas : Ourlet, Frimas, Bourre,
      Carène, Dérive. Elles dépendent de leur chantier (§6).
- [ ] **N-14** · P3 · S — **Rochers et arbres de Cendre** : noirs même en plein soleil.
- [ ] **N-15** · P3 · S — **Lave et braise d'Escarbille** : coulée qui refroidit après chaque jet.

### 5.4 Un secret par cours d'eau

- [x] **Osier** — la rivière coule en rond : on plonge en aval, on ressort à la source.
- [x] **N-16** — **Reflux** : le torrent monte ; le suivre mène au bassin du haut.
- [ ] **N-17** · P3 · S — **Lisière** : le ruisseau de fonte n'existe qu'à l'aube, et dessine une entrée.
- [ ] **N-18** · P3 · S — **Soufflet** : les fleuves de brume coulent vers la porte du lac (so7).
- [ ] **N-19** · P3 · S — **Frimas** : le courant sous la glace mène aux sphères noires (fr7).
- [ ] **N-20** · P3 · S — **Ourlet** : le filet de fibre fondue mène au lac miroir.

## 6. Les astres

Méthode commune, quatre étapes : **le sol**, **l'horloge**, **les lieux**, **l'air**. Un astre est fini
quand on le reconnaît en deux secondes, que l'image et le contact sont d'accord à toute heure, et que le
vrai joueur atteint chaque lieu critique dans sa fenêtre.

### 6.1 À compléter

**Osier et Claie** — P3

- [ ] **A-1** · M — Imposteurs des maisons lointaines ; carte locale de Claie dans le carnet.
- [ ] **A-2** · S — La Nasse traverse encore les monuments et les objets.

**Diapason, sprint 3** (EVO-08) — P2

- [ ] **A-3** · M — **Cœur** (di3), Cavité (di9), Racines (di10), Chambre d'écoute (di11) : leur vraie forme.
- [ ] **A-4** · S — **Brèche du pôle** (di12) : fissure permanente, sortie de secours de la cavité.
- [ ] **A-5** · S — **Prisonnier du cristal** (di8) : silhouette à 3 m sous la surface, une main levée.
- [ ] **A-6** · M — Géodes chantantes (di5), Miroir (di13), arc-en-ciel réel de 42°. _Faits_ : di4, di14.
- [x] **A-7** — Objets sur la face interne : 961, la tête en bas.
- [x] **A-8** — **Harmonique** : poussière qui flotte 78 s et retombe d'un bloc ; Écho inversé (ha3),
      Grotte du silence (ha6), Diapason géant (ha4).
- [x] **A-9** — **Navette** : fuseau creux, atelier, hublot. On monte sur un monde, on descend sur un autre
      (5:00 et 16:00). Reste : le Pilote ne connaît pas les deux quais.

**Soufflet** (EVO-09) — P2

- [ ] **A-10** · S — **so10 et so15** sont noyés à marée haute (jusqu'à 19 m de brume) : à percher.
- [ ] **A-11** · S — **so12** ne se découvre qu'au sixième souffle : trop tard, à remonter.
- [ ] **A-12** · M — Vingt à trente **cheminées** qui sifflent et portent le joueur sur 25 m.
- [ ] **A-13** · M — Plaines-membranes qui se soulèvent ; Lac de pression (so7) ; Grande Valve (so16).
- [ ] **A-14** · M — **Bulle** : peau qu'on enfonce en marchant. Remplacer dans `rails.ts` la copie de
      l'ancienne courbe par `souffle()`.
- [ ] **A-14b** · P2 · M — **Salles de la Bulle** `bu4` et `bu8` : à bâtir, puis y placer leurs deux Souvenances.

**Reflux** (EVO-10) — P2

- [x] **A-15** — **Cascade montante** de 20 m (avec N-16).
- [x] **A-16** — Échafaudages de 19:00 ; heure du Pont gravée sur une dalle.
- [x] **A-17** — Traces de pas déjà là, qui s'effacent sous le joueur (re5) ; re14, re15.
- [x] **A-18** — Paroi de la gorge trop sombre.
- [x] **A-19** — Vaisseau posé sur une pièce mobile : il est porté.
- [ ] **A-20** · S — La « vidéo à l'envers » : filmer 10 s, inverser, elle doit paraître normale.
- [x] **A-21** — **Remous** : chaque zone rejoue ses 30 secondes, un rocher tombe 44 fois.
- [ ] **A-21b** · P3 · S — Remous : en sortir à reculons ; rm4, rm6 à rm9 n'ont rien de construit.

**Cendre** (EVO-15) — P3

- [x] **A-22** — **La fin** : contact à 12:20–12:21, mur de feu (GLSL + WGSL), engloutissement à 15:00.
- [x] **A-23** — Phrases, cairns, rampes et `ce1` effacés par l'aube ; ombre du joueur qui s'allonge (jusqu'à 18 m) ; marée à midi mesurée (~3 à 16 %).
- [x] **A-24** — Intérieur de la Mésange éclairé (`PluginLampes`), contraste ardoise ajusté.
- [x] **A-25** — Lignes de la stèle affinées (`88³` + plaquette `DynamicTexture` avec `willReadFrequently`) ; maillage immédiat des cavités quand on arrive sous terre. (Reste : sons et vérification WebGPU.)

### 6.2 Ourlet, Maille et Ganse (EVO-11) — P1, le plus gros morceau

Fiche : `docs/mondes/ourlet.md`. Débloque la Bourre et la Graine.

- [x] **A-26 à A-31** — positions, sol d'étoffe, anneau en douze pans et son ombre, trois chutes et leurs
      puits, onde de plis, ou1, ou2 et ou3 ; Maille, son sas mobile, ma1 et ma2.
- [ ] **A-30b** · P2 · M — **Finir Ourlet** : `ou5` et `ou7` sont désormais bâtis (EVO-17e) ; restent les
      fonds de `ou4` et `ou6`, `ou11`, `ou12` (relié à `ou3`, il contournerait la règle « pas avant 12:00 » :
      à trancher), `ma3` à `ma7`, les sons et l'intérieur de Maille sombre.
- [ ] **A-30c** · P1 · S — **Images longues autour de midi** : 86 à 90 ms au pire sur actob, pour 25 visées.
      À mesurer sur une vraie carte avant d'alléger.
- [ ] **A-32** · S — **Ganse** : treuil, câbles qui claquent à chaque chute.

_Fini quand_ : à 11:59, ou2 est un sol plein ; à 12:01, on y descend. Aucune image de plus de 25 ms
autour d'une chute.

### 6.3 La Bourre et Bobine (EVO-12) — P1, neuf lieux critiques

Fiche : `docs/mondes/bourre.md`.

- [x] **A-33 à A-36** — **Fuseau, Dévidoir, Rouet, Quenouille** : les neuf lieux critiques sont atteints par
      le vrai `Joueur`.
- [x] **A-37, A-38** — **Bobine, Pelote, Fanal** (`pelote-fanal.md`).
- [ ] **A-33b** · P2 · M — **Finir la Bourre** : chevaucher le Bout du fil (dv3) ; les sons ; la vibration de
      Dévidoir, qui se voit mais ne se sent pas ; une Nasse posée dans la goulotte est traversée par le
      chariot. Budget de dessin non mesuré à part.

Dépend de : J-4 (voyage par fil).

### 6.4 Carène et Dérive (EVO-13) — P1, six lieux critiques

Fiche : `docs/mondes/carene.md`.

- [x] **A-39** — Roulis continu : un tour en 360 s, on marche sur chaque face à son tour.
- [x] **A-40** — **Carène** : coque par blocs, épine, 87 salles, Coque (ca1), Puits de gravité (ca14).
- [x] **A-41** — **Dérive** : une explosion à l'arrêt, quatorze maisons, mur de lumière (de1, de2, de5, de7).
- [ ] **A-41b** · P2 · M — **Finir la Carène et la Dérive** : décors propres à ca2–ca13, ca15, de4, de6, de8, de9
      et de11 ; objets qui roulent, sons ; 519 000 à 781 000 triangles en Moyen pour 280 000 visés ; la
      charpente met 10 à 40 s à venir quand on arrive au milieu des salles.

### 6.5 La Graine, Frimas, Ombrelle

- [x] **A-42** — **La Graine** (EVO-14, `graine.md`) : cocon, pesanteur vers la paroi, Seuil et Métier.
- [ ] **A-42b** · P2 · S — **Finir la Graine** : supports et petits objets presque noirs à l'intérieur ;
      309 000 triangles à tous les préréglages (180 000 visés en Moyen) ; le Métier ne joue pas encore les
      accords au passage des astres.
- [x] **A-43** — **Frimas** (EVO-16, `frimas.md`) : trois rideaux d'aurore qui dressent des murs
      de givre toutes les 4 min ; Île de cristal qui sombre à 18:00 ; Station de glace portée par un mur.
- [x] **A-44** — **Grésil**, **Balise** : fresques en lumière rasante ; station qui pivote et émet à 20:30.
- [ ] **A-44b** · P3 · S — **Errante** : chevauchée de la queue vers 10:00.
- [ ] **A-43b** · P2 · S — Finir Frimas : alléger ; décor propre de gs3 à gs5.
- [x] **A-45** — **L'Ombrelle** (EVO-15, `ombrelle.md`) : voile de 240 m, déchirure `om9` (9 m), cône d'ombre de 55 à 14 m, nacelle par blocs (`om1`–`om14`), `PluginOmbrelle` (14 entrées pixel ≤ 16). Reste : sons, parcours à pied `om14 ↔ om5 ↔ om1 ↔ om9` en test auto, vérification WebGPU.

### 6.6 Habitations et habitants (EVO-17, EVO-18)

- [x] **H-1** — Jeu de pièces à bâtir et maison témoin à Claie (17a, `docs/BATIR.md`).
- [x] **H-2a** — Six bâtiments sur Osier (17b), la Cité givrée de Lisière (17c), quatre demeures sur Reflux (17d).
- [x] **H-2b** — Habitations restantes (17e fait : Salle des plans `ou5`, Cité enfouie `ou7`, Salle
      d'émission `ba2`, Chambre de veille `ba5` ; la tour de Lisière à 211 000 triangles, celle de Reflux à
      84 000, ainsi que les deux ensembles d'Ourlet — `ou5` 83 302, `ou7` 111 090 — dépassent le repère de
      40 000 triangles).
- [x] **H-3** — Souvenances des Tisserands (17f, `docs/mondes/souvenances.md`) : dix sur douze se jouent.
- [ ] **H-3b** · P3 · S — Finir les Souvenances : `bu4` et `bu8` (après A-14b), la berceuse de `bu8` (_audio_),
      `ca11` trop sombre, les voir en WebGPU.
- [x] **H-4a** — Socle des gestes (18a, `docs/GESTES.md`) : la tresseuse et le porteur.
- [x] **H-4b** — Trajets, métiers, scènes, réactions, foyers (18b à 18e) : 47 habitants, 15 scènes, le dernier soir.
- [ ] **H-4c** · P3 · M — Finir la vie de Claie : s'asseoir sur le siège offert, lanterne qui éclaire la pièce,
      paupières des dormeurs, habitants qui se frôlent dans les maisons-paniers.
- [ ] **H-4d** · P2 · S · _audio_ — Voix des phrases d'EVO-18 (scènes, dernier soir, accueil).
- [ ] **H-5** · P3 · S — Son des portes ; fenêtres éclairées de loin la nuit.

### 6.7 Bêtes des autres mondes (EVO-19)

- [x] **B-1** — Trouvhs, sansonnets, poissons de terre, curieux (`docs/FAUNE.md`).
- [x] **B-5** — Les croiser plus souvent : plus de groupes, et le passage d'une nuée.
- [ ] **B-2** · P2 · S · _Olivier_ — Les mesurer sur actob, pcob et le S25 ; les voir en WebGPU.
- [x] **B-3** — Leurs voix, synthétisées.
- [ ] **B-4** · P3 · S · _Olivier_ — Les écouter : volumes calculés, pas encore entendus.

## 7. Joueur, Nasse, commandes

- [ ] **C-1** · P2 · M · _moi_ — **Jambes et ombre** du joueur : on ne se voit pas en baissant les yeux.
- [ ] **C-2** · P2 · S · _moi_ — Le **souffle des jets** devrait pousser aussi la Nasse, au bon moment du calcul.
- [ ] **C-3** · P3 · M · _moi_ — Pilote visible du dehors en vue de poursuite.
- [ ] **C-4** · P3 · S · _moi_ — Cockpit à alléger : trop d'objets devant les yeux.
- [ ] **C-5** · P3 · S · _moi_ — Poser une épingle depuis la carte.
- [ ] **C-6** · P1 · S · _Olivier_ — **Vrai T.16000M** : menu F1, 16 boutons, miniature 3D, changement de
      mode, pilote d'appoint. Tout n'a été essayé qu'en simulation.

## 8. Son, musique, voix (autre instance)

Cahier complet : [`AMBIANCES-SONORES.md`](AMBIANCES-SONORES.md). Notes et rythmes :
[`MUSIQUE-TABLES.md`](MUSIQUE-TABLES.md).

- [ ] **S-1** · P2 — Socle : état, milieux, grains, bus, limiteur, les neuf grands moments.
- [ ] **S-2** · P2 — Corps : pas sur 14 matières, souffle, jetpack.
- [ ] **S-3** · P2 — Nasse et Osier, dont la rivière et ses anneaux.
- [ ] **S-4** · P2 — Diapason (remis en Ré), Lisière, Escarbille, Harmonique.
- [ ] **S-5** · P2 — Soufflet, Reflux (sons à l'envers), Cendre : **après** §2.
- [ ] **S-6** · P3 — Les autres astres, au fil de leur chantier.
- [ ] **S-7** · P3 — Onze monuments.
- [ ] **S-8** · P2 — Musique, par moments ; mélodie de Claie retournée sur Reflux.
- [x] **S-9** — **Voix Piper** : 1 631 répliques en place (PR 38 et 85).

Point de contact entre les deux instances : `src/jeu/jeu.ts`, `src/config/valeurs.ts`, `docs/VALEURS.md`
et `docs/ETAT-DU-PROJET.md`. Fusionner souvent, par petites PR.

## 9. Ce qui attend Olivier

| Quoi | Pourquoi moi je ne peux pas |
| --- | --- |
| Essai sur pcob (T-2) et S25 (T-3) | il faut la vraie machine |
| Essai du T.16000M (C-6) | il faut la vraie manette |
| Écoute des sons | aucun test sonore sans ton accord |
| Trois agents pour Ourlet, Bourre et Carène ? | tu décides quand j'en lance |
| Dépôt public ou privé ? | il est public aujourd'hui, je n'y touche pas |

## 10. Règles à ne pas oublier

- Tout est **dans le monde** : rien en surimpression, sauf le menu.
- **Aucun élément d'Outer Wilds.** Modèles faits par code, sans Blender, sans impression 3D.
- Assets sous licence CC0, MIT ou CC-BY-4.0, inscrits au registre.
- Un sol daté a **une seule formule**, écrite deux fois : calcul et shader. On retouche les deux.
- Après tout changement de relief : sentiers, itinéraires, monuments à recalculer, puis tests.
- Une PR = un sujet, CI verte avant fusion, état du projet à jour.
