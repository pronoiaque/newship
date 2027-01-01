/**
 * VALEURS — miroir exécutable de `docs/VALEURS.md` (source de vérité des constantes).
 * Toute modification ici se reporte dans VALEURS.md (un test vérifie la synchronisation).
 * Unités : mètres, secondes (temps de jeu), m/s².
 */

// [physics]
export const PHYSIQUE = {
  /** Fréquence du pas fixe (Hz, temps de jeu). */
  hz: 60,
  /** Pas maximum par frame avant de lâcher le retard. */
  pasMaxParFrame: 12,
} as const;

// [game_speed] — EVO-04 Q-MOT-03 : ×1 par défaut, les autres sont des options d'accessibilité.
export const GAME_SPEED_PRESETS = [
  { nom: 'Contemplatif', valeur: 0.25 },
  { nom: 'Exploration', valeur: 0.5 },
  { nom: 'Normal', valeur: 1 },
  { nom: 'Rapide', valeur: 2 },
] as const;
export const GAME_SPEED_DEFAUT = 2; // index : « Normal » ×1

// [bodies]
/** Paramètre gravitationnel de la Veilleuse (loi 1/r²). */
export const MU_ETOILE = 2.1e7;

/** Rayon (m) par catégorie de taille de universe.json. */
export const RAYON_PAR_TAILLE = {
  geante: 2000,
  grande: 600,
  moyenne: 400,
  petite: 120,
  minuscule: 45,
} as const;

/** Gravité de surface visée (m/s²) par taille ; mu = g·R en 1/r, mu = g·R² en 1/r². */
export const G_SURFACE_PAR_TAILLE = {
  geante: 5.25,
  grande: 12,
  moyenne: 9,
  petite: 4,
  minuscule: 1.5,
} as const;

/** Rayons particuliers (prioritaires sur la taille). */
export const RAYON_SPECIFIQUE: Record<string, number> = {
  cendre: 180,
  graine: 60,
  bille: 130,
};

/** Gravité de surface particulière (m/s²). */
export const G_SPECIFIQUE: Record<string, number> = {
  graine: 6,
  bille: 2.5,
};

// [rails] — EVO-04 §3.4 et §5 : corps sur rails analytiques, réglés sur les rendez-vous du lore.
export type Rail =
  | { type: 'centre' }
  /** Orbite circulaire autour du parent (période déduite de la loi du parent). */
  | { type: 'cercle'; a: number; phase_deg: number; incl_deg?: number }
  /** Lune : rayon en multiples du rayon du parent (6 à 9 R, période 4 à 7 min). */
  /** `axe_deg` : azimut vers lequel penche l'axe d'une orbite inclinée (90° sinon). */
  | { type: 'lune'; aR: number; phase_deg: number; incl_deg?: number; axe_deg?: number }
  /** Ellipse képlérienne autour de l'étoile, périastre daté par le lore. */
  | { type: 'kepler'; e: number; omega_deg: number; incl_deg: number; altitudePeriastre?: number }
  | { type: 'fixe'; r: number; angle_deg: number; y?: number }
  | { type: 'cercle_cine'; r: number; periode_s: number; phase_deg: number; incl_deg?: number }
  /** Corps scénarisés (Navette, Maille, Grésil, Cendre, Bulle, Balise, Rouet). */
  | { type: 'navette'; marge: number }
  | { type: 'maille'; aR: number }
  | { type: 'gresil'; aR: number; ecart_deg: number; rampe_s: number }
  | { type: 'cendre'; a0: number; phase_deg: number }
  | { type: 'bulle'; altitudeR: number; amplitudeR: number; periode_s: number }
  | { type: 'balise'; r: number; y: number }
  | { type: 'coorbital'; de: string; ecart: number };

export const RAILS: Record<string, Rail> = {
  veilleuse: { type: 'centre' },
  cendre: { type: 'cendre', a0: 4000, phase_deg: 20 },
  lisiere: { type: 'cercle', a: 7000, phase_deg: 140 },
  escarbille: { type: 'lune', aR: 7, phase_deg: 0, incl_deg: 8 },
  osier: { type: 'cercle', a: 11000, phase_deg: 250 },
  bobine: { type: 'lune', aR: 6.5, phase_deg: 30 },
  pelote: { type: 'lune', aR: 8.5, phase_deg: 200, incl_deg: -6 },
  fanal: { type: 'cercle_cine', r: 900, periode_s: 120, phase_deg: 90, incl_deg: 20 },
  diapason: { type: 'cercle', a: 14500, phase_deg: 10 },
  harmonique: { type: 'lune', aR: 7, phase_deg: 120 },
  navette: { type: 'navette', marge: 1500 },
  soufflet: { type: 'cercle', a: 18500, phase_deg: 75 },
  bulle: { type: 'bulle', altitudeR: 1.3, amplitudeR: 0.12, periode_s: 400 },
  fuseau: { type: 'cercle', a: 22000, phase_deg: 300 },
  devidoir: { type: 'cercle', a: 23300, phase_deg: 160, incl_deg: 2 },
  quenouille: { type: 'cercle', a: 23600, phase_deg: 50, incl_deg: -2 },
  rouet: { type: 'coorbital', de: 'devidoir', ecart: 1500 },
  reflux: { type: 'cercle', a: 28000, phase_deg: 120 },
  remous: { type: 'lune', aR: 6, phase_deg: 0 },
  ourlet: { type: 'cercle', a: 32500, phase_deg: 330 },
  maille: { type: 'maille', aR: 7.2 },
  // Dans le plan de l'anneau d'Ourlet, qu'elle entraîne (`OURLET.anneau`).
  ganse: { type: 'lune', aR: 9, phase_deg: 300, incl_deg: 16, axe_deg: 26.1 },
  frimas: { type: 'cercle', a: 38000, phase_deg: 190 },
  gresil: { type: 'gresil', aR: 8, ecart_deg: 60, rampe_s: 25 },
  balise: { type: 'balise', r: 42000, y: 1500 },
  errante: { type: 'kepler', e: 0.86, omega_deg: 40, incl_deg: 10, altitudePeriastre: 1000 },
  ombrelle: { type: 'fixe', r: 3200, angle_deg: 120, y: 3200 },
  carene: { type: 'fixe', r: 45000, angle_deg: 300, y: -2000 },
  derive: { type: 'fixe', r: 1500, angle_deg: 0, y: 200 },
  graine: { type: 'kepler', e: 0.6, omega_deg: 250, incl_deg: 6 },
  // Apprentissage seulement (absente d'universe.json) : presque immobile au-dessus du Hamac.
  bille: { type: 'cercle_cine', r: 1700, periode_s: 40000, phase_deg: 0, incl_deg: 0 },
};

/**
 * Orientation fixe (° autour de +Y) des corps sans rotation propre : Osier est tourné pour que
 * le réveil au Hamac (lon −98,1°) se fasse au matin, l'étoile à ~35° au-dessus de l'horizon ; Grésil,
 * pour que l'étoile, de 10:00 à 12:00, passe au ras de l'horizon des Fresques (gs2).
 */
export const ORIENTATION_DEG: Record<string, number> = {
  osier: -133,
  gresil: 60,
};

/** Rotation propre (s par tour, autour de l'axe +Y local). Lisière est réglée sur l'étoile. */
export const ROTATION_PROPRE_S: Record<string, number> = {
  pelote: 120,
  fuseau: 30,
  rouet: 60,
};

/** [lisiere] — EVO-07 : givre, fonte à l'aube, cuvette de la Cité givrée. */
export const LISIERE = {
  /** Le manteau fond en ce temps après le premier rayon (s). */
  fonte_s: 200,
  /** Il se reforme en ce temps après le dernier (s). */
  gel_s: 600,
  /** Le verre rougeoie encore après le coucher (s). */
  braise_s: 180,
  /** Épaisseur sur les crêtes et dans les creux (m). */
  givreMin_m: 0.8,
  givreMax_m: 8,
  /** Rayon à nu autour des lieux tisserands (m) ; le manteau est entier au triple. */
  nu_m: 13,
  /** Hors de la bande, l'air s'use plus vite. */
  usureAir: 2,
  /** Vitesse de marche sur le verre brûlant du jour. */
  semelles: 0.8,
  /** Cuvette de la Cité givrée (li2). */
  cite: { lat: 13.8, lon: -119.5, fond_m: 28, bord_m: 95, profondeur_m: 26, glace_m: 24 },
} as const;

/** [cendre] — EVO-15 : la nuit qui accélère, les feuillets qu'elle perd, le plein soleil mortel. */
export const CENDRE = {
  /** Épaisseur d'un feuillet, part de la montée entre deux, bord retroussé (m). */
  feuillet_m: 1.8,
  marche: 0.34,
  levre_m: 0.18,
  /** Champ du relief : sûr jusqu'à une pente de 2 (63°) ; au ras du sol, il suit la pente. */
  facteur: 0.45,
  /** Les deux couches qui partent : celle du dessus, celle du dessous (m). */
  haut_m: 2.3,
  bas_m: 2,
  /** Longitude (°, sans retour) où commence l'aube qui arrache chacune : premier tour, puis troisième. */
  coutureHaut_deg: -40,
  coutureBas_deg: 620,
  /** Amincissement de part et d'autre de ce méridien, et largeur de l'effritement après l'aube (°). */
  couture_deg: 14,
  chute_deg: 10,
  /** Fondu autour des lieux protégés (m) et rayon protégé autour d'un lieu (m). */
  fondu_m: 18,
  nu_m: 9,
  /**
   * Plein soleil : temps mortel, apaisement complet à l'ombre (s). Sous `seuil`, la part visible du
   * disque ne fait rien ; dès la moitié du disque (large de 60° au moins), c'est le plein soleil.
   */
  mortel_s: 6,
  apaisement_s: 10,
  seuil: 0.15,
  plein: 0.5,
  /** Creux et sommets extrêmes du relief (m) : bornes des rayons lancés vers la Veilleuse. */
  creuxMax_m: 12,
  sommetMax_m: 20,
  /** Tranchée d'ombre : profondeur, demi-longueur de la voûte, demi-largeur (m), pente des rampes. */
  tranchee: { profond_m: 14, voute_m: 33, large_m: 2.6, pente: 0.42 },
  /** Puits de lumière : place, rayon, profondeur de la salle (m), hauteur du Thermomètre (m). */
  puits: { lat: 0, lon: 132, rayon_m: 3, profond_m: 34, thermometre_m: 20 },
} as const;

/** [ombrelle] — EVO-15 : le pétale noir devant le feu et son cône d'ombre qui rétrécit. */
export const OMBRELLE = {
  /** Rayon de la voile (m, diamètre 240 m) et flèche au centre vers l'étoile (m). */
  voileRayon_m: 120,
  voileFleche_m: 8,
  /** Nombre de nervures rayonnantes et épaisseur de la toile (m). */
  nervures: 16,
  toileEpais_m: 1.2,
  /** Déchirure (om9) : distance à l'axe (m) et rayon (m, soit 9 m de large). */
  dechirureDist_m: 112,
  dechirureRayon_m: 4.5,
  /** Pont principal de la nacelle (m derrière la voile), étages haut et bas (m). */
  nacelle_m: 156,
  etageHaut_m: 148,
  etageBas_m: 164,
  /** Portée des bras (m), position du Quai d'ombre (om2), rayon des ateliers et de om14 (m). */
  bras_m: 55,
  quai_m: 44,
  quaiRayon_m: 10,
  ateliersMin_m: 22,
  ateliersMax_m: 34,
  salleRayon_m: 8,
  /** Pesanteur douce sur la nacelle (m/s², vers +Z ; compense aussi l'attraction solaire). */
  graviteNacelle_ms2: 4.5,
  /** Seuil de fraction du disque visible sans effet, plein échauffement, durées (s). */
  seuilSoleil: 0.004,
  pleinSoleil: 0.08,
  mortel_s: 6,
  apaisement_s: 10,
  /** Rayon du mât central (m). */
  matRayon_m: 2.6,
} as const;

