# Ambiances sonores : cahier de réalisation

Pour l'instance qui code l'audio. Couvre **tout ce qui s'entend, sauf les voix** (Piper, babil et Web
Speech ont leur propre chantier, `docs/VOIX.md`). La musique y est traitée comme une couche du paysage ;
ses notes et ses rythmes sont dans [`MUSIQUE-TABLES.md`](MUSIQUE-TABLES.md).

Les fréquences, durées et volumes ci-dessous sont des **points de départ calculés, pas encore écoutés**.
Les états du jeu cités ont été relevés dans le code le 24/12/2026. Ceux marqués ⏳ sont sur les branches
`feat/monde-soufflet`, `feat/monde-reflux`, `feat/monde-cendre`, pas encore dans `main`.

## 1. Les règles

1. **Aucun fichier son.** Tout est synthétisé (Web Audio), comme aujourd'hui.
2. **Tout son a une source dans le monde.** Pas de bip d'interface. Une alerte est un objet qui sonne :
   le poêle qui tousse, l'osier qui craque, la visière qui grince.
3. **Pas d'air, pas de son, sauf aux grands moments.** Dans le vide, on n'entend que ce qui passe par la
   combinaison et les pieds. Neuf événements trichent (§4) : leur rareté fait leur force.
4. **Le son renseigne avant l'œil.** Yeux fermés, on doit savoir sur quel astre on est, s'il y a danger,
   et ce qui arrive.
5. **Jamais seul porteur d'une information.** Tout signal sonore vital a son double visible.
6. **La même minute sonne pareil à chaque boucle.** Les événements viennent de l'horloge `t`, pas du
   hasard. Seul le grain fin (gouttes, craquements) peut être tiré au sort, avec `alea(hachage(...))`
   de `src/monde/forme/bruit.ts`.
7. **Le silence est un son.** Lune sans air, Grotte du silence, chute d'un pan d'Ourlet : on le protège.

## 2. Ce qui existe déjà

| Fichier | Contenu | À faire |
| --- | --- | --- |
| `src/audio/audio.ts` | contexte, volume, bus « dehors », drone, souffle, Chant, supernova, carillon | garder ; en sortir les couches |
| `src/audio/ambiances.ts` | Claie : rivière, atelier, carillons, ruches | étendre à l'eau vive et à la nuit |
| `src/audio/cabine.ts` | poêle et osier de la Nasse | ajouter moteurs et coque |
| `src/audio/faune.ts` | bêtes de Lisière, Soufflet, Reflux, Ourlet et Diapason (`FAUNE.md`) | les écouter, puis les brancher sur les milieux (§4) |
| `src/audio/mondes.ts` | Lisière et Escarbille, réglés par un `Melange` | **le modèle à suivre** |

`melangeLisiere()` montre la bonne méthode : une **fonction pure** traduit l'état du monde en volumes, et
une classe séparée fait sonner. La première se teste sans navigateur.

Défauts à corriger en passant :

- Le **drone** et le **souffle** jouent aussi dans le vide. Il faut les multiplier par l'air (§4).
- `vent` vaut 0,5 dès qu'on est dans une atmosphère : ni l'altitude ni la vitesse ne comptent.
- Trois tampons de bruit sont fabriqués séparément. Un seul jeu partagé suffit.
- `CHANT_HZ` et les carillons sont en **Do**, alors que la musique est en **Ré** (§9).

## 3. Architecture

```text
paysage (pur, testé)            moteur (Web Audio)

état du jeu ─► EtatSonore ─► Paysage ─► couches continues ─┐
                         └─► grains (gouttes, pas, chocs) ─┤
                                                           ▼
          monde ──► mur de la coque ──► effet du milieu ──┐
          corps (souffle, cœur, jetpack) ─────────────────┤
          cabine (poêle, osier, moteurs) ─────────────────┼─► maître ─► limiteur ─► sortie
          musique ◄── baisse quand un signal parle ───────┘
```

| Fichier à créer | Rôle | Touche à Web Audio |
| --- | --- | --- |
| `src/audio/etat.ts` | le type `EtatSonore`, rempli une fois par image | non |
| `src/audio/paysage.ts` | `EtatSonore` → volumes et rythmes ; une fonction par astre | non |
| `src/audio/banque.ts` | bruits blanc, rose et brun partagés | oui |
| `src/audio/grains.ts` | sons brefs, plafond de voix | oui |
| `src/audio/couches.ts` | sons continus, fondus | oui |
| `src/audio/pas.ts` | pas, sauts, chutes | non (rend des grains) |
| `src/audio/musique.ts` | séquenceur des tables | oui |

Les réglages vont dans `src/config/valeurs.ts` (bloc `SON`), et leurs lignes dans `docs/VALEURS.md` : un
test vérifie que les deux concordent.

### L'état lu à chaque image

