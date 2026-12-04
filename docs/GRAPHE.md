# Graphe de connaissances — NewShip · M0

> Généré depuis `content/universe.json` (ne pas éditer à la main).
> Flèche pleine : **requis pour accéder** au lieu. Flèche pointillée : **révélé** par le lieu ou le personnage.
> Légende : rumeur (pointillés) · fait · accord (violet) · révélation (ivoire, bord épais) · lieu (osier).

```mermaid
flowchart LR
  classDef lieu fill:#c9a66b,stroke:#8a6a3f,color:#1a1208
  classDef rumeur fill:#2a2f45,stroke:#9fe3e8,color:#e8f4ff,stroke-dasharray:4 3
  classDef fait fill:#1f3a4a,stroke:#9fe3e8,color:#e8f4ff
  classDef accord fill:#3a2a55,stroke:#d8a7ff,color:#f5e8ff
  classDef revelation fill:#f1ead8,stroke:#d8a7ff,color:#1a1208,stroke-width:3px
  V_CHOIX["V-CHOIX"]:::revelation
  V_CHANT["V-CHANT"]:::revelation
  V_TEMOIN["V-TEMOIN"]:::revelation
  V_EXODE["V-EXODE"]:::revelation
  A_REBOURS["A-REBOURS"]:::accord
  A_SOUFFLE["A-SOUFFLE"]:::accord
  A_CRISTAL["A-CRISTAL"]:::accord
  F_GRAINE_PERIASTRE["F-GRAINE-PERIASTRE"]:::fait
  F_LIENS["F-LIENS"]:::fait
  F_COCON["F-COCON"]:::fait
  F_OURLET_CHUTES["F-OURLET-CHUTES"]:::fait
  F_REFLUX_PONT["F-REFLUX-PONT"]:::fait
  F_NAVETTE_HORAIRE["F-NAVETTE-HORAIRE"]:::fait
  F_SOUFFLET_CYCLE["F-SOUFFLET-CYCLE"]:::fait
  F_DIAPASON_CHANT["F-DIAPASON-CHANT"]:::fait
  F_MAILLE_OMBRE["F-MAILLE-OMBRE"]:::fait
  F_ESCARBILLE_RYTHME["F-ESCARBILLE-RYTHME"]:::fait
  F_GRAINE_NATURE["F-GRAINE-NATURE"]:::fait
  F_REFLUX_SENS["F-REFLUX-SENS"]:::fait
  F_VIME_CALCUL["F-VIME-CALCUL"]:::fait
  F_LISIERE_FENETRE["F-LISIERE-FENETRE"]:::fait
  F_GRAV_FIL["F-GRAV-FIL"]:::fait
  F_NAVETTE_IVOIRE["F-NAVETTE-IVOIRE"]:::fait
  F_BOUCLE["F-BOUCLE"]:::fait
  F_PEIGNE["F-PEIGNE"]:::fait
  R_GRAINE["R-GRAINE"]:::rumeur
  R_ANNEAU["R-ANNEAU"]:::rumeur
  R_ACCORDS["R-ACCORDS"]:::rumeur
  R_VIME["R-VIME"]:::rumeur
  R_PUITS["R-PUITS"]:::rumeur
  subgraph osier["Osier"]
    os1["os1 · La Hune"]:::lieu
    os2["os2 · La Rampe d'envol"]:::lieu
    os3["os3 · Le Puits aux échos"]:::lieu
  end
  subgraph bobine["Bobine"]
    bo1["bo1 · L'Écheveau"]:::lieu
    bo2["bo2 · Le Nœud premier"]:::lieu
  end
  subgraph lisiere["Lisière"]
    li1["li1 · Camp de Vime"]:::lieu
    li2["li2 · La Cité givrée"]:::lieu
    li3["li3 · La Chambre des plis"]:::lieu
  end
  subgraph escarbille["Escarbille"]
    es1["es1 · La Bouche-catapulte"]:::lieu
    es2["es2 · L'Aiguille"]:::lieu
  end
  subgraph diapason["Diapason"]
    di1["di1 · Les Orgues de quartz"]:::lieu
    di2["di2 · La Faille du Chant"]:::lieu
    di3["di3 · Le Cœur résonant"]:::lieu
  end
  subgraph soufflet["Soufflet"]
    so1["so1 · La Corniche-abri"]:::lieu
    so2["so2 · Les Grands Soufflets"]:::lieu
    so3["so3 · Le Canyon des souffles"]:::lieu
  end
  subgraph navette["Navette"]
    na1["na1 · L'Atelier de la Navette"]:::lieu
  end
  subgraph reflux["Reflux"]
    re1["re1 · Le Champ de débris montants"]:::lieu
    re2["re2 · Le Pont à rebours"]:::lieu
    re3["re3 · L'Archive inversée"]:::lieu
  end
  subgraph ourlet["Ourlet"]
    ou1["ou1 · Les Dunes d'étoffe"]:::lieu
    ou2["ou2 · Le Puits de 12:00"]:::lieu
    ou3["ou3 · La Galerie des métiers"]:::lieu
  end
  subgraph maille["Maille"]
    ma1["ma1 · L'Observatoire de la Graine"]:::lieu
  end
  subgraph graine["La Graine"]
    gr1["gr1 · Le Seuil"]:::lieu
    gr2["gr2 · Le Métier"]:::lieu
  end
  os1 -.-> F_PEIGNE
  os1 -.-> R_GRAINE
  F_PEIGNE --> os3
  os3 -.-> F_NAVETTE_IVOIRE
  bo1 -.-> F_GRAV_FIL
  F_GRAV_FIL --> bo2
  bo2 -.-> V_EXODE
  li1 -.-> F_LISIERE_FENETRE
  li1 -.-> F_VIME_CALCUL
  F_LISIERE_FENETRE --> li2
  F_LISIERE_FENETRE --> li3
  li3 -.-> F_REFLUX_SENS
  li3 -.-> F_GRAINE_NATURE
  es1 -.-> F_ESCARBILLE_RYTHME
  F_ESCARBILLE_RYTHME --> es2
  es2 -.-> F_MAILLE_OMBRE
  di1 -.-> F_DIAPASON_CHANT
  F_DIAPASON_CHANT --> di2
  F_DIAPASON_CHANT --> di3
  di3 -.-> A_CRISTAL
  so1 -.-> F_SOUFFLET_CYCLE
  F_SOUFFLET_CYCLE --> so2
  so2 -.-> F_NAVETTE_HORAIRE
  F_SOUFFLET_CYCLE --> so3
  so3 -.-> A_SOUFFLE
  F_NAVETTE_HORAIRE --> na1
  na1 -.-> F_LIENS
  re1 -.-> F_REFLUX_PONT
  F_REFLUX_PONT --> re2
  F_REFLUX_PONT --> re3
  F_REFLUX_SENS --> re3
  re3 -.-> A_REBOURS
  re3 -.-> V_TEMOIN
  ou1 -.-> F_OURLET_CHUTES
  F_OURLET_CHUTES --> ou2
  F_OURLET_CHUTES --> ou3
  ou3 -.-> F_COCON
  F_MAILLE_OMBRE --> ma1
  ma1 -.-> F_GRAINE_PERIASTRE
  F_GRAINE_PERIASTRE --> gr1
  A_CRISTAL --> gr1
  A_SOUFFLE --> gr1
  A_REBOURS --> gr1
  gr1 -.-> V_CHANT
  V_CHANT --> gr2
  gr2 -.-> V_CHOIX
  pnj_clisse(("Doyenne Clisse")) -.-> F_PEIGNE
  pnj_clisse(("Doyenne Clisse")) -.-> R_ACCORDS
  pnj_liane(("Liane")) -.-> R_PUITS
  pnj_rotin(("Rotin")) -.-> R_VIME
  pnj_rotin(("Rotin")) -.-> R_ANNEAU
```

## Chemin critique vers la fin

1. **Pourquoi** (facultatif mais conseillé) : os1 → os3 (F-NAVETTE-IVOIRE) ; bo1 → bo2 (V-EXODE) ; li1 → li3 (F-GRAINE-NATURE) ; re3 (V-TEMOIN).
2. **Les trois accords** : di1 → di3 (A-CRISTAL) · so1 → so3 (A-SOUFFLE) · li1 → li3 (F-REFLUX-SENS) + re1 → re3 (A-REBOURS).
3. **Le quand** : es1 → es2 (F-MAILLE-OMBRE) → ma1 (F-GRAINE-PERIASTRE).
4. **La fin** : gr1 (V-CHANT) → gr2 (V-CHOIX).

Le chemin critique minimal passe par 15 lieux sur 26 (dont la Faille du Chant et le Pont à rebours, traversés physiquement). Les autres donnent le sens, des raccourcis (Navette) ou de la profondeur (Ourlet, Cocon).