/** [ourlet] — EVO-11 : l'anneau suspendu, ses trois chutes, l'étoffe plissée et ses puits. */
export const OURLET = {
  anneau: {
    /** Rayons du ruban et de l'axe des lests (m) ; à 875 m, la chute dure 15 s. */
    dedans_m: 600,
    dehors_m: 1172,
    lest_m: 875,
    /** L'axe penche de tant, vers cet azimut (°) : le même plan que l'orbite de Ganse. */
    inclinaison_deg: 16,
    axe_deg: 26.1,
    /** Douze pans ; milieu de l'un d'eux, compté depuis Ganse (°). */
    pan_deg: 30,
    calage_deg: 20,
    /** Un pan lâché s'effiloche en ce temps : le jour passe peu à peu (s). */
    dechire_s: 8,
    /** Part du jour que sa toile laisse filtrer : à son ombre, les plis se devinent encore. */
    filtre: 0.12,
  },
  /** Rayon du lest (m), et enfoncement de son centre sous le fond du puits. */
  lest: { rayon_m: 20, enfoui_m: 13 },
  /** Les rubans se couchent après le lest : le dernier brin, tant de secondes plus tard. */
  rubans_s: 9,
  plis: {
    /** Grand train de plis, petit train en travers : hauteur et écart de deux creux (m). */
    grand_m: 11,
    grandPas_m: 56,
    petit_m: 2.2,
    petitPas_m: 27,
    /** Arrondi du fond des creux : 0, un pli coupant. */
    pince: 0.16,
    /** Champ du relief : sûr jusqu'à cette pente, onde comprise. */
    facteur: 0.6,
  },
  onde: { vitesse_ms: 25, duree_s: 50, hauteur_m: 5, large_m: 18, depart_m: 34 },
  puits: {
    /** Le trou, sa profondeur, et le replat autour de sa bouche, raccordé en tant de mètres. */
    rayon_m: 22.5,
    profond_m: 60,
    plat_m: 31,
    fondu_m: 34,
    /** Le bouchon d'étoffe, trou et départ de la rampe compris (m). */
    bouchon_m: 30,
    /** La rampe, taillée dans la paroi : rayon de son axe, demi-largeur, hauteur libre (m), tour (°). */
    rampe_m: 25,
    rampeLarge_m: 2.7,
    rampeHaute_m: 4.6,
    rampeTour_deg: 320,
  },
  /** Galerie de ou2 à ou3 : rayon de la voûte, écart des méandres (m) ; puis la nef des métiers. */
  galerie: { rayon_m: 5.6, meandre_m: 13 },
  nef: { rayon_m: 16, demi_m: 52, metiers: 12, metierHaut_m: 15 },
} as const;

/** [maille] — EVO-11 : la coque, son sas à l'ombre, la passerelle et le noyau. */
export const MAILLE = {
  /** Rayon moyen de la coque et son épaisseur ; noyau ; palier sous le sas (m du centre). */
  coque_m: 108,
  coqueEpais_m: 14,
  noyau_m: 40,
  palier_m: 97,
  sas: {
    rayon_m: 12,
    altitude_m: 108,
    lames: 12,
    lame_m: 13,
    epais_m: 1,
    /** Temps d'ouverture ou de fermeture (s) ; soleil continu avant de refermer (s). */
    course_s: 3,
    delai_s: 5,
    /** Part du soleil sous laquelle on est à l'ombre. */
    seuil: 0.5,
  },
  passerelle: { rayon_m: 14, large_m: 2.4, pente: 0.44 },
} as const;

// [escarbille] — EVO-07 : jets de gaz réguliers et Aiguille amarrée.
export const ESCARBILLE = {
  rayonBouche_m: 3.4,
  /** Hauteur de la colonne de gaz qui pousse (m). */
  colonne_m: 30,
  /** Vitesse donnée au scaphandre (m/s) et accélération (m/s²). */
  jet_ms: 20,
  poussee_ms2: 70,
  /** Les bouches rougeoient avant de souffler (s). */
  annonce_s: 15,
  /** Plateau de l'Aiguille : hauteur, écart à l'axe du jet, rayon (m). */
  aiguille_m: 76,
  aiguilleEcart_m: 9,
  plateau_m: 5,
} as const;

// [etoile] — R★(t) : gonfle lentement, +8 % à 17:00, +40 % à 20:00, flash à 22:00.
export const ETOILE = {
  gonflement17h: 0.08,
  gonflement20h: 0.4,
  gonflementFinal: 0.6,
  t17h: 1020,
  t20h: 1200,
} as const;

// [soi] — EVO-04 §3.2 : gravité 1/r limitée à une zone d'influence.
export const SOI = {
  pleinR: 10,
  finR: 15,
  /** Zone d'influence des structures sans gravité (stations, épaves), en rayons. */
  structuresR: 8,
  /** En deçà (rayons d'un astre), on lui appartient quoi qu'il passe à côté. */
  solR: 1.1,
} as const;

// [champs] — champs locaux datés par l'horloge.
export const CHAMPS = {
  harmoniqueChant: 2,
  harmoniqueRepos: 0.5,
  fanalRayonApesanteur: 120,
  bobineRayonFil: 6,
  osierBrise: 2.5,
} as const;

// [vaisseau]
export const VAISSEAU = {
  pousseePrincipale: 14,
  pousseeLaterale: 7,
  pousseeBoost: 2,
  vitesseRotation: 1.4,
  amortissementRotation: 3,
  carburant_s: 600,
  rayonCoque: 3,
  hauteurPatins: 2.2,
  vitessePoseMax: 3.5,
  penteMax_deg: 20,
  vitesseImpactDegats: 12,
  vitesseImpactMort: 35,
  altitudeRecapture: 6,
  vitesseMaxAssistance: 18,
  vitesseMinAssistance: 2,
  /** Distance au siège (m) pour prendre les commandes. */
  rayonSiege: 1.5,
  /** Durée d'ouverture de la porte et de la passerelle (s). */
  ouverture_s: 1.6,
} as const;

// [pilotage] — verrouillage de cible et pilote d'appoint, au-dessus de la propulsion (docs/PILOTAGE.md).
export const PILOTAGE = {
  /** Interrupteur général : à false, la Nasse se pilote exactement comme avant. */
  actif: true,
  verrou: {
    /** Demi-angle du cône de visée, en plus du disque apparent de l'astre (rad). */
    cone_rad: 0.175,
    /** Primes de la note : cible déjà proposée, grosse à l'écran, proche. */
    prime: 0.15,
    primeTaille: 0.15,
    primeProche: 0.1,
    /** Relevé de la cible et des astres qui la cachent (s). */
    periode_s: 0.1,
  },
  /** Point d'arrêt : au-delà du relief d'un astre, d'une structure (m) ; de l'étoile (rayons). */
  arret: { astre_m: 90, structure_m: 60, etoileR: 2.2, tournantMax_ms2: 4 },
  /** Part de la poussée principale prévue pour le freinage (le reste est la marge). */
  marge: 0.5,
  /** Gain de l'enveloppe près du but et gain de la boucle de vitesse (1/s). */
  gainArret: 0.35,
  gainVitesse: 1.2,
  vitesseMax_ms: 220,
  recul_ms: 12,
  /** Durée minimale d'une phase de croisière (s) : l'affichage ne clignote pas. */
  phaseMin_s: 1.5,
  /** On sort d'ALIGN sous le premier angle, on y revient au-delà du second (rad). */
  alignement: { sortie_rad: 0.14, retour_rad: 0.5 },
  /** Dérive (m/s) qui fait caler la vitesse avant d'avancer, et celle qui l'autorise. */
  derive: { entree_ms: 18, sortie_ms: 5 },
  /** Arrivé : écart au point d'arrêt (m) et vitesse (m/s) ; il repart au-delà de `sortie_m`. */
  tenue: { entree_m: 4, entree_ms: 0.8, sortie_m: 15 },
  /** Freinage requis, en parts de la poussée principale : pleine poussée, puis retour au calme. */
  urgence: { entree: 0.85, sortie: 0.5 },
  /** Dégagement du sol : jusqu'à cette altitude (m), à cette vitesse (m/s). */
  degagement: { altitude_m: 70, vitesse_ms: 14 },
  /** Écart de commande qui rend la main au pilote (part de la course). */
  reprise: { poussee: 0.15, rotation: 0.35 },
  evitement: {
    actif: true,
    /** Garde autour d'un astre : rayon × margeR + marge_m ; on sort à hysteresis × garde. */
    margeR: 1.15,
    /** L'étoile est tenue plus grosse qu'elle n'est (elle gonfle, et rien ne presse d'y toucher). */
    etoileR: 1.08,
    marge_m: 60,
    hysteresis: 1.08,
    /** Le contournement vise un cercle un peu plus large que la garde. */
    large: 1.05,
    freinage_ms2: 5,
    prevision_s: 60,
    /** Au-delà, un astre aura bougé avant qu'on y soit : on ne s'en occupe pas encore (m). */
    portee_m: 6000,
    periode_s: 0.2,
    /** Un contournement commencé dure au moins ce temps (s). */
    dureeMin_s: 4,
  },
  /** Barrière : freinage gardé en réserve vers tout astre (m/s²) et hauteur au-dessus du relief (m). */
  barriere: { freinage_ms2: 4, marge_m: 15 },
  /** Estimation de ce que le modèle ignore : borne (m/s²) et constante de temps (s). */
  perturbation: { borne_ms2: 8, constante_s: 0.8 },
  /** Accélération de cible suivie au plus (m/s²) : au-delà, c'est un saut de rail. */
  accelerationCibleMax_ms2: 12,
  adaptateur: {
    /** Cap : gain (1/s) et avance de phase contre le retard de la propulsion. */
    gainCap: 1.6,
    avanceCap: 0.8,
    /** Poids en travers (m/s²) à partir duquel la Nasse se redresse, et où elle le fait à plein. */
    roulisDebut_ms2: 1,
    roulisPlein_ms2: 3,
    /** Zone morte à deux seuils et temps de montée d'une voie (s). */
    seuilHaut: 0.02,
    seuilBas: 0.008,
    montee_s: 0.25,
  },
} as const;

// [nasse] — vue de poursuite, mode intérieur, périscope, maquette, modèle allégé (lot « nasse »).
export const NASSE_VUE = {
  /** Durée de la bascule cockpit ↔ poursuite (s) : la caméra sort par la verrière. */
  bascule_s: 1.4,
  /** Place de la caméra derrière la Nasse (m) et inclinaison vers le bas (rad). */
  recul_m: 15,
  hauteur_m: 4.4,
  plongee_rad: 0.12,
  /** Ressort amorti : retard d'orientation (s), pulsation (1/s) et gain du recul sous poussée. */
  retard_s: 0.22,
  pulsation: 4,
  gain_recul: 1.4,
  /** Distance gardée au relief (m) ; vitesse de redescente après un obstacle (m/s). */
  marge_sol_m: 1.2,
  redescente_ms: 5,
  /** Raccord de l'œil quand on s'assied ou qu'on se lève (s). */
  raccord_s: 0.7,
  /** Vue quasi plein écran (devant la verrière) : hauteur, avancée (m) et durée de transition (s). */
  verriere_y_m: 0.28,
  verriere_z_m: 3.25,
  verriere_s: 0.55,
} as const;

export const BORD = {
  /** Hystérésis du mode intérieur : on entre à cette profondeur sous la coque, on sort au-delà (m). */
  entree_m: 0.3,
  sortie_m: 0.15,
  /** Pesanteur de bord (m/s²), vers le plancher ; pas de marche et de course en cabine (m/s). */
  pesanteur: 9,
  marche: 2.6,
  course: 4,
  saut: 2.2,
  /** Rotation propre au-delà de laquelle on ne lâche pas les manches (rad/s). */
  rotation_max: 0.15,
  /** Fondu des sons et de la lumière entre dehors et dedans (s). */
  fondu_s: 0.8,
  /** Intensité de la lanterne vue de la cabine (4,5 vue du dehors). */
  lanterne: 6,
  /** Coupure (Hz) et volume des bruits du dehors, coque refermée sur soi. */
  coupure_hz: 420,
  dehors_volume: 0.4,
} as const;

export const PERISCOPE = {
  taille_px: 256,
  cadence_hz: 15,
  /** Il sort du pupitre sous cette altitude (m), et rentre au-delà de la seconde. */
  altitude_m: 150,
  altitude_repli_m: 180,
  deploiement_s: 0.9,
  champ_deg: 62,
  portee_m: 700,
} as const;

export const MAQUETTE = {
  cadence_hz: 10,
  /** Rayon du cerceau (m) et exposant qui resserre les orbites lointaines. */
  rayon_m: 0.22,
  exposant: 0.62,
  portee_m: 47000,
} as const;

/** Au-delà, la Nasse passe à son modèle allégé (m) ; elle reprend le modèle complet en deçà. */
export const NASSE_LOIN = { distance_m: 46, retour_m: 42, detail: 0.32 } as const;

// [joueur] — EVO-05 §6.3, valeurs de départ du banc.
// Le joueur est un Vannier (LORE §3.1, EVO-06 Q-ART-05) : 1,2 m, œil à 1,05 m.
export const JOUEUR = {
  rayonCapsule: 0.3,
  hauteur: 1.2,
  marche: 5,
  course: 8.5,
  froude: 0.7,
  saut: 4.5,
  controleAir: 0.2,
  penteMarche_deg: 35,
  penteGlisse_deg: 50,
  marcheAuto: 0.35,
  collage: 0.3,
  jetpack: 7,
  jetpack_s: 12,
  o2_s: 360,
  atterrissageDegats: 12,
  atterrissageMort: 20,
  rotationVerticale_degs: 90,
} as const;