```ts
export type Milieu = 'vide' | 'air' | 'grotte' | 'eau' | 'brume' | 'cristal' | 'cabine';
export type Matiere =
  | 'herbe' | 'terre' | 'gravier' | 'eau' | 'bois' | 'roche'
  | 'sable' | 'neige' | 'glace' | 'verre' | 'cristal' | 'cendre' | 'metal' | 'fil';

export interface EtatSonore {
  /** Horloge de la boucle (s) : seule source des événements datés. */
  t: number;
  corps: string;
  milieu: Milieu;
  /** Densité de l'air : 0 dans le vide, 1 au sol d'un monde à atmosphère. */
  air: number;
  /** 0 dehors, 1 dans une cavité. */
  sousTerre: number;
  /** Vitesse par rapport à l'air (m/s). */
  vitesse: number;
  auSol: boolean;
  matiere: Matiere;
  /** Pesanteur ressentie (m/s²). */
  g: number;
  /** 0 en plein jour, 1 en pleine nuit. */
  nuit: number;
  oxygene: number;
  blessure: number;
}
```

| Champ | Où le lire |
| --- | --- |
| `t` | `this.horloge.t` |
| `corps`, position | `joueur.etat` ou `vaisseau.etat` |
| `air` | `forme.atmosphere` et l'altitude (§4) |
| `sousTerre` | `jeu.sousTerre()` |
| `auSol`, `g`, `blessure` | `joueur.auSol`, `joueur.gravite`, `joueur.blessure` |
| `oxygene` | `joueur.o2 / JOUEUR.o2_s` |
| cabine | `cabine.interieur`, déjà passé à `audio.interieur(k)` |
| réception d'un saut | `joueur.dernierAtterrissage` (m/s) ; c'est une valeur, pas un signal : guetter le passage de `auSol` à vrai |
| choc de la Nasse | `vaisseau.dernierImpact` `{ vitesse, t }` : jouer une fois par `t` nouveau |
| cristal | `joueur.traversee` non nul |
| anneau d'eau | `joueur.anneauFranchi` ; `jeu.ts` le remet à faux, brancher le son au même endroit |

## 4. Le milieu : ce que l'air laisse passer

```ts
/** Part du son qui voyage dans l'air. `echelle` : `forme.atmosphere.echelle` (m). */
export const densite = (altitude: number, echelle: number | undefined): number =>
  echelle ? Math.exp(-Math.max(0, altitude) / echelle) : 0;

/** Bruit du vent de la course : nul à l'arrêt, plein vers 60 m/s. */
export const ventRelatif = (vitesse: number, air: number): number =>
  Math.min(1, (vitesse / 60) ** 1.5) * air;
```

| Milieu | Coupure (Hz) | Volume du monde | Réverbération | Ce qu'on entend en plus |
| --- | --- | --- | --- | --- |
| `air` | 20 000 | × `air` | 0,1 | vent, faune |
| `vide` | 160 | 0,25, **par les pieds seulement** | 0 | sa respiration, son cœur |
| `grotte` | 6 000 | 0,8 | 0,55, longue de 2 à 5 s | gouttes, souffle de roche |
| `eau` | 500 | 0,6 | 0,2 | gargouillis |
| `brume` | 900 | 0,5 | 0,15 | visière qui grince |
| `cristal` | 2 400 | 0,7 | 0,8 | la note de la figure, partout |
| `cabine` | 420 (`BORD.coupure_hz`) | 0,4 (`BORD.dehors_volume`) | 0,1 | poêle, osier |

- Passage d'un milieu à l'autre : `setTargetAtTime`, constante de 0,25 s. Franchir une surface d'eau ou
  la nappe de Soufflet : 0,05 s, c'est un choc.
- **Dans le vide et les pieds au sol**, les secousses passent quand même : pas, éruption, chute de pan.
  En l'air dans le vide, plus rien.
