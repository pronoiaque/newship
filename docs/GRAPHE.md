# Graphe de connaissances — NewShip · M0 ×10

> Généré depuis `content/universe.json` (ne pas éditer à la main).
> Un graphe par arc pour rester lisible. Flèche pleine : **requis** ; pointillée : **révélé**.
> Les connaissances venues d'un autre arc sont marquées ⇢.

## Vue d'ensemble : les arcs vers la Graine

```mermaid
flowchart LR
  envol["L'Envol"]
  vime["Vime"]
  chant["Le Chant"]
  souffle["Le Souffle"]
  rebours["Le Rebours"]
  anneau["L'Anneau"]
  exode["L'Exode"]
  bourre["La Bourre"]
  confins["Les Confins"]
  coeur["Le Cœur"]
  finale["La Graine"]
  anneau -->|2| finale
  bourre -->|1| confins
  bourre -->|1| finale
  chant -->|1| finale
  confins -->|1| finale
  envol -->|1| anneau
  envol -->|1| bourre
  envol -->|2| chant
  envol -->|1| confins
  envol -->|1| exode
  envol -->|1| rebours
  envol -->|1| souffle
  envol -->|1| vime
  exode -->|1| coeur
  exode -->|1| finale
  rebours -->|2| finale
  souffle -->|1| chant
  souffle -->|1| finale
  vime -->|1| anneau
  vime -->|2| coeur
  vime -->|1| finale
  vime -->|1| rebours
  classDef crit stroke:#d8a7ff,stroke-width:3px
```

## L'Envol

```mermaid
flowchart LR
  classDef lieu fill:#c9a66b,stroke:#8a6a3f,color:#1a1208
  classDef crit fill:#c9a66b,stroke:#d8a7ff,stroke-width:3px,color:#1a1208
  classDef fait fill:#1f3a4a,stroke:#9fe3e8,color:#e8f4ff
  classDef ext fill:#2a2f45,stroke:#9fe3e8,color:#e8f4ff,stroke-dasharray:4 3
  classDef cle fill:#f1ead8,stroke:#d8a7ff,color:#1a1208,stroke-width:3px
  os1["★ La Hune"]:::crit
  os1 -.-> F_PEIGNE
  os1 -.-> R_GRAINE
  os2["★ La Rampe d'envol"]:::crit
  os2 -.-> F_NOEUD_ENVOL
  os3["Le Puits aux échos"]:::lieu
  F_PEIGNE --> os3
  os3 -.-> F_NAVETTE_IVOIRE
  os4["Claie, la place aux lanternes"]:::lieu
  os4 -.-> K_os4
  os5["La Combe des saules géants"]:::lieu
  K_os4 --> os5
  os6["L'Atelier de Jonc"]:::lieu
  F_NOEUD_ENVOL --> os6
  os6 -.-> K_os6
  os7["La Colline aux brises"]:::lieu
  os7 -.-> F_BRISES
  os8["La Cabane de Rotin"]:::lieu
  os9["Le Musée bas"]:::lieu
  F_PEIGNE --> os9
  os9 -.-> R_FRESQUES
  os10["La Falaise d'argile"]:::lieu
  F_PEIGNE --> os10
  os10 -.-> K_os10
  os11["Le Gué de la rivière lente"]:::lieu
  K_os10 --> os11
  os12["Le Hamac"]:::lieu
  F_BOUCLE --> os12
  pe1["L'Avant-poste de Pelote"]:::lieu
  F_NOEUD_ENVOL --> pe1
  pe1 -.-> K_pe1
  pe2["La Mine de cuivre"]:::lieu
  K_pe1 --> pe2
  pe2 -.-> K_pe2
  pe3["Le Cadran solaire"]:::lieu
  pe3 -.-> F_PELOTE_JOUR
  pe4["La Lunette de Sisal"]:::lieu
  K_pe1 --> pe4
  pe5["La Crevasse aux lanternes"]:::lieu
  F_PELOTE_JOUR --> pe5
  pe6["Le Puits de la pièce"]:::lieu
  K_pe2 --> pe6
  K_os6 --> pe6
  fa1["Le Fanal"]:::lieu
  F_NOEUD_ENVOL --> fa1
  fa1 -.-> F_EVA
  fa2["La Nacelle du Fanal"]:::lieu
  F_EVA --> fa2
  fa3["L'Antenne du Fanal"]:::lieu
  F_EVA --> fa3
  bo1["L'Écheveau"]:::lieu
  bo1 -.-> F_GRAV_FIL
  bo2["Le Nœud premier"]:::lieu
  F_GRAV_FIL --> bo2
  bo3["La Spirale"]:::lieu
  F_GRAV_FIL --> bo3
  bo3 -.-> K_bo3
  bo4["Le Fil de rappel"]:::lieu
  K_bo3 --> bo4
  bo4 -.-> F_FIL_NOTE
  bo5["La Chambre d'écheveau"]:::lieu
  K_bo3 --> bo5
  F_BOUCLE["⇢ F-BOUCLE"]:::ext
  F_BRISES["F-BRISES"]:::fait
  F_NOEUD_ENVOL["F-NOEUD-ENVOL"]:::fait
  F_EVA["F-EVA"]:::fait
  F_FIL_NOTE["F-FIL-NOTE"]:::fait
  F_GRAV_FIL["F-GRAV-FIL"]:::fait
  F_NAVETTE_IVOIRE["F-NAVETTE-IVOIRE"]:::fait
  F_PEIGNE["F-PEIGNE"]:::fait
  F_PELOTE_JOUR["F-PELOTE-JOUR"]:::fait
  K_bo3["K-bo3"]:::fait
  K_os10["K-os10"]:::fait
  K_os4["K-os4"]:::fait
  K_os6["K-os6"]:::fait
  K_pe1["K-pe1"]:::fait
  K_pe2["K-pe2"]:::fait
  R_FRESQUES["R-FRESQUES"]:::fait
  R_GRAINE["R-GRAINE"]:::fait
```

## Vime