// [atmospheres] — hauteur d'échelle (m), épaisseur (R), traînée au sol (1/s), respirable.
export interface Atmosphere {
  epaisseurR: number;
  echelle: number;
  trainee: number;
  respirable: boolean;
  couleur: string;
  givrante?: boolean;
}
export const ATMOSPHERES: Record<string, Atmosphere> = {
  osier: { epaisseurR: 0.35, echelle: 50, trainee: 0.35, respirable: true, couleur: '#9fc7e8' },
  lisiere: { epaisseurR: 0.25, echelle: 40, trainee: 0.25, respirable: false, couleur: '#e8a27a' },
  diapason: { epaisseurR: 0.3, echelle: 45, trainee: 0.3, respirable: false, couleur: '#cdeefa' },
  soufflet: { epaisseurR: 0.5, echelle: 90, trainee: 0.4, respirable: false, couleur: '#e7b57a' },
  reflux: { epaisseurR: 0.25, echelle: 40, trainee: 0.25, respirable: false, couleur: '#b8bcc8' },
  ourlet: { epaisseurR: 0.2, echelle: 35, trainee: 0.2, respirable: false, couleur: '#f2ead8' },
  frimas: {
    epaisseurR: 0.45,
    echelle: 80,
    trainee: 0.5,
    respirable: false,
    couleur: '#35618f',
    givrante: true,
  },
};

// [brume] — l'air voile le lointain, de la couleur du ciel à l'horizon.
export const BRUME = {
  /** Distance où 63 % du relief est voilé, en rayons de l'astre. */
  portee_R: 0.6,
  /** Au-delà (en rayons), ce n'est plus l'air du monde : lunes et planètes restent nettes. */
  fin_R: 3,
  /** Épaisseur propre à chaque air (1 : comme Osier). */
  air: { osier: 1, lisiere: 1.1, diapason: 0.8, soufflet: 1.6, reflux: 1.35, ourlet: 0.85, frimas: 1.45 } as Record<string, number>, // prettier-ignore
  /** Part gardée la nuit. */
  nuit: 0.35,
} as const;

// [relief] — EVO-05 : formes procédurales.
export const RELIEF = {
  /** Tuiles demandées aux Web Workers et pas encore revenues, au plus (EVO-06 S1). */
  tuilesEnVolMax: 16,
  /** Segments par côté de tuile (sommets = segments + 1). */
  segmentsTuile: 24,
  /** Erreur géométrique projetée tolérée (px) avant de subdiviser. */
  tolerancePxPC: 2,
  tolerancePxMobile: 4,
  /** Espacement minimal entre sommets au sol (m). */
  resolutionPC: 0.5,
  resolutionMobile: 1,
  /** Budget de génération de tuiles par frame (ms). */
  budgetMs: 5,
  /** Plafond de tuiles visibles. */
  tuilesMaxPC: 400,
  tuilesMaxMobile: 200,
  /** Horizon (rad) vu d'un creux, caméra sous le rayon nominal : les collines voisines. */
  horizonCreux_rad: 0.4,
  /** Cellules par côté du maillage volumique (surface nets). */
  cellulesVolume: 56,
} as const;

// [blocs] — volumes dessinés par blocs (`forme.blocs`)
export const BLOCS = {
  /** Côté d'une cellule à l'écran (px) avant de couper le bloc en huit. */
  tolerancePxPC: 9,
  tolerancePxMobile: 18,
  /** Blocs demandés aux Web Workers et pas encore revenus, au plus. */
  enVolMax: 4,
  /** Un bloc fin qui ne sert plus est rendu après ce nombre d'images. */
  oubli_images: 600,
} as const;

// [carene] — épave roulante de l'Exode (EVO-13), mètres dans le repère de la coque : z vers la proue
export const CARENE = {
  /** Demi-axes de la coque : large sur x, haute sur y, longue sur z. */
  demi_m: { x: 168, y: 96, z: 420 },
  /** Pesanteur des salles : son bas ne tourne pas avec la coque (m/s²). */
  gravite_ms2: 4,
  /** Hors des salles, une faible attirance vers l'épine : on n'y tombe jamais fort. */
  attirance_ms2: 0.4,
  /** Elle porte jusque-là au-delà de la coque, puis s'éteint sur la même distance (m). */
  portee_m: 60,
  /** Quai d'arrimage, au bout de l'axe : la Nasse y tient d'elle-même. */
  quai_ms2: 1.5,
  quaiPortee_m: 45,
  quaiRayon_m: 24,
  /** Poupe de l'épine, longueur et nombre des sections. */
  poupe_m: -384,
  section_m: 120,
  sections: 6,
  /** Coursive carrée, au milieu : demi-largeur. */
  coursive_m: 4,
  /** Salles : fond, demi-largeur, longueur, pas. */
  fond_m: 15,
  salle_m: 21.6,
  pasSalles_m: 24,
  /** Puits : rayon du fût, écart des chicanes. */
  puits_m: 4.5,
  chicane_m: 12,
  /** Outres d'air et de lumière : écart le long de la coursive, portée de l'air. */
  outres_m: 24,
  air_m: 8,
  /** Membrures : écart. */
  membrures_m: 20,
  /** Rangs de bordés autour de la coque. */
  bordes: 96,
} as const;

// [derive] — la Dérive, une explosion arrêtée (EVO-13), mètres : la place y donne l'instant
export const DERIVE = {
  /** Mur de lumière : rayon moyen du disque. */
  murRayon_m: 100,
  /** Part gardée du relief ; bande plate le long du chemin, puis raccord. */
  relief: 0.35,
  plat_m: 17,
  raccord_m: 14,
  /** Vasque de la Graine : rayon et fond. */
  vasque_m: 12.5,
  vasqueFond_m: 3,
  /** Maisons : nombre, rayon, écart au chemin ; leurs lanternes brûlent en deçà de cette abscisse. */
  maisons: 14,
  maison_m: 4,
  ecart_m: 10,
  lanternes_m: 0,
  /** Éclats à grimper : nombre, hauteur d'un pas (un saut en franchit 2,5). */
  marches: 9,
  marche_m: 1.5,
  metier_m: 12,
  /** Touffes d'herbe tressée. */
  herbes: 1900,
} as const;

// [facettes] — relief taillé de Diapason et d'Harmonique (EVO-08), en parts du rayon
export const FACETTES = {
  echelles: [
    { maille: 0.3, hauteur: 0.062, pente: [0.34, 0.56], part: 0.62 },
    { maille: 0.15, hauteur: 0.025, pente: [0.42, 0.75], part: 0.55 },
    { maille: 0.07, hauteur: 0.008, pente: [0.45, 0.9], part: 0.4 },
  ],
  /** Le sol moyen est ramené au rayon nominal (part de l'amplitude). */
  creux: 0.3,
  /** Champ de distance : sûr partout, puis exact au ras du sol (m). */
  facteur: 0.45,
  ras_m: 3,
} as const;

// [diapason] — le Chant, la croûte et la cavité (EVO-08)
export const DIAPASON = {
  /** Figures : trois en boucle, puis la note descend. `seuil` ouvre 35 % de la surface. */
  figures: [
    { k: 12, seuil: 0.29802, note: 1.5 },
    { k: 14, seuil: 0.23649, note: 1.6818 },
    { k: 20, seuil: 0.33314, note: 2.2449 },
    { k: 8, seuil: 0.44356, note: 1.1225 },
    { k: 6, seuil: 0.19376, note: 1 },
  ],
  /** Le cristal chauffe : figure 4, puis figure 5 (s dans la boucle). */
  basDepuis_s: 1080,
  graveDepuis_s: 1260,
  /** La poussière glisse vers la figure suivante (s). */
  glisse_s: 20,
  /** Le sol frissonne avant le Chant (s). */
  frisson_s: 8,
  /** Le cristal met un instant à s'assouplir (s). */
  assouplit_s: 0.3,
  /** Face interne : profondeur moyenne de la croûte et bosses (m). */
  croute_m: 14,
  bosses_m: 9,
  /** Traversée : durée visée (s) et vitesses extrêmes (m/s). */
  traversee_s: 5,
  traverseeMin_ms: 2.5,
  traverseeMax_ms: 12,
  /** Plus profond que cela dans la croûte quand elle durcit, on est pris (m). */
  prise_m: 0.3,
  /** Pesanteur au sol de la cavité (m/s²). */
  graviteInterne: 4,
  /** Cœur : rayon, pesanteur, portée (m, m/s², m). */
  coeur_m: 20,
  graviteCoeur: 3,
  porteeCoeur_m: 14,
  /** Racines de lumière : rayon, distance où elles tiennent le marcheur, portée (m). */
  racine_m: 1,
  racineTenue_m: 3,
  racinePortee_m: 9,
  /** Soulèvement des ventres pendant le Chant (m) : au-delà, les objets posés flotteraient. */
  souleve_m: 0.3,
  /** Ouvrages de la surface. */
  /** Champ d'arcs-en-ciel (di4) et Cénotaphe (di14). */
  lieux: { prismes: 70, repos: 0.55, cadres: 7, cenotaphe_m: 7 },
  ouvrages: {
    /** Orgues : rangs (rayon m, tubes), ouverture (rad), hauteurs (m). */
    orguesRangs: [
      [17, 14],
      [23, 20],
      [29, 26],
    ],
    orguesArc_rad: 3.9,
    orguesHaut_m: [8, 45],
    /** Salle des diapasons : fourches, rayon du cercle (m), hauteurs (m). */
    fourches: 12,
    salle_m: 31,
    fourchesHaut_m: [30, 60],
    /** Pont : rang de sa figure, clignotement avant de disparaître (s). */
    pontFigure: 1,
    pontAlerte_s: 3,
  },
  /** Gouffre du Pont : largeur, demi-longueur, profondeur, largeur des parois et des raccords (m). */
  gouffre: {
    large_m: 48,
    long_m: 85,
    profond_m: 28,
    paroi_m: 14,
    fondu_m: 24,
    renflement_m: 28,
    /** Les rives dépassent le ventre d'autant (m). */
    marge_m: 4,
    facteur: 0.3,
  },
  /** Brèche du pôle : largeur, demi-longueur, arrondi des lèvres, quartz qui ne fond pas, sol plat (m). */
  breche: {
    large_m: 3,
    long_m: 10,
    levre_m: 4,
    margelle_m: 12,
    plat_m: 16,
    fondu_m: 24,
    vue_m: 60,
  },
  /** Prisonnier (di8) : distance à la stèle, rayon du pan de quartz, profondeur du corps (m). */
  prisonnier: { pas_m: 6, pan_m: 3.2, fond_m: 3 },
  /** Objets de la face interne : tirages, seuil du sol qui ne s'ouvre jamais, part des dessins au ras du sol ailleurs. */
  objets: { essais: 9000, dur: 0.86, ras: 0.12, penteMin: 0.9, case_m: 6, marge_m: 2 },
  /** Cavité : Cœur à cannelures, Oculus (di9), Chambre d'écoute (di11), fond de la Brèche. */
  cavite: {
    cannelures: 16,
    cannelure_m: 1,
    facteurCoeur: 0.9,
    perle_m: 3.4,
    oculus_m: 7,
    oculusHaut_m: 7.5,
    gradins: 5,
    gradin_m: 2.8,
    scene_m: 5,
    penteGradins: 0.3,
    fondBreche_m: -20,
    piedRacine_m: 3,
    /** Densité de l'air vu de l'intérieur (1/m). */
    brume: 0.0013,
  },
} as const;

// [navette] — le fuseau, ses quais et ses escales (EVO-08)
export const NAVETTE = {
  /** Demi-axes du fuseau et épaisseur de la coque (m). */
  coque: { x: 24, y: 18, z: 112 },
  epaisseur_m: 1,
  /** Hauteur du sol et place des deux cloisons, dans le repère du fuseau (m). */
  sol_m: -6,
  cloisons_m: [-34, 34],
  /** Pesanteur à bord (m/s²), constante. */
  gravite: 6,
  porte: { demi_m: 2.5, haut_m: 4.5, course_s: 3 },
  quai: { long_m: 12, large_m: 5, pente_deg: 24, recul_m: 12, garde_m: 1.5, sec_m: 1.5 },
  /** `tour_deg` : plus petit écart de longitude entre la route et le quai, pour tourner sans saut. */
  escales: [
    { corps: 'diapason', lieu: 'di14', tour_deg: -180, passage: 300, arrive: 288, part: 342, approche: 100, envol: 130 }, // prettier-ignore
    { corps: 'soufflet', lieu: 'so15', tour_deg: -30, passage: 960, arrive: 945, part: 1015, approche: 130, envol: 240 }, // prettier-ignore
  ],
} as const;

// [harmonique] — lune de Diapason (EVO-08)
export const HARMONIQUE = {
  /** Poussière : période et durée du Chant, remontée (s), hauteur (m), grille et portée du dessin (m). */
  poussiere: {
    periode_s: 90,
    chant_s: 12,
    montee_s: 26,
    haut_m: 9,
    cellule_m: 9,
    parCellule: 44,
    vue_m: 46,
  },
  /** Écho inversé (ha3) : pas de la rosace, dalles (m), avance sur le pied et annonce du Chant (s). */
  echo: { pas_m: 4, dalle_m: 1.3, avance_s: 0.8, annonce_s: 9 },
  /** Diapason géant (ha4). */
  fourche: { haut_m: 60, branches_m: 6, ecart_m: 16 },
  /** Grotte du silence (ha6). */
  grotte: { azimut: 2, profond_m: 7.5 },
} as const;