- **Les grands moments trichent** (décision d'Olivier, 24/12/2026), voir le tableau ci-dessous.
- **Réverbération** : un seul `ConvolverNode`, dont la réponse est un bruit décroissant fabriqué au
  démarrage. Trois réponses suffisent : 0,6 s, 2,5 s et 5 s.

### Les neuf grands moments, audibles même dans le vide

| Moment | Heure | Entendu jusqu'à |
| --- | --- | --- |
| Éruption d'Escarbille | toutes les 3 min | 1 km |
| Chute d'un pan d'Ourlet | 6:30, 12:00, 17:30 | 5 km, dont Ganse et Maille |
| Contact de Cendre avec l'étoile, puis engloutissement | 12:20, 15:00 | 10 km ; l'engloutissement, partout |
| Le fil de Dévidoir touche Rouet | 14:00 | 3 km |
| Bascule de la Carène | `periode_bascule_s` | 1 km |
| L'Île de cristal cède (Frimas) | 18:00 | 5 km, dont Grésil |
| La Graine s'ouvre, puis se referme | 19:00, 21:30 | 5 km |
| Alignement de la Balise | 20:30 | partout, très bas |
| Supernova | 22:00 | partout |

Ce n'est pas le son de l'air : c'est un **son rêvé**. On garde le grave et la longue traîne, on enlève le
détail. Passe-bas à 700 Hz, réverbération de 5 s, attaque adoucie à 80 ms, volume 0,6 au plus.

```ts
export interface GrandMoment {
  /** Heure (s) et durée du son. */
  t0: number;
  duree_s: number;
  portee_m: number;
}

/** Volume du son rêvé, dans le vide. Dans l'air, le vrai son prend sa place. */
export const reve = (m: GrandMoment, t: number, distance: number, air: number): number =>
  t < m.t0 || t > m.t0 + m.duree_s
    ? 0
    : 0.6 * Math.max(0, 1 - distance / m.portee_m) * (1 - Math.min(1, air));
```

- **Une seconde de silence avant** : on baisse tout, même la respiration. C'est ce creux qui rend le
  moment grand.
- **Pas de retard dû à la distance** dans le vide : le son tombe avec l'image.
- La liste est **fermée**. En ajouter un dixième affaiblit les neuf autres.

## 5. Le corps du joueur

| Son | Déclencheur | Recette |
| --- | --- | --- |
| Respiration | combinaison, hors cabine | bruit rose, passe-bande 500 Hz (inspire) puis 350 Hz (expire), Q 1,5 ; 14 cycles/min au repos, 28 en course |
| Souffle court | `oxygene` < 0,25 | même son, 40 cycles/min, expiration coupée net |
| Cœur | `oxygene` < 0,15 ou `blessure` > 0,5 | deux sinus à 55 Hz de 70 ms, écart 180 ms ; 70 → 130 battements/min |
| Jetpack | poussée > 0 | bruit rose, passe-bas 900 Hz, plus sinus à 70 Hz ; attaque 40 ms ; dans le vide, seul le sinus reste |
| Jetpack à sec | réserve épuisée | trois hoquets de 60 ms, de plus en plus faibles |
| Réception | retour au sol | choc grave 90 → 45 Hz en 120 ms ; volume `v / 12` ; au-delà de 10 m/s, craquement de toile |
| Glissade | `joueur.glisse` | bruit de la matière en continu, volume selon la vitesse |
| Geste (F) | main qui agit | frottement de toile, 90 ms, très bas |
| Givre | `joueur.givre` | tintements à 4–7 kHz, de plus en plus serrés |

**Pas.** La cadence existe déjà : `src/jeu/corps.ts` avance `phase` de π par pas. Exposer ce passage
évite un second métronome, et le son tombe avec le pied qu'on voit. Volume : `0,35 + 0,1 × vitesse`,
multiplié par la racine de `g / 9`. Deux pieds : panoramique −0,12 et +0,12. Varier chaque pas de ± 8 %.

| Matière | Bruit | Filtre | Q | Durée | Détail |
| --- | --- | --- | --- | --- | --- |
| `herbe` | rose | passe-bande 1 800 Hz | 0,7 | 110 ms | attaque douce, 15 ms |
| `terre` | brun | passe-bas 420 Hz | 0,7 | 90 ms | choc à 80 Hz |
| `gravier` | blanc | passe-bande 2 600 Hz | 2 | 130 ms | 4 à 7 petits grains |
| `eau` | rose | passe-bande 900 → 1 700 Hz | 1,2 | 220 ms | une goutte sur deux pas |
| `bois` | brun | passe-bande 310 Hz | 6 | 90 ms | résonance, craque 1 fois sur 9 |
| `roche` | blanc | passe-bande 1 100 Hz | 1,5 | 55 ms | sec |
| `sable` | rose | passe-bas 1 300 Hz | 0,5 | 170 ms | attaque 30 ms, sans choc |
| `neige` | blanc | passe-bande 3 400 Hz | 3 | 190 ms | grincement en deux temps |
| `glace` | blanc | passe-bande 2 200 Hz | 9 | 70 ms | queue grave à 140 Hz, 300 ms |
| `verre` | blanc | passe-bande 4 800 Hz | 10 | 120 ms | éclats épars |
| `cristal` | sinus | accord du lieu | — | 700 ms | très bas, tinte |
| `cendre` | brun | passe-bas 700 Hz | 0,5 | 150 ms | mat, croustille au début |
| `metal` | sinus | 410, 1 130, 1 870 Hz | — | 260 ms | partiels non harmoniques |
| `fil` | triangle | 98 à 147 Hz | — | 400 ms | corde sourde, monte si elle est tendue |

La matière se déduit dans cet ordre : cabine ou monument, ouvrage le plus proche (`forme.structures`),
eau, puis sol de l'astre (§7). C'est une fonction pure, à tester.

## 6. La Nasse

| Son | Déclencheur | Recette |
| --- | --- | --- |
| Moteurs, dedans | `vaisseau.intensitePoussee` | triangle à 48 et 48,6 Hz plus bruit brun sous 300 Hz ; monte de 4 demi-tons à pleine poussée |
| Moteurs, dehors | idem × `air` | bruit rose, passe-bande 200 à 700 Hz ; ne pas doubler le `souffle` existant |
| Osier qui travaille | accélération | craquements ; leur nombre par seconde suit la norme de `derniereAcc` |
| Entrée dans l'air | vitesse × densité | grondement brun sous 250 Hz, montée sur 3 s |
| Poser | `vol` devient `POSE` | un choc sourd par pied, écarts de 30 à 80 ms, puis l'osier se détend |
| Choc | `dernierImpact` | choc grave et gerbe de craquements ; volume `vitesse / 20` |
| Dégâts | `degats` > 0 | sifflement d'air à 2 800 Hz, Q 12, par bouffées |
| Carburant bas | sous `DIEGESE.essenceBasse` | le poêle tousse : ronflement coupé 0,2 s, au hasard toutes les 4 à 9 s |
| Pilote d'appoint | prise des manches | deux tours de bobine en bois, puis cliquetis lent tant qu'il tient |
| Porte | `passager.aBord` change | rideau d'osier : 12 grains de bois en 0,4 s |
| Périscope, cornet | ouverture | tube qui coulisse, 0,3 s ; le cornet ajoute un souffle de coquillage |

Dans le vide, à bord, le dehors est **vraiment** muet. C'est la cabine qui remplit : poêle, osier, moteurs.

## 7. Les astres

Chacun a une **signature** de deux secondes. Le socle est continu ; les événements suivent l'horloge.

### Osier (matière : herbe, terre, bois au village, gravier à la rivière)

- **Socle** : brise dans les saules, bruit rose à 700 Hz qui enfle avec `evenements.brise(t)`, période 40 s.
- **Jour** : trilles d'insectes, 3 600 à 4 400 Hz, par groupes de 5. **Nuit** : grillons à 4 100 Hz,
  réguliers, et chouette rare (sinus 390 → 340 Hz, 0,5 s).
- **Rivière** : quatre voix au lieu d'une.

| Voix | Où | Recette |
| --- | --- | --- |
| nappe | partout | bruit rose, passe-bas 900 Hz (existe) |
| rapides | là où `niveauEau` baisse vite, vers 34–42 m de la source | bruit blanc, 1 200 à 3 000 Hz |
| gargouillis | gué et berges | 3 à 8 bulles/s, sinus 400 → 900 Hz, 60 ms |
| anneaux d'eau | `forme.anneauxEau.anneaux` | l'eau debout : même nappe, **jouée à l'envers**, portée 14 m, plus un Ré à 146,8 Hz |

Franchir un anneau : 0,15 s de silence, puis la rivière reprend de l'autre côté. C'est ce silence qui dit
qu'on a changé d'endroit.

### Bobine, Pelote, Fanal (sans air)

- **Bobine** (`fil`) : chaque fil sonne sous les pas, d'autant plus aigu qu'il est court. En le quittant,
  la corde vibre 2 s.
- **Pelote** (`roche`) : jour de 2 minutes ; au lever, trois claquements de dilatation par les pieds.
- **Fanal** (`metal`) : ronron de lanterne à 110 Hz, seulement quand on touche la coque.

### Lisière (terre, puis glace la nuit, verre le jour)

Déjà en place. Ajouter les pas selon `givre.moment(dir, t).phase`, et le fracas sourd des pans de glace
de la Cité givrée entre **8:02 et 13:04**. On doit pouvoir suivre l'aube les yeux fermés.

### Escarbille (roche, sans air)

Le sifflement et le grondement existent (`melangeJets`), cycle de 180 s, jet de 8 s, annonce de 15 s.
Comme il n'y a pas d'air, le sifflement passe **par le sol** (sous 160 Hz), sauf dans la colonne de gaz.
L'éruption, elle, est un grand moment (§4) : on l'entend même en vol.

### Diapason (cristal)

- **Socle** : quartz qui tinte dans le vent, 2 à 5 notes/min, prises dans la figure à venir.
- **Chant** : `croute.chant.etat(t)`, 12 s toutes les 90 s. La montée de 8 s suit `frisson`. Chaque figure
  a sa note : ×1, ×1,1225, ×1,5, ×1,6818 et ×2,2449.
- **Traversée** (`joueur.traversee`) : passage en milieu `cristal`, la note emplit tout.
- **Fin du Chant** : 0,4 s avant, la note baisse d'un quart de ton. C'est l'avertissement mortel.

### Harmonique (cristal, sans air)

Pesanteur double pendant le Chant : les pas deviennent graves. **ha3, l'Écho inversé** : l'écho des pas
arrive 0,3 s **avant** le pas (le programmer à partir de la phase, §5). **ha6, la Grotte du silence** :
volume général du monde à 0, respiration comprise. Il ne reste rien.

### Soufflet (roche, brume) ⏳ `tempsDuSouffle(t)`, cycle de 240 s

| Temps | Son |
| --- | --- |
| expiration | bruit brun, passe-bas 90 → 260 Hz ; les cheminées sifflent (900 à 1 600 Hz, une hauteur chacune) |
| poumon vide | silence tendu, la roche craque |
| inspiration | bruit rose **aspiré** : volume qui enfle puis se coupe, passe-haut 200 → 900 Hz |
| poumon plein | battement sourd à 40 Hz |

Sous la nappe, milieu `brume` : la visière grince par à-coups de plus en plus serrés, puis claque ; dix
secondes sont mortelles. La Valve du nord ajoute douze lames de pierre qui frottent. **Deux longs, deux
brefs** : ce rythme est le deuxième accord, il doit se reconnaître sans regarder.

### Bulle (fil tendu, dans l'air de Soufflet)

Toile de ballon qui claque ; grincement de corde qui monte à l'expiration et descend à l'inspiration.

### Navette (metal, sans air)

Fil guide : note continue à 73,4 Hz par les pieds. Elle monte d'un ton à **5:00** (Diapason) et à
**16:00** (Soufflet), aux deux passages.

### Reflux (craie : prendre `roche`, plus sourde) ⏳

**Chaque choc est à l'envers** : il enfle en 0,3 à 0,8 s puis se coupe net. Aucun autre monde n'a ce son.

```ts
/** Rend le tampon à l'envers : à préparer une fois, au démarrage. */
export function envers(ctx: BaseAudioContext, source: AudioBuffer): AudioBuffer {
  const out = ctx.createBuffer(source.numberOfChannels, source.length, source.sampleRate);
  for (let c = 0; c < source.numberOfChannels; c++)
    out.copyToChannel(source.getChannelData(c).slice().reverse(), c);
  return out;
}
```

- La coupure du son doit tomber à l'instant où la pierre quitte le sol : partir de l'heure de départ de la
  pièce **moins** la durée du son.
- Champ de débris : une volée toutes les 40 s jusqu'à 5:00. Pont : pierres de 5:00 à 15:00.
- Après **20:00** : ronflement à 45 Hz qui grandit, sans cause visible.
- Les pas du **joueur** restent à l'endroit : lui seul vit dans le bon sens.
- **Remous**, sa lune : une phrase de 30 s rejouée à l'identique, même graine à chaque tour.

### Ourlet (sable) et Ganse (fil)

Pour chaque chute, à **6:30, 12:00 et 17:30** :

| Moment | Son |
| --- | --- |
| −75 s → −15 s | grincement de corde qui monte, de 70 à 210 Hz |
| −15 s | claquement sec du câble |
| −15 s → 0 | **silence** : couper vent et musique en 1 s |
| 0 | le sol tremble (35 Hz, par les pieds), **puis** le bruit arrive par l'air, à `distance / 340` s |
| ensuite | l'onde de plis, à 25 m/s : un souffle de sable qui passe sous les pieds |

Socle : sable qui file (bruit rose, 2 000 à 5 000 Hz, très bas). Ganse : treuil, un cliquet par seconde.

### Maille (metal)

Sans air dehors. Le sas s'ouvre avec `formes.get('maille').maille.sas.ouverture(t)` : trois verrous, puis un souffle.
Dedans, tic-tac très lent de l'Observatoire, un coup toutes les 2 s.

### La Bourre : quatre outils, quatre bruits

| Astre | Son, par les pieds |
| --- | --- |
| **Fuseau** | ronflement à 58 Hz, battement au rythme de sa rotation (30 s) |
| **Dévidoir** | cliquetis de tambour, un cran toutes les 1,2 s ; **tout s'arrête à 14:00** quand le fil touche Rouet |
| **Rouet** | un grincement par tour (60 s), juste avant l'alignement |
| **Quenouille** | muette, sauf si l'on allume un moteur : souffle de feu |

### Frimas (glace, neige) et Grésil (glace, sans air)

- **Socle** : vent givrant, bruit rose de 300 à 500 Hz ; aurore, trois sinus vers 880 Hz qui dérivent.
- La glace travaille : un « ping » qui descend (1 800 → 300 Hz en 0,25 s) toutes les 15 à 40 s.
- Mur qui pousse, toutes les 240 s : crissement de neige serrée, 1,5 s par mètre.
- **18:00** : l'Île de cristal cède. Craquement grave de 4 s, puis l'eau noire suinte.
- **Grésil** : silence polaire ; de **10:00 à 12:00**, la glace éclairée chante doucement.

### L'Errante (glace, sans air)

La queue est un fil : note tenue par les pieds, de 98 Hz loin de l'étoile à 196 Hz vers **10:00**.

### Cendre (cendre, sans air) ⏳ `SolCendre`

- **Socle** : crépitement continu, par les pieds, de 1 à 6 grains/s selon la chaleur du sol.
- **Aube** : claquements d'ardoise de plus en plus proches. Leur cadence donne la distance.
- **Étoile** : grondement à 30–50 Hz ; son volume suit la taille du disque, de 0:00 à 12:20.
- **Pilier de feu** : `pilier(t)`, souffle grave dans le Puits.
- **Plein soleil** : visière qui crisse ; 6 s sont mortelles.

### L'Ombrelle (metal, sans air)

Voile qui claque lentement, par la structure. Après **17:00**, les bras tintent en chauffant, du bout vers
le centre : le son dit jusqu'où l'ombre a reculé.

### La Carène (bois) et la Dérive

- **Carène** : charpente qui craque ; 10 s avant chaque bascule, un long gémissement ; pendant 1,5 s, les
  objets roulent ; puis tout se pose. Le code actuel fait un demi-tour toutes les 3 min, dès **3:00** ; la
  fiche `docs/mondes/carene.md` prévoit un autre rythme. Lire donc `mecanique.periode_bascule_s`, sans
  écrire les heures en dur.
- **Dérive** : insectes et vent au Cratère ; plus on approche du mur de lumière, plus tout se tait. Contre
  le mur, il ne reste qu'un bourdonnement à 60 Hz.

### La Balise des Confins (metal)

Presque rien : un point toutes les 20 s. À **20:30**, elle émet, et les trois accords passent très vite.

### La Graine (fil)

- **Dehors** : palpitation à 40 Hz. De **19:00 à 21:30**, les brins se détendent, un par un.
- **Seuil** : tous les sons du monde se retirent en 2 s.
- **Métier** : les trois accords, au rythme des passages d'astres.

### La Veilleuse

- Toute la boucle : le drone existant, qui s'assombrit avec `t / durée`.
- **20:00** : une note grave s'ajoute, audible partout, même dans le vide (c'est le corps qui vibre).
- **21:50 → 22:00** : tout se tait peu à peu, musique d'abord. La supernova frappe dans le silence.

