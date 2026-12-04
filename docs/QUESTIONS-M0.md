# Questions ouvertes — Jalon M0

> Chaque question a une **réponse recommandée (R)**. Sans retour de l'auteur, c'est elle
> qui s'appliquera en M1. Pour en changer, il suffit de répondre « Q-M0-xx : autre choix ».

| # | Question | Réponse recommandée |
|---|---|---|
| **Q-M0-01** | Les noms (Veilleuse, Vanniers, Tisserands, la Nasse, Osier…) conviennent-ils ? | **R :** oui. L'univers est tissé autour de la vannerie et du tissage, et cette cohérence porte le mystère. |
| **Q-M0-02** | Le joueur est-il genré ? | **R :** non. On écrit « vous » dans les textes, et l'on n'emploie ni pronom ni nom propre. |
| **Q-M0-03** | Les deux fins (Semer / Dénouer), doux-amères et sans « bonne » fin, conviennent-elles ? | **R :** oui, avec une **3e fin cachée** à décider plus tard (par exemple Semer *après* avoir appris le nom de chaque Vannier, ce qui les fait renaître aussi). À noter seulement. |
| **Q-M0-04** | Durée de la boucle : 22 min ? | **R :** 22 min, comme le prompt, et réglable dans `VALEURS.md` (le preset `GAME_SPEED` « Contemplatif » l'allonge de fait). |
| **Q-M0-05** | La lune Navette suit une trajectoire **scriptée** (en huit), hors de la physique de Verlet. Est-ce acceptable ? | **R :** oui. C'est l'unique exception, racontée dans le lore (lune guidée par un fil), et le joueur la ressentira comme un mystère et non comme un bug. |
| **Q-M0-06** | La mort fait-elle perdre du savoir ? | **R :** non. Toute mort (cristal, inspiration de Soufflet, chute d'anneau, O₂) termine la boucle et l'on se réveille, journal intact. |
| **Q-M0-07** | Que fait-on des PNJ en vie au village pendant les boucles ? | **R :** ils rejouent la même matinée. Leurs dialogues évoluent **selon le journal du joueur** (texte pré-généré par variante), et non selon le numéro de boucle. |
| **Q-M0-08** | Échelle du système : temps de trajet visé entre deux planètes voisines ? | **R :** **60 à 120 s** de vol (au preset Exploration). Vingt-deux minutes permettent ainsi deux ou trois destinations par boucle. Calibrage au banc en M2. |
| **Q-M0-09** | Faut-il un tutoriel explicite ? | **R :** non. Osier (brises porteuses) et Bobine (gravité filaire) **sont** le tutoriel, avec des conseils de Jonc et des indices de Clisse. |
| **Q-M0-10** | Nombre de lieux : 26, c'est trop ou c'est assez ? | **R :** 26 pour la version complète. **La tranche verticale de M5** (premier contenu jouable) se limite à Osier, Bobine, Diapason et la Graine (8 lieux), ce qui permet de valider la boucle de bout en bout avant d'étendre. |

## Après validation

- M0 passe à « validé » dans `ETAT-DU-PROJET.md`.
- On démarre **M1** (squelette, CI, Babylon.js, système orbital de Verlet). Cela
  suppose que le jeton `gh` ait le droit `workflow` pour pousser `.github/workflows/`
  (commande : `gh auth refresh -s workflow`).
