import type { Couleur, Etabli } from '../../modeles/objets/kit';
import type { ContactOutil, MetierDef, OuvrageDef, QuartierMetier } from './types';

const ronde = (n: number, f: (x: number, z: number, i: number) => void): void => {
  for (let i = 0; i < n; i++)
    f(Math.cos((i / n) * 2 * Math.PI), Math.sin((i / n) * 2 * Math.PI), i);
};

/**
 * Dessine un panier tressé à l'avancement `p ∈ [0, 1]` :
 * - `p = 0` : fond nu + 12 montants verticaux
 * - `p = 0.5` : moitié des rangs d'osier tressés (clairement lisible à 5:00 !)
 * - `p = 1` : panier fini avec bourrelet de bordure et anse (lisible à 15:00 !)
 */
export function dessinerPanierTresse(e: Etabli, p: number): void {
  const k = Math.max(0, Math.min(1, p));
  const hMax = 0.19;
  const h = 0.045 + k * (hMax - 0.045);
  const rHaut = 0.09 + (h / hMax) * 0.065;
  e.tour('osier_clair', [0, 0, 0], [[0.01, 0.01], [0.09, 0], [rHaut, h], [rHaut - 0.014, h], [0.078, 0.032], [0.01, 0.032]], 10); // prettier-ignore
  // Rangs foncés qui montent à mesure que l'on tresse.
  const nbRangs = Math.floor(k * 6 + 0.01);
  for (let i = 0; i < nbRangs; i++) {
    const hi = 0.048 + ((i + 0.5) / 6) * (hMax - 0.06);
    const ri = 0.09 + (hi / hMax) * 0.065 + 0.004;
    e.cerceau(i % 2 ? 'osier_fonce' : 'osier_clair', [0, hi, 0], ri, 0.009, 'y', 10, 3);
  }
  // Montants encore nus au-dessus du rang en cours.
  if (k < 0.99)
    ronde(10, (x, z) =>
      e.tige('osier_clair', [[x * rHaut * 0.96, Math.max(0.035, h - 0.015), z * rHaut * 0.96], [x * 0.16, 0.21, z * 0.16]], 0.005, 3)); // prettier-ignore
  // Finition : bordure épaisse + anse tressée.
  if (k >= 0.99) {
    e.cerceau('osier_fonce', [0, hMax, 0], rHaut, 0.014, 'y', 10, 4);
    e.tige('osier_fonce', [[-rHaut, hMax, 0], [-rHaut * 0.72, hMax + 0.11, 0], [0, hMax + 0.145, 0], [rHaut * 0.72, hMax + 0.11, 0], [rHaut, hMax, 0]], 0.01, 4); // prettier-ignore
  }
}

/**
 * Ouvrages évolutifs des 17 métiers de Claie (EVO-18b).
 * Chaque établi expose ses boîtes pleines (`solides`) et sa `surfaceY` depuis la même donnée
 * que son dessin : on touche exactement ce qu'on voit.
 */