## 8. Les onze monuments

`commandes[].mode` donne le déclencheur : `maintien` = son continu pendant l'effort, `bascule` = un choc à
chaque sens, `impulsion` = un départ puis la vie propre de la machine.

| Monument | Son de l'effort | Son de la machine |
| --- | --- | --- |
| Grand Diapason | maillet lâché | deux sinus à 73,4 et 73,9 Hz, déclin 12 s : on entend le battement |
| Girouette solaire | cabestan, un cliquet tous les 15° | pales dans le vent |
| Cadran à volets | volants, engrenages | un volet qui s'ouvre = un « toc » de bois |
| Entonnoir de cendre | vanne qui racle | sable qui coule, plus aigu à travers les tamis |
| Pendule habité | câble qui se tend | un souffle à chaque passage au plus bas |
| **Orgue des vents** | pédale de bois | huit tuyaux : Ré, Mi, Fa♯, La, Si, Do♯, Ré, Mi (de 146,8 à 329,6 Hz) ; volume × souffle de Soufflet |
| Compas-pont | roue, poulies | choc grave quand les bras se rejoignent |
| Toupie-phare | chariots sur rail | ronflement qui oscille avec son inclinaison |
| Chapelet de basalte | aiguillage | boules qui roulent ; gong à 92,5 Hz, partiels ×1, ×2,76, ×5,4 |
| Sas de pesanteur | manivelles | la note descend quand le poids s'en va |
| Balise d'éclipse | cordes, poulies | disques qui glissent, puis un « poum » sourd à l'éclipse |