```mermaid
flowchart LR
  classDef lieu fill:#c9a66b,stroke:#8a6a3f,color:#1a1208
  classDef crit fill:#c9a66b,stroke:#d8a7ff,stroke-width:3px,color:#1a1208
  classDef fait fill:#1f3a4a,stroke:#9fe3e8,color:#e8f4ff
  classDef ext fill:#2a2f45,stroke:#9fe3e8,color:#e8f4ff,stroke-dasharray:4 3
  classDef cle fill:#f1ead8,stroke:#d8a7ff,color:#1a1208,stroke-width:3px
  li1["★ Camp de Vime"]:::crit
  F_NOEUD_ENVOL --> li1
  li1 -.-> F_LISIERE_FENETRE
  li1 -.-> F_VIME_CALCUL
  li2["★ La Cité givrée"]:::crit
  F_LISIERE_FENETRE --> li2
  li2 -.-> K_li2
  li3["★ La Chambre des plis"]:::crit
  K_li2 --> li3
  li3 -.-> F_REFLUX_SENS
  li3 -.-> F_GRAINE_NATURE
  li4["La Face brûlée"]:::lieu
  li4 -.-> K_li4
  li5["La Bande du crépuscule"]:::lieu
  li5 -.-> F_LISIERE_BANDE
  li6["Le Deuxième camp de Vime"]:::lieu
  F_LISIERE_BANDE --> li6
  F_VIME_CALCUL --> li6
  li6 -.-> K_li6
  li7["Les Tours de fil"]:::lieu
  F_LISIERE_FENETRE --> li7
  li7 -.-> K_li7
  li8["La Caverne au carnet"]:::lieu
  K_li6 --> li8
  K_li7 --> li8
  li8 -.-> F_VIME_CARNET
  li9["L'Observatoire du terminateur"]:::lieu
  F_LISIERE_BANDE --> li9
  li10["La Crevasse chaude"]:::lieu
  K_li4 --> li10
  li10 -.-> F_LISIERE_RACCOURCI
  li11["La Cité basse"]:::lieu
  F_LISIERE_RACCOURCI --> li11
  li11 -.-> K_li11
  li12["Le Mausolée de verre"]:::lieu
  K_li11 --> li12
  li12 -.-> F_TRAME_REFUS
  li13["La Dernière borne de Vime"]:::lieu
  F_VIME_CARNET --> li13
  li13 -.-> F_VIME_DESTIN
  es1["★ La Bouche-catapulte"]:::crit
  F_NOEUD_ENVOL --> es1
  es1 -.-> F_ESCARBILLE_RYTHME
  es2["★ L'Aiguille"]:::crit
  F_ESCARBILLE_RYTHME --> es2
  es2 -.-> F_MAILLE_OMBRE
  es3["Les Cheminées alignées"]:::lieu
  es4["La Coulée froide"]:::lieu
  es5["La Pointe de l'Aiguille"]:::lieu
  F_MAILLE_OMBRE --> es5
  es6["La Grotte de basalte"]:::lieu
  F_ESCARBILLE_RYTHME --> es6
  ce1["Le Rivage de cendre"]:::lieu
  ce1 -.-> F_CENDRE_AVALEE
  ce2["La Mésange"]:::lieu
  F_VIME_DESTIN --> ce2
  ce2 -.-> F_VIME_MESANGE
  ce3["Le Journal de la Mésange"]:::lieu
  F_VIME_MESANGE --> ce3
  ce3 -.-> V_VIME
  ce4["Le Puits de lumière"]:::lieu
  F_CENDRE_AVALEE --> ce4
  ce4 -.-> K_ce4
  ce5["Le Thermomètre stellaire"]:::lieu
  K_ce4 --> ce5
  ce5 -.-> F_ETOILE_AGE
  ce6["La Tranchée d'ombre"]:::lieu
  F_CENDRE_AVALEE --> ce6
  ce6 -.-> K_ce6
  ce7["La Dernière stèle"]:::lieu
  K_ce6 --> ce7
  F_CENDRE_AVALEE["F-CENDRE-AVALEE"]:::fait
  F_NOEUD_ENVOL["⇢ F-NOEUD-ENVOL"]:::ext
  F_ESCARBILLE_RYTHME["F-ESCARBILLE-RYTHME"]:::fait
  F_ETOILE_AGE["F-ETOILE-AGE"]:::fait
  F_GRAINE_NATURE["F-GRAINE-NATURE"]:::fait
  F_LISIERE_BANDE["F-LISIERE-BANDE"]:::fait
  F_LISIERE_FENETRE["F-LISIERE-FENETRE"]:::fait
  F_LISIERE_RACCOURCI["F-LISIERE-RACCOURCI"]:::fait
  F_MAILLE_OMBRE["F-MAILLE-OMBRE"]:::fait
  F_REFLUX_SENS["F-REFLUX-SENS"]:::fait
  F_TRAME_REFUS["F-TRAME-REFUS"]:::fait
  F_VIME_CALCUL["F-VIME-CALCUL"]:::fait
  F_VIME_CARNET["F-VIME-CARNET"]:::fait
  F_VIME_DESTIN["F-VIME-DESTIN"]:::fait
  F_VIME_MESANGE["F-VIME-MESANGE"]:::fait
  K_ce4["K-ce4"]:::fait
  K_ce6["K-ce6"]:::fait
  K_li11["K-li11"]:::fait
  K_li2["K-li2"]:::fait
  K_li4["K-li4"]:::fait
  K_li6["K-li6"]:::fait
  K_li7["K-li7"]:::fait
  V_VIME["V-VIME"]:::cle
```

## Le Chant