export const OUVRAGES: Readonly<Record<string, OuvrageDef>> = {
  /** 1. Panier tressé (tenu directement en main, évolue de fond nu à panier avec anse). */
  panier_tresse: {
    id: 'panier_tresse',
    titre: 'Panier tressé',
    stades: 8,
    enMain: true,
    faire: (e, p) => dessinerPanierTresse(e, p),
  },

  /** 2. Enclume + plaque de cuivre brute → calotte martelée et brillante. */
  plaque_cuivre: {
    id: 'plaque_cuivre',
    titre: 'Plaque de cuivre',
    stades: 5,
    place: {
      pos: [0, 0, 0.43],
      solides: [{ minX: -0.14, maxX: 0.14, minY: 0, maxY: 0.48, minZ: -0.11, maxZ: 0.11 }],
      surfaceY: 0.48,
      cible: [0, 0.495, 0],
    },
    faire: (e, p) => {
      e.tour(
        'bois',
        [0, 0, 0],
        [
          [0.14, 0],
          [0.13, 0.34],
          [0.01, 0.34],
        ],
        8,
      );
      e.boite('suie', [0, 0.39, 0], [0.18, 0.1, 0.12], { pince: 0.25 });
      e.boite('pierre', [0, 0.46, 0], [0.24, 0.04, 0.14]);
      const k = Math.max(0, Math.min(1, p));
      // La plaque s'élargit et s'aplatit, puis une seconde pièce brillante s'ajoute à côté.
      const larg = 0.08 + k * 0.1;
      const ep = 0.032 - k * 0.018;
      e.boite(k > 0.6 ? 'cuivre' : 'cuivre_vert', [0, 0.48 + ep / 2, 0], [larg, ep, 0.09], { roulis: (1 - k) * 0.18 }); // prettier-ignore
      if (k >= 0.5) e.cerceau('cuivre', [0.08, 0.49, 0.03], 0.04, 0.008, 'y', 8, 3);
      if (k >= 0.99) e.boule('cuivre', [-0.07, 0.5, -0.02], [0.045, 0.02, 0.045], 5);
    },
  },

  /** 3. Marmite de résine : les morceaux bruts fondent en bain doré + galettes empilées. */
  resine_cuite: {
    id: 'resine_cuite',
    titre: 'Résine fondue',
    stades: 5,
    place: {
      pos: [0, 0, 0.42],
      solides: [{ minX: -0.15, maxX: 0.15, minY: 0, maxY: 0.16, minZ: -0.15, maxZ: 0.15 }],
      surfaceY: 0.34,
      cible: [0, 0.3, 0],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      ronde(3, (x, z) => e.boule('pierre', [x * 0.12, 0.05, z * 0.12], [0.055, 0.05, 0.055], 4));
      e.tour('suie', [0, 0.07, 0], [[0.01, 0.02], [0.13, 0.01], [0.16, 0.14], [0.14, 0.27], [0.12, 0.27], [0.11, 0.07], [0.01, 0.07]], 8); // prettier-ignore
      // Bain de résine qui monte et passe d'ambre terne à doré lisse.
      const hBain = 0.17 + k * 0.11;
      e.tour(k > 0.4 ? 'resine' : 'toile_ocre', [0, hBain, 0], [[0.01, 0], [0.12, 0], [0.12, 0.015], [0.01, 0.015]], 8); // prettier-ignore
      const nGalettes = Math.floor(k * 3.01);
      for (let i = 0; i < nGalettes; i++)
        e.tour('resine', [0.22, i * 0.032, 0.04], [[0.01, 0], [0.05, 0], [0.046, 0.028], [0.01, 0.028]], 6); // prettier-ignore
    },
  },

  /** 4. Baquet / jarre d'eau qui se remplit de façon visible. */
  reserve_eau: {
    id: 'reserve_eau',
    titre: 'Réserve d’eau',
    stades: 5,
    place: {
      pos: [0, 0, 0.42],
      solides: [{ minX: -0.17, maxX: 0.17, minY: 0, maxY: 0.09, minZ: -0.17, maxZ: 0.17 }],
      surfaceY: 0.34,
      cible: [0, 0.24, 0],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      e.tour('bois', [0, 0, 0], [[0.01, 0.01], [0.14, 0], [0.18, 0.34], [0.155, 0.34], [0.125, 0.06], [0.01, 0.06]], 8); // prettier-ignore
      e.cerceau('cuivre', [0, 0.08, 0], 0.152, 0.009, 'y', 8, 3);
      e.cerceau('cuivre', [0, 0.29, 0], 0.175, 0.009, 'y', 8, 3);
      const hEau = 0.09 + k * 0.22;
      e.tour('toile_ciree', [0, hEau, 0], [[0.01, 0], [0.12 + k * 0.03, 0], [0.12 + k * 0.03, 0.012], [0.01, 0.012]], 8); // prettier-ignore
    },
  },

  /** 5. Plate-bande de jardin : les rangs de pousses vertes et fleurs lèvent. */
  plants_mousse: {
    id: 'plants_mousse',
    titre: 'Plate-bande de mousse',
    stades: 5,
    place: {
      pos: [0, 0, 0.42],
      solides: [{ minX: -0.26, maxX: 0.26, minY: 0, maxY: 0.12, minZ: -0.18, maxZ: 0.18 }],
      surfaceY: 0.12,
      cible: [0, 0.12, 0],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      e.boite('bois', [0, 0.06, -0.17], [0.52, 0.12, 0.03]);
      e.boite('bois', [0, 0.06, 0.17], [0.52, 0.12, 0.03]);
      e.boite('bois', [-0.25, 0.06, 0], [0.03, 0.12, 0.34]);
      e.boite('bois', [0.25, 0.06, 0], [0.03, 0.12, 0.34]);
      e.boite('argile', [0, 0.055, 0], [0.47, 0.11, 0.31]);
      const nPlants = Math.max(1, Math.floor(k * 6.01));
      for (let i = 0; i < nPlants; i++) {
        const x = -0.16 + (i % 3) * 0.16;
        const z = i < 3 ? -0.07 : 0.07;
        const t = 0.025 + k * 0.06;
        e.boule(i % 2 ? 'feuille_claire' : 'feuille', [x, 0.11 + t * 0.7, z], [t, t * 0.9, t], 4);
        if (k > 0.75 && i % 2 === 0) e.boule('teinture_jaune', [x, 0.11 + t * 1.5, z], 0.022, 4);
      }
    },
  },

  /** 6. Balayage au sol : le tas de pollen et feuilles se rassemble sur le côté. */
  tas_propre: {
    id: 'tas_propre',
    titre: 'Tas balayé',
    stades: 5,
    place: {
      pos: [0, 0, 0.4],
      solides: [],
      surfaceY: 0,
      cible: [0, 0.02, 0],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      // Un petit tas qui grossit sur le côté droit pendant que les miettes éparses disparaissent.
      const rTas = 0.06 + k * 0.11;
      e.boule('resine', [0.2, rTas * 0.45, 0.04], [rTas, rTas * 0.45, rTas], 5, 0.1);
      const restant = 4 - Math.floor(k * 4);
      const pos: readonly (readonly [number, number])[] = [
        [-0.18, -0.04],
        [-0.06, 0.07],
        [0.03, -0.06],
        [-0.12, 0.08],
      ];
      for (let i = 0; i < restant; i++)
        e.boule('osier_clair', [pos[i]![0], 0.015, pos[i]![1]], [0.035, 0.015, 0.028], 4);
    },
  },

  /** 7. Panneau de toit sur chevalets : les lattes d'osier comblent le trou. */
  toit_retresse: {
    id: 'toit_retresse',
    titre: 'Panneau de toit',
    stades: 5,
    place: {
      pos: [0, 0, 0.44],
      solides: [{ minX: -0.26, maxX: 0.26, minY: 0, maxY: 0.5, minZ: -0.14, maxZ: 0.14 }],
      surfaceY: 0.5,
      cible: [0, 0.52, 0],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      for (const sx of [-0.2, 0.2]) {
        e.tige(
          'bois',
          [
            [sx, 0, -0.12],
            [sx, 0.46, -0.06],
          ],
          0.02,
          4,
        );
        e.tige(
          'bois',
          [
            [sx, 0, 0.12],
            [sx, 0.46, 0.06],
          ],
          0.02,
          4,
        );
      }
      e.boite('bois_clair', [0, 0.48, 0], [0.52, 0.035, 0.28]);
      const nLattes = Math.floor(k * 6.01);
      for (let i = 0; i < nLattes; i++) {
        const z = -0.11 + i * 0.044;
        e.boite(i % 2 ? 'osier_clair' : 'osier_fonce', [0, 0.51, z], [0.46, 0.022, 0.038]);
      }
    },
  },

  /** 8. Tour de potier : la motte d'argile monte en vase, puis un second pot sèche à côté. */
  pot_argile: {
    id: 'pot_argile',
    titre: 'Pot d’argile',
    stades: 5,
    place: {
      pos: [0, 0, 0.43],
      solides: [{ minX: -0.17, maxX: 0.17, minY: 0, maxY: 0.47, minZ: -0.17, maxZ: 0.17 }],
      surfaceY: 0.47,
      cible: [0.075, 0.56, 0],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      ronde(3, (x, z) => e.tige('bois', [[x * 0.2, 0, z * 0.2], [x * 0.14, 0.44, z * 0.14]], 0.018, 4)); // prettier-ignore
      e.tour(
        'pierre',
        [0, 0, 0],
        [
          [0.01, 0],
          [0.16, 0],
          [0.16, 0.05],
          [0.01, 0.05],
        ],
        8,
      );
      e.tige(
        'bois',
        [
          [0, 0.04, 0],
          [0, 0.45, 0],
        ],
        0.022,
        5,
      );
      e.tour(
        'bois_clair',
        [0, 0.44, 0],
        [
          [0.01, 0],
          [0.14, 0],
          [0.14, 0.03],
          [0.01, 0.03],
        ],
        8,
      );
      // Vase qui monte de la motte (0,06 m) au pichet évasé (0,21 m).
      const h = 0.06 + k * 0.15;
      const rVentre = 0.065 + k * 0.025;
      const rCol = 0.055 - k * 0.01;
      e.tour('argile', [0, 0.47, 0], [[0.01, 0], [0.05, 0], [rVentre, h * 0.45], [rCol, h * 0.85], [rCol + 0.012, h]], 8); // prettier-ignore
      if (k >= 0.99)
        e.tour('chapeau', [0.22, 0, 0.06], [[0.01, 0], [0.05, 0], [0.072, 0.09], [0.05, 0.16], [0.058, 0.18]], 7); // prettier-ignore
    },
  },

  /** 9. Étendoir à toile : le drap se déploie progressivement le long de la corde. */
  toile_tendue: {
    id: 'toile_tendue',
    titre: 'Toile étendue',
    stades: 5,
    place: {
      pos: [0, 0, 0.46],
      solides: [
        { minX: -0.32, maxX: -0.26, minY: 0, maxY: 0.78, minZ: -0.04, maxZ: 0.04 },
        { minX: 0.26, maxX: 0.32, minY: 0, maxY: 0.78, minZ: -0.04, maxZ: 0.04 },
      ],
      surfaceY: 0.74,
      cible: [0, 0.74, 0],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      for (const sx of [-0.29, 0.29])
        e.tige(
          'bois',
          [
            [sx, 0, 0],
            [sx, 0.78, 0],
          ],
          0.02,
          4,
        );
      e.tige(
        'corde',
        [
          [-0.29, 0.74, 0],
          [0.29, 0.74, 0],
        ],
        0.008,
        4,
      );
      // La toile s'élargit depuis la gauche (-0.25) vers la droite (+0.25).
      const larg = 0.08 + k * 0.44;
      const cx = -0.26 + larg / 2;
      e.boite('toile_ocre', [cx, 0.56, 0], [larg, 0.34, 0.016]);
      e.boite('toile_ecrue', [cx, 0.735, 0], [larg, 0.025, 0.028]);
    },
  },

  /** 10. Ruche sur trépied : les rayons et pots de miel s'ajoutent. */
  cadres_miel: {
    id: 'cadres_miel',
    titre: 'Ruche et miel',
    stades: 5,
    place: {
      pos: [0, 0, 0.56],
      solides: [{ minX: -0.17, maxX: 0.17, minY: 0, maxY: 0.72, minZ: -0.17, maxZ: 0.17 }],
      surfaceY: 0.52,
      cible: [0, 0.52, -0.19],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      ronde(3, (x, z) => e.tige('bois', [[x * 0.15, 0, z * 0.15], [x * 0.12, 0.34, z * 0.12]], 0.018, 4)); // prettier-ignore
      e.tour('osier_fonce', [0, 0.34, 0], [[0.01, 0], [0.16, 0], [0.17, 0.16], [0.12, 0.32], [0.01, 0.38]], 8); // prettier-ignore
      e.boite('suie', [0, 0.42, -0.16], [0.06, 0.032, 0.025]);
      // Pots de miel posés au pied de la ruche qui s'accumulent.
      const nPots = Math.floor(k * 3.01);
      for (let i = 0; i < nPots; i++)
        e.tour('resine', [-0.14 + i * 0.14, 0, -0.14], [[0.01, 0], [0.045, 0], [0.05, 0.075], [0.035, 0.09]], 6); // prettier-ignore
      if (k > 0.3) e.boite('teinture_jaune', [0.18, 0.35 + k * 0.08, 0], [0.035, 0.14, 0.16]);
    },
  },

  /** 11. Jonc : boîtier de réparation de la Nasse (plaque de coque + sangles). */
  rustine_nasse: {
    id: 'rustine_nasse',
    titre: 'Rustine de la Nasse',
    stades: 5,
    place: {
      pos: [0, 0, 0.43],
      solides: [{ minX: -0.2, maxX: 0.2, minY: 0, maxY: 0.47, minZ: -0.14, maxZ: 0.14 }],
      surfaceY: 0.47,
      cible: [0, 0.49, 0],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      for (const sx of [-0.16, 0.16])
        for (const sz of [-0.11, 0.11])
          e.tige(
            'bois',
            [
              [sx, 0, sz],
              [sx, 0.44, sz],
            ],
            0.018,
            4,
          );
      e.boite('osier_fonce', [0, 0.45, 0], [0.4, 0.04, 0.28]);
      // Plaquette de coque qui passe de fissurée/ouverte à sanglée et soudée à la résine.
      e.boite('cuivre', [0, 0.485, 0], [0.22, 0.03, 0.14]);
      if (k >= 0.25) e.boite('resine', [-0.05, 0.505, 0], [0.1, 0.014, 0.1]);
      if (k >= 0.5) e.boite('toile_ciree', [0.06, 0.505, 0], [0.06, 0.016, 0.145]);
      if (k >= 0.75) e.boite('toile_ciree', [-0.06, 0.505, 0], [0.06, 0.016, 0.145]);
      if (k >= 0.99) e.boule('resine', [0, 0.515, 0], [0.04, 0.016, 0.04], 4);
    },
  },

  /** 12. Clisse : vitrine basse d'exposition qui brille au fil du nettoyage. */
  vitrine_eclat: {
    id: 'vitrine_eclat',
    titre: 'Vitrine du musée',
    stades: 5,
    place: {
      pos: [0, 0, 0.44],
      solides: [{ minX: -0.18, maxX: 0.18, minY: 0, maxY: 0.62, minZ: -0.14, maxZ: 0.14 }],
      surfaceY: 0.62,
      cible: [0, 0.62, 0],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      e.boite('bois', [0, 0.22, 0], [0.34, 0.44, 0.26]);
      e.boite('toile_ecrue', [0, 0.45, 0], [0.3, 0.025, 0.22]);
      // Relique sous la cloche (cuillère/navette dorée).
      e.boule(k > 0.5 ? 'ivoire' : 'corde', [0, 0.52, 0], [0.065, 0.045, 0.045], 5);
      // Cloche vitrée qui s'éclaircit (moins de plaques de poussière).
      e.cerceau('bois_clair', [0, 0.46, 0], 0.13, 0.01, 'y', 8, 3);
      e.cerceau('bois_clair', [0, 0.61, 0], 0.12, 0.01, 'y', 8, 3);
      const taches = 4 - Math.floor(k * 4);
      for (let i = 0; i < taches; i++)
        e.boite('corde', [-0.09 + i * 0.06, 0.615, 0], [0.05, 0.01, 0.14]);
      if (k >= 0.75) e.boule('ivoire', [0, 0.625, 0], [0.028, 0.01, 0.028], 4);
    },
  },

  /** 13. Alfa : panier de récolte d'herbes, mousses et fleurs dorées. */
  herbes_cueillies: {
    id: 'herbes_cueillies',
    titre: 'Panier de cueillette',
    stades: 5,
    place: {
      pos: [0, 0, 0.4],
      solides: [{ minX: -0.15, maxX: 0.15, minY: 0, maxY: 0.15, minZ: -0.15, maxZ: 0.15 }],
      surfaceY: 0.17,
      cible: [0, 0.2, 0],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      e.panier([0, 0, 0], 0.11, 0.15, 0.15, 8);
      const couleurs: Couleur[] = [
        'feuille',
        'feuille_claire',
        'lichen',
        'teinture_jaune',
        'resine',
      ];
      const n = Math.floor(k * 5.01);
      for (let i = 0; i < n; i++) {
        const a = i * 1.257;
        e.boule(couleurs[i]!, [Math.cos(a) * 0.06, 0.14 + (i % 2) * 0.025, Math.sin(a) * 0.06], 0.048, 4); // prettier-ignore
      }
    },
  },

  /** 14. Raphia : métier à nœuds sur trépied où les nœuds de son conte s'ajoutent. */
  corde_recit: {
    id: 'corde_recit',
    titre: 'Corde de récit',
    stades: 5,
    place: {
      pos: [0, 0, 0.44],
      solides: [{ minX: -0.18, maxX: 0.18, minY: 0, maxY: 0.44, minZ: -0.12, maxZ: 0.12 }],
      surfaceY: 0.56,
      cible: [0, 0.54, 0],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      ronde(3, (x, z) =>
        e.tige(
          'bois',
          [
            [x * 0.15, 0, z * 0.12],
            [0, 0.44, 0],
          ],
          0.016,
          4,
        ),
      );
      e.tige(
        'bois_clair',
        [
          [-0.2, 0.56, 0],
          [0.2, 0.56, 0],
        ],
        0.014,
        4,
      );
      e.tige(
        'corde',
        [
          [-0.17, 0.49, 0],
          [0.17, 0.49, 0],
        ],
        0.007,
        3,
      );
      const coul: Couleur[] = [
        'teinture_rouge',
        'teinture_indigo',
        'teinture_jaune',
        'ivoire',
        'resine',
      ];
      const n = Math.max(1, Math.floor(k * 5.01));
      for (let i = 0; i < n; i++) e.boule(coul[i]!, [-0.14 + i * 0.07, 0.49, 0], 0.024, 4);
    },
  },

  /** 15. Jute : banc moteur miniature de la Nasse dont les tubes s'alignent. */
  moteur_banc: {
    id: 'moteur_banc',
    titre: 'Banc de réglage',
    stades: 5,
    place: {
      pos: [0, 0, 0.44],
      solides: [{ minX: -0.2, maxX: 0.2, minY: 0, maxY: 0.45, minZ: -0.15, maxZ: 0.15 }],
      surfaceY: 0.46,
      cible: [0, 0.51, 0],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      for (const sx of [-0.17, 0.17])
        for (const sz of [-0.12, 0.12])
          e.tige(
            'suie',
            [
              [sx, 0, sz],
              [sx, 0.42, sz],
            ],
            0.018,
            4,
          );
      e.boite('bois', [0, 0.43, 0], [0.4, 0.04, 0.28]);
      e.tour('cuivre', [-0.12, 0.51, 0], [[0.01, 0], [0.055, 0], [0.06, 0.12], [0.042, 0.24]], 8, [1, 0, 0]); // prettier-ignore
      // Anneaux de serrage qui s'ajoutent et se mettent d'équerre.
      const n = Math.floor(k * 3.01);
      for (let i = 0; i < n; i++)
        e.cerceau('cuivre_vert', [-0.07 + i * 0.07, 0.51, 0], 0.062, 0.01, 'x', 8, 3);
      if (k >= 0.99) e.boule('resine', [0.13, 0.51, 0], 0.025, 4);
    },
  },

  /** 16. Chanvre : pupitre de relevés célestes où les repères s'ajoutent. */
  table_releves: {
    id: 'table_releves',
    titre: 'Table de relevés',
    stades: 5,
    place: {
      pos: [0, 0, 0.44],
      solides: [{ minX: -0.2, maxX: 0.2, minY: 0, maxY: 0.48, minZ: -0.14, maxZ: 0.14 }],
      surfaceY: 0.5,
      cible: [0, 0.52, 0],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      ronde(3, (x, z) =>
        e.tige(
          'bois',
          [
            [x * 0.16, 0, z * 0.14],
            [0, 0.46, 0],
          ],
          0.017,
          4,
        ),
      );
      e.boite('bois_clair', [0, 0.47, 0], [0.38, 0.03, 0.26], { tangage: -0.12 });
      e.boite('toile_ecrue', [0, 0.49, 0], [0.32, 0.012, 0.2], { tangage: -0.12 });
      const pts: readonly (readonly [number, number])[] = [
        [-0.1, -0.04],
        [-0.04, 0.04],
        [0.03, -0.02],
        [0.09, 0.05],
        [0.12, -0.05],
      ];
      const n = Math.max(1, Math.floor(k * 5.01));
      for (let i = 0; i < n; i++)
        e.boule(i === 0 ? 'teinture_rouge' : 'teinture_indigo', [pts[i]![0], 0.505, pts[i]![1]], 0.015, 4); // prettier-ignore
    },
  },

  /** 17. Liane : bourriche de pêche qui se remplit de poissons-rubans. */
  nasse_poissons: {
    id: 'nasse_poissons',
    titre: 'Bourriche à poissons-rubans',
    stades: 5,
    place: {
      pos: [0.22, 0, 0.34],
      solides: [{ minX: -0.14, maxX: 0.14, minY: 0, maxY: 0.14, minZ: -0.14, maxZ: 0.14 }],
      surfaceY: 0.14,
      cible: [0, 0.16, 0],
    },
    faire: (e, p) => {
      const k = Math.max(0, Math.min(1, p));
      e.panier([0, 0, 0], 0.1, 0.135, 0.14, 8);
      const n = Math.floor(k * 4.01);
      for (let i = 0; i < n; i++) {
        const a = i * 1.57;
        e.boite(i % 2 ? 'ivoire' : 'cuivre_vert', [Math.cos(a) * 0.05, 0.135, Math.sin(a) * 0.05], [0.09, 0.018, 0.024], { lacet: a + 0.5 }); // prettier-ignore
      }
    },
  },
};