Sur un astre sans air (Pelote, Cendre, Escarbille, Harmonique, Grésil), ne garder que la partie sous
160 Hz, et seulement les pieds au sol ou la main sur la commande.

## 9. La musique dans le paysage

Notes, motifs, humanisation et mixage : [`MUSIQUE-TABLES.md`](MUSIQUE-TABLES.md). Ce qu'il faut accorder :

1. **Tout en Ré.** Le Chant de Diapason joue Do, Sol, Do, Mi. Le passer à
   `[293.66, 440, 587.33, 739.99]` (Ré, La, Ré, Fa♯). Ses cinq figures tombent alors sur Ré, Mi, La, Si et
   Mi : toutes dans l'échelle des tables.
2. **Carillons de Claie** : remplacer `[1046.5, 1174.7, 1318.5, 1568, 1760]` par
   `[1174.7, 1318.5, 1480, 1760, 1975.5]`. Do et Sol frottent contre le Ré majeur.
3. **Diapason à 0** au lieu de +2 dans la table des mondes : le Chant et la musique y sonnent ensemble.
4. **Drone** (55, 82,4 et 110,3 Hz) : le transposer du même décalage que la musique, ou le baisser de 9 dB
   dès qu'elle joue.
5. **Harpes de Lisière** : elles glissent en chauffant, donc sortent de toute gamme. Baisser la musique de
   12 dB à moins de 160 m.