```mermaid
flowchart LR
  classDef lieu fill:#c9a66b,stroke:#8a6a3f,color:#1a1208
  classDef crit fill:#c9a66b,stroke:#d8a7ff,stroke-width:3px,color:#1a1208
  classDef fait fill:#1f3a4a,stroke:#9fe3e8,color:#e8f4ff
  classDef ext fill:#2a2f45,stroke:#9fe3e8,color:#e8f4ff,stroke-dasharray:4 3
  classDef cle fill:#f1ead8,stroke:#d8a7ff,color:#1a1208,stroke-width:3px
  di1["★ Les Orgues de quartz"]:::crit
  F_NOEUD_ENVOL --> di1
  di1 -.-> F_DIAPASON_CHANT
  di2["★ La Faille du Chant"]:::crit
  F_DIAPASON_CHANT --> di2
  di2 -.-> K_di2
  di3["★ Le Cœur résonant"]:::crit
  K_di2 --> di3
  F_ACCORDAGE --> di3
  di3 -.-> A_CRISTAL
  di4["Le Champ d'arcs-en-ciel"]:::lieu
  di4 -.-> K_di4
  di5["Les Géodes chantantes"]:::lieu
  F_PEIGNE --> di5
  di6["★ Le Pont de prismes"]:::crit
  F_DIAPASON_CHANT --> di6
  di6 -.-> K_di6
  di7["★ La Salle des diapasons"]:::crit
  K_di6 --> di7
  di7 -.-> F_ACCORDAGE
  di8["Le Prisonnier du cristal"]:::lieu
  F_DIAPASON_CHANT --> di8
  di9["La Cavité intérieure"]:::lieu
  K_di2 --> di9
  di9 -.-> K_di9
  di10["Les Racines de lumière"]:::lieu
  K_di9 --> di10
  di11["La Chambre d'écoute"]:::lieu
  K_di9 --> di11
  di11 -.-> K_di11
  di12["La Brèche du pôle"]:::lieu
  K_di4 --> di12
  di12 -.-> F_DIAPASON_POLE
  di13["Le Miroir de quartz"]:::lieu
  F_DIAPASON_POLE --> di13
  di14["Le Cénotaphe du Chant"]:::lieu
  K_di11 --> di14
  di14 -.-> R_STATION
  ha1["La Plaine pulsante"]:::lieu
  ha1 -.-> F_HARMONIQUE_POULS
  ha2["Les Sauts longs"]:::lieu
  F_HARMONIQUE_POULS --> ha2
  ha2 -.-> K_ha2
  ha3["L'Écho inversé"]:::lieu
  ha4["Le Diapason géant"]:::lieu
  K_ha2 --> ha4
  ha4 -.-> K_ha4
  ha5["La Station d'écoute"]:::lieu
  K_ha4 --> ha5
  ha6["La Grotte du silence"]:::lieu
  F_PEIGNE --> ha6
  ha6 -.-> K_ha6
  ha7["Le Cratère accordé"]:::lieu
  F_HARMONIQUE_POULS --> ha7
  na1["L'Atelier de la Navette"]:::lieu
  F_NAVETTE_HORAIRE --> na1
  na1 -.-> F_LIENS
  na2["La Cabine du pilote"]:::lieu
  F_NAVETTE_HORAIRE --> na2
  K_ha6 --> na2
  na3["La Soute à fils"]:::lieu
  F_NAVETTE_HORAIRE --> na3
  na4["Le Hublot en huit"]:::lieu
  F_NAVETTE_HORAIRE --> na4
  na4 -.-> K_na4
  na5["Le Carnet de bord tisserand"]:::lieu
  K_na4 --> na5
  na5 -.-> F_NAVETTE_SAUT
  A_CRISTAL["A-CRISTAL"]:::cle
  F_ACCORDAGE["F-ACCORDAGE"]:::fait
  F_NOEUD_ENVOL["⇢ F-NOEUD-ENVOL"]:::ext
  F_DIAPASON_CHANT["F-DIAPASON-CHANT"]:::fait
  F_DIAPASON_POLE["F-DIAPASON-POLE"]:::fait
  F_HARMONIQUE_POULS["F-HARMONIQUE-POULS"]:::fait
  F_LIENS["F-LIENS"]:::fait
  F_NAVETTE_HORAIRE["⇢ F-NAVETTE-HORAIRE"]:::ext
  F_NAVETTE_SAUT["F-NAVETTE-SAUT"]:::fait
  F_PEIGNE["⇢ F-PEIGNE"]:::ext
  K_di11["K-di11"]:::fait
  K_di2["K-di2"]:::fait
  K_di4["K-di4"]:::fait
  K_di6["K-di6"]:::fait
  K_di9["K-di9"]:::fait
  K_ha2["K-ha2"]:::fait
  K_ha4["K-ha4"]:::fait
  K_ha6["K-ha6"]:::fait
  K_na4["K-na4"]:::fait
  R_STATION["R-STATION"]:::fait
```

## Le Souffle

```mermaid
flowchart LR
  classDef lieu fill:#c9a66b,stroke:#8a6a3f,color:#1a1208
  classDef crit fill:#c9a66b,stroke:#d8a7ff,stroke-width:3px,color:#1a1208
  classDef fait fill:#1f3a4a,stroke:#9fe3e8,color:#e8f4ff
  classDef ext fill:#2a2f45,stroke:#9fe3e8,color:#e8f4ff,stroke-dasharray:4 3
  classDef cle fill:#f1ead8,stroke:#d8a7ff,color:#1a1208,stroke-width:3px
  so1["★ La Corniche-abri"]:::crit
  F_NOEUD_ENVOL --> so1
  so1 -.-> F_SOUFFLET_CYCLE
  so2["Les Grands Soufflets"]:::lieu
  F_SOUFFLET_CYCLE --> so2
  so2 -.-> F_NAVETTE_HORAIRE
  so3["★ Le Canyon des souffles"]:::crit
  F_SOUFFLET_CYCLE --> so3
  F_RYTHME --> so3
  so3 -.-> A_SOUFFLE
  so4["La Mer de brume"]:::lieu
  so5["★ Les Abris de pierre"]:::crit
  F_SOUFFLET_CYCLE --> so5
  so5 -.-> K_so5
  so6["★ La Valve du nord"]:::crit
  K_so5 --> so6
  so6 -.-> F_RYTHME
  so7["Le Lac de pression"]:::lieu
  F_SOUFFLET_CYCLE --> so7
  so7 -.-> K_so7
  so8["La Salle des poumons"]:::lieu
  K_so7 --> so8
  so9["Les Colonnes de vent"]:::lieu
  so9 -.-> K_so9
  so10["Le Village perché"]:::lieu
  K_so9 --> so10
  so11["Le Jardin de lichens"]:::lieu
  so12["La Fosse écrasée"]:::lieu
  K_so7 --> so12
  so13["L'Œil de la tempête"]:::lieu
  F_SOUFFLET_CYCLE --> so13
  so13 -.-> K_so13
  so14["Les Archives du vent"]:::lieu
  K_so13 --> so14
  so15["Le Port de la Navette"]:::lieu
  F_NAVETTE_HORAIRE --> so15
  so16["La Grande Valve"]:::lieu
  F_RYTHME --> so16
  so17["Les Canyons rouges"]:::lieu
  so17 -.-> F_BOURRE_CARTE
  bu1["La Membrane"]:::lieu
  bu1 -.-> F_BULLE_MONTEE
  bu2["Le Ventre de Bulle"]:::lieu
  F_BULLE_MONTEE --> bu2
  bu2 -.-> K_bu2
  bu3["La Nurserie"]:::lieu
  K_bu2 --> bu3
  bu3 -.-> K_bu3
  bu4["La Salle des jeux"]:::lieu
  K_bu3 --> bu4
  bu4 -.-> K_bu4
  bu5["La Lucarne haute"]:::lieu
  F_BULLE_MONTEE --> bu5
  bu6["Le Lest"]:::lieu
  K_bu2 --> bu6
  bu7["Le Grenier à graines"]:::lieu
  K_bu2 --> bu7
  bu7 -.-> F_SAULES_TISSES
  bu8["La Chambre de la berceuse"]:::lieu
  K_bu4 --> bu8
  bu8 -.-> K_bu8
  bu9["Le Nid de Lisse"]:::lieu
  K_bu8 --> bu9
  A_SOUFFLE["A-SOUFFLE"]:::cle
  F_BOURRE_CARTE["F-BOURRE-CARTE"]:::fait
  F_BULLE_MONTEE["F-BULLE-MONTEE"]:::fait
  F_NOEUD_ENVOL["⇢ F-NOEUD-ENVOL"]:::ext
  F_NAVETTE_HORAIRE["F-NAVETTE-HORAIRE"]:::fait
  F_RYTHME["F-RYTHME"]:::fait
  F_SAULES_TISSES["F-SAULES-TISSES"]:::fait
  F_SOUFFLET_CYCLE["F-SOUFFLET-CYCLE"]:::fait
  K_bu2["K-bu2"]:::fait
  K_bu3["K-bu3"]:::fait
  K_bu4["K-bu4"]:::fait
  K_bu8["K-bu8"]:::fait
  K_so13["K-so13"]:::fait
  K_so5["K-so5"]:::fait
  K_so7["K-so7"]:::fait
  K_so9["K-so9"]:::fait
```