/** Catalogue des 17 métiers (10 métiers de village + 7 métiers des personnages nommés). */
export const METIERS: readonly MetierDef[] = [
  {
    id: 'tresser',
    titre: 'Tresser un panier',
    geste: 'tresser',
    outil: 'ebauche',
    ouvrage: 'panier_tresse',
    village: true,
    dureeOuvrage_s: 580,
  },
  {
    id: 'marteler',
    titre: 'Marteler le cuivre',
    geste: 'marteler',
    outil: 'marteau',
    ouvrage: 'plaque_cuivre',
    village: true,
    dureeOuvrage_s: 540,
  },
  {
    id: 'touiller',
    titre: 'Touiller la résine',
    geste: 'touiller',
    outil: 'spatule',
    ouvrage: 'resine_cuite',
    village: true,
    dureeOuvrage_s: 520,
  },
  {
    id: 'puiser',
    titre: 'Puiser l’eau',
    geste: 'puiser',
    outil: 'seau',
    ouvrage: 'reserve_eau',
    village: true,
    dureeOuvrage_s: 480,
  },
  {
    id: 'jardiner',
    titre: 'Jardiner',
    geste: 'jardiner',
    outil: 'plantoir',
    ouvrage: 'plants_mousse',
    village: true,
    dureeOuvrage_s: 540,
  },
  {
    id: 'balayer',
    titre: 'Balayer',
    geste: 'balayer',
    outil: 'balai',
    ouvrage: 'tas_propre',
    village: true,
    dureeOuvrage_s: 480,
  },
  {
    id: 'reparer_toit',
    titre: 'Réparer un toit',
    geste: 'reparer_toit',
    outil: 'maillet',
    ouvrage: 'toit_retresse',
    village: true,
    dureeOuvrage_s: 540,
  },
  {
    id: 'tourner_pot',
    titre: 'Tourner un pot',
    geste: 'tourner_pot',
    outil: 'ebauchoir',
    ouvrage: 'pot_argile',
    village: true,
    dureeOuvrage_s: 540,
  },
  {
    id: 'etendre_toile',
    titre: 'Étendre une toile',
    geste: 'etendre_toile',
    outil: 'pince_toile',
    ouvrage: 'toile_tendue',
    village: true,
    dureeOuvrage_s: 420,
  },
  {
    id: 'soigner_ruches',
    titre: 'Soigner les ruches',
    geste: 'soigner_ruches',
    outil: 'enfumoir',
    ouvrage: 'cadres_miel',
    village: true,
    dureeOuvrage_s: 540,
  },
  {
    id: 'reparer_nasse',
    titre: 'Réparer la Nasse',
    geste: 'reparer_nasse',
    outil: 'cle_cuivre',
    ouvrage: 'rustine_nasse',
    village: false,
    dureeOuvrage_s: 600,
  },
  {
    id: 'epousseter',
    titre: 'Épousseter les vitrines',
    geste: 'epousseter',
    outil: 'plumeau',
    ouvrage: 'vitrine_eclat',
    village: false,
    dureeOuvrage_s: 500,
  },
  {
    id: 'cueillir',
    titre: 'Cueillir',
    geste: 'cueillir',
    outil: 'cueilloir',
    ouvrage: 'herbes_cueillies',
    village: false,
    dureeOuvrage_s: 520,
  },
  {
    id: 'preparer_recit',
    titre: 'Préparer son récit',
    geste: 'preparer_recit',
    outil: 'tablette_noeuds',
    ouvrage: 'corde_recit',
    village: false,
    dureeOuvrage_s: 600,
  },
  {
    id: 'regler_moteur',
    titre: 'Régler le moteur',
    geste: 'regler_moteur',
    outil: 'cle_reglage',
    ouvrage: 'moteur_banc',
    village: false,
    dureeOuvrage_s: 420,
  },
  {
    id: 'observer_ciel',
    titre: 'Observer le ciel',
    geste: 'observer_ciel',
    outil: 'lunette',
    ouvrage: 'table_releves',
    village: false,
    dureeOuvrage_s: 600,
  },
  {
    id: 'pecher',
    titre: 'Pêcher les poissons-rubans',
    geste: 'pecher',
    outil: 'canne',
    ouvrage: 'nasse_poissons',
    village: false,
    dureeOuvrage_s: 180,
  },
];

