# VOIX — synthèse vocale de NewShip

> Décidé en Q&R avec l'auteur le 2026-12-04. Mise en œuvre : **M5** (génération des voix
> et babil) et **M6** (mixage, réglages, chargement par arc). Spec technique dans
> `docs/PROMPT_NEWSHIP_v1.md` §3.1 et §9.1.

## Décisions (Q → R)

| Q | R |
|---|---|
| Qu'est-ce qui est lu à voix haute ? | **Tout le texte** : lieux et variantes, dialogues et variantes de journal, Vime, journal, connaissances, système. Sous-titres toujours affichés. |
| Comment parlent les Tisserands ? | **Babil procédural** (Web Audio), avec la traduction du Peigne en sous-titre. Aucun fichier. |
| Quel moteur pour les voix françaises ? | **Piper en local**, au build uniquement. Le script vérifie et consigne la licence de chaque voix. |
| Quel budget ? | **Modéré, chargé par arc** : plafond de **60 Mo**, mis en cache par arc, disponible hors ligne une fois chargé. |
| Comment tenir le budget en lisant tout ? | **Opus mono à 16 kbit/s** (parole claire), variantes comprises : **≈ 58 Mo**. |
| Qui lit ce qui n'est ni un personnage ni un Tisserand ? | **La voix du journal** : douce, neutre, non genrée. |

## Volume réel (compté sur les textes de M5, 2026-12-25)

| Contenu | Mots |
|---|---|
| Lieux : 262, en deux versions (six en trois), soit 530 pages. Descriptions | 18 499 |
| Fragments lus à voix haute : carnet 7 810, vannier 2 332, Vime 1 644 | 11 786 |
| Fragments tisserands (babil, sans fichier) | 19 061 |
| Dialogues : 212 répliques, dix fichiers | 3 586 |
| Fins : 18 temps | 1 145 |
| **Total des récits** | **54 077** |
| Connaissances (déjà enregistrées) | 3 515 |
| **Reste à enregistrer** | **≈ 35 000 mots, soit ≈ 3 h 50 à 150 mots/min et ≈ 30 Mo** au poids mesuré des voix actuelles (0,125 Mo/min) |

L'estimation de départ (105 000 mots, 58 Mo) comptait trois versions par lieu et trois variantes de journal par
réplique. `npm run check:recits` redonne le compte par fichier.

Si le total réel dépasse 60 Mo, les leviers dans l'ordre sont : (1) 14 kbit/s pour la voix
du journal, (2) variantes de description lues seulement à partir de la 2e visite (générées
quand même), (3) relever le plafond (décision de l'auteur).

## Distribution des voix (proposition, choisie à l'écoute en M5)

| Voix | Caractère recherché | Traitement |
|---|---|---|
| **Voix du journal** | douce, posée, timbre médian, non genrée | aucun, non spatialisée |
| Doyenne Clisse | âgée, lente, chaleureuse | — |
| Jonc | bourrue, rapide, tendre au fond | — |
| Liane | enfant, chantante | hauteur légèrement relevée |
| Rotin | vieux pilote, rocailleux | — |
| Sisal | solitaire, chuchotée | réverbération de cabane |
| Raphia | conteuse, rythmée | — |
| Chanvre | précise, savante | — |
| Jute | jeune, vive, moqueuse | — |
| Alfa | calme, botanique | — |
| **Vime** (notes, carnet) | déterminée, fatiguée | filtre « carnet » (bande étroite, souffle de papier) |
| Ourdisse (babil) | grave, chaud | procédural |
| Trame (babil) | aiguë, tremblée | procédural |
| Lisse (babil) | médiane, régulière | procédural |
| Fils anonymes (babil) | chœur doux | procédural ; inversé sur Reflux, harmonisé sur Diapason, figé sur la Dérive |

**Piper** propose plusieurs voix françaises, dont au moins un modèle multi-locuteurs qui
donnerait de la variété. Les modèles exacts, leur qualité et surtout **leur licence** sont
**à vérifier au moment de M5** : je ne les ai pas contrôlés en ligne. Une voix dont la
licence n'est pas compatible est écartée par le script.

## Fichiers

- `content/voices/casting.json` : modèles Piper (auteur, URL, licence) et, par voix, modèle, locuteur,
  débit, hauteur, filtre ffmpeg. **Proposition** : à régler à l'écoute.
- `content/voices/lexique.json` : mot → prononciation (mots entiers).
- `tools/generate-voices.ts` et `tools/voix/` : inventaire, génération incrémentale, licences, budget.
- `public/voix/<clé>.opus` (Git LFS) et `public/voix/index.json` : générés. La clé vient de la voix et
  du texte exact : un texte retouché revient au babil jusqu'à la génération suivante.
- `src/audio/lecteurVoix.ts` : lecture en jeu. Sans enregistrement : babil (personnages) ou Web Speech
  (journal, en option).

## Générer

Il faut Piper, ffmpeg (libopus) et les modèles `<nom>.onnx` avec leur `.onnx.json` dans un dossier.

```sh
npx tsx tools/generate-voices.ts                                            # inventaire
npx tsx tools/generate-voices.ts --piper piper --modeles ~/piper --essai    # 3 répliques par voix
npx tsx tools/generate-voices.ts --piper piper --modeles ~/piper            # tout, pour le jeu
npx tsx tools/assets/credits.ts --ecrire                                    # crédits des modèles
```

`--voix clisse,jonc` limite aux voix nommées, `--socle` laisse de côté les récits encore à enregistrer (à
utiliser après une retouche de texte). L'essai écrit dans `assets-sources/voix-essai/` (ignoré
par git) sans contrôle de licence. La génération pour le jeu s'arrête tant que l'auteur, l'URL et la
licence de chaque modèle ne sont pas renseignés dans `casting.json` (liste blanche des assets).

## État (2026-12-24)

658 répliques générées (30 min, 3,75 Mo) et acceptées par l'auteur : habitants de Claie,
villageois (4 voix partagées), noms de lieux, connaissances et fins.

Modèle retenu : `fr_FR-siwis-medium` (CC-BY 4.0) pour toutes les voix, avec hauteur et débit propres à
chacune. Écartés : `mls` (inaudible à l'écoute), `tom` (AGPLv3), `upmc` (CC-BY-SA 4.0, hors liste
blanche), `gilles` (perd les voyelles nasales).

Piper lit mal certains textes : « Mm » devenait « millimètre », « 40 s » « quarante esse », « 12:00 »
« douze heures zéro zéro ». `prononcer` (`tools/voix/casting.ts`) écrit heures et unités en toutes
lettres, le lexique corrige les mots ; les sous-titres ne changent pas.

Ne sont pas couverts : les
annonces à l'écran, les indices de lieux, les notes de Vime. Le chargement se fait réplique par
réplique et non par arc : à ce volume, l'arc n'apporte rien. Pas encore de ducking.

## Points à vérifier

- La qualité de la prononciation des noms inventés : le lexique peut ne pas suffire pour certaines voix.
- La durée réelle des voix des récits, une fois générées (≈ 3 h 50 attendues).
- La voix de Vime : `casting.json` n'en a pas. Ses notes restent en babil tant qu'elle n'est pas choisie.
- Les douze répliques refaites le 2026-12-25 (textes corrigés), pas encore écoutées par l'auteur.
- Le stockage hors ligne : la limite de cache des navigateurs mobiles devrait laisser passer
  60 Mo plus les assets, mais c'est à tester sur la tablette cible.