## Le Rebours

```mermaid
flowchart LR
  classDef lieu fill:#c9a66b,stroke:#8a6a3f,color:#1a1208
  classDef crit fill:#c9a66b,stroke:#d8a7ff,stroke-width:3px,color:#1a1208
  classDef fait fill:#1f3a4a,stroke:#9fe3e8,color:#e8f4ff
  classDef ext fill:#2a2f45,stroke:#9fe3e8,color:#e8f4ff,stroke-dasharray:4 3
  classDef cle fill:#f1ead8,stroke:#d8a7ff,color:#1a1208,stroke-width:3px
  re1["★ Le Champ de débris montants"]:::crit
  F_NOEUD_ENVOL --> re1
  re1 -.-> F_REFLUX_PONT
  re2["★ Le Pont à rebours"]:::crit
  F_REFLUX_PONT --> re2
  re2 -.-> K_re2
  re3["★ L'Archive inversée"]:::crit
  K_re2 --> re3
  F_REFLUX_SENS --> re3
  F_REFLUX_HORLOGE --> re3
  re3 -.-> A_REBOURS
  re3 -.-> V_TEMOIN
  re4["★ La Cité qui se relève"]:::crit
  re4 -.-> K_re4
  re5["Les Pas à rebours"]:::lieu
  re5 -.-> K_re5
  re6["★ L'Horloge à rebours"]:::crit
  K_re4 --> re6
  re6 -.-> F_REFLUX_HORLOGE
  re7["La Tour d'écoute inverse"]:::lieu
  F_REFLUX_HORLOGE --> re7
  re8["Les Jardins figés"]:::lieu
  re9["La Bibliothèque des fins"]:::lieu
  A_REBOURS --> re9
  re9 -.-> K_re9
  re10["Le Chantier inversé"]:::lieu
  F_REFLUX_PONT --> re10
  re11["Le Belvédère"]:::lieu
  K_re4 --> re11
  re12["La Chambre de lecture"]:::lieu
  F_REFLUX_SENS --> re12
  re12 -.-> K_re12
  re13["La Crypte silencieuse"]:::lieu
  K_re9 --> re13
  re13 -.-> R_TROISIEME
  re14["Les Ruines du début"]:::lieu
  re15["Le Pilier du temps"]:::lieu
  K_re5 --> re15
  re15 -.-> F_REFLUX_PILIER
  re16["L'Escalier sans fin"]:::lieu
  F_REFLUX_PILIER --> re16
  re17["La Porte du rebours"]:::lieu
  K_re12 --> re17
  rm1["Le Tourbillon"]:::lieu
  rm1 -.-> F_REMOUS_BOUCLE
  rm2["La Zone qui se répète"]:::lieu
  F_REMOUS_BOUCLE --> rm2
  F_BOUCLE --> rm2
  rm2 -.-> K_rm2
  rm3["Le Banc d'essai"]:::lieu
  K_rm2 --> rm3
  rm3 -.-> K_rm3
  rm4["Le Journal des essais"]:::lieu
  K_rm3 --> rm4
  rm4 -.-> K_rm4
  rm5["Les Prisonniers du tourbillon"]:::lieu
  K_rm4 --> rm5
  rm5 -.-> K_rm5
  rm6["La Faille d'entrée"]:::lieu
  F_REMOUS_BOUCLE --> rm6
  rm6 -.-> K_rm6
  rm7["Le Centre immobile"]:::lieu
  K_rm6 --> rm7
  rm7 -.-> K_rm7
  rm8["Le Sceau"]:::lieu
  K_rm7 --> rm8
  K_rm5 --> rm8
  rm8 -.-> V_GRAINE_ESSAI
  rm9["La Vigie de Remous"]:::lieu
  F_REFLUX_PILIER --> rm9
  A_REBOURS["A-REBOURS"]:::cle
  F_NOEUD_ENVOL["⇢ F-NOEUD-ENVOL"]:::ext
  F_REFLUX_HORLOGE["F-REFLUX-HORLOGE"]:::fait
  F_REFLUX_PILIER["F-REFLUX-PILIER"]:::fait
  F_REFLUX_PONT["F-REFLUX-PONT"]:::fait
  F_REFLUX_SENS["⇢ F-REFLUX-SENS"]:::ext
  F_REMOUS_BOUCLE["F-REMOUS-BOUCLE"]:::fait
  K_re12["K-re12"]:::fait
  K_re2["K-re2"]:::fait
  K_re4["K-re4"]:::fait
  K_re5["K-re5"]:::fait
  K_re9["K-re9"]:::fait
  K_rm2["K-rm2"]:::fait
  K_rm3["K-rm3"]:::fait
  K_rm4["K-rm4"]:::fait
  K_rm5["K-rm5"]:::fait
  K_rm6["K-rm6"]:::fait
  K_rm7["K-rm7"]:::fait
  R_TROISIEME["R-TROISIEME"]:::fait
  V_GRAINE_ESSAI["V-GRAINE-ESSAI"]:::cle
  V_TEMOIN["V-TEMOIN"]:::cle
  F_BOUCLE["⇢ F-BOUCLE"]:::ext
```