export const METIER_PAR_GESTE: Readonly<Record<string, MetierDef>> = Object.fromEntries(
  METIERS.map((m) => [m.geste, m]),
);

/** Métiers typiques par quartier de Claie (les 10 métiers y figurent tous). */
export const METIERS_PAR_QUARTIER: Readonly<Record<QuartierMetier, readonly string[]>> = {
  place: ['balayer', 'etendre_toile', 'tresser', 'touiller', 'marteler'],
  riviere: ['puiser', 'etendre_toile', 'balayer', 'tresser', 'jardiner'],
  ateliers: ['marteler', 'touiller', 'tourner_pot', 'reparer_toit', 'tresser'],
  jardins: ['jardiner', 'soigner_ruches', 'puiser', 'balayer', 'tresser'],
  rampe: ['marteler', 'reparer_toit', 'balayer', 'touiller', 'etendre_toile'],
  maisons: [
    'balayer',
    'etendre_toile',
    'reparer_toit',
    'tresser',
    'tourner_pot',
    'touiller',
    'jardiner',
  ],
};

/** Quartier associé à chaque point d'intérêt de `content/pnj.json`. */
export function quartierDePoint(lieu: string): QuartierMetier {
  if (lieu.startsWith('place_')) return 'place';
  if (lieu === 'gue' || lieu === 'berge' || lieu === 'moulin') return 'riviere';
  if (lieu === 'ateliers' || lieu === 'atelier_jonc' || lieu === 'belvedere') return 'ateliers';
  if (lieu === 'jardins' || lieu === 'ruches' || lieu === 'combe_saules') return 'jardins';
  if (lieu === 'rampe' || lieu === 'rampe_pied' || lieu === 'crete') return 'rampe';
  return 'maisons';
}

