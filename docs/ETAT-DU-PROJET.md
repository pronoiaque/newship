# ETAT-DU-PROJET — NewShip

> Document de passation. Il est mis à jour à chaque jalon.

## Jalon courant : M0 — Univers (proposé, **en attente de validation**)

| Jalon | Statut |
|---|---|
| M0 Univers | proposé (2026-12-04) |
| M1 Squelette + système orbital | à faire |
| M2 Vaisseau + vue continue + joystick T.16000M | à faire |
| M3 Combinaison + collisions | à faire |
| M4 Boucle + journal | à faire |
| M5 Contenu narratif hors ligne | à faire |
| M6 Mobile, audio, PWA | à faire |

## Fichiers de référence

- `docs/PROMPT_NEWSHIP_v1.md` : la spec maître (vision, stack, méthode).
- `docs/LORE.md` : l'univers proposé.
- `content/universe.json` : les données de l'univers (corps, lieux, connaissances, dépendances).
- `docs/GRAPHE.md` : le graphe de connaissances (Mermaid, généré depuis le JSON).
- `docs/QUESTIONS-M0.md` : 10 questions ouvertes avec réponses recommandées.

## Contrôles faits en M0

- `universe.json` : JSON valide ; identifiants uniques ; chaque connaissance requise est
  révélée quelque part ; tous les lieux sont atteignables et la fin (V-CHOIX) aussi,
  par propagation du savoir à partir du réveil.

## Pas encore fait

- Aucun code applicatif (c'est voulu : M0 = conception seulement).
- `VALEURS.md`, `EVOLUTIONS.md` et `GUIDE-PATCHS.md` seront créés en M1.
- La CI (`.github/workflows/`) arrive en M1 ; elle demande le droit `workflow` du jeton `gh`.

## Prochaine action

L'auteur valide M0 (ou répond aux questions Q-M0-xx), puis M1 démarre.