## L'Anneau

```mermaid
flowchart LR
  classDef lieu fill:#c9a66b,stroke:#8a6a3f,color:#1a1208
  classDef crit fill:#c9a66b,stroke:#d8a7ff,stroke-width:3px,color:#1a1208
  classDef fait fill:#1f3a4a,stroke:#9fe3e8,color:#e8f4ff
  classDef ext fill:#2a2f45,stroke:#9fe3e8,color:#e8f4ff,stroke-dasharray:4 3
  classDef cle fill:#f1ead8,stroke:#d8a7ff,color:#1a1208,stroke-width:3px
  ou1["★ Les Dunes d'étoffe"]:::crit
  F_NOEUD_ENVOL --> ou1
  ou1 -.-> F_OURLET_CHUTES
  ou2["★ Le Puits de 12:00"]:::crit
  F_OURLET_CHUTES --> ou2
  ou2 -.-> K_ou2
  ou3["★ La Galerie des métiers"]:::crit
  K_ou2 --> ou3
  ou3 -.-> F_COCON
  ou4["Le Puits de 06:30"]:::lieu
  F_OURLET_CHUTES --> ou4
  ou4 -.-> K_ou4
  ou5["La Salle des plans"]:::lieu
  K_ou4 --> ou5
  ou6["Le Puits de 17:30"]:::lieu
  F_OURLET_CHUTES --> ou6
  ou6 -.-> K_ou6
  ou7["La Cité enfouie"]:::lieu
  K_ou6 --> ou7
  ou8["Les Métiers géants"]:::lieu
  F_COCON --> ou8
  F_BOUCLE --> ou8
  ou9["L'Ombre de l'anneau"]:::lieu
  ou9 -.-> K_ou9
  ou10["L'Orée du désert"]:::lieu
  ou10 -.-> F_BOUCLES_ANCIENNES
  ou11["Le Lac de fibres"]:::lieu
  ou12["Le Puits caché"]:::lieu
  K_ou9 --> ou12
  ou12 -.-> F_OURLET_RACCOURCI
  ou13["La Fileuse"]:::lieu
  F_COCON --> ou13
  ma1["★ L'Observatoire de la Graine"]:::crit
  K_ma2 --> ma1
  ma1 -.-> F_GRAINE_PERIASTRE
  ma2["★ Le Sas hexagonal"]:::crit
  F_MAILLE_OMBRE --> ma2
  ma2 -.-> K_ma2
  ma3["Le Couloir des hexagones"]:::lieu
  K_ma2 --> ma3
  ma3 -.-> K_ma3
  ma4["La Salle des calculs"]:::lieu
  K_ma2 --> ma4
  ma4 -.-> K_ma4
  ma5["La Lentille"]:::lieu
  K_ma4 --> ma5
  ma6["Le Dortoir vide"]:::lieu
  K_ma3 --> ma6
  ma6 -.-> K_ma6
  ma7["Le Dernier dormeur"]:::lieu
  K_ma6 --> ma7
  ga1["L'Ancre"]:::lieu
  ga1 -.-> F_GANSE_TREUIL
  ga2["Le Treuil"]:::lieu
  F_GANSE_TREUIL --> ga2
  ga2 -.-> K_ga2
  ga3["Le Câble maître"]:::lieu
  F_GANSE_TREUIL --> ga3
  ga3 -.-> K_ga3
  ga4["Le Cœur de l'anneau"]:::lieu
  K_ga3 --> ga4
  ga5["La Cabine de contrôle"]:::lieu
  K_ga2 --> ga5
  ga6["Le Mémorial de l'anneau"]:::lieu
  K_ga3 --> ga6
  F_BOUCLES_ANCIENNES["F-BOUCLES-ANCIENNES"]:::fait
  F_COCON["F-COCON"]:::fait
  F_NOEUD_ENVOL["⇢ F-NOEUD-ENVOL"]:::ext
  F_GANSE_TREUIL["F-GANSE-TREUIL"]:::fait
  F_GRAINE_PERIASTRE["F-GRAINE-PERIASTRE"]:::fait
  F_MAILLE_OMBRE["⇢ F-MAILLE-OMBRE"]:::ext
  F_OURLET_CHUTES["F-OURLET-CHUTES"]:::fait
  F_OURLET_RACCOURCI["F-OURLET-RACCOURCI"]:::fait
  K_ga2["K-ga2"]:::fait
  K_ga3["K-ga3"]:::fait
  K_ma2["K-ma2"]:::fait
  K_ma3["K-ma3"]:::fait
  K_ma4["K-ma4"]:::fait
  K_ma6["K-ma6"]:::fait
  K_ou2["K-ou2"]:::fait
  K_ou4["K-ou4"]:::fait
  K_ou6["K-ou6"]:::fait
  K_ou9["K-ou9"]:::fait
  F_BOUCLE["⇢ F-BOUCLE"]:::ext
```

## L'Exode