/** Points actifs des outils pour les contrôles automatiques (ni flottement, ni traversée). */
export const CONTACTS_OUTILS: readonly ContactOutil[] = [
  {
    geste: 'marteler',
    outil: 'marteau',
    ouvrage: 'plaque_cuivre',
    pointe: [0, 0.3, 0.06],
    contactMax_m: 0.08,
    penetrationMax_m: 0.03,
  },
  {
    geste: 'touiller',
    outil: 'spatule',
    ouvrage: 'resine_cuite',
    pointe: [0, 0.48, 0],
    contactMax_m: 0.14,
    penetrationMax_m: 0.03,
    creux: true,
  },
  {
    geste: 'puiser',
    outil: 'seau',
    ouvrage: 'reserve_eau',
    pointe: [0, 0.0, 0],
    contactMax_m: 0.14,
    penetrationMax_m: 0.03,
    creux: true,
  },
  {
    geste: 'jardiner',
    outil: 'plantoir',
    ouvrage: 'plants_mousse',
    pointe: [0, 0.36, 0],
    contactMax_m: 0.09,
    penetrationMax_m: 0.03,
  },
  {
    geste: 'balayer',
    outil: 'balai',
    ouvrage: 'tas_propre',
    pointe: [0, 0.55, 0],
    contactMax_m: 0.08,
    penetrationMax_m: 0.03,
  },
  {
    geste: 'reparer_toit',
    outil: 'maillet',
    ouvrage: 'toit_retresse',
    pointe: [0, 0.31, 0],
    contactMax_m: 0.09,
    penetrationMax_m: 0.03,
  },
  {
    geste: 'tourner_pot',
    outil: 'ebauchoir',
    ouvrage: 'pot_argile',
    pointe: [0, 0.27, 0],
    contactMax_m: 0.09,
    penetrationMax_m: 0.03,
  },
  {
    geste: 'etendre_toile',
    outil: 'pince_toile',
    ouvrage: 'toile_tendue',
    pointe: [0, 0.28, 0],
    contactMax_m: 0.12,
    penetrationMax_m: 0.03,
  },
  {
    geste: 'soigner_ruches',
    outil: 'enfumoir',
    ouvrage: 'cadres_miel',
    pointe: [0, 0.24, 0],
    contactMax_m: 0.15,
    penetrationMax_m: 0.03,
  },
  {
    geste: 'reparer_nasse',
    outil: 'cle_cuivre',
    ouvrage: 'rustine_nasse',
    pointe: [0, 0.3, 0],
    contactMax_m: 0.09,
    penetrationMax_m: 0.03,
  },
  {
    geste: 'epousseter',
    outil: 'plumeau',
    ouvrage: 'vitrine_eclat',
    pointe: [0, 0.35, 0],
    contactMax_m: 0.12,
    penetrationMax_m: 0.02,
  },
  {
    geste: 'cueillir',
    outil: 'cueilloir',
    ouvrage: 'herbes_cueillies',
    pointe: [0, 0.28, 0.02],
    contactMax_m: 0.1,
    penetrationMax_m: 0.03,
  },
  {
    geste: 'regler_moteur',
    outil: 'cle_reglage',
    ouvrage: 'moteur_banc',
    pointe: [0, 0.32, 0],
    contactMax_m: 0.09,
    penetrationMax_m: 0.03,
  },
];
