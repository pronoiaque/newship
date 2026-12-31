# Les bêtes des autres mondes (EVO-19)

> Paisibles : aucun danger, aucune chasse, aucune quête. Chaque espèce suit l'horloge de son astre, si
> bien qu'en la regardant on apprend quelque chose de son monde.

| Astre | Bêtes | Ce qu'elles font | Ce qu'elles disent |
|---|---|---|---|
| **Lisière** | 14 **trouvhs**, dont quelques petits | broutent la **mpoutochj** et marchent avec l'aube | les suivre, c'est rester dans la bande vivable |
| **Soufflet** | une nuée de **sansonnets** phosphorescents | vole au ras de la brume, jusque dans le Canyon des souffles | la hauteur de la marée, même la nuit |
| **Reflux** | la même nuée, à rebours | vole à reculons ; posée au réveil, elle s'envole ensuite | ici, le temps va dans l'autre sens |
| **Ourlet** | 12 **poissons de terre** | filent sous l'étoffe, sautent toujours aux mêmes sept points | en file, ils cousent |
| **Diapason** | 2 familles de 6 **curieux** aux oreilles en diapason | viennent en cercle, penchent la tête, suivent un peu, détalent si l'on court | figés, oreilles droites : le Chant est dans 8 s |

Claie garde sa propre faune (`src/rendu/faune.ts`). Cendre et Frimas n'ont pas de bêtes, pour garder leur
solitude ; Pelote non plus, car un texte y dit qu'il n'y a pas d'oiseau.

**Le dernier soir** (20:00) : les trouvhs s'arrêtent puis se couchent, les sansonnets de Soufflet se posent
près de la Corniche-abri, les poissons s'endorment sous l'étoffe, les curieux se serrent près du terrier.

![Trouvhs](img/faune-trouvhs.jpg) ![Sansonnets](img/faune-nuee.jpg)
![Poissons de terre](img/faune-poissons.jpg) ![Curieux](img/faune-curieux.jpg)

## La mpoutochj

Un lichen argenté, cousin de celui des Vanniers. Il sort du givre à la fonte et grille au plein jour : il
n'existe que dans la bague de l'aube. Il n'est dessiné qu'autour du troupeau.

## Où les trouver

| Bêtes | Endroit |
|---|---|
| Trouvhs | latitude −2°, sur l'aube : près de li5 vers 6:20 |
| Sansonnets | devant so1 (Soufflet) ; à une centaine de mètres de re1 (Reflux) |
| Poissons | à cent mètres de ou1 |
| Curieux | à soixante mètres de di1, à cinquante de di7 |

## Dans le code

- `src/monde/faune/` : les conduites, sans moteur 3D. Trouvhs, nuée et poissons sont des **fonctions pures
  de l'horloge**, donc identiques à chaque boucle. Seuls les curieux ont une mémoire, effacée au réveil.
- `src/modeles/faune.ts` : les modèles, faits par le code. `src/rendu/fauneMondes.ts` : un dessin par
  modèle, en thin instances. Aucun fichier à télécharger, aucun shader maison.
- Valeurs : `FAUNE` dans `src/config/valeurs.ts`. Tests : `tests/monde/faune.test.ts`.

## Choix faits en codant

- **Un couloir par trouvh** : aucun ne croise la route d'un autre, sans calcul d'évitement.
- **Les sansonnets de Soufflet luisent** : leur gorge est dans la nuit, une nuée sombre y était invisible.
- **Dans la gorge, la nuée s'aligne sur l'axe** et se resserre en ruban : elle ne traverse pas la roche.
- **Les curieux n'avancent que par bonds** : le sol, cher à calculer sur Diapason, n'est lu qu'à l'arrivée.
- **Les effectifs de la nuée et du lichen** suivent le réglage graphique ; les autres sont fixes.

## Reste

- Les mesurer sur de vraies machines (Intel HD 520, GTX 960, S25) et les voir en WebGPU.
- Leurs sons (autre chantier).
- On passe au travers des trouvhs : ils n'ont pas de contact avec le joueur.