**Les trois accords du récit** ne sont pas ceux de la table (`Dmaj9`, `Bm7`, `A6sus4`). Dans le Lore, ce
sont une **note** (Diapason), un **rythme** (Soufflet) et une **mélodie à inverser** (Reflux). Décidé, sans
rien changer à la table :

- La mélodie à inverser **est celle de Claie**, jouée à l'envers sur Reflux (`reverseProb` à 1, et non
  0,35). Le joueur l'a dans l'oreille depuis le réveil ; il la reconnaît en la retournant.
- Le rythme de Soufflet, deux longs et deux brefs, devient la percussion de cette même mélodie.
- La note de Diapason est le Ré.
- Au Métier, les trois se superposent : c'est la mélodie du village, enfin entière.

**Astres absents de la table**, à ajouter avec ces valeurs de départ :

| `worldId` | Demi-tons | Pivot | Coupure (Hz) | Réverb. | Densité | Timbre |
| --- | --- | --- | --- | --- | --- | --- |
| `osier` | 0 | `Gmaj7` | 0 | 0,30 | 1,00 | bois et corde, la référence |
| `escarbille` | −3 | `Bm7` | −450 | 0,40 | 0,60 | graves, percussions sourdes |
| lunes et stations | celui de leur planète | idem | −200 | 0,55 | 0,50 | une seule voix |
| vide | 0 | `Bm7` | −300 | 0,60 | 0,35 | motif `jetpack` |