```mermaid
flowchart LR
  classDef lieu fill:#c9a66b,stroke:#8a6a3f,color:#1a1208
  classDef crit fill:#c9a66b,stroke:#d8a7ff,stroke-width:3px,color:#1a1208
  classDef fait fill:#1f3a4a,stroke:#9fe3e8,color:#e8f4ff
  classDef ext fill:#2a2f45,stroke:#9fe3e8,color:#e8f4ff,stroke-dasharray:4 3
  classDef cle fill:#f1ead8,stroke:#d8a7ff,color:#1a1208,stroke-width:3px
  ca1["★ La Coque"]:::crit
  ca1 -.-> F_CARENE_ROULIS
  ca2["Le Sas d'arrimage"]:::lieu
  ca2 -.-> K_ca2
  ca3["Le Pont principal"]:::lieu
  K_ca2 --> ca3
  ca3 -.-> K_ca3
  ca4["Les Cales"]:::lieu
  F_CARENE_ROULIS --> ca4
  ca4 -.-> K_ca4
  ca5["La Salle du conseil"]:::lieu
  K_ca3 --> ca5
  K_ca4 --> ca5
  ca5 -.-> V_DEBAT
  ca6["Le Jardin de bord"]:::lieu
  F_CARENE_ROULIS --> ca6
  ca7["Les Machines"]:::lieu
  ca8["La Brèche"]:::lieu
  F_CARENE_ROULIS --> ca8
  ca9["La Bibliothèque de l'arche"]:::lieu
  F_PEIGNE --> ca9
  ca9 -.-> F_LANGUE
  ca10["La Chambre d'Ourdisse"]:::lieu
  V_DEBAT --> ca10
  ca11["La Chambre de Trame"]:::lieu
  V_DEBAT --> ca11
  ca12["La Chambre de Lisse"]:::lieu
  V_DEBAT --> ca12
  ca13["La Proue"]:::lieu
  K_ca3 --> ca13
  ca14["★ Le Puits de gravité"]:::crit
  F_CARENE_ROULIS --> ca14
  ca14 -.-> F_CARENE_DERIVE
  ca15["L'Infirmerie"]:::lieu
  K_ca4 --> ca15
  de1["★ Le Fragment"]:::crit
  F_CARENE_DERIVE --> de1
  de1 -.-> F_DERIVE_FOSSILE
  de2["★ La Ville d'origine"]:::crit
  F_DERIVE_FOSSILE --> de2
  de2 -.-> K_de2
  de3["La Lumière arrêtée"]:::lieu
  F_DERIVE_FOSSILE --> de3
  de3 -.-> K_de3
  de4["L'École"]:::lieu
  K_de2 --> de4
  de5["★ Le Premier métier"]:::crit
  K_de2 --> de5
  de5 -.-> K_de5
  de6["La Place de l'adieu"]:::lieu
  K_de3 --> de6
  de7["★ Le Cratère de la Graine"]:::crit
  K_de5 --> de7
  de7 -.-> V_EXODE
  de8["La Maison d'Ourdisse"]:::lieu
  K_de2 --> de8
  de9["Le Fil d'origine"]:::lieu
  V_EXODE --> de9
  de9 -.-> K_de9
  de10["La Faille de lumière"]:::lieu
  K_de3 --> de10
  de11["Le Musée des peuples"]:::lieu
  K_de9 --> de11
  F_CARENE_DERIVE["F-CARENE-DERIVE"]:::fait
  F_CARENE_ROULIS["F-CARENE-ROULIS"]:::fait
  F_DERIVE_FOSSILE["F-DERIVE-FOSSILE"]:::fait
  F_LANGUE["F-LANGUE"]:::fait
  F_PEIGNE["⇢ F-PEIGNE"]:::ext
  K_ca2["K-ca2"]:::fait
  K_ca3["K-ca3"]:::fait
  K_ca4["K-ca4"]:::fait
  K_de2["K-de2"]:::fait
  K_de3["K-de3"]:::fait
  K_de5["K-de5"]:::fait
  K_de9["K-de9"]:::fait
  V_DEBAT["V-DEBAT"]:::cle
  V_EXODE["V-EXODE"]:::cle
```

## La Bourre

```mermaid
flowchart LR
  classDef lieu fill:#c9a66b,stroke:#8a6a3f,color:#1a1208
  classDef crit fill:#c9a66b,stroke:#d8a7ff,stroke-width:3px,color:#1a1208
  classDef fait fill:#1f3a4a,stroke:#9fe3e8,color:#e8f4ff
  classDef ext fill:#2a2f45,stroke:#9fe3e8,color:#e8f4ff,stroke-dasharray:4 3
  classDef cle fill:#f1ead8,stroke:#d8a7ff,color:#1a1208,stroke-width:3px
  fu1["★ La Pointe nord"]:::crit
  fu1 -.-> F_FUSEAU_CENTRI
  fu2["La Taille"]:::lieu
  F_FUSEAU_CENTRI --> fu2
  fu2 -.-> K_fu2
  fu3["L'Atelier de filage"]:::lieu
  K_fu2 --> fu3
  fu4["★ La Pointe sud"]:::crit
  F_FUSEAU_CENTRI --> fu4
  fu4 -.-> K_fu4
  fu5["★ La Carte des fils"]:::crit
  K_fu4 --> fu5
  fu5 -.-> F_CARTE_FILS
  fu6["Le Poste de garde"]:::lieu
  K_fu2 --> fu6
  fu7["Le Moyeu"]:::lieu
  K_fu2 --> fu7
  dv1["★ La Bobine-mère"]:::crit
  dv1 -.-> F_DEVIDOIR_FIL
  dv2["★ Le Mécanisme"]:::crit
  F_DEVIDOIR_FIL --> dv2
  dv2 -.-> K_dv2
  dv3["Le Bout du fil"]:::lieu
  F_DEVIDOIR_FIL --> dv3
  dv4["★ La Salle des poulies"]:::crit
  K_dv2 --> dv4
  F_PEIGNE --> dv4
  dv4 -.-> F_ACCROCHE
  dv5["La Réserve"]:::lieu
  dv6["La Fenêtre de Dévidoir"]:::lieu
  qu1["Le Manteau de fibres"]:::lieu
  qu1 -.-> F_QUENOUILLE_FEU
  qu2["La Clairière brûlée"]:::lieu
  F_QUENOUILLE_FEU --> qu2
  qu3["Le Cœur de fibre"]:::lieu
  F_QUENOUILLE_FEU --> qu3
  qu3 -.-> F_GRAINE_SAULE
  qu4["Le Séchoir"]:::lieu
  F_QUENOUILLE_FEU --> qu4
  qu4 -.-> K_qu4
  qu5["La Hutte du cardeur"]:::lieu
  F_PEIGNE --> qu5
  qu6["Le Fil d'allumage"]:::lieu
  K_qu4 --> qu6
  F_BOUCLE --> qu6
  ro1["★ La Roue"]:::crit
  ro1 -.-> F_ROUET_ALIGN
  ro2["★ Le Moyeu du Rouet"]:::crit
  F_ROUET_ALIGN --> ro2
  ro2 -.-> K_ro2
  ro3["★ La Salle des aiguillages"]:::crit
  K_ro2 --> ro3
  F_ACCROCHE --> ro3
  F_CARTE_FILS --> ro3
  ro3 -.-> V_VOYAGE_FIL
  ro4["La Jante"]:::lieu
  F_ROUET_ALIGN --> ro4
  ro5["L'Atelier des fils neufs"]:::lieu
  K_ro2 --> ro5
  ro6["Le Poste de l'aiguilleur"]:::lieu
  V_VOYAGE_FIL --> ro6
  ro6 -.-> F_HORAIRES_FILS
  ro7["Le Fil des Confins"]:::lieu
  V_VOYAGE_FIL --> ro7
  F_ACCROCHE["F-ACCROCHE"]:::fait
  F_CARTE_FILS["F-CARTE-FILS"]:::fait
  F_DEVIDOIR_FIL["F-DEVIDOIR-FIL"]:::fait
  F_FUSEAU_CENTRI["F-FUSEAU-CENTRI"]:::fait
  F_GRAINE_SAULE["F-GRAINE-SAULE"]:::fait
  F_HORAIRES_FILS["F-HORAIRES-FILS"]:::fait
  F_PEIGNE["⇢ F-PEIGNE"]:::ext
  F_QUENOUILLE_FEU["F-QUENOUILLE-FEU"]:::fait
  F_ROUET_ALIGN["F-ROUET-ALIGN"]:::fait
  K_dv2["K-dv2"]:::fait
  K_fu2["K-fu2"]:::fait
  K_fu4["K-fu4"]:::fait
  K_qu4["K-qu4"]:::fait
  K_ro2["K-ro2"]:::fait
  V_VOYAGE_FIL["V-VOYAGE-FIL"]:::cle
  F_BOUCLE["⇢ F-BOUCLE"]:::ext
```

