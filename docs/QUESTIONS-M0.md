# Décisions et questions — Jalon M0

## Décisions prises avec l'auteur (Q&R du 2026-12-04)

| Q | R |
|---|---|
| Échelle de M0 ? | **×10** : environ 260 lieux et 300 connaissances (obtenu : **262 lieux, 301 connaissances**). |
| Où mettre les lieux ? | **Système élargi** : 30 corps (les 12 premiers et 18 nouveaux), de 4 à 17 lieux par corps. |
| Part obligatoire ? | **Chemin critique court + 10 arcs** convergeant vers la Graine (obtenu : **43 lieux** critiques). |
| Niveau de détail de M0 ? | **Squelette complet** (id, nom, indice, corps, position, prérequis, révélations), vérifié par un validateur. Les textes longs viendront en M5. |
| Durée de la boucle ? | **22 min**, inchangée. |
| Les 18 nouveaux corps ? | **Validés tels quels.** |
| Les 10 arcs ? | **Validés tels quels.** |
| Voyage par fil ? | **Oui.** On l'apprend sur la Bourre, et il est sur le chemin critique. |
| 3e fin ? | **Oui** : **Transmettre**, fin secrète par l'arc des Confins. |

> **M0 validé par l'auteur le 2026-12-04** (« M0 ok ») : les choix C-1 à C-4 sont confirmés
> et les réponses recommandées aux Q-M0-01 à 10 sont adoptées.

## Choix faits pendant la génération (confirmés)

| # | Choix | Raison |
|---|---|---|
| **C-1** | Le Seuil de la Graine demande aussi **le voyage par fil** et **la nature de la Graine** ; le Métier demande **qui sont les Tisserands** (arc de l'Exode). | Le chemin critique passe ainsi de 24 à 43 lieux (cible : environ 40). Les arcs Bourre et Exode deviennent nécessaires. |
| **C-2** | Les premiers lieux de six mondes demandent les **codes de vol** (os2). | Quitter Osier suppose de pouvoir voler. |
| **C-3** | L'Archive inversée demande **l'Horloge à rebours** (re6). | Elle force à comprendre Reflux avant d'y lire l'accord. |
| **C-4** | Environ **120 lieux « d'ambiance »** : leur savoir n'est requis nulle part (récit, personnages, raccourcis). | Ce sont la profondeur et la récompense de l'exploration, sans allonger la partie obligatoire. |

## Questions (réponses recommandées adoptées)

| # | Question | Réponse recommandée |
|---|---|---|
| **Q-M0-01** | Les noms (Veilleuse, Vanniers, Tisserands, la Nasse, Osier…) conviennent-ils ? | **R :** oui. L'univers est tissé autour de la vannerie et du tissage. |
| **Q-M0-02** | Le joueur est-il genré ? | **R :** non. On écrit « vous » dans les textes, sans pronom ni nom propre. |
| **Q-M0-03** | Les corps **cinématiques** (hors physique de Verlet) : Navette (en huit), Bulle (flotte dans Soufflet), Ombrelle et Balise (stations fixes), Dérive (attachée à la Carène). Est-ce acceptable ? | **R :** oui. Chaque exception est racontée par le lore (fil de guidage, ballon, ancrage tisserand). |
| **Q-M0-04** | La mort fait-elle perdre du savoir ? | **R :** non. Toute mort termine la boucle et l'on se réveille, journal intact. |
| **Q-M0-05** | Les PNJ pendant les boucles ? | **R :** ils rejouent la même matinée, mais leurs dialogues évoluent **selon le journal** du joueur (variantes pré-générées). |
| **Q-M0-06** | Temps de trajet visé ? | **R :** 60 à 120 s en vol libre entre planètes voisines ; **environ 30 s par fil** une fois le voyage par fil appris. Calibrage en M2. |
| **Q-M0-07** | Tutoriel explicite ? | **R :** non. L'arc de l'Envol (brises porteuses, Fanal, Bobine) **est** le tutoriel. |
| **Q-M0-08** | Tranche verticale (premier contenu jouable, en M5) ? | **R :** les arcs **Envol + Chant** et une **Graine simplifiée** (un seul accord), soit environ 58 lieux. Elle valide la boucle de bout en bout avant d'étendre. |
| **Q-M0-09** | Ordre de génération des textes en M5 ? | **R :** d'abord les 43 lieux critiques, puis les lieux qui révèlent un savoir requis, puis l'ambiance. |
| **Q-M0-10** | Comment apparaît la fin Transmettre ? | **R :** au Métier, une 3e option n'apparaît **que** si l'on connaît V-TRANSMETTRE. Elle n'est jamais annoncée avant. |

## Après validation

- M0 passe à « validé » dans `ETAT-DU-PROJET.md`, puis on fusionne la PR.
- On démarre **M1** (squelette, CI, Babylon.js, système orbital de Verlet). Il faut d'abord
  `gh auth refresh -s workflow` pour pouvoir pousser `.github/workflows/`.
