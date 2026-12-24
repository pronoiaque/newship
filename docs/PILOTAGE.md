# Pilotage assisté : le Quêteur

Une couche au-dessus de la propulsion : elle choisit une cible, l'accroche, puis donne des commandes au
vaisseau à la place du joueur. Elle ne modifie ni `Vaisseau.pas`, ni les rails, ni la gravité.

## 1. Registre des conflits

Fait sur le code existant avant d'écrire la couche.

| Conflit | Catégorie | Impact | Résolution | Isolation |
|---|---|---|---|---|
| Deux sources de commandes : le joueur et le pilote | Bloquant | Poussées additionnées, impossible de reprendre la main | Un seul appel (`Jeu.volerPas`) : le pilote rend **soit** ses commandes, **soit** celles du joueur, le même objet | `MANUAL` = passage direct |
| La pose aidée ajoute sa poussée quand la commande verticale est nulle | Bloquant | Deux régulateurs l'un contre l'autre près du sol | `vaisseau.assistance` est coupée tant que le pilote tient les manches, puis remise | `Jeu.volerPas` |
| `Vaisseau.pas` ne borne pas `poussee` | Régression | Une consigne trop forte donnerait une poussée surhumaine | `ThrusterAdapter` borne chaque voie à [-1, 1] | `ThrusterAdapter` |
| Poussée inégale : 7 m/s² sur les flancs, 14 en haut et devant, ×2 vers l'avant avec le boost | Bloquant | Couchée près de Soufflet (12 m/s²), la Nasse ne peut pas se porter | Consignes servies par priorité dans la boîte de poussée ; le ventre se tourne vers le bas quand il y a du poids | `adaptateur.ts` |
| Le vaisseau est intégré dans le repère **tournant** du corps dominant, sans force de Coriolis | Bloquant | Vitesse et cap faux si on lit `etat.v` tel quel | Tout passe par le monde (`versMonde`, `vitesseMonde`) ; ce que le modèle ignore est mesuré et compensé | `ReferenceFrameTracker`, `Perturbation` |
| Changement de corps dominant en route | Régression | Saut de vitesse apparent | Aucun saut dans le monde : `changerDominant` conserve la vitesse monde | idem |
| Rails qui sautent (Grésil, Bulle, Cendre avalée) | Régression | Accélération de cible absurde | Suivi plafonné à 12 m/s², mesure ignorée au-delà de 40 m/s² d'écart | `PILOTAGE.accelerationCibleMax_ms2` |
| Fuseau tourne en 20 s, la Carène bascule en 1,5 s | Ambiguïté tranchée | Tout ce qui entre dans leur zone est entraîné | Arrêt à la lisière de la zone ; on entre soi-même | `distanceArret` |
| Touches : H, N, P, Y, U libres au clavier ; aucun bouton libre à la manette | Ambiguïté tranchée | Collision avec le cornet, le bracelet, la lampe | Manette : A accroche, LB + RB ouvre une couche (le roulis s'annule). Une touche déjà donnée par le joueur n'est jamais reprise | `fusionnerReglages` |
| Joystick : la manette des gaz reste où on la laisse | Bloquant | Le pilote se couperait aussitôt engagé | La reprise mesure l'**écart** depuis l'engagement, pas la position | `ShipAutopilotService.reprise` |
| Caméra pendant `ALIGN` | Aucun | — | L'œil est solidaire du siège : la caméra n'a pas d'autre maître | — |
| Vitesse absolue contre relative | Aucun | — | La verrière montrait déjà la vitesse par rapport à la cible | — |
| Règle « rien en surimpression » contre « HUD » | Bloquant | Un HUD classique romprait la règle du projet | Tout est porté par un instrument du cockpit et par les traits de la vitre (§3) | — |
| Pas physique fixe (60 Hz) contre image | Aucun | — | Le pilote tourne dans le pas physique, le verrou à l'image (10 Hz) | — |

**Questions bloquantes : aucune.** Les ambiguïtés avaient une réponse dans le code ou dans les règles du
projet.

**Tout couper** : `PILOTAGE.actif = false`, ou la case « Quêteur » du menu, ou `?sanspilote` dans
l'adresse. Les commandes et le choix de cible redeviennent exactement ceux d'avant. L'évitement seul :
`PILOTAGE.evitement.actif = false`.

## 2. Intégration

```
 regard, touches ──► TargetLockController ──► TargetSelectionState ──┐
                         (10 Hz)                                     │
                                                                     ▼
 commandes du joueur ──► ShipAutopilotService (60 Hz) ──► AutopilotTelemetry ──► Quêteur, verrière,
                          │ reprise → MANUAL                                      manches, sons
                          │ ReferenceFrameTracker : r, d, u, v_rel
                          │ SafetySupervisor : obstacle, barrière
                          │ guidage : enveloppe de vitesse
                          ▼
                        ThrusterAdapter ──► CommandesVaisseau ──► Vaisseau.pas (inchangé)
                                                                     │
                          ▲──────────── état lu, jamais écrit ───────┘
```

| Fichier (`src/pilotage/`) | Rôle |
|---|---|
| `etats.ts` | Données échangées |
| `referentiel.ts` | `ReferenceFrameTracker` |
| `verrou.ts` | `TargetLockController` |
| `guidage.ts` | Point d'arrêt, enveloppe, `SafetySupervisor`, `Perturbation` (rôle de `RelativeGuidanceController`) |
| `adaptateur.ts` | `ThrusterAdapter` |
| `service.ts` | `ShipAutopilotService` : machine d'états et reprise |

## 3. Le Quêteur, tout dans le monde

| Objet | Ce qu'il dit |
|---|---|
| Perle de verre au bout de l'aiguille | Direction de la cible, même derrière soi. Au centre de la bague : dans l'axe |
| Couleur de la perle | Éteinte : rien ; faible : proposée ; ambre vif : accrochée ; bleue qui bat : cachée par un astre |
| Griffe à trois doigts | Ouverte ou refermée, avec un déclic |
| Arceau, perle crème | Vitesse de rapprochement permise ici |
| Arceau, perle bleue | La vitesse réelle. Elle rougit si l'on ne peut plus s'arrêter à temps. **Utile aussi en pilotage à la main** : garder la bleue derrière la crème suffit |
| Tambour à crans | À TOI, MONTE, VISE, CALE, REJOINT, FILE, FREINE, TIENT, CONTOURNE |
| Manches | Ils bougent seuls ; les mains du pilote les lâchent et les reprennent |
| Vitre | Losange (cible), agrafe dedans (accrochée), cercle ailé (vitesse relative), cercle barré (sens opposé), chevrons rouges (astre contourné) |
| Ardoise | La raison, quand le pilote rend la main de lui-même |

On peut se lever pendant que le pilote tient la route ; sortir du vaisseau le coupe.

| Geste | Clavier | Manette | T.16000M, sous gravité | T.16000M, dans le vide |
|---|---|---|---|---|
| Accrocher, lâcher | H | A | B11 | B3 |
| Rejoindre, arrêter | Y | LB + RB + A | B12 | B4 |
| Caler la vitesse | U | LB + RB + B | B13 | B5 |
| Cible précédente, suivante | P, N | LB + RB + ← → | B14, B15 | B7, B8 |

Au joystick, tout se change dans le menu (`docs/JOYSTICK.md`).

Toute poussée, tout coup de manche ou « Stabiliser » rend la main **dans le même pas de calcul**. En
vitesse calée, le manche reste libre pour regarder autour de soi ; seule une poussée rend la main.

## 4. Calculs

Axes du monde. `r = p_t − p_s`, `d = |r|`, `u = r / d`, `v_rel = v_t − v_s`.

- **Rapprochement** : `c = −v_rel · u`. **Dérive** : `v_⊥ = v_rel − (v_rel · u) u`.
- **Accélération voulue**, dans l'ordre de priorité :
  1. soutien `−(g − a_cible) − p̂` ;
  2. barrière contre le sol et les autres astres ;
  3. dérive `k_v · v_⊥` ;
  4. rapprochement `k_v (v_env − c) − v·dv/ds`.

  En urgence, 4 passe devant 3.
- **Enveloppe**, avec `s = d − d_arrêt` : `v_env(s) = (a/k)(√(1 + 2k²s/a) − 1)`.
  Loin, elle vaut `√(2as)`, un freinage constant ; près, `k·s`, qui se pose sans osciller. La
  décélération demandée, `v·dv/ds = v·k / √(1 + 2k²s/a)`, reste toujours sous `a`. Ici
  `a = marge × 14 = 7 m/s²` : l'autre moitié de la poussée est la réserve.
- **Barrière** vers l'astre le plus proche, à la hauteur `h` : la vitesse de chute reste sous `√(2 a_b h)`.
  Sinon la part des consignes dirigée vers lui est retirée et remplacée par la correction.
- **Contournement** d'un cercle de garde `G`, vu à la distance `D` : direction tangente, à l'angle
  `asin(G/D)` du centre. Vitesse au cercle `√(½ · 7 · G)`, pour que le virage tienne dans la poussée.
- **Perturbation** `p̂` : écart, filtré sur 0,8 s, entre l'accélération mesurée et celle demandée. C'est le
  terme intégral. Il lit la poussée réellement appliquée, donc il ne s'emballe pas quand elle sature.
- **Boîte de poussée** : chaque consigne est réduite d'un seul facteur pour tenir dans ce qui reste. Elle
  garde donc sa direction.

**Simplifications, et où elles valent**

- `APPROACH`, `COAST` et `BRAKE` sont trois lectures d'une seule loi : ils changent l'affichage, pas la
  commande.
- La vitesse est asservie en ligne droite, pas en trajectoire orbitale. Valable ici, car la poussée
  (14 m/s²) domine la gravité entre les mondes (moins de 1 m/s²).
- L'obstacle est prédit à vitesse constante, 60 s au plus et à 6 km au plus.
- Un seul obstacle à la fois, le plus proche ; la barrière protège des autres.

## 5. Cas limites

| Cas | Comportement |
|---|---|
| Astre sur l'axe | Contournement **tangentiel**. Préféré à l'approche en deux temps : pas de point intermédiaire à choisir, et il suit un obstacle qui bouge. Un tour commencé dure 4 s au moins |
| Pile à l'opposé | Le côté choisi est gardé |
| Quand couper l'évitement | Pour raser un astre exprès. La barrière, elle, reste |
| Cible rapide (l'Errante, plus de 100 m/s) | Dérive annulée d'abord, approche ensuite |
| Oscillations à l'arrivée | Enveloppe linéaire près du but, zone morte à deux seuils, `TIENT` jusqu'à 15 m d'écart |
| Saturation | Priorités, puis boost si le freinage requis dépasse 85 % de la poussée |
| Changement de cible en plein freinage | La poussée garde sa rampe : pas d'à-coup |
| Cible avalée, réservoir vide, choc | La main est rendue, avec la raison sur l'ardoise |
| Astre de passage devant une Nasse à l'arrêt | La barrière l'écarte, puis elle revient |

## 6. Validation

`tests/pilotage/scenarios.test.ts`, sur les vrais astres et la vraie propulsion :

| # | Scénario | Critère |
|---|---|---|
| 1 | Du sol d'Osier à Bobine | Moins de 90 s, dépassement sous 1 m, tenue 20 s à 1 m près |
| 2 | Lisière → Escarbille, planète sur l'axe | Contourne, aucun choc, arrivée en moins de 110 s |
| 3 | Osier → l'Ombrelle, étoile sur l'axe | Plus de 200 m au-dessus de la Veilleuse |
| 4 | L'Errante, plusieurs zones traversées | Suivie à 0,5 m/s près |
| 5 | Changement de cible en plein freinage | Aucun saut de poussée, nouvelle cible atteinte |
| 6 | Départ de Soufflet, 12 m/s² | Aucun choc, plus de la moitié du plein restante |

En plus, un balayage hors suite de 24 trajets vers 23 astres : 24 arrivées, aucun choc. Le plus long
(Reflux → Ganse, à l'autre bout du système) prend 461 s et 225 s d'essence sur 600.

Coût : environ 40 µs par pas, pour 100 à 145 µs de propulsion.

## 7. Calibration

Tout est dans `PILOTAGE` (`src/config/valeurs.ts`). Toucher une valeur à la fois, puis relancer les scénarios.

| Pour | Toucher | Attention |
|---|---|---|
| Des voyages plus rapides | `vitesseMax_ms`, puis `marge` (0,6 au plus) | Moins de réserve au freinage |
| Une arrivée plus douce | baisser `gainArret` | Arrivée plus longue |
| Moins de nervosité | baisser `gainVitesse` | Le garder au moins trois fois au-dessus de `gainArret` |
| S'arrêter plus loin | `arret.astre_m` | — |
| Des détours plus larges | `evitement.margeR` | Lunes proches de leur planète |
| Un nez moins vif | baisser `adaptateur.gainCap` | Contournements moins précis |

```json
{
  "vitesseMax_ms": 220,
  "marge": 0.5,
  "gainArret": 0.35,
  "gainVitesse": 1.2,
  "arret": { "astre_m": 90, "structure_m": 60, "etoileR": 2.2 },
  "evitement": { "actif": true, "margeR": 1.15, "marge_m": 60, "portee_m": 6000 },
  "barriere": { "freinage_ms2": 4, "marge_m": 15 }
}
```