`bourre` vaut pour Fuseau, Dévidoir, Rouet et Quenouille ; `carene` pour la Dérive.

**Quand elle se tait** : pendant la chute d'un pan d'Ourlet, dans la Grotte du silence, contre le mur de la
Dérive, sous la nappe de Soufflet et après 21:50. Elle ne joue pas en permanence : 2 à 3 minutes, puis au
moins 90 s de monde seul.

**Diégétique ou pas ?** Une musique de fond n'affiche rien, elle reste donc permise. Pour la rattacher au
monde, sa voix principale peut venir d'un objet : carillons à Claie, poêle et osier dans la Nasse.

## 10. Recettes communes

```ts
/** Un son bref : bruit filtré, attaque puis déclin. */
export interface Grain {
  bruit: 'blanc' | 'rose' | 'brun';
  filtre: BiquadFilterType;
  hz: number;
  /** Hauteur à la fin, si elle glisse. */
  hzFin?: number;
  q: number;
  attaque_s: number;
  duree_s: number;
  gain: number;
  /** −1 à gauche, 1 à droite. */
  pan: number;
}

export function jouer(
  ctx: BaseAudioContext,
  banque: Record<Grain['bruit'], AudioBuffer>,
  vers: AudioNode,
  g: Grain,
  quand: number,
  hasard: () => number,
): void {
  const src = ctx.createBufferSource();
  src.buffer = banque[g.bruit];
  const f = ctx.createBiquadFilter();
  f.type = g.filtre;
  f.Q.value = g.q;
  f.frequency.setValueAtTime(g.hz, quand);
  if (g.hzFin) f.frequency.exponentialRampToValueAtTime(g.hzFin, quand + g.duree_s);
  const e = ctx.createGain();
  e.gain.setValueAtTime(0.0001, quand);
  e.gain.exponentialRampToValueAtTime(g.gain, quand + g.attaque_s);
  e.gain.exponentialRampToValueAtTime(0.0001, quand + g.duree_s);
  const p = ctx.createStereoPanner();
  p.pan.value = g.pan;
  src.connect(f).connect(e).connect(p).connect(vers);
  const marge = Math.max(0, src.buffer.duration - g.duree_s);
  src.start(quand, hasard() * marge, g.duree_s + 0.02);
  src.onended = () => p.disconnect();
}

/** Loi des intervalles au hasard : `cadence` événements par seconde en moyenne. */
export const attente = (cadence: number, hasard: () => number): number =>
  -Math.log(1 - 0.98 * hasard()) / Math.max(cadence, 1e-3);

/** Une source dans l'espace : volume, côté, et étouffement quand elle est derrière. */
export function placer(
  distance: number,
  /** Produit scalaire de sa direction avec la droite et avec l'avant de l'œil. */
  droite: number,
  avant: number,
  portee_m: number,
): { gain: number; pan: number; coupure: number } {
  const loin = distance / portee_m;
  return {
    gain: 1 / (1 + (loin / 0.35) ** 2),
    pan: 0.8 * droite * Math.min(1, distance / 2),
    coupure: (avant < 0 ? 9000 : 18000) / (1 + loin),
  };
}
```