## Les Confins

```mermaid
flowchart LR
  classDef lieu fill:#c9a66b,stroke:#8a6a3f,color:#1a1208
  classDef crit fill:#c9a66b,stroke:#d8a7ff,stroke-width:3px,color:#1a1208
  classDef fait fill:#1f3a4a,stroke:#9fe3e8,color:#e8f4ff
  classDef ext fill:#2a2f45,stroke:#9fe3e8,color:#e8f4ff,stroke-dasharray:4 3
  classDef cle fill:#f1ead8,stroke:#d8a7ff,color:#1a1208,stroke-width:3px
  fr1["La Haute atmosphère"]:::lieu
  fr1 -.-> F_FRIMAS_GIVRE
  fr2["Les Aurores-fils"]:::lieu
  fr3["L'Île de cristal"]:::lieu
  F_FRIMAS_GIVRE --> fr3
  fr3 -.-> K_fr3
  fr4["La Station de glace"]:::lieu
  K_fr3 --> fr4
  fr4 -.-> K_fr4
  fr5["Le Récepteur"]:::lieu
  K_fr4 --> fr5
  fr5 -.-> K_fr5
  fr6["La Réponse"]:::lieu
  K_fr5 --> fr6
  F_PEIGNE --> fr6
  fr6 -.-> F_REPONSE
  fr7["La Banquise aux sphères"]:::lieu
  F_FRIMAS_GIVRE --> fr7
  fr7 -.-> K_fr7
  fr8["Le Cimetière de graines"]:::lieu
  K_fr7 --> fr8
  fr9["Le Nœud d'aurores"]:::lieu
  F_FRIMAS_GIVRE --> fr9
  fr10["Le Pôle chantant"]:::lieu
  fr10 -.-> F_CHANT_GRAVE
  gs1["La Nuit de Grésil"]:::lieu
  gs1 -.-> F_GRESIL_JOUR
  gs2["Les Fresques de lumière"]:::lieu
  F_GRESIL_JOUR --> gs2
  gs3["La Grotte des lanternes"]:::lieu
  gs3 -.-> K_gs3
  gs4["Le Puits noir"]:::lieu
  K_gs3 --> gs4
  gs4 -.-> K_gs4
  gs5["La Salle des confins"]:::lieu
  K_gs4 --> gs5
  F_REPONSE --> gs5
  gs5 -.-> K_gs5
  ba1["La Balise"]:::lieu
  ba1 -.-> F_BALISE_FENETRE
  ba2["La Salle d'émission"]:::lieu
  F_BALISE_FENETRE --> ba2
  ba2 -.-> K_ba2
  ba3["Le Registre des envois"]:::lieu
  K_ba2 --> ba3
  ba3 -.-> K_ba3
  ba4["Le Fil sortant"]:::lieu
  K_ba3 --> ba4
  F_REPONSE --> ba4
  ba4 -.-> K_ba4
  ba5["La Chambre de veille"]:::lieu
  K_ba4 --> ba5
  K_gs5 --> ba5
  ba5 -.-> V_CONFINS
  er1["Le Noyau"]:::lieu
  er1 -.-> F_ERRANTE_PASSAGE
  er2["La Queue-fil"]:::lieu
  F_ERRANTE_PASSAGE --> er2
  er2 -.-> K_er2
  er3["La Grotte du noyau"]:::lieu
  K_er2 --> er3
  er3 -.-> K_er3
  er4["Les Inscriptions gelées"]:::lieu
  K_er3 --> er4
  er5["La Chevauchée"]:::lieu
  K_er2 --> er5
  V_VOYAGE_FIL --> er5
  er6["Le Sillage"]:::lieu
  F_ERRANTE_PASSAGE --> er6
  er6 -.-> F_AUTRE_ETOILE
  F_AUTRE_ETOILE["F-AUTRE-ETOILE"]:::fait
  F_BALISE_FENETRE["F-BALISE-FENETRE"]:::fait
  F_CHANT_GRAVE["F-CHANT-GRAVE"]:::fait
  F_ERRANTE_PASSAGE["F-ERRANTE-PASSAGE"]:::fait
  F_FRIMAS_GIVRE["F-FRIMAS-GIVRE"]:::fait
  F_GRESIL_JOUR["F-GRESIL-JOUR"]:::fait
  F_PEIGNE["⇢ F-PEIGNE"]:::ext
  F_REPONSE["F-REPONSE"]:::fait
  K_ba2["K-ba2"]:::fait
  K_ba3["K-ba3"]:::fait
  K_ba4["K-ba4"]:::fait
  K_er2["K-er2"]:::fait
  K_er3["K-er3"]:::fait
  K_fr3["K-fr3"]:::fait
  K_fr4["K-fr4"]:::fait
  K_fr5["K-fr5"]:::fait
  K_fr7["K-fr7"]:::fait
  K_gs3["K-gs3"]:::fait
  K_gs4["K-gs4"]:::fait
  K_gs5["K-gs5"]:::fait
  V_CONFINS["V-CONFINS"]:::cle
  V_VOYAGE_FIL["⇢ V-VOYAGE-FIL"]:::cle
```

## Le Cœur

