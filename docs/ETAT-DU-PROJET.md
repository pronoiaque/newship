# ETAT-DU-PROJET — NewShip

> Document de passation. Il est mis à jour à chaque jalon.

## Jalon courant : M0 — Univers (**validé par l'auteur le 2026-12-04**)

| Jalon | Statut |
|---|---|
| M0 Univers | **validé** (2026-12-04) : choix C-1 à C-4 confirmés, réponses recommandées Q-M0-01 à 10 adoptées |
| M1 Squelette + système orbital | à faire |
| M2 Vaisseau + vue continue + joystick T.16000M | à faire |
| M3 Combinaison + collisions | à faire |
| M4 Boucle + journal | à faire |
| M5 Contenu narratif hors ligne | à faire |
| M6 Mobile, audio, PWA | à faire |

**Échelle ×10** (décidée en Q&R le 2026-12-04) : **30 corps · 262 lieux · 301 connaissances ·
10 arcs + la finale · chemin critique de 43 lieux · 3 fins** (dont une secrète).

**Ajout à la spec (2026-12-04)** : **synthèse vocale**, tout le texte est lu. Piper en local
au build, Opus mono 16 kbit/s, environ 58 Mo pour un plafond de 60 Mo, chargement par arc ;
voix du journal pour la narration ; babil procédural pour les Tisserands. Voir
`docs/VOIX.md`. Mise en œuvre en M5 et M6.

## Fichiers de référence

- `docs/PROMPT_NEWSHIP_v1.md` : la spec maître (vision, stack, méthode).
- `docs/LORE.md` : l'univers (peuples, mystère, 30 corps, arcs, personnages, palette, chronologie).
- `docs/LIEUX.md` : la liste complète des 262 lieux et 301 connaissances (générée).
- `docs/GRAPHE.md` : les graphes de dépendances, un par arc, plus une vue d'ensemble (générés).
- `docs/QUESTIONS-M0.md` : les décisions prises, les choix à confirmer et 10 questions ouvertes.
- `content/universe.json` : les données (source pour le jeu).

## Contrôles faits en M0

- Validateur (script de génération) :
  - le JSON est valide et les identifiants uniques ;
  - chaque connaissance est révélée exactement une fois ;
  - chaque prérequis existe ;
  - par propagation du savoir à partir du réveil, **les 262 lieux et les 3 fins sont
    atteignables** ;
  - le chemin critique est calculé par fermeture arrière depuis V-CHOIX.
- **Source unique** : `tools/m0/univers_data.py` (données). Le générateur
  `tools/m0/gen_universe10.py` produit `content/universe.json`, `docs/LIEUX.md` et
  `docs/GRAPHE.md`. Pour régénérer : `python3 -I tools/m0/gen_universe10.py .`
  depuis la racine. On modifie les données, jamais les fichiers générés. Portage en
  TypeScript prévu en M1 avec le reste de l'outillage.

## Pas encore fait

- Aucun code applicatif (c'est voulu : M0 = conception seulement).
- `VALEURS.md`, `EVOLUTIONS.md` et `GUIDE-PATCHS.md` seront créés en M1.
- La CI (`.github/workflows/`) arrive en M1 ; elle demande le droit `workflow` du jeton `gh`.

## Prochaine action

1. L'auteur fusionne la PR #1 (M0) dans `main`.
2. Lancer `gh auth refresh -s workflow` (droit nécessaire pour pousser la CI).
3. Démarrer **M1** : squelette du dépôt, CI, Babylon.js (WebGPU avec repli WebGL2),
   scaling adaptatif, origine flottante, système orbital de Verlet visible, portage du
   générateur `tools/m0` en TypeScript.