- **Rampes** : jamais `exponentialRampToValueAtTime` depuis ou vers 0 (interdit), partir de 0,0001.
- **Réglages continus** : `setTargetAtTime`, jamais `.value =` à chaque image (cela craque).
- **Programmer 50 à 100 ms en avance** : le jeu peut descendre à 20 images/s sans que le rythme flanche.
- **Pause, onglet caché, menu** : `ctx.suspend()` puis `resume()`. Au retour, ne pas rattraper les
  événements manqués. Un nouveau réveil remet tous les compteurs à zéro.

## 11. Mixage et budget

| Bus | Niveau | Remarque |
| --- | --- | --- |
| monde | 0 dB | passe par le milieu et la coque |
| corps | −6 dB | jamais étouffé par la coque |
| cabine | −4 dB | seulement à bord |
| musique | −9 dB | baisse encore quand un signal vital parle |
| **signal vital** | −3 dB | visière, cristal qui durcit, câble d'Ourlet, soleil de Cendre |

- Pendant un signal vital : musique −8 dB et monde −4 dB, en 0,15 s ; retour en 1,5 s.
- Limiteur final : `DynamicsCompressorNode`, seuil −10 dB, rapport 12, attaque 3 ms, retour 250 ms.
- La supernova est à 0,5 aujourd'hui : c'est le plafond, rien ne doit la dépasser.

| Préréglage | Grains à la fois | Couches continues | Sources placées | Réverbération |
| --- | --- | --- | --- | --- |
| Bas, téléphone | 10 | 6 | 4 | 0,6 s seule |
| Moyen | 18 | 10 | 8 | 2,5 s |
| Haut, Ultra | 32 | 16 | 12 | 5 s |

Au-delà du plafond, on abandonne le grain le plus faible. Une couche à volume nul pendant 5 s est arrêtée
et ses nœuds débranchés. Côté jeu, viser moins de 0,3 ms par image.

**Réglages du menu** à ajouter : monde, musique, signaux (trois curseurs), une case « mono » et une case
« atténuer les graves », pour petits haut-parleurs. Le menu HTML est la seule exception au diégétique.

## 12. Ordre de travail

| Étape | Contenu | Fini quand |
| --- | --- | --- |
| **S1** | `etat`, `banque`, `grains`, milieux, grands moments, bus, limiteur | dans le vide on n'entend que soi, sauf les neuf moments ; aucun son actuel perdu |
| **S2** | corps : pas, souffle, jetpack, réceptions | les pas tombent avec le pied ; 14 matières distinctes |
| **S3** | Nasse et Osier : rivière, anneaux d'eau, nuit | on trouve la rivière les yeux fermés |
| **S4** | Diapason, Lisière, Escarbille, Harmonique | on nomme la figure du Chant avant qu'il s'ouvre |
| **S5** | Soufflet, Reflux, Cendre (après fusion) | on compte les quatre temps sans regarder |
| **S6** | Ourlet, Frimas, Bourre, Carène, Graine, stations | chaque astre reconnu en 2 secondes |
| **S7** | monuments | chaque geste a sa réponse |
| **S8** | musique, mixage, réglages | elle se tait quand il faut |

Une PR par étape.

### Tests

Sans navigateur, sur les fonctions pures :

- Dans le vide et sans contact, tout volume du monde vaut 0, **sauf** pendant les neuf grands moments.
- Chacun des neuf s'entend dans le vide à son heure, et aucun autre événement n'y parvient.
- Même `t`, même état : même `Paysage`. La minute 6:30 est identique à la boucle suivante.
- Ourlet : silence entre −15 s et 0, à 6:30, 12:00 et 17:30.
- Diapason : la note qui baisse arrive avant que la croûte durcisse, jamais après.
- Grotte du silence : somme des volumes nulle.
- Aucun volume hors de [0, 1], aucun `NaN`, en balayant toute la boucle sur les 30 corps.
- Chaque corps de `content/universe.json` a un paysage : un astre oublié fait échouer le test.

Pour l'écoute, `OfflineAudioContext` rend un extrait sans haut-parleur : on peut en contrôler la crête et
le niveau moyen. **Aucun test sonore à voix haute sans l'accord d'Olivier.**

## 13. Décisions d'Olivier (24/12/2026)

1. **Musique par moments**, pas en continu : 2 à 3 minutes, puis au moins 90 s de monde seul (§9).
2. **La mélodie de Claie, retournée sur Reflux, est le troisième accord** (§9). Le jeu ne l'annonce pas : au
   joueur de la reconnaître.
3. **Dans le vide, on triche pour les neuf grands moments** (§4), et seulement pour eux.

Rien d'autre n'attend de réponse : toutes les étapes peuvent être codées.