// [reflux] — les ruines qui remontent (EVO-10)
export const REFLUX = {
  /** Hauteur d'une terrasse (m), part de la marche dans l'étage, champ de distance hors de la gorge. */
  terrasse_m: 9,
  bord: 0.28,
  facteur: 0.42,
  /** Creux laissé par une pierre partie (m). */
  empreinte_m: 0.3,
  /** Pesanteur des chutes lues à l'envers (m/s²) ; glissement final de la pierre à sa place (s). */
  chute_ms2: 9,
  glisse_s: 1.2,
  /** Dalles : vitesse de levage (m/s), mise en route et arrêt (s). */
  levage_ms: 1.2,
  elan_s: 1,
  /** La poussière revient vers la pierre avant son départ (s). */
  annonce_s: 4,
  /** Index des pièces : durée d'une tranche (s). */
  tranche_s: 30,
  /** Gorge du Pont : largeur, demi-longueur, rampes des bouts, profondeur, parois (m). */
  gorge: {
    large_m: 64,
    long_m: 112,
    rampe_m: 76,
    profond_m: 30,
    paroi_m: 13,
    /** L'autre rive domine d'autant : la porte de l'Archive s'ouvre dans sa paroi (m). */
    marche_m: 10,
    /** Plateau des rives : demi-côtés et raccord (m). */
    plateauX_m: 108,
    plateauZ_m: 80,
    fondu_m: 40,
    /** Angle entre la direction de la Cité et l'axe du Pont. */
    tour_deg: 128,
    facteur: 0.19,
    /** Clarté des parois, rapportée à celle des autres marches. */
    clarte: 2.5,
  },
  /** Pont : rangs de deux dalles, longueur d'un rang, épaisseur, piles à ± (m). */
  pont: {
    rangs: 24,
    rang_m: 2.56,
    depart_m: -34,
    epais_m: 0.6,
    piles_m: 12,
    /** Les piles, puis les arches, puis le tablier (s) ; le tablier finit avec `pont_entier_s`. */
    piles_s: 300,
    arches_s: 600,
    tablier_s: 700,
    /** Démontage : dernier départ, trajet d'un bloc vers la carrière (s). */
    demonte_s: 46,
    trajet_s: 14,
  },
  cite: { tours: 24, plateau_m: 68 },
  cirque: { talus_m: 6, volee_s: 40, volees: 32, premiere_s: 20 },
  horloge: { ecart_m: 21, plateau_m: 42, rayon_m: 15 },
  /** Archive : profondeur du sol sous le terrain, rotonde (m). */
  archive: { profond_m: 20, salle_m: [12, 8, 12] },
  /** Le sol se souvient de la supernova : début, traversée de l'astre, montée (s). */
  rougeoiement: { debut_s: 1200, front_s: 75, montee_s: 65 },
  /** Au plus chaud, l'air s'use autant de fois plus vite. */
  usureAir: 3,
} as const;

// [bourre] — EVO-12 : les outils géants de la ceinture, tournés comme du bois.
export const BOURRE = {
  /** Fuseau culbute bout sur bout ; le tour est dans `ROTATION_PROPRE_S.fuseau` (s). */
  fuseau: {
    /** Demi-longueur, rayon à la taille, épaisseur de paroi, sol des Pointes (m). */
    long_m: 117,
    rayon_m: 44,
    paroi_m: 3,
    pointe_m: 86,
    /** Anneaux intérieurs de chaque côté de la taille. */
    anneaux: 7,
  },
  /** Tambour de Dévidoir : le fil perd un tour en `tour_s`, `tours` fois. */
  devidoir: {
    rayon_m: 40,
    demi_m: 18,
    joue_m: 46,
    tours: 6,
    tour_s: 140,
    fil_m: 0.5,
    /** Sol de la machinerie, autour de l'axe (m). */
    noyau_m: 16,
    /** Vitesse du fil (m/s) : un tour de tambour en `tour_s`. */
    fil_ms: 1.8,
  },
  /** Rouet : la bande de roulement, la pesanteur à l'intérieur, le moyeu immobile. */
  rouet: {
    jante_m: 112.8,
    demi_m: 8,
    dedans_ms2: 3,
    moyeu_m: 22,
    noeud_m: 8,
    /** Le bout du fil glisse à cette hauteur au-dessus de la bande : on passe dessous (m). */
    patin_m: 1.8,
  },
  /** Quenouille : la masse de bois, son manteau de fibres, le feu qu'un moteur y met. */
  quenouille: {
    masse_m: 38,
    manteau_m: 2,
    /** On s'enfonce d'autant dans les fibres : jusqu'à la taille. */
    enfonce_m: 0.9,
    /** Vitesse du front (m/s), et rayon qui sert à compter son chemin : trois minutes pour le tour. */
    feu_ms: 0.8,
    arc_m: 45,
    /** Un moteur allumé met le feu à cette distance des fibres (m). */
    souffle_m: 4,
    /** Brûlure en plein front, par seconde (1 : mortelle). */
    brulure: 0.35,
    pesanteur_ms2: 1.7,
  },
} as const;

// [demeures de reflux] — la Bibliothèque, la Tour d'écoute, la maison et la Chambre (EVO-17d).
export const DEMEURES_REFLUX = {
  biblio: {
    /** Place, dans le plan de la Cité (m). */
    x_m: -56,
    z_m: -3,
    /** Hauteur d'un étage (m), franchie en tant de marches ; sommet du fil. */
    etage_m: 5.4,
    hauteurs: 10,
    fil_m: 15,
    /** Aucun tas de pierres à moins de cet angle de l'entrée (degrés). */
    devant_deg: 42,
    /** L'étage du milieu, puis celui du début : premier instant, dernière pierre (s). */
    milieu_s: [120, 760],
    debut_s: [800, 1130],
    /** Les marches se lèvent, de la plus haute à la plus basse, une toutes les `marche_s`. */
    escalier_bas_s: 780,
    escalier_haut_s: 1150,
    marche_s: 3,
  },
  maison: {
    x_m: 57,
    z_m: -23,
    /** Le repas remonte sur la table : premier et dernier objet (s). */
    repas_debut_s: 90,
    repas_fin_s: 1245,
  },
  tour: {
    /** Une porte se ferme quand on arrive à cette distance (m), en tant de temps (s). */
    claque_m: 2.6,
    claque_s: 0.4,
  },
} as const;

// [torrent] — Reflux, l'eau qui remonte la paroi et son bassin (EVO-10) ; plan du Pont, en mètres.
export const ECHAFAUD = {
  /** Étages, bois de charpente et planche (m), largeur et profondeur (m), écart à l'axe du Pont (m). */
  etages: 6,
  bois_m: 0.2,
  planche_m: 0.1,
  large_m: 4.8,
  profond_m: 1.6,
  recul_m: 3,
  /** Les premiers poteaux s'enfoncent d'autant (m). */
  pied_m: 0.4,
  plancher_m: 2.4,
  /** Dépôt au fond de la gorge : premier rang. */
  depot_z_m: -19,
  /** Un bois tous les `pas_s`, porté en `trajet_s` ; ils repartent à `fin_s`. */
  pas_s: 0.25,
  trajet_s: 9,
  fin_s: 1200,
} as const;
export const GRAVURE = {
  /** Dalle dressée : demi-côtés, passage devant re1, demi-course, levée (m). */
  demi_m: [1.7, 1.15, 0.22] as readonly [number, number, number],
  z_m: 5,
  course_m: 13,
  leve_m: 0.8,
  /** Premier passage, intervalle et durée (s). */
  premiere_s: 10,
  pas_s: 60,
  passage_s: 26,
} as const;
export const TRACES = {
  /** Les pas de re5 sont posés à l'entrée, oubliés à la sortie (m autour du lieu). */
  entree_m: 45,
  sortie_m: 60,
  /** Longueur d'un pas, écart d'un pied à l'axe (m). */
  pas_m: 0.72,
  cote_m: 0.13,
  /** Une trace s'efface à cette distance des pieds ; plus loin que `ecart_m`, un autre chemin. */
  pied_m: 0.45,
  ecart_m: 6,
  fondu_s: 0.6,
} as const;
export const PILIER = {
  /** Longueur visible, partie enfouie, côté (m). */
  haut_m: 22,
  racine_m: 3,
  large_m: 2.2,
  /** Pied, à côté et en retrait de re15 (m). */
  cote_m: 7,
  recul_m: 5,
  /** Éclats qui tombent : nombre, place du plus haut (m), premier départ et intervalle (s). */
  eclats: 12,
  haut_eclat_m: 13,
  premier_s: 45,
  pas_s: 105,
} as const;
export const REMOUS = {
  /** Rayon d'une zone (m) ; période : `mecanique.duree_micro_boucle_s` de l'univers. */
  zone_m: 11.5,
  galets: 44,
  /** rm2 : pied de la tour (x, z), assises, départ du rocher et heure où il est remonté (s). */
  tour: [-9, -3] as readonly [number, number],
  assises: 6,
  depart_s: 8,
  retour_s: 27,
} as const;
export const TORRENT = {
  /** Axe du lit, de la source au pied de la paroi ; profondeur de la gorge. */
  lit: [[-14, 21], [-7, 26], [2, 25.5], [11, 31], [21.5, 34]] as readonly (readonly [number, number])[], // prettier-ignore
  fond_m: 30,
  /** Demi-largeur et creux du lit, rayon de la vasque du pied, pente des berges. */
  lit_m: 1.1,
  vasque_m: 3.6,
  creux_m: 0.95,
  berge: 0.6,
  /** Nappe : milieu, demi-largeur, hauteur, pente de la paroi et de ses flancs, arête du haut. */
  z_m: 34,
  demi_m: 3.2,
  haut_m: 20.2,
  pente: 3.7,
  flanc: 2.9,
  levre_x_m: 31.5,
  /** Bassin du haut : centre et rayon. */
  bassin_x_m: 42,
  bassin_m: 8,
  /** L'eau prend le corps à cette distance (m) et le porte à cette vitesse (m/s). */
  prise_m: 1.4,
  porte_ms: 4,
  /** Dans le bassin : air rendu (s par seconde), blessure effacée (part par seconde). */
  air: 40,
  soin: 0.12,
} as const;

// [soufflet] — la respiration, sa nappe de brume, les gorges et leurs lieux (EVO-09).
export const SOUFFLET = {
  /** Quatre temps, deux longs, deux brefs (s) : expiration, poumon vide, inspiration, plein. */
  temps_s: [85, 35, 85, 35],
  /** Altitude de la nappe, poumon plein et poumon vide (m). */
  plein_m: 22,
  vide_m: -108,
  /** Bourrelet sous l'étoile et creux à l'opposé (m) : au réveil, puis quand elle a gonflé. */
  bourrelet_m: [8, 20],
  creux_m: [6, 8],
  /** Sous la nappe, la pression tue en ce temps (s) ; la combinaison s'en remet en celui-ci. */
  pression_s: 10,
  relache_s: 14,
  /** On voit à cette distance sous la nappe (m). */
  vue_m: 15,
  /** Part gardée du relief d'origine sur les plaines. */
  plaine: 0.65,
  /** Gorges : altitude du fond, demi-largeur du fond, paliers tous les 20 m (m). */
  gorge: {
    fond_m: -108,
    demiFond_m: 9,
    paliers_m: [-80, -60, -40, -20, 0],
    /** Paroi du chemin, puis paroi d'en face : largeur des paliers (m) et pente. */
    palier_m: [3, 1.2],
    pente: [5, 8],
    /** Tuyaux d'orgue : saillie et largeur d'une colonne (m). */
    tuyau_m: 0.8,
    tuyauLarge_m: 5.5,
  },
  /** Voie taillée dans la paroi : pente, demi-largeur (m), raideur du talus. */
  voie: { pente: 0.48, demi_m: 2.2, talus: 5 },
  /** Buttes : altitude du sommet (m), au-dessus de toute marée ; pente de leurs flancs. */
  butte: { corniche_m: 34, abris_m: 35, valve_m: 34, refuge_m: 36, pente: 0.5 },
  /** Valve du nord : rayon de l'anneau, hauteur de l'axe, recul derrière le lieu (m). */
  valve: { lames: 12, rayon_m: 16, axe_m: 9.2, recul_m: 13, ouverture_deg: 78, repos_deg: 2 },
} as const;

