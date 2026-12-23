import type { Couleur, Recette } from './kit';

const PI = Math.PI;
/** Ce que le village a tiré des épaves : cuivre, verre, vieux métal. */
// prettier-ignore
export const RECUPERATION: Record<string, Recette> = {
  roue_dentee: { titre: 'Grande roue dentée couchée', famille: 'recuperation', ou: { rampe: 1, ateliers: 1, musee: 1 }, solide: 'cyl', faire: (e) => {
    e.tour('cuivre_vert', [0, 0, 0], [[0.2, 0], [0.42, 0], [0.42, 0.09], [0.2, 0.09], [0.2, 0]], 18);
    e.ronde(12, (a) => e.boite('cuivre_vert', [Math.cos(a) * 0.45, 0.045, Math.sin(a) * 0.45], [0.1, 0.085, 0.1], { lacet: -a }));
    e.ronde(4, (a) => e.boite('cuivre', [Math.cos(a) * 0.12, 0.045, Math.sin(a) * 0.12], [0.2, 0.05, 0.05], { lacet: -a }));
    e.tour('cuivre', [0, 0, 0], [[0.07, 0], [0.07, 0.12], [0.03, 0.12], [0.03, 0.05]], 9);
    e.boule('feuille', [0.24, 0.09, 0.2], [0.1, 0.035, 0.08], 5, 0.2);
  } },
  hublot: { titre: 'Hublot sur chevalet', famille: 'recuperation', ou: { musee: 1, ateliers: 1 }, solide: 'box', faire: (e) => {
    e.pose([0, 0.46, 0], { tangage: -0.22 }, () => { e.cerceau('cuivre', [0, 0, 0], 0.27, 0.04, 'z', 18, 6); e.tour('teinture_indigo', [0, 0, -0.01], [[0.25, 0], [0.01, 0.025]], 16, [0, 0, 1]); e.ronde(8, (a) => e.boule('cuivre_vert', [Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0.042], 0.018, 3)); });
    for (const s of [-1, 1]) e.tige('bois', [[s * 0.2, 0, 0.18], [s * 0.15, 0.72, -0.14]], 0.022);
    e.tige('bois', [[0, 0, -0.36], [0, 0.68, -0.13]], 0.022); e.tige('bois', [[-0.24, 0.17, 0.12], [0.24, 0.17, 0.12]], 0.022);
  } },
  bidons: { titre: 'Bidons cabossés', famille: 'recuperation', ou: { rampe: 2, ateliers: 1 }, solide: 'cyl', faire: (e) => {
    (['cuivre_vert', 'toile_ocre', 'teinture_indigo'] as Couleur[]).forEach((c, i) => { const h = 0.42 + i * 0.07; e.pose([Math.cos(i * 2.1) * 0.19, 0, Math.sin(i * 2.1) * 0.19], { lacet: i }, () => { e.tour(c, [0, 0, 0], [[0.01, 0], [0.15, 0], [0.155, h * 0.3], [0.14, h * 0.35], [0.155, h * 0.4], [0.15, h], [0.05, h + 0.02], [0.05, h + 0.06], [0.01, h + 0.06]], 11); e.tige('suie', [[-0.08, h, 0], [-0.05, h + 0.09, 0], [0.05, h + 0.09, 0], [0.08, h, 0]], 0.01, 4); }); });
  } },
  tuyau_coude: { titre: 'Coude de tuyau et vanne', famille: 'recuperation', ou: { ateliers: 1, riviere: 1 }, solide: 'box', faire: (e) => {
    e.tige('cuivre', [[-0.5, 0.12, 0], [0.1, 0.12, 0], [0.3, 0.2, 0], [0.34, 0.62, 0]], 0.085, 9, 4);
    for (const x of [-0.5, -0.12]) e.tour('cuivre_vert', [x, 0.12, 0], [[0.08, -0.025], [0.125, -0.025], [0.125, 0.025], [0.08, 0.025]], 10, [1, 0, 0]);
    e.tour('cuivre_vert', [0.34, 0.6, 0], [[0.08, 0], [0.13, 0], [0.13, 0.04], [0.05, 0.04], [0.01, 0.0]], 10);
    e.tige('suie', [[-0.3, 0.2, 0], [-0.3, 0.36, 0]], 0.018); e.cerceau('teinture_rouge', [-0.3, 0.36, 0], 0.1, 0.014, 'y', 12, 4); e.ronde(2, (a) => e.tige('teinture_rouge', [[-0.3 - Math.cos(a / 2) * 0.1, 0.36, -Math.sin(a / 2) * 0.1], [-0.3 + Math.cos(a / 2) * 0.1, 0.36, Math.sin(a / 2) * 0.1]], 0.01, 4));
  } },
  tableau_cadrans: { titre: 'Tableau de cadrans muet', famille: 'recuperation', ou: { musee: 2, ateliers: 1 }, solide: 'box', faire: (e) => {
    e.boite('bois', [0, 0.06, 0], [0.62, 0.12, 0.34]);
    e.pose([0, 0.42, 0], { tangage: -0.2 }, () => { e.boite('cuivre_vert', [0, 0, 0], [0.6, 0.6, 0.1]);
      for (const [x, y, r] of [[-0.14, 0.13, 0.11], [0.15, 0.15, 0.08], [0.14, -0.05, 0.07]] as const) { e.tour('ivoire', [x, y, 0.05], [[r, 0], [r, 0.014], [0.01, 0.014]], 12, [0, 0, 1]); e.cerceau('cuivre', [x, y, 0.062], r, 0.012, 'z', 12, 4); e.boite('teinture_rouge', [x, y, 0.07], [0.008, r * 1.3, 0.004], { roulis: e.entre(-2, 2) }); }
      for (let i = 0; i < 5; i++) e.tour(i % 2 ? 'teinture_jaune' : 'suie', [-0.2 + i * 0.1, -0.2, 0.05], [[0.022, 0], [0.018, 0.03], [0.004, 0.034]], 6, [0, 0, 1]); });
  } },
  caisson: { titre: 'Caisson de survie ouvert', famille: 'recuperation', ou: { rampe: 1, musee: 1 }, solide: 'box', faire: (e) => {
    e.boite('teinture_jaune', [0, 0.15, 0], [0.7, 0.3, 0.42]); e.boite('suie', [0, 0.302, 0], [0.62, 0.006, 0.34]);
    e.pose([0, 0.31, -0.2], { tangage: -1.15 }, () => { e.boite('teinture_jaune', [0, 0.03, 0.2], [0.7, 0.06, 0.42]); e.boite('ivoire', [0, -0.002, 0.2], [0.5, 0.01, 0.2]); });
    for (const x of [-0.33, 0.33]) for (const z of [-0.19, 0.19]) e.boite('suie', [x, 0.15, z], [0.07, 0.31, 0.07]);
    e.tour('toile_ecrue', [-0.2, 0.33, 0.04], [[0.055, 0], [0.055, 0.24]], 8, [1, 0, 0]); e.boite('teinture_rouge', [0.18, 0.33, 0.05], [0.14, 0.07, 0.12], { lacet: 0.3 });
  } },
  antenne_plat: { titre: 'Parabole devenue abreuvoir', famille: 'recuperation', ou: { jardins: 1, riviere: 1 }, solide: 'cyl', faire: (e) => {
    e.tour('cuivre_vert', [0, 0.1, 0], [[0.04, 0], [0.3, 0.06], [0.52, 0.2], [0.5, 0.21], [0.3, 0.09], [0.02, 0.05]], 16);
    e.tour('toile_ciree', [0, 0.25, 0], [[0.42, 0], [0.01, 0.003]], 16);
    e.ronde(3, (a) => e.boule('pierre', [Math.cos(a) * 0.2, 0.06, Math.sin(a) * 0.2], [0.13, 0.08, 0.1], 5, 0.15));
    e.boule('feuille_claire', [0.2, 0.26, 0.1], [0.07, 0.01, 0.06], 4); e.boule('feuille_claire', [0.09, 0.26, 0.2], [0.05, 0.01, 0.05], 4);
  } },
  helice: { titre: 'Pale de ventilateur plantée', famille: 'recuperation', ou: { rampe: 1, hune: 1, jardins: 1 }, solide: 'cyl', faire: (e) => {
    e.tige('bois', [[0, 0, 0], [0, 1.05, 0]], [0.04, 0.03], 7); e.tour('cuivre', [0, 1.05, -0.05], [[0.01, 0], [0.07, 0], [0.07, 0.11], [0.01, 0.15]], 10, [0, 0, 1]);
    for (let i = 0; i < 5; i++) e.pose([0, 1.05, 0.02], { roulis: (i * 2 * PI) / 5 }, () => e.m.nappe(i % 2 ? 'cuivre_vert' : 'toile_ocre', 4, 2, (u, v) => ({ x: (v - 0.5) * (0.07 + 0.13 * Math.sin(u * 2.4)), y: 0.06 + u * 0.34, z: (v - 0.5) * 0.09 })));
  } },
  scaphandre: { titre: 'Vieux casque sur piquet', famille: 'recuperation', ou: { musee: 1, rampe: 1 }, faire: (e) => {
    e.tige('bois', [[0, 0, 0], [0, 0.8, 0]], 0.028, 6); e.tour('bois', [0, 0, 0], [[0.17, 0], [0.15, 0.05], [0.03, 0.06]], 10);
    e.tour('cuivre', [0, 0.74, 0], [[0.14, 0], [0.16, 0.03], [0.13, 0.05]], 12); e.boule('ivoire', [0, 0.92, 0], [0.17, 0.17, 0.17], 8);
    e.boule('teinture_indigo', [0, 0.93, 0.05], [0.135, 0.11, 0.135], 7); e.cerceau('cuivre', [0, 0.93, 0.105], 0.122, 0.014, 'z', 14, 4);
    e.boule('feuille', [0.05, 1.08, -0.03], [0.07, 0.03, 0.06], 4, 0.2);
  } },
  bobine_cable: { titre: 'Touret de câble', famille: 'recuperation', ou: { rampe: 2, ateliers: 1 }, solide: 'cyl', faire: (e) => {
    for (const y of [0, 0.42]) e.tour('bois_clair', [0, y, 0], [[0.03, 0], [0.38, 0], [0.38, 0.045], [0.03, 0.045]], 16);
    e.tour('suie', [0, 0.045, 0], [[0.24, 0], [0.26, 0.06], [0.24, 0.12], [0.26, 0.18], [0.24, 0.25], [0.26, 0.31], [0.24, 0.375]], 14);
    e.tige('suie', [[0.24, 0.12, 0.05], [0.42, 0.03, 0.14], [0.5, 0.02, -0.1], [0.42, 0.02, -0.3]], 0.018, 5, 4);
    e.ronde(4, (a) => e.boule('cuivre', [Math.cos(a) * 0.12, 0.466, Math.sin(a) * 0.12], 0.018, 3));
  } },
  lampe_epave: { titre: 'Phare d’épave réparé', famille: 'recuperation', ou: { hune: 1, rampe: 1 }, faire: (e) => {
    e.ronde(3, (a) => e.tige('suie', [[Math.cos(a) * 0.27, 0, Math.sin(a) * 0.27], [0, 0.62, 0]], 0.016));
    e.pose([0, 0.72, 0], { tangage: -0.15 }, () => { e.tour('cuivre_vert', [0, 0, -0.14], [[0.01, 0], [0.09, 0.03], [0.14, 0.16], [0.16, 0.24], [0.14, 0.24]], 12, [0, 0, 1]); e.tour('teinture_jaune', [0, 0, 0.08], [[0.14, 0], [0.01, 0.035]], 12, [0, 0, 1]); e.cerceau('cuivre', [0, 0, 0.1], 0.155, 0.014, 'z', 12, 4); });
  } },
  carillon_tubes: { titre: 'Carillon de tubes', famille: 'recuperation', ou: { hune: 1, place: 1, hamac: 1 }, faire: (e) => {
    for (const s of [-1, 1]) e.tige('bois', [[s * 0.38, 0, 0], [s * 0.32, 1.15, 0]], 0.024); e.tige('bois', [[-0.42, 1.12, 0], [0, 1.17, 0], [0.42, 1.12, 0]], 0.022, 5, 3);
    for (let i = 0; i < 7; i++) { const x = -0.24 + i * 0.08; const l = 0.62 - i * 0.055; e.tige('corde', [[x, 1.14, 0], [x, 0.98, 0]], 0.004, 3); e.tige(i % 2 ? 'cuivre_vert' : 'cuivre', [[x, 0.98, 0], [x, 0.98 - l, 0]], 0.02, 6); }
  } },
  chaise_pilote: { titre: 'Siège de pilote en exil', famille: 'recuperation', ou: { place: 1, hune: 1 }, solide: 'box', faire: (e) => {
    e.boite('suie', [0, 0.03, 0], [0.42, 0.06, 0.42]); e.tour('cuivre', [0, 0.06, 0], [[0.07, 0], [0.05, 0.06], [0.05, 0.24]], 9);
    e.m.bloc('toile_ocre', { x: 0, y: 0.36, z: 0 }, { x: 0.24, y: 0.07, z: 0.24 }, undefined, 0.35, 6);
    e.pose([0, 0.42, -0.22], { tangage: -0.2 }, () => { e.m.bloc('toile_ocre', { x: 0, y: 0.32, z: 0 }, { x: 0.23, y: 0.32, z: 0.06 }, undefined, 0.35, 6); e.m.bloc('teinture_rouge', { x: 0, y: 0.7, z: 0 }, { x: 0.13, y: 0.075, z: 0.055 }, undefined, 0.4, 5); });
    for (const s of [-1, 1]) e.tige('suie', [[s * 0.24, 0.34, -0.15], [s * 0.28, 0.55, -0.12], [s * 0.28, 0.55, 0.14]], 0.02, 5, 2);
  } },
  bocaux_vis: { titre: 'Casier de vis triées', famille: 'recuperation', ou: { ateliers: 2 }, faire: (e) => {
    e.boite('bois', [0, 0.02, 0], [0.5, 0.04, 0.36]); for (const s of [-1, 1]) { e.boite('bois_clair', [0, 0.06, s * 0.18], [0.5, 0.12, 0.016]); e.boite('bois_clair', [s * 0.25, 0.06, 0], [0.016, 0.12, 0.36]); }
    for (const x of [-0.085, 0.085]) e.boite('bois_clair', [x, 0.06, 0], [0.012, 0.1, 0.35]); e.boite('bois_clair', [0, 0.06, 0], [0.49, 0.1, 0.012]);
    const c: Couleur[] = ['cuivre', 'cuivre_vert', 'suie', 'pierre', 'resine', 'cuivre'];
    for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) e.tour(c[i]!, [-0.167 + (i % 3) * 0.167 + e.entre(-0.05, 0.05), 0.045, (i < 3 ? -0.09 : 0.09) + e.entre(-0.05, 0.05)], [[0.016, 0], [0.016, 0.018], [0.003, 0.02]], 6, [e.entre(-0.4, 0.4), 1, e.entre(-0.4, 0.4)]);
  } },
};
