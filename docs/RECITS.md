# Récits, dialogues et fins (M5)

Le joueur ne progresse que par ce qu'il comprend. Ces textes sont ce qui fait comprendre. Ils sont écrits à la main, relus et
commités : aucun appel à une IA, ni pendant le jeu ni pour les produire.

## Où ils se lisent

| Texte | Fichier | Support dans le jeu |
|---|---|---|
| Lieu | `content/recits/<arc>.json` | toucher l'objet du lieu ouvre le carnet : à gauche ce qu'on voit, à droite ce que porte l'objet. Relecture depuis la ligne du lieu |
| Lieu observé en vol | idem | la page attend dans le carnet, sans lâcher les commandes |
| Habitant | `content/dialogues/<id>.json` | ruban de parole |
| Fin | `content/recits/fins.json` | page du carnet, un temps par page |

Si un savoir requis manque, on lit la description et l'`indice`, pas le fragment. Si un texte n'est pas écrit ou pas encore
chargé, le jeu garde l'`indice` ou les répliques de `content/pnj.json`.

## Format d'un lieu

```json
{
  "id": "os1",
  "voix": "vannier | tisserand | vime | carnet",
  "description": "ce que l'on voit et sent en arrivant",
  "titre": "nom de l'objet lu",
  "fragment": "ce que l'objet porte",
  "porte": ["F-PEIGNE", "R-GRAINE"],
  "variantes": [{ "description": "…", "fragment": "…" }]
}
```

- `porte` recopie le `revele` du lieu.
- Une ou deux `variantes`. La première boucle montre la version principale, puis les versions se suivent. **Chaque version doit
  suffire à elle seule** : le joueur peut découvrir le lieu à la deuxième boucle.
- Description : 20 à 45 mots. Fragment : 25 à 70 mots, 460 caractères au plus (la page du carnet). Titre : 44 caractères au plus.
- Sur Reflux, un fragment de voix `tisserand` est noué à l'envers : illisible sans `F-REFLUX-SENS`, puis le Peigne se retourne.
  Le contrôle le refuse là où le joueur peut arriver sans ce savoir.

## Format d'un habitant

```json
{ "texte": "…", "quand": "matin | apres-midi | rouge", "sait": ["F-BOUCLE"], "ignore": ["F-PEIGNE"], "fois": 3, "qui": "enfant" }
```

Seul `texte` est obligatoire. Les conditions s'ajoutent. `rouge` commence à la dix-neuvième minute ; `fois` compte les bavardages de
la boucle ; `qui` ne sert qu'aux villageois. Les rumeurs neuves passent toujours en premier, puis la réplique la plus précise,
sans répétition tant qu'il reste du neuf. 170 caractères au plus.

## Le ton

- **Le carnet et toutes les descriptions** : « je », au présent. Jamais d'accord de genre pour le joueur.
- **Vanniers** : concrets, drôles, tendres. Tressage, résine, nœuds, réparations, inventaires, surnoms. Ils tutoient.
- **Tisserands** : mélancoliques, pleins d'espoir, en débat. **Ourdisse** construit la Graine : phrases d'atelier, sûres, chaudes.
  **Trame** craint pour les témoins : questions, hésitations, refus. **Lisse** tient le journal : dates, comptes, noms, retenue.
- **Vime** : déterminée, fatiguée, précise. Elle écrit court, elle calcule, elle ironise un peu sur elle-même.
- Phrases courtes, faites pour la voix haute. Pas de parenthèse, de sigle, de symbole ni de chiffre : les nombres en lettres. Une
  heure de la boucle se dit en minutes depuis le lever : « à la huitième minute ».
- Du concret : une matière, un geste, une odeur, une erreur. Pas de grands mots, de listes de trois, de « ce n'est pas X, c'est Y »,
  ni de maxime en fin de paragraphe.
- Un lieu fait comprendre ce qu'il révèle sans recopier la phrase de `universe.json`, et sans donner ce qui se révèle ailleurs.
- Apostrophe courbe, « … », espace ordinaire avant `? ! : ;` et à l'intérieur des guillemets français.

## Ajouter ou retoucher un texte

`npm run check:recits` contrôle tout ; `npm run check:recits -- li3` ne montre que ce lieu. Un arc absent est signalé sans
échouer ; un lieu oublié dans un arc écrit fait échouer. Les textes à enregistrer sont listés par `listerRecits`
(`tools/voix/repliques.ts`) ; retoucher un texte déjà enregistré le rend au babil jusqu'à la génération suivante.