// [frimas] — les aurores qui dressent des murs, la banquise et ses lieux (EVO-16).
export const FRIMAS = {
  /** Tour complet d'un rideau (s), nombre de rideaux : un passage toutes les 240 s. */
  tour_s: 720,
  rideaux: 3,
  /** Au passage, le givre monte, tient, puis s'affaisse (s). */
  monte_s: 20,
  tient_s: 60,
  baisse_s: 40,
  /** Murs : hauteurs extrêmes, côté d'une salle du labyrinthe (m), demi-base par mètre de haut. */
  murMin_m: 10,
  murMax_m: 25,
  salle_m: 135,
  murBase: 1.5,
  /** Hauteur permise par m/s de vitesse du rideau : près des pôles, le front serait trop raide. */
  murParVitesse: 5,
  /** Plaques de banquise, crêtes de compression (m). */
  plaque_m: 58,
  crete_m: 4.5,
  creteDemi_m: 10,
  /** Longues ondulations de la banquise (m). */
  houle_m: 7,
  /** Failles : demi-largeur en haut (m), pente des parois. Elles se ferment en coin. */
  failleDemi_m: 2,
  failleTard_m: 1.5,
  faillePente: 12,
  /** À partir de 18:00, les fentes nouvelles s'ouvrent en ce temps (s). */
  fente_s: 45,
  /** Champ de distance : sûr partout, puis exact au ras du sol (m). */
  facteur: 0.5,
  ras_m: 3,
  /** Le froid : visière prise en surface (part, s), et mortel au fond d'une faille (s, m). */
  visiere: 0.4,
  visiere_s: 90,
  gouffre_s: 30,
  gouffre_m: 3,
  /** Île de cristal : rayon du morceau qui cède, jeu, enfoncement (m) et sa durée (s), puits (m). */
  ile: { rayon_m: 30, jeu_m: 0.5, enfonce_m: 40, enfonce_s: 20, puits_m: 46 },
  /** Station : hauteur du plancher, rayon des coupoles, dessus et talus de l'ascenseur de givre (m). */
  station: { haut_m: 22, rayon_m: 10, petit_m: 7.5, plat_m: 6, talus_m: 30 },
  /** Cimetière : sphères, talus de l'amphithéâtre (m). */
  cimetiere: { graines: 30, talus_m: 7 },
  /** Nœud d'aurores : coupole tressée, rayon et hauteur (m). */
  noeud: { rayon_m: 30, haut_m: 19 },
  /** Pôle chantant : aiguilles, hauteurs (m). */
  aiguilles: 44,
  aiguilleMin_m: 5,
  aiguilleMax_m: 18,
  /** Rideaux : bas et haut au-dessus du sol (m). */
  rideauBas_m: 28,
  rideauHaut_m: 210,
} as const;

// [gresil] — fresques de lumière rasante (EVO-16)
export const GRESIL = {
  /** Stèles : nombre, largeur, hauteur, épaisseur (m), pas le long de la file et en retrait (m). */
  steles: 5,
  large_m: 5,
  haut_m: 4,
  epais_m: 0.6,
  pas_m: 6.4,
  retrait_m: 2.4,
  /** Angle (°) entre la pierre et la lumière, à 11:00 : première stèle, puis écart d'une à l'autre. */
  rase_deg: 3,
  rasePas_deg: 2,
  /** Les traits s'allument entre ces angles (°) : trop à plat, rien ; trop de face, plus d'ombre. */
  angles_deg: [0.5, 3, 11, 17],
  /** Lever et tomber de la lumière sur les traits (s). */
  fondu_s: 6,
} as const;

// [balise] — la tour annulaire qui se tourne vers la Graine (EVO-16)
export const BALISE = {
  /** Écart (°) entre l'axe et la Graine au réveil. */
  ecart_deg: 110,
  /** Tour creuse : rayons et demi-longueur ; anneau : rayon et section, en parts du rayon. */
  tour: 0.17,
  creux: 0.11,
  demi: 0.72,
  anneau: 0.82,
  section: 0.075,
  /** Avant l'émission, la bouche rougeoie (s) ; puis le faisceau s'établit (s). */
  annonce_s: 60,
  montee_s: 3,
  faisceau_m: 9000,
} as const;

// [creusements] — montagnes, canyons et grottes (EVO-06 S5)
export const CREUSEMENTS = {
  /** Champ d'un sommet : sûr jusqu'à une pente de 1,6 (58°). */
  facteurSommet: 0.53,
  /** Champ d'une grotte : absorbe le relief de la roche et la courbure du repère. */
  facteurCavite: 0.86,
  /** Relief de la roche des grottes : amplitude (m) et fréquence (1/m). */
  reliefRoche_m: 0.4,
  frequenceRoche: 0.33,
  /** Irrégularité des parois de canyon : fréquence (1/m). */
  frequenceParoi: 0.09,
  /** Un remblai (corniche) ne s'étend pas à plus de cette distance de son bord (m). */
  talusMax_m: 6,
  /** Raccord adouci entre deux vides d'une grotte (m). */
  raccord_m: 1,
  /** Au-dessus de cette altitude, plus d'herbe (m). */
  limiteHerbe_m: 30,
  /** Ni plante ni décor : marge autour des bouches de grotte et des itinéraires (m). */
  degagement_m: 1.5,
  /** Maillage des grottes : côté d'une cellule (m), débord sur le terrain (m). */
  cellule_m: 0.6,
  debord_m: 1.3,
  /** Les tuiles sont découpées à cette distance du vide (m), si leurs sommets sont assez serrés (m). */
  decoupe_m: 0.35,
  decoupeEspacement_m: 2,
  /** Jour dans une grotte : décroissance (m) et minimum. */
  jourPortee_m: 8,
  jourMin: 0.14,
  /** Les grottes sont dessinées à moins de cette distance (m). */
  visible_m: 700,
} as const;

// [nacelle] — ascenseur à contrepoids de la Hune
export const NACELLE = {
  /** Distance à un bout pour l'appeler ou y monter (m). */
  portee_m: 2.5,
  /** Durée du trajet, puis du pas pour entrer ou sortir (s). Aller et retour : 20 s au plus. */
  trajet_s: 9,
  seuil_s: 0.8,
} as const;

// [supports] — objets qui portent les secrets (EVO-06 S5)
export const SUPPORTS = {
  /** Portée de lecture (m) : à la main sur un astre ; plus large sur une structure sans pesanteur. */
  portee_m: 3,
  porteeStructure_m: 8,
  /** Fresque : hauteur du centre (m), distance maximale de la paroi au lieu (m). */
  hauteurFresque_m: 1.15,
  paroiMax_m: 14,
  /** Signes : non lus, lus. */
  couleurSigne: '#ffc268',
  couleurLu: '#7fa3b5',
} as const;

// [lieux]
export const LIEUX = {
  rayonDecouverte: 14,
  /** Lieux de la Veilleuse : observés en vol (EVO-05 Q-REL-12). */
  altitudeObservationEtoile: 1500,
  angleObservationEtoile_deg: 18,
} as const;

// [perf]
export const PERF = {
  scalingMax: 2,
  degradationApres_s: 3,
  remonteeApres_s: 10,
  remonteeRatio: 0.75,
  pasRemontee: 0.25,
  lissage: 0.1,
  frameIgnoreeMs: 250,
} as const;

// [prereglages] — EVO-06 §6 : « haut » = GTX 960 (pcob), « moyen » = S25 Ultra.
// scaling : setHardwareScalingLevel de départ ; budgetMs : budget de frame du scaling adaptatif ;
// cascades/tailleOmbre : ombres CSM (0 = pas d'ombres) ; vegetation : densité relative ;
// squelettesMax / distancePnjComplet (m) : PNJ animés par squelette (au-delà : VAT) ;
// bloom / ssao : 1 = actif.
export type NiveauPreReglage = 'bas' | 'moyen' | 'haut' | 'ultra';
export const PREREGLAGES = {
  bas: {
    scaling: 2,
    budgetMs: 1000 / 30,
    cascades: 0,
    tailleOmbre: 1024,
    vegetation: 0.25,
    squelettesMax: 4,
    distancePnjComplet: 10,
    bloom: 0,
    ssao: 0,
  },
  moyen: {
    scaling: 1.5,
    budgetMs: 1000 / 45,
    cascades: 2,
    tailleOmbre: 1024,
    vegetation: 0.5,
    squelettesMax: 8,
    distancePnjComplet: 15,
    bloom: 1,
    ssao: 0,
  },
  haut: {
    scaling: 1,
    budgetMs: 1000 / 60,
    cascades: 3,
    tailleOmbre: 2048,
    vegetation: 0.8,
    squelettesMax: 12,
    distancePnjComplet: 25,
    bloom: 1,
    ssao: 0,
  },
  ultra: {
    scaling: 1,
    budgetMs: 1000 / 60,
    cascades: 3,
    tailleOmbre: 2048,
    vegetation: 1,
    squelettesMax: 16,
    distancePnjComplet: 30,
    bloom: 1,
    ssao: 1,
  },
} as const satisfies Record<NiveauPreReglage, Record<string, number>>;

// [rendu] — EVO-06 S1 : ombres, post-traitement, sol, ciel, végétation, eau.
export const RENDU = {
  /** Portée des ombres en cascades (m) et répartition log/linéaire des cascades. */
  ombreDistance: 220,
  ombreLambda: 0.85,
  ombreBiais: 0.0008,
  ombreBiaisNormal: 0.02,
  /** Le relief (tuiles) ne porte d'ombre que dans ce nombre de cascades proches. */
  ombreCascadesRelief: 1,
  /** Un objet plus petit que ce rapport rayon / distance ne porte pas d'ombre. */
  ombreAngleMin: 0.012,
  /** Le même, pour un habitant : quatre mille triangles animés, repris dans chaque cascade. */
  ombreAnglePnj: 0.03,
  exposition: 1.05,
  contraste: 1.12,
  vignette: 1.4,
  bloomSeuil: 0.82,
  bloomPoids: 0.32,
  ssaoDistance: 120,
} as const;

/** Ciel vu de l'intérieur d'une atmosphère (EVO-06 S1). */
export const CIEL = {
  rayonDome: 3000,
  intensite: 1.4,
  /** Demi-angle minimal du disque de la Veilleuse (rad), pour qu'il reste visible. */
  demiAngleMin: 0.012,
  ambiantNuit: 0.1,
  ambiantJour: 0.55,
  /** Une étoile immense (disque au-delà de `disqueLarge`, sinus du demi-angle) éclaire même à moitié couchée. */
  ambiantDisque: 2.6,
  disqueLarge: 0.2,
  /** Au fond d'une grotte : lumière d'ambiance au moins égale à ceci, renvoyée par la roche. */
  ambiantGrotte: 0.4,
  veilleuseDebut: '#fff0d8',
  veilleuseFin: '#ff8a50',
} as const;

/** Sol triplanaire (EVO-06 S1) : détail des quatre matières sur la couleur du monde. */
/** Végétation instanciée (EVO-06 S1) : herbe, roseaux, fougères posés par cellules déterministes. */
export const VEGETATION = {
  /** Côté d'une cellule de placement (m). */
  cellule_m: 8,
  /** Plantes par cellule à densité 1 (préréglage Ultra), avant la variation locale. */
  parCellule: 45,
  /** Rayon de vue de la végétation à densité 1 (m) ; réduit avec la densité. */
  rayonVue_m: 70,
  /** Sol trop pentu (cosinus de la pente) : pas de plante. */
  penteMin: 0.82,
  /** Part des fougères. */
  partFougeres: 0.12,
  /** Sous cette altitude (m au-dessus du rayon nominal), les roseaux abondent. */
  altitudeRoseaux: -1,
  /** Temps de placement accordé par image (ms) : les cellules se remplissent sur plusieurs images. */
  budgetMs: 2.5,
  /** Astres où pousse l'herbe ; ailleurs, givre, cristal ou cendre : aucune plante. */
  corps: ['osier', 'pelote'] as readonly string[],
  /** Amplitude du vent (m au sommet d'une plante de 1 m). */
  vent: 0.12,
} as const;

// [mecanismes] — machines d'instrument et de jeu près des lieux (src/monde/mecanismes.ts).
export const MECANISMES = {
  /** Distance au lieu (m) : au moins le rayon de la machine + `recul_m`, au plus `portee_m`. */
  recul_m: 2.2,
  portee_m: 8.5,
  /** Hauteur (m) d'où l'on cherche le sol, au-dessus du lieu. */
  chute_m: 3,
  /** Dénivelé toléré sous le socle (m). */
  denivele_m: 0.35,
  /** Distance à laquelle la machine est chargée et animée (m). */
  vue_m: 140,
  /** Part du rayon qui arrête le joueur. */
  solide: 0.75,
} as const;

// [monuments] — constructions géantes à commandes (src/monde/monuments.ts).
export const MONUMENTS = {
  /** Du lieu au bord du monument (m), au plus près et au plus loin ; vide jusqu'aux autres lieux. */
  recul_m: 30,
  loin_m: 95,
  voisin_m: 24,
  /** Allonge pour saisir une commande, depuis l'œil (m). */
  main_m: 2.6,
  /** Distances de vue et d'animation (m). */
  vue_m: 1500,
  anime_m: 500,
  /** Part du poids gardée dans le sas, manivelles à fond. */
  poidsMin: 0.06,
} as const;

// [ecole] — apprentissage hors boucle (src/jeu/ecole.ts).
export const ECOLE = {
  /** Le jour d'école : à `fin_s`, le ciel revient à `debut_s`, bien avant la supernova. */
  debut_s: 30,
  fin_s: 1080,
  /** Arrêt à tenir pour savoir stabiliser (s). */
  arret_s: 1,
  /** Hauteur (m) à partir de laquelle Osier devient rond. */
  espace_m: 350,
  /** Écart toléré (rad) et temps à tenir (s) pour viser la Bille. */
  visee_rad: 0.12,
  visee_s: 1.5,
  /** Silence entre deux leçons (s). */
  souffle_s: 1.6,
} as const;