```mermaid
flowchart LR
  classDef lieu fill:#c9a66b,stroke:#8a6a3f,color:#1a1208
  classDef crit fill:#c9a66b,stroke:#d8a7ff,stroke-width:3px,color:#1a1208
  classDef fait fill:#1f3a4a,stroke:#9fe3e8,color:#e8f4ff
  classDef ext fill:#2a2f45,stroke:#9fe3e8,color:#e8f4ff,stroke-dasharray:4 3
  classDef cle fill:#f1ead8,stroke:#d8a7ff,color:#1a1208,stroke-width:3px
  om1["La Voile"]:::lieu
  om1 -.-> F_OMBRELLE_OMBRE
  om2["Le Quai d'ombre"]:::lieu
  F_OMBRELLE_OMBRE --> om2
  om2 -.-> K_om2
  om3["La Salle des sondes"]:::lieu
  K_om2 --> om3
  om3 -.-> K_om3
  om4["Le Rapport des sondes"]:::lieu
  K_om3 --> om4
  F_ETOILE_AGE --> om4
  om4 -.-> F_VEILLEUSE_ACCEL
  om5["Le Canal de matière"]:::lieu
  F_VEILLEUSE_ACCEL --> om5
  om5 -.-> K_om5
  om6["La Salle de contrôle"]:::lieu
  K_om5 --> om6
  om6 -.-> K_om6
  om7["Le Journal de l'Ombrelle"]:::lieu
  K_om6 --> om7
  F_VEILLEUSE_ACCEL --> om7
  om7 -.-> V_COEUR
  om8["Le Dortoir de l'équipe"]:::lieu
  K_om2 --> om8
  om8 -.-> K_om8
  om9["La Voile déchirée"]:::lieu
  F_OMBRELLE_OMBRE --> om9
  F_BOUCLE --> om9
  om9 -.-> K_om9
  om10["La Chapelle de la lumière"]:::lieu
  K_om8 --> om10
  om11["L'Atelier des voiles"]:::lieu
  K_om9 --> om11
  om11 -.-> K_om11
  om12["Le Sas solaire"]:::lieu
  K_om11 --> om12
  om13["La Mémoire de Trame"]:::lieu
  K_om6 --> om13
  V_DEBAT --> om13
  om14["La Mesure finale"]:::lieu
  V_COEUR --> om14
  ve1["La Couronne"]:::lieu
  F_OMBRELLE_OMBRE --> ve1
  ve1 -.-> K_ve1
  ve2["Les Protubérances"]:::lieu
  K_ve1 --> ve2
  ve3["La Tache sombre"]:::lieu
  K_ve1 --> ve3
  ve4["L'Orbite rasante"]:::lieu
  K_ve1 --> ve4
  ve5["Le Vent stellaire"]:::lieu
  ve6["Le Point d'équilibre"]:::lieu
  ve6 -.-> R_OMBRELLE_1
  ve7["L'Éclipse de Cendre"]:::lieu
  F_CENDRE_AVALEE --> ve7
  ve8["Le Dernier regard"]:::lieu
  V_COEUR --> ve8
  F_CENDRE_AVALEE["⇢ F-CENDRE-AVALEE"]:::ext
  F_ETOILE_AGE["⇢ F-ETOILE-AGE"]:::ext
  F_OMBRELLE_OMBRE["F-OMBRELLE-OMBRE"]:::fait
  F_VEILLEUSE_ACCEL["F-VEILLEUSE-ACCEL"]:::fait
  K_om11["K-om11"]:::fait
  K_om2["K-om2"]:::fait
  K_om3["K-om3"]:::fait
  K_om5["K-om5"]:::fait
  K_om6["K-om6"]:::fait
  K_om8["K-om8"]:::fait
  K_om9["K-om9"]:::fait
  K_ve1["K-ve1"]:::fait
  R_OMBRELLE_1["R-OMBRELLE-1"]:::fait
  V_COEUR["V-COEUR"]:::cle
  V_DEBAT["⇢ V-DEBAT"]:::cle
  F_BOUCLE["⇢ F-BOUCLE"]:::ext
```

## La Graine

```mermaid
flowchart LR
  classDef lieu fill:#c9a66b,stroke:#8a6a3f,color:#1a1208
  classDef crit fill:#c9a66b,stroke:#d8a7ff,stroke-width:3px,color:#1a1208
  classDef fait fill:#1f3a4a,stroke:#9fe3e8,color:#e8f4ff
  classDef ext fill:#2a2f45,stroke:#9fe3e8,color:#e8f4ff,stroke-dasharray:4 3
  classDef cle fill:#f1ead8,stroke:#d8a7ff,color:#1a1208,stroke-width:3px
  gr1["★ Le Seuil"]:::crit
  F_GRAINE_PERIASTRE --> gr1
  F_COCON --> gr1
  A_CRISTAL --> gr1
  A_SOUFFLE --> gr1
  A_REBOURS --> gr1
  V_VOYAGE_FIL --> gr1
  F_GRAINE_NATURE --> gr1
  gr1 -.-> V_CHANT
  gr2["★ Le Métier"]:::crit
  V_CHANT --> gr2
  V_EXODE --> gr2
  gr2 -.-> V_CHOIX
  gr3["La Chambre des témoins"]:::lieu
  V_CHANT --> gr3
  V_TEMOIN --> gr3
  gr4["Le Fil d'au-delà"]:::lieu
  V_CHANT --> gr4
  V_CONFINS --> gr4
  gr4 -.-> V_TRANSMETTRE
  gr5["Le Cocon intérieur"]:::lieu
  V_CHANT --> gr5
  gr6["Le Nœud des noms"]:::lieu
  V_CHANT --> gr6
  V_TEMOIN --> gr6
  A_CRISTAL["⇢ A-CRISTAL"]:::cle
  A_REBOURS["⇢ A-REBOURS"]:::cle
  A_SOUFFLE["⇢ A-SOUFFLE"]:::cle
  F_COCON["⇢ F-COCON"]:::ext
  F_GRAINE_NATURE["⇢ F-GRAINE-NATURE"]:::ext
  F_GRAINE_PERIASTRE["⇢ F-GRAINE-PERIASTRE"]:::ext
  V_CHANT["V-CHANT"]:::cle
  V_CHOIX["V-CHOIX"]:::cle
  V_CONFINS["⇢ V-CONFINS"]:::cle
  V_EXODE["⇢ V-EXODE"]:::cle
  V_TEMOIN["⇢ V-TEMOIN"]:::cle
  V_TRANSMETTRE["V-TRANSMETTRE"]:::cle
  V_VOYAGE_FIL["⇢ V-VOYAGE-FIL"]:::cle
```