// [decor] — objets des autres astres, posés par cellules déterministes.
export const DECOR = {
  /** Tirages différents de chaque recette. */
  variantes: 2,
  /** Côté d'une cellule de placement (m). */
  cellule_m: 20,
  /** Objets par cellule à densité 1, avant la variation locale. */
  parCellule: 10,
  /** Objets d'une structure sans relief radial (station, épave), à densité 1. */
  parVolume: 160,
  /** Rayon de vue à densité 1 (m) ; réduit avec la densité. */
  rayonVue_m: 150,
  /** Au-delà (m), version allégée des modèles, d'environ `lodTriangles` triangles. */
  lod_m: 45,
  lodTriangles: 70,
  /** Portée des petits objets (moins de `petit_m` de haut), en part du rayon de vue. */
  porteePetits: 0.5,
  petit_m: 1,
  /** Sol trop pentu (cosinus de la pente) : rien. */
  penteMin: 0.85,
  /** Enfoncement toléré sur un sol bosselé, en part du rayon de l'objet. */
  enterre: 0.3,
  /** Dégagement autour des lieux à visiter (m). */
  lieu_m: 9,
  /** Dégagement autour de la combe de Claie (m). */
  claie_m: 20,
  budgetMs: 2,
} as const;

// [petits] — Bobine, Pelote et Fanal (EVO-12, compléments).
export const PETITS = {
  bobine: {
    /** Écheveau (bo1) : tresse sur un tore, rayons du tore, de la corde (m), part enfouie (m). */
    echeveau: { grand_m: 8.5, petit_m: 4.8, corde_m: 1.5, enfoui_m: 5 },
    /** Montée du pôle sud aux grands fils (m). */
    montee_m: 1,
    /** Nœud premier (bo2) : descente, profondeur, longueur de la rampe (m). */
    salle_m: 9,
    profond_m: 9.5,
    rampe_m: 21,
    /** Couloir vers la Chambre d'écheveau (bo5) : longueur, dénivelé (m). */
    couloir_m: 26,
    couloir_bas_m: 11,
    chambre_m: 12,
    /** Fil de rappel (bo4) : mât, fil (m), battement (m) et fréquence (Hz) de sa vibration. */
    mat_m: 9,
    rappel_m: 34,
    battement_m: 0.14,
    vibration_hz: 2.4,
  },
  pelote: {
    /** Chemin du jour : à cette latitude, le pas de marche suit exactement le soleil. */
    chemin_deg: -42,
    chemin_demi_m: 2.2,
    chemin_fondu_m: 16,
    /** Cadran (pe3) : longueur du style, rayon du cercle des pierres (m), pas des pierres (°). */
    style_m: 9,
    cadran_m: 8,
    pas_deg: 30,
    /** Mine (pe2, pe6) et Crevasse (pe5) : profondeurs (m). */
    mine_m: 8,
    crevasse_m: 11,
    /** Les lanternes de la Crevasse s'allument quand le soleil passe sous ce sinus d'altitude. */
    crepuscule: 0.08,
  },
  fanal: {
    /** Portée de la main autour du corps (m), vitesse donnée par les bras (m/s), réponses (1/s). */
    allonge_m: 1.35,
    elan_ms: 3,
    traction: 7,
    retenue: 5,
    /** Parcours : perches, rayon de l'hélice, demi-hauteur (m), tours. */
    perches: 10,
    helice_m: 15,
    demi_m: 32,
    tours: 1.25,
    anneau_m: 2.8,
    /** Un éclat court d'anneau en anneau, du départ à l'arrivée (s). */
    chenillard_s: 5,
  },
} as const;

export const SOL = {
  /** Taille d'une répétition de la texture de détail, au plus près (m). */
  echelle_m: 2.5,
  /** Contre la répétition : taille des plages (m) et nombre de poses différentes du carreau. */
  plage_m: 7,
  poses: 8,
  /** Au-delà, le détail s'efface (fondu de 60 % à 100 % de cette distance). */
  distanceFondu_m: 260,
  /** Force du détail (0 : couleur du monde seule). */
  intensite: 0.65,
} as const;

/** Étalonnage par monde (courbes de couleur globales) ; `espace` hors de tout corps. */
export const ETALONNAGE: Record<
  string,
  { saturation: number; teinte: number; densite: number; exposition: number }
> = {
  espace: { saturation: 0, teinte: 30, densite: 0, exposition: 1 },
  osier: { saturation: 12, teinte: 45, densite: 8, exposition: 1 },
  lisiere: { saturation: 6, teinte: 25, densite: 18, exposition: 0.95 },
  diapason: { saturation: -6, teinte: 200, densite: 10, exposition: 1.05 },
  soufflet: { saturation: 8, teinte: 35, densite: 20, exposition: 0.95 },
  reflux: { saturation: -10, teinte: 210, densite: 6, exposition: 1 },
  ourlet: { saturation: -4, teinte: 40, densite: 4, exposition: 1.05 },
  frimas: { saturation: 4, teinte: 210, densite: 14, exposition: 1.1 },
};

// [assets] — budgets par catégorie (EVO-06 §8, docs/blender/PROMPT-PCOB.md).
export type CategorieAsset =
  | 'prop'
  | 'maison'
  | 'batiment'
  | 'personnage'
  | 'arbre'
  | 'decor'
  | 'texture'
  | 'animation'
  | 'son';
export const ASSETS = {
  triangles: {
    prop: 1500,
    maison: 8000,
    batiment: 25000,
    personnage: 12000,
    arbre: 30000,
    decor: 4000,
  },
  texturePx: {
    prop: 1024,
    maison: 1024,
    batiment: 2048,
    personnage: 1024,
    arbre: 2048,
    decor: 1024,
    texture: 2048,
  },
  materiauxMax: 2,
  /** Volume total maximal de public/assets (Mo), sous le quota LFS. */
  totalMo: 300,
} as const;

// [banc] — mesure de performance (?banc=<scène>).
export const BANC = {
  echauffement_s: 4,
  segment_s: 20,
  tourHorizon_s: 20,
} as const;

// [origin]
export const ORIGINE_FLOTTANTE = {
  seuil: 1000,
} as const;

// [camera]
export const CAMERA = {
  minZ: 0.1,
  maxZ: 400000,
  champ_deg: 70,
  sensibiliteSouris: 0.0022,
} as const;

// [corps] — ce que le corps du joueur ajoute à sa vue et à ses bras. La physique n'en dépend pas.
export const CORPS = {
  /** Longueur d'un pas (m) : fixe + part de la vitesse ; il s'allonge quand la gravité faiblit. */
  pas_m: 0.45,
  pasVitesse_s: 0.2,
  pasGravite_ms2: 8,
  /** Balancement de l'œil à pleine course : haut-bas, côté (m), roulis (deg). */
  hauteur_m: 0.034,
  cote_m: 0.018,
  roulis_deg: 0.45,
  /** Jambes : ressort (rad/s) et amorti ; part de la vitesse de chute qu'elles encaissent. */
  jambes_rads: 13,
  jambesAmorti: 0.62,
  reception: 0.42,
  detente_ms: 0.9,
  flexionMax_m: 0.26,
  /** Jetpack : inclinaison du corps (deg), tremblement (m). */
  jet_deg: 2.6,
  jet_m: 0.0022,
  /** Main droite : aller et retour (s), tenue minimale (s), allonge depuis l'œil (m). */
  geste_s: 0.24,
  tenue_s: 0.4,
  allonge_m: 0.5,
} as const;

// [input-joystick] — prompt §10.1.
export const ENTREES = {
  zoneMorte: 0.08,
  zoneMorteTorsion: 0.15,
  zoneMorteExtremite: 0.02,
  expo: 0.35,
  cranSlider: 0.05,
  appuiLong_ms: 400,
  doubleAppui_ms: 300,
  /** Vitesse du regard au joystick, à fond de course (rad/s). */
  regardJoystick_rads: 2.2,
  /** Bascule des profils du joystick : pesanteur (m/s²) sous laquelle c'est le vide, et retour ; durée d'un saut (s). */
  modes: { videDebut_ms2: 0.8, videFin_ms2: 1.2, saut_s: 1 },
} as const;

// [village] — Claie, la structure (EVO-06 S2) : combe, prefabs, collisions, marchabilité, eau.
export const VILLAGE = {
  /** Rayon de la combe jusqu'à la crête (m, arc au sol) ; diamètre ≈ 220 m. */
  rayonCombe_m: 110,
  /** Profondeur du fond sous la crête (m) : la courbure d’Osier en reprend ~15 m à 110 m. */
  profondeur_m: 35,
  /** Rayon du fond presque plat (place, Hamac, rivière). */
  rayonFond_m: 22,
  /** Raccord entre la crête et le relief brut d'Osier (m). */
  raccord_m: 30,
  /** Hauteur d'un palier de terrasse sur le versant (m). */
  palierTerrasse_m: 3.5,
  /** Part des terrasses dans le profil du versant (0 : versant lisse, 1 : marches). */
  partTerrasse: 0.15,
  /** Part du relief brut conservée dans la combe (grain du sol). */
  grainConserve: 0.03,
  /** Surélévation de la crête au-dessus du relief au centre (m). */
  rehausseCrete_m: 4,
  /** Crête de la Rampe : surélévation (m), demi-largeur angulaire (°) et radiale (m). */
  creteRampe_m: 1,
  creteRampeLargeur_deg: 16,
  creteRampeRadial_m: 20,
  /** Lit de la rivière : demi-largeur du lit (m), profondeur au milieu (m), pente des berges. */
  litDemiLargeur_m: 4,
  litProfondeur_m: 1.1,
  pente_berge: 0.5,
  /** L'eau affleure sous le sol le plus bas rencontré depuis la source (m). */
  eauSousSol_m: 0.15,
  penteEau: 0.35,
  /** Demi-largeur où l'on cherche la berge la plus basse (m). */
  berges_m: 7,
  /** Ce que les flancs de la vallée regagnent en s'éloignant du lit (m). */
  rattrape_m: 2,
  /** Facteur de Lipschitz du champ d'écorce d'Osier (pente ≤ 0,62 dans la combe, comme ailleurs). */
  facteurSdfOsier: 0.85,
  /**
   * Collisions des prefabs : grille de hachage (m) et borne du champ hors des primitives (m). La
   * borne dépasse le plus grand rayon de contact (coque du vaisseau, 3 m) : sinon le vaisseau se
   * croirait au contact partout dans le village.
   */
  celluleComposite_m: 8,
  margeComposite_m: 8,
  /** Pose : enfouissement maximal d’un pied (m ; la Rampe, rigide sur 30 m, épouse mal la courbure
   * d’Osier : 30²/2R ≈ 1,1 m), flottement toléré (m). */
  enfouissementMax_m: 0.9,
  flottementMax_m: 0.05,
  /** Interpénétration tolérée entre deux prefabs non liés (m). */
  interpenetrationMax_m: 0.02,
  /** Coïncidence collision / visuel (m). */
  toleranceVisuel_m: 0.05,
  /** Aire du vaisseau, au réveil, laissée libre autour de son point de pose (m). */
  aireVaisseau_m: 7,
  /** Marchabilité : pas de la grille (m), hauteur de sondage du dégagement (m). */
  grilleMarche_m: 0.5,
  degagement_m: 0.6,
  /** Rendu : distances de bascule LOD0→LOD1→LOD2 (m), rafraîchissement (images). */
  lod1_m: 30,
  lod2_m: 100,
  majLod_images: 12,
  /** Temps par image pour fusionner le décor du village à l'arrivée. */
  fusion_ms: 30,
  /** Au-delà, le village n'est plus tenu à jour (on le voit depuis l'orbite comme le relief). */
  visibleJusqua_m: 3000,
  /** Budget de draw calls du village (prefabs + eau), hors ombres. */
  budgetDrawCalls: 120,
  /** Eau : vitesse du courant (m/s). */
  eauVitesse_ms: 0.35,
  /** Anneaux d'eau : distance aux bouts de la rivière, rayon, hauteur du centre (m), lanternes. */
  anneaux: { bout_m: 4, rayon_m: 2.7, centre_m: 1.1, lanternes: 3, derive_ms: 0.9 },
  /** Galets : nombre par niveau, demi-axes extrêmes (m), demi-largeur du lit de gravier (m). */
  galets: {
    nombre: { bas: 350, moyen: 900, haut: 1800, ultra: 2600 },
    petit_m: 0.05,
    gros_m: 0.36,
    bord_m: 4.6,
    /** Forme complète et ombre jusque-là (m) ; plus loin, une forme simple. */
    pres_m: 16,
    /** Un galet plus petit que cette part de sa distance (2 ou 3 pixels) n'est pas dessiné. */
    angleMin: 0.004,
    /** Le tri est refait quand l'œil a bougé d'autant (m). */
    pas_m: 1.5,
  },
  // ---- S3 : la vie (props, lanternes, faune, brises, ambiances) ----
  /** Les props d'emprise plus petite (m) ne sont plus affichés au-delà du LOD1. */
  propPetit_m: 1,
  /** Props : secteurs de fusion (en plus du fond) et distances de LOD propres (m). */
  secteursProps: 4,
  propsLod1_m: 22,
  propsLod2_m: 55,
  propsVisibles_m: 110,
  /** Lumières ponctuelles des lanternes (les plus proches gagnent), par préréglage. */
  lanternes: { bas: 0, moyen: 6, haut: 16, ultra: 16 },
  /** Portée (m) et intensité d'une lanterne ; réaffectation toutes les N images. */
  lanternePortee_m: 9,
  lanterneIntensite: 1.4,
  lanternesMaj_images: 15,
  /** Lanternes au plus par maillage (WebGL2 : 14 blocs d'uniformes par étage de shader). */
  lanternesParMaillage: 5,
  /** Faune légère : effectifs par espèce, distance d'animation (m). */
  faune: { oiseaux: 10, insectes: 60, papillons: 36, poissons: 18, rongeurs: 8, escargots: 12 },
  fauneVisible_m: 90,
  /** Brises porteuses : particules par colonne, hauteur (m), vitesse de montée (m/s). */
  brises: { particules: 260, hauteur_m: 18, vitesse_ms: 1.6 },
  /** Ambiance sonore : volume général, portée d'une source (m). */
  ambianceVolume: 0.5,
  ambiancePortee_m: 35,
} as const;

// [pnj] — EVO-06 S4 : habitants de Claie.
export const PNJ = {
  /** Allures (m/s) à tempo 1, et vitesses pour lesquelles les clips ne glissent pas. */
  marche_ms: 1,
  course_ms: 1.9,
  clipMarche_ms: 0.75,
  clipCourse_ms: 1.8,
  /** Heure (s) à laquelle les villageois rentrent. */
  retour_s: 1140,
  /** Places en spirale autour d'un point partagé : écart (m) et nombre ; fondu vers la sienne (m). */
  ecartPlaces_m: 0.62,
  placesMax: 80,
  fonduPlace_m: 4,
  /** Distance d'interaction (m), et distance à laquelle on cesse de parler. */
  parler_m: 2.6,
  finParler_m: 5,
  replique_s: 7,
  /** Regard vers le joueur : portée (m) et débattement de la tête (rad). */
  regard_m: 7,
  regardMax_rad: 1.1,
  /** Après une conversation, l'habitant rattrape son retard à cette fraction de sa vitesse. */
  rattrapage: 0.4,
  /** Foule : portée d'affichage (m) ; images par seconde des clips. */
  fouleVisible_m: 260,
  clipIps: 60,
  /** Un squelette acquis n'est rendu à la foule qu'au-delà de cette marge (m). */
  hysteresis_m: 3,
  /** Lumière d'appoint (part de la couleur propre), de nuit et de jour : visages lisibles à contre-jour. */
  appointNuit: 0.05,
  appointJour: 0.3,
} as const;

// [gestes] — gestes écrits par code, objets en main (EVO-18, docs/GESTES.md).
export const GESTES = {
  /** Tendre les mains vers l'objet, puis le ramener à soi (s). */
  prise_s: 1.2,
  leve_s: 0.9,
  /** Creux de la paume : distance au poignet, et décalage du côté de la paume (m). */
  paume_m: 0.075,
  paumeEpaisseur_m: 0.018,
  /** Marge d'arrivée avant une étape, et plus court geste gardé quand on le coupe (s). */
  avance_s: 1,
  minimum_s: 12,
  /** Un objet posé n'est plus dessiné au-delà (m). */
  objetVisible_m: 90,
  /** Foule lointaine : une pose toutes les tant d'images. */
  paliersLoin: 30,
} as const;

// [scenes] — les scènes à plusieurs (EVO-18c, docs/GESTES.md).
export const SCENES = {
  /** Débit d'une phrase (caractères par seconde), souffle ajouté, et silence entre deux tours (s). */
  debit_cps: 14,
  souffle_s: 1.4,
  silence_s: 0.8,
  /** Réaction de qui écoute : elle commence avant la fin de la phrase, et dure (s). */
  reagitAvant_s: 1.2,
  reagit_s: 2,
  /** On remarque le joueur à cette distance ; on l'entend parler, et lui les autres, à celle-là (m). */
  approche_m: 3.2,
  entendre_m: 6.5,
  /** Saluer, ou se taire en le regardant (s). */
  saluer_s: 4,
  taire_s: 5,
  /** Après une conversation avec le joueur, la scène reprend (s). */
  reprise_s: 1.5,
  /** Écart d'heure toléré entre participants, et attente d'un retardataire au plus (s). */
  ecart_s: 0.25,
  attente_s: 40,
  /** Phrases entendues d'affilée avant de retenir une rumeur. */
  ecoute: 3,
  /** Deux porteurs : écart sur le chemin, dépassement de la charge à chaque bout, marge aux bouts (m). */
  ecartPorteurs_m: 2.2,
  depassePerche_m: 0.35,
  margePorteurs_m: 5,
} as const;

// [reactions] — réactions des habitants et dernier soir (EVO-18d, docs/GESTES.md).
export const REACTIONS = {
  /** Demi-largeur d'un habitant contre un mur (m). */
  rayonCorps_m: 0.26,
  /** Nasse en l'air à moins de tant (à plat, au-dessus) : on recule jusqu'à `recul_m` (m). */
  nassePres_m: 7,
  nasseHaute_m: 14,
  recul_m: 9,
  /** On attend au plus tant qu'elle libère la place (s) ; on lâche alors son outil tant de fois plus vite. */
  ecarte_s: 45,
  hate: 2.5,
  /** Décollage : vu jusqu'à cette distance (m). */
  decollage_m: 120,
  /** Nasse posée : enfants appelés, à quelle distance (m), combien de temps (s), rond laissé autour (m). */
  enfants_m: 48,
  appel_s: 40,
  rond_m: 4.6,
  /** Recherche des chemins vers elle : maille (m), cases explorées par seconde, et au plus par image. */
  maille_m: 0.75,
  casesParSeconde: 360,
  casesParImage: 12,
  /** Le joueur heurte quelqu'un : distance (m), allure (m/s), écart fait (m). */
  heurt_m: 0.75,
  course_ms: 5.5,
  ecartHeurt_m: 1.4,
  /** Lampe dans les yeux : portée (m), délai (s), plus longue gêne (s). */
  lampe_m: 5,
  lampe_s: 0.4,
  ebloui_s: 9,
  /** Regarder travailler : portée (m), délai (s). */
  travail_m: 4.5,
  travail_s: 8,
  /** Cornet : portée (m), plus longue écoute (s). */
  cornet_m: 18,
  cornet_s: 14,
  /** Tout le monde ne réagit pas à la même seconde (s). */
  etalement_s: 2.5,
  /** Délai avant de réagir de nouveau à la même chose (s). */
  repos_s: {
    nasse_pres: 4,
    bouscule: 6,
    lampe: 5,
    nasse_posee: 60,
    decollage: 20,
    cornet: 45,
    travail: 60,
    eclat: 30,
    lumiere: 60,
    puits: 60,
  },
} as const;

// [soir] — le dernier soir, de l'avertissement à la supernova (EVO-18d).
export const SOIR = {
  /** L'avertissement de la Veilleuse (s) : le même que dans `universe.json`, un test le vérifie. */
  debut_s: 1200,
  /** Chacun s'arrête et lève les yeux : étalement du départ, durée, part propre à chacun (s). */
  etalement_s: 2.5,
  arret_s: 4.5,
  arretPropre_s: 3,
  /** Voisins à cette distance : ils peuvent se prendre la main (m). */
  mainMin_m: 0.45,
  mainMax_m: 0.75,
  /** Une réplique s'entend jusque-là (m), et se dit encore avec ce retard (s). */
  entendre_m: 12,
  repliqueRetard_s: 5,
} as const;

// [diegese] — informations portées par des objets : bracelet, carnet, ruban, verrière, étiquettes.
export const DIEGESE = {
  /** Oxygène restant (s) : l'alerte commence, puis presse (buée, tintement). */
  o2Bas_s: 60,
  o2Critique_s: 20,
  /** Carburant (part du plein) sous lequel le voyant s'allume. */
  essenceBasse: 0.1,
  /** Perles de chaque jauge du bracelet ; repères au plus sur la couronne. */
  perlesJauge: 12,
  reperesMax: 14,
  /** Portée des repères de la couronne (m) ; un repère à moins de cet angle du cap est nommé. */
  porteeReperes_m: 600,
  viseeBoussole_deg: 12,
  /** Part de lumière propre des textes (lisibles la nuit), de 0 à 1. */
  lueurTextes: 0.62,
  /** Durées (s) : geste du bras, coup d'œil sur un message, aperçu du carnet, encre d'une note. */
  geste_s: 0.35,
  coupOeil_s: 3.5,
  apercu_s: 7,
  encre_s: 2.2,
  /** Ruban de parole : corps du texte (px sur 1024), largeur (m par m de distance), lecture. */
  rubanPolice_px: 46,
  rubanLargeur: 0.94,
  inviteLargeur: 0.46,
  lecture_cps: 17,
  /** Traits de la verrière : retrait sous la vitre (m), taille apparente (rad). */
  verriereRetrait_m: 0.2,
  viseur_rad: 0.024,
  plaque_rad: 0.42,
} as const;

// [lisiere-cite] — la tour habitée, la Cité basse, l'Observatoire et la maison (EVO-17c).
export const LISIERE_CITE = {
  tour: {
    /** Axe du mur du dehors, son épaisseur (la roche du puits s'arrête dedans), mur du cœur (m). */
    rayon_m: 6.1,
    mur_m: 0.5,
    coeur_m: 4.2,
    /** D'un étage au suivant : au quatrième, on est au ras des 24 m de glace (m). */
    etage_m: 6,
    /** Balcon du sommet, passerelle (largeur), belvédère de la tour voisine (rayon) (m). */
    balcon_m: 8.2,
    passerelle_m: 1.7,
    belvedere_m: 2.6,
    /** Sol laissé plat autour de l'axe, puis raccord avec la rue (m). */
    plat_m: 9.5,
    raccord_m: 5,
  },
  /** Glace vue par les fenêtres : distance à l'axe de la tour (m). */
  chemise_m: 6.65,
  /** Coupole : rayon, hauteur du mur, flèche de la voûte ; rayon de l'anneau qui porte la porte (m). */
  observatoire: { rayon_m: 8, tambour_m: 3.2, voute_m: 5, anneau_m: 8.55 },
  /** Maison : rayon d'une alvéole, murs, hauteur du seuil ; place (m) depuis li2, x vers li3. */
  maison: { cellule_m: 3.5, mur_m: 3.1, seuil_m: 0.4, x_m: 21, z_m: -17 },
} as const;

// [batir] — demeures à visiter (EVO-17, docs/BATIR.md).
export const BATIR = {
  /** Portée de la main sur une porte (m, depuis l'œil). */
  portee_m: 1.6,
  /** Raccord de la terrasse avec le relief, tour de maison laissé plat (m). */
  raccord_m: 6,
  tour_m: 1.2,
  /** Échelles : vitesse (m/s), distance où l'on a prise (m). */
  echelle_ms: 1.5,
  prise_m: 0.45,
  /** L'intérieur se dessine à moins de cette distance (m), et de tant de fois l'ouverture. */
  interieur_m: 45,
  /** Au-delà, la maison n'est plus dessinée (m). */
  vue_m: 700,
  /** Temps donné par image au maillage d'une maison qui apparaît (ms). */
  maillage_ms: 3,
  parTaille: 40,
} as const;

// [ourlet-demeures] — la Salle des plans (ou5) et la Cité enfouie (ou7) (EVO-17e).
export const OURLET_DEMEURES = {
  /** Distance (m) entre l'axe du puits et la façade d'entrée ; hauteur des marches tisserandes (m). */
  couloir_m: 34,
  marche_m: 0.42,
  /** Salle des plans : rayon de la rotonde, hauteur, hauteur de la galerie (m). */
  plans: { rayon_m: 8, hauteur_m: 9.2, galerie_m: 4.2 },
  /** Cité enfouie : largeur d'une rue couverte, hauteur de voûte, niveau de l'étage des maisons (m). */
  cite: { rue_m: 3.8, voute_m: 7.4, etage_m: 3.4, porte_s: 1.6 },
} as const;

// [balise-salles] — la Salle d'émission (ba2) et la Chambre de veille (ba5) (EVO-17e).
export const BALISE_SALLES = {
  /** Salle d'émission : position Z et altitude Y dans la tour creuse (m). */
  emission: { z_m: -54, y_m: -12.4, rayon_m: 4.6, haut_m: 5.8 },
  /** Chambre de veille : position sur la peau −Z de l'anneau (m). */
  veille: { y_m: 96.8, z_m: -12.8, rayon_m: 3.9, haut_m: 4.6 },
} as const;

// [voix] — voix enregistrées (docs/VOIX.md).
export const VOIX = {
  /** Encodage Opus mono (kbit/s) et plafond de l'ensemble des fichiers (Mo). */
  debit_kbits: 16,
  plafond_mo: 60,
  /** Le sous-titre reste affiché ce temps après la fin de la voix (s). */
  marge_s: 0.8,
} as const;

// [musique] — musique adaptative, synthétisée (src/audio/musique/).
export const MUSIQUE = {
  /** Niveau général, puis part gardée sous une voix (−8 dB) et sous le Chant de Diapason. */
  niveau: 0.9,
  parole: 0.4,
  chant: 0.2,
  /** Part gardée du bourdon d’ambiance quand un thème joue (−9 dB). */
  bourdon: 0.35,
  /** Fondu entre deux thèmes, avance d’écriture des mesures (s). */
  fondu_s: 4,
  avance_s: 0.6,
  /** On quitte un monde au-dessus de `espaceR`, on y revient sous `solR` (rayons du corps). */
  espaceR: 0.6,
  solR: 0.4,
  /** Claie : présence entière jusqu’à cette distance du Hamac, puis fondu (m). */
  village_m: 90,
  villageFondu_m: 150,
  /** Silence après deux tours (s) : la musique vient par moments. */
  repos_s: 95,
  /** Elle se tait avant la supernova (s). */
  silenceFin_s: 10,
  /** Près des Tours de fil de Lisière (m), part gardée (−12 dB). */
  harpes_m: 160,
  presHarpes: 0.25,
} as const;

// [recits] — textes des lieux et dialogues (content/recits/, content/dialogues/).
export const RECITS = {
  /** Heures (s) où les habitants changent de propos ; `rouge_s` = retour des villageois. */
  apresMidi_s: 600,
  rouge_s: 1140,
  /** Longueurs admises (mots), contrôlées par `npm run check:recits`. */
  descriptionMin: 20,
  descriptionMax: 45,
  fragmentMin: 25,
  fragmentMax: 70,
  /** Place réelle (caractères) : une page du carnet, son titre, le ruban de parole, une page de fin. */
  descriptionCar: 300,
  fragmentCar: 460,
  titreCar: 44,
  repliqueCar: 170,
  finCar: 420,
} as const;

/** [graine] — EVO-14 : le cocon qui se desserre, ce qu'il y a dedans, le Seuil et le Métier. */
export const GRAINE = {
  /** Anneaux du cocon : des sangles côte à côte, et des cordes nouées par-dessus. */
  anneaux: 60,
  sangles: 48,
  /** Face interne du cocon (m) : elle ne bouge jamais. L'épaisseur, elle, gonfle à la chaleur. */
  paroi_m: 57,
  epaisseurFermee_m: 0.9,
  epaisseurOuverte_m: 1.2,
  /** Fente entre deux sangles desserrées, tendue de fils de trame, et arrondi de leurs bords (m). */
  fente_m: 0.3,
  arrondi_m: 0.05,
  /** Diamètre du passage au Seuil : noué, puis grand ouvert. */
  passageFerme_m: 0.4,
  passageOuvert_m: 8,
  /** Desserrage à 19:00, serrage avant 21:30, et part de l'un à gagner tous les brins (s). */
  detente_s: 15,
  serrage_s: 10,
  vague: 0.6,
  /** Cordes : rayon, de combien elles se soulèvent, bourrelet à leur pied (m). */
  corde_m: 0.3,
  lacheCorde_m: 0.1,
  bourrelet_m: 0.6,
  /** Pesanteur interne à la paroi (m/s²), nulle au centre. */
  gravite_ms2: 2,
  /** Voile du Seuil : une coupole d'anneaux, qui se lève de `leve_m` en `leve_s`. */
  voile: { anneaux: 10, rayon_m: 12, haut_m: 8, epaisseur_m: 0.3, leve_m: 3.2, leve_s: 6 },
  /** Le Métier : rayon du cadre, demi-hauteur, balcon, avance du tissu. */
  metier: { rayon_m: 20, demi_m: 6.9, balcon_m: 24, avance_ms: 0.01, pas_s: 3, fil_m: 0.05 },
  /** Passerelles : départ (° depuis le Seuil), pente, rayon du sommet, demi-largeur, garde-fil. */
  passerelle: { depart_deg: 17.5, pente_deg: 28, sommet_m: 24, large_m: 1.1, garde_m: 0.75 },
  /** Le Seuil entend le cornet jusque-là (m). */
  ouie_m: 16,
} as const;

/** [cornet] — jouer du cornet d'écoute (J-1) : justesse, tenue, silences. */
export const CORNET = {
  /** Le cornet reste aux lèvres après le dernier son (s) : on règle la note suivante en silence. */
  levres_s: 1.6,
  /** Hauteur de départ, entre deux notes : on accorde d'abord. */
  repos: 2.4,
  /** Regard (rad) pour monter d'une note. */
  regardParNote_rad: 0.12,
  /** Main immobile ce temps (s), la note se cale sur la plus proche, à cette vitesse (notes/s). */
  calage_s: 0.25,
  calage_parS: 1.5,
  /** Vitesse du glissé après une poussée (notes/s). */
  glisse_parS: 8,
  /** Écart admis (centièmes de demi-ton). */
  justesse_cents: 45,
  /** Une note tenue ce temps compte, même liée à la suivante (s) ; plus brève, c'est un passage. */
  note_s: 0.3,
  breve_s: 0.06,
  /** Silence qui remet à zéro le rythme, puis la mélodie (s). */
  oubliRythme_s: 2.5,
  oubliMelodie_s: 10,
} as const;

// [souvenances] — silhouettes de fil, gestes de ceux qui vivaient là (EVO-17f).
export const SOUVENANCES = {
  /** Le fil se tisse, puis se défait (s). */
  tissage_s: 1.5,
  detissage_s: 2,
  /** Passage d'un geste au suivant (s). */
  melange_s: 1.2,
  /** Le joueur, si près, défait la silhouette jusqu'à la boucle suivante (m), en ce temps (s). */
  effiloche_m: 1.5,
  effiloche_s: 0.9,
  /** Aucune ne naît si près de lui (m) ; ni, dans son dos, à moins de la seconde distance. */
  naissance_m: 3,
  dos_m: 7,
  /** Au-delà, on ne la dessine plus (m). */
  vue_m: 90,
  /** Près d'un écrit : taille de l'auteur, et temps qu'il reste une fois le carnet baissé (s). */
  auteur_m: 2.8,
  reste_s: 4,
  /** Du nœud à l'auteur, au plus (m). */
  pres_m: 6,
  /** Largeur du fil (m), et sa largeur la plus petite à l'écran (part de la distance). */
  fil_m: 0.011,
  fil_part: 0.0022,
  /** Dans la Graine : place sur le balcon (° depuis le nœud) ; elle tourne la tête vers le joueur en
   * deçà de `regard_m`, en `tourne_s`, et la garde ainsi `garde_s`. */
  graine: { place_deg: 14, regard_m: 11, tourne_s: 2.4, garde_s: 6 },
  /** Ivoire et cyan pâle : les couleurs du fil (`docs/LORE.md`). */
  ivoire: '#f1ead8',
  cyan: '#9fe3e8',
} as const;

/** [foyers] — EVO-18e, la vie chez soi : l'heure de la soirée, et les portes des habitants. */
export const FOYERS = {
  /** Le premier rentre ; les autres suivent un à un, à cet écart (s). */
  retour_s: 1096,
  ecartRetour_s: 10,
  /** À cette heure chacun est chez lui, jusqu'à la fin de la boucle (s). */
  dedans_s: 1240,
  /** La lanterne, puis à table un à un (s). */
  lanterne_s: 1184,
  repas_s: 1204,
  ecartTable_s: 5,
  /** Au lit un à un ; on borde un enfant ce temps-là (s). */
  coucher_s: 1258,
  ecartLit_s: 7,
  border_s: 12,
  /** D'une maison à l'autre, la soirée se décale au plus de tant (s). */
  decalage_s: 14,
  /** Une porte s'ouvre à cette distance de son seuil, et se referme derrière soi (m). */
  ouvre_m: 1.15,
  ferme_m: 0.75,
  /** Un joueur entré se voit offrir un siège, puis on n'y revient plus avant qu'il soit ressorti (s). */
  accueil_s: 5,
  gronde_s: 4.5,
  /** Portée à laquelle fouiller un coffre se voit (m). */
  fouille_m: 0.95,
} as const;

/** [faune] — EVO-19 : les bêtes des autres mondes. Paisibles, et réglées sur l'horloge de leur astre. */
export const FAUNE = {
  /** Le dernier soir : les bêtes se couchent (s). Le même instant que l'avertissement de la Veilleuse. */
  soir_s: 1200,
  /** Trouvhs de Lisière : ils marchent avec l'aube, dans la bande vivable. */
  trouvhs: {
    nombre: 14,
    /** Une latitude par troupeau (°), au large des lieux (un test le vérifie). */
    lats: [-37, 3, 36],
    /** Écart entre deux bêtes de front (m) : chacune garde son couloir, aucune ne se croise. */
    couloir_m: 3.4,
    /** Place dans la bande, comptée depuis le premier rayon (s) : givre fondu, soleil encore coupé. */
    depuis_s: [212, 262],
    /** Un pas du troupeau : on marche, puis on broute (s). */
    cycle_s: 14,
    marche_s: 8,
    vue_m: 420,
  },
  /** La mpoutochj, lichen argenté : sort du givre à la fonte, grille au plein jour. */
  mpoutochj: {
    maille_m: 3,
    demi_m: 28,
    part: 0.75,
    /** Naissance après le premier rayon, croissance (s) ; elle ne dure jamais plus que `fin_s`. */
    pousse_s: 172,
    croit_s: 26,
    fin_s: 420,
    max: 1000,
  },
  /** Sansonnets de Soufflet et de Reflux. */
  nuee: {
    nombre: 180,
    /** Hauteur au-dessus de la brume, et altitude la plus basse dans la gorge (m). */
    brume_m: 18,
    plancher_m: -62,
    /** Demi-largeur, demi-longueur, demi-épaisseur (m) ; écart gardé avec les parois. */
    demi_m: [15, 24, 6],
    paroi_m: 4,
    /** Va-et-vient le long de la gorge : demi-course (m), durée (s). */
    course_m: 70,
    trajet_s: 170,
    /** Reflux : hauteur au-dessus du sol et rayon du tour (m). */
    haut_m: 30,
    tour_m: 46,
    /** Le soir, elles se posent une à une (s). */
    ecartPose_s: 26,
    pose_s: 16,
    vue_m: 750,
    /** Un passage : la nuée vient au joueur qui n'a rien vu depuis un moment. */
    passage: {
      /** À pied dehors sans bête en vue ; puis au moins ce temps jusqu'au suivant (s). */
      attente_s: 60,
      repos_s: 270,
      /** Passée plus loin que ça (m), ou derrière une crête, elle ne compte pas. */
      vue_m: 150,
      vitesse_ms: 12,
      haut_m: 24,
      /** Départ caché, entre ces distances (m). */
      pres_m: 120,
      loin_m: 560,
      /** Virage (rad/s) et montée (m/s) les plus vifs. */
      vire_rads: 0.12,
      monte_ms: 7,
      /** Rien de neuf si près du soir (s). */
      marge_s: 75,
    },
  },
  /** Poissons de terre d'Ourlet. */
  poissons: {
    nombre: 12,
    vitesse_ms: 4,
    rayon_m: 34,
    /** Points de couture : sauts par tour, longueur et hauteur d'un saut (m). */
    sauts: 7,
    saut_m: 6,
    hauteur_m: 2.6,
    /** Du banc à la file, puis retour (s). */
    file_s: 190,
    vue_m: 320,
  },
  /** Curieux de Diapason : les seuls à voir le joueur. */
  curieux: {
    nombre: 6,
    voit_m: 55,
    /** Ils s'arrêtent en cercle à cette distance (m), et suivent jusque-là depuis leur terrier. */
    cercle_m: 3.4,
    suit_m: 64,
    /** Trop vite (m/s) ou trop près (m), ils détalent, pendant ce temps (s). */
    peur_ms: 6.5,
    peurPortee_m: 13,
    colle_m: 1.3,
    fuite_s: 3.5,
    bond_m: 0.95,
    bond_s: 0.34,
    vue_m: 260,
  },
  /** Leurs voix (volumes et portées : src/audio/faune.ts). */
  sons: {
    /** Au-delà (m), on ne cherche même pas ce qu'elles disent. */
    ecoute_m: 200,
    /** Cris à la fois, au plus. */
    max: 14,
    /** Entre deux appels, et deux bouchées, d'un même trouvh (s). */
    meugle_s: 90,
    mache_s: 0.9,
    /** Nuée : d'un froissement d'ailes au suivant, d'un pépiement possible au suivant (s). */
    ailes_s: 0.5,
    trille_s: 0.3,
    /** Un curieux qui vous regarde redemande (s). */
    question_s: 6,
  },
} as const;
