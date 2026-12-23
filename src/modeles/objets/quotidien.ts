import type { Couleur, Recette } from './kit';

const PI = Math.PI;
/** La vie de tous les jours : cuisine, repos, jeux. */
// prettier-ignore
export const QUOTIDIEN: Record<string, Recette> = {
  cruche: { titre: 'Cruche vernissée', famille: 'quotidien', ou: { place: 1, hamac: 1 }, faire: (e) => {
    e.tour('argile', [0, 0, 0], [[0.02, 0], [0.09, 0], [0.13, 0.1], [0.12, 0.2], [0.06, 0.28], [0.08, 0.34], [0.06, 0.34], [0.05, 0.28]], 12);
    e.tour('teinture_indigo', [0, 0.12, 0], [[0.133, 0], [0.134, 0.05]], 12);
    e.tige('argile', [[0.07, 0.31, 0], [0.17, 0.29, 0], [0.18, 0.2, 0], [0.12, 0.13, 0]], 0.014, 5, 2);
  } },
  jarre: { titre: 'Grande jarre à grain', famille: 'quotidien', ou: { jardins: 1, ateliers: 1, place: 1 }, solide: 'cyl', faire: (e) => {
    e.tour('argile', [0, 0, 0], [[0.02, 0], [0.18, 0], [0.31, 0.25], [0.32, 0.45], [0.2, 0.68], [0.22, 0.74], [0.17, 0.74], [0.16, 0.66]], 14);
    e.tour('toile_ecrue', [0, 0.72, 0], [[0.23, 0], [0.21, 0.05], [0.02, 0.08]], 14);
    e.cerceau('corde', [0, 0.7, 0], 0.205, 0.016, 'y', 14, 4);
    e.cerceau('osier_fonce', [0, 0.45, 0], 0.325, 0.014, 'y', 14, 4);
  } },
  amphore_couchee: { titre: 'Amphore sur son berceau', famille: 'quotidien', ou: { rampe: 1, riviere: 1 }, solide: 'box', faire: (e) => {
    e.tour('argile', [-0.38, 0.27, 0], [[0.02, 0], [0.06, 0.04], [0.19, 0.25], [0.18, 0.42], [0.07, 0.6], [0.07, 0.72], [0.1, 0.76], [0.05, 0.76]], 12, [1, 0, 0]);
    for (const x of [-0.2, 0.1]) for (const s of [-1, 1]) e.boite('bois', [x, 0.13, s * 0.09], [0.06, 0.32, 0.05], { tangage: s * 0.6 });
    for (const s of [-1, 1]) e.tige('argile', [[0.24, 0.33, s * 0.03], [0.2, 0.42, s * 0.1], [0.07, 0.4, s * 0.13]], 0.016, 5, 2);
  } },
  pile_bols: { titre: 'Pile de bols', famille: 'quotidien', ou: { place: 2 }, faire: (e) => {
    (['argile', 'teinture_indigo', 'ivoire', 'cuivre_vert', 'teinture_rouge'] as Couleur[]).forEach((c, i) =>
      e.tour(c, [e.entre(-0.01, 0.01), i * 0.045, e.entre(-0.01, 0.01)], [[0.02, 0], [0.05, 0], [0.11 - i * 0.005, 0.07], [0.1 - i * 0.005, 0.07], [0.02, 0.02]], 10));
  } },
  marmite: { titre: 'Marmite sur trépied', famille: 'quotidien', ou: { place: 1, ateliers: 1, hamac: 1 }, solide: 'cyl', faire: (e) => {
    e.ronde(3, (a) => e.tige('suie', [[Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34], [0, 0.95, 0]], 0.02));
    e.tige('suie', [[0, 0.95, 0], [0, 0.6, 0]], 0.01);
    e.tour('cuivre', [0, 0.24, 0], [[0.02, 0], [0.14, 0.03], [0.2, 0.14], [0.19, 0.24], [0.21, 0.26], [0.17, 0.25]], 12);
    e.tour('resine', [0, 0.45, 0], [[0.175, 0], [0.01, 0.01]], 12);
    e.tige('suie', [[-0.19, 0.48, 0], [0, 0.62, 0], [0.19, 0.48, 0]], 0.01, 4, 3);
    e.ronde(6, (a) => e.boule('pierre', [Math.cos(a) * 0.2, 0.04, Math.sin(a) * 0.2], [0.07, 0.05, 0.06], 4, 0.2));
  } },
  theiere: { titre: 'Théière et ses tasses', famille: 'quotidien', ou: { place: 2, hamac: 1 }, faire: (e) => {
    e.tour('bois_clair', [0, 0, 0], [[0.01, 0.0], [0.24, 0], [0.25, 0.025], [0.23, 0.02], [0.01, 0.02]], 14);
    e.tour('cuivre', [0, 0.02, 0], [[0.05, 0], [0.09, 0.04], [0.09, 0.09], [0.04, 0.13], [0.015, 0.14], [0.018, 0.165], [0.005, 0.17]], 10);
    e.tige('cuivre', [[0.08, 0.06, 0], [0.13, 0.09, 0], [0.15, 0.14, 0]], [0.018, 0.009], 5, 2);
    e.tige('osier_fonce', [[-0.07, 0.11, 0], [-0.05, 0.21, 0], [0.05, 0.21, 0], [0.07, 0.11, 0]], 0.009, 5, 2);
    for (const [x, z] of [[0.05, 0.16], [-0.13, 0.11], [-0.1, -0.14]] as const) e.tour('ivoire', [x, 0.02, z], [[0.02, 0], [0.035, 0.05], [0.028, 0.05], [0.01, 0.015]], 8);
  } },
  plateau_fruits: { titre: 'Plateau de fruits', famille: 'quotidien', ou: { place: 2, jardins: 1 }, faire: (e) => {
    e.tour('osier_clair', [0, 0, 0], [[0.02, 0], [0.2, 0.01], [0.26, 0.07], [0.24, 0.07], [0.18, 0.03], [0.02, 0.03]], 14);
    const c: Couleur[] = ['teinture_rouge', 'teinture_jaune', 'feuille_claire', 'chapeau', 'resine'];
    for (let i = 0; i < 9; i++) { const a = i * 2.4; const r = 0.05 * Math.sqrt(i); e.boule(c[i % 5]!, [Math.cos(a) * r, 0.075 + (i < 3 ? 0.055 : 0), Math.sin(a) * r], [0.048, 0.044, 0.048], 5); }
    e.feuille('feuille', [0, 0.13, 0], 1, 0.12, 0.05);
  } },
  corbeille_pains: { titre: 'Corbeille de pains', famille: 'quotidien', ou: { place: 2 }, faire: (e) => {
    e.panier([0, 0, 0], 0.18, 0.24, 0.16);
    for (let i = 0; i < 6; i++) e.pose([e.entre(-0.1, 0.1), 0.15 + (i > 3 ? 0.06 : 0), e.entre(-0.1, 0.1)], { lacet: i * 1.1 }, () => e.boule(i % 2 ? 'resine' : 'toile_ocre', [0, 0, 0], [0.11, 0.045, 0.05], 5));
  } },
  bougeoir: { titre: 'Bougeoir à trois branches', famille: 'quotidien', ou: { musee: 1, hamac: 1, place: 1 }, faire: (e) => {
    e.tour('cuivre', [0, 0, 0], [[0.01, 0], [0.11, 0], [0.1, 0.02], [0.02, 0.05], [0.015, 0.3], [0.03, 0.32], [0.01, 0.33]], 10);
    e.ronde(3, (a) => { const [x, z] = [Math.cos(a) * 0.13, Math.sin(a) * 0.13];
      e.tige('cuivre', [[0, 0.22, 0], [x * 0.7, 0.2, z * 0.7], [x, 0.3, z]], 0.009, 4, 2);
      e.tour('ivoire', [x, 0.3, z], [[0.022, 0], [0.022, e.entre(0.07, 0.13)], [0.004, 0.13]], 6); });
  } },
  coussins: { titre: 'Coussins de veillée', famille: 'quotidien', ou: { hamac: 2, place: 1 }, faire: (e) => {
    e.m.bloc('teinture_indigo', { x: 0, y: 0.08, z: 0 }, { x: 0.27, y: 0.08, z: 0.27 }, undefined, 0.45, 6);
    e.pose([0.1, 0.24, 0.02], { lacet: 0.5, roulis: 0.12 }, () => e.m.bloc('teinture_rouge', { x: 0, y: 0, z: 0 }, { x: 0.22, y: 0.075, z: 0.22 }, undefined, 0.45, 6));
    e.pose([-0.3, 0.17, 0.16], { roulis: 1.15 }, () => e.m.bloc('toile_ocre', { x: 0, y: 0, z: 0 }, { x: 0.18, y: 0.06, z: 0.18 }, undefined, 0.45, 6));
  } },
  fauteuil_osier: { titre: 'Fauteuil d’osier', famille: 'quotidien', ou: { place: 1, hamac: 1, jardins: 1 }, solide: 'cyl', faire: (e) => {
    e.tour('osier_clair', [0, 0, 0], [[0.2, 0], [0.16, 0.12], [0.26, 0.26], [0.02, 0.27]], 12);
    e.boule('teinture_rouge', [0, 0.29, 0], [0.22, 0.05, 0.22], 5);
    e.m.nappe('osier_clair', 10, 3, (u, v) => { const a = -0.35 * PI + u * 1.7 * PI; const h = 0.2 + 0.36 * Math.sin(u * PI) ** 0.7; const r = 0.26 + 0.06 * v; return { x: -Math.cos(a) * r, y: 0.24 + v * h, z: Math.sin(a) * r }; });
    e.tige('osier_fonce', Array.from({ length: 11 }, (_, i) => { const u = i / 10; const a = -0.35 * PI + u * 1.7 * PI; return [-Math.cos(a) * 0.32, 0.44 + 0.36 * Math.sin(u * PI) ** 0.7, Math.sin(a) * 0.32] as const; }), 0.02, 5);
    e.cerceau('osier_fonce', [0, 0.02, 0], 0.2, 0.018, 'y', 12, 4);
  } },
  berceau: { titre: 'Berceau à bascule', famille: 'quotidien', ou: { hamac: 1, place: 1 }, solide: 'box', faire: (e) => {
    for (const x of [-0.25, 0.25]) e.tige('bois', [[x, 0.1, -0.26], [x, 0.025, -0.1], [x, 0.025, 0.1], [x, 0.1, 0.26]], 0.024, 5, 3);
    e.m.nappe('osier_clair', 10, 5, (u, v) => { const a = u * 2 * PI; const r = 0.55 + 0.45 * Math.sin((v * PI) / 2); return { x: Math.cos(a) * 0.38 * r, y: 0.08 + 0.26 * v ** 1.6, z: Math.sin(a) * 0.23 * r }; }, { boucleU: true });
    e.boule('toile_ecrue', [0, 0.22, 0], [0.31, 0.09, 0.17], 6);
    e.boule('teinture_jaune', [0.06, 0.26, 0], [0.24, 0.075, 0.165], 6);
    for (const k of [0, 0.35, 0.7]) e.tige('osier_fonce', [[-0.36 + k * 0.22, 0.32, -0.19], [-0.4 + k * 0.4, 0.55 - k * 0.04, -0.1], [-0.4 + k * 0.4, 0.55 - k * 0.04, 0.1], [-0.36 + k * 0.22, 0.32, 0.19]], 0.012, 4, 3);
  } },
  malle_osier: { titre: 'Malle d’osier', famille: 'quotidien', ou: { rampe: 1, hamac: 1, place: 1 }, solide: 'box', faire: (e) => {
    e.boite('osier_clair', [0, 0.16, 0], [0.62, 0.32, 0.36], { pince: -0.04 });
    e.boite('osier_fonce', [0, 0.35, 0], [0.67, 0.07, 0.41], { pince: 0.1 });
    for (const x of [-0.18, 0.18]) e.boite('teinture_rouge', [x, 0.2, 0], [0.05, 0.4, 0.39]);
    for (const s of [-1, 1]) e.tige('corde', [[s * 0.32, 0.22, -0.08], [s * 0.39, 0.2, 0], [s * 0.32, 0.22, 0.08]], 0.013, 4, 2);
    e.boite('cuivre', [0, 0.3, 0.2], [0.07, 0.08, 0.02]);
  } },
  paravent: { titre: 'Paravent tressé', famille: 'quotidien', ou: { place: 1, hamac: 1 }, solide: 'box', faire: (e) => {
    [-1, 0, 1].forEach((i) => e.pose([i * 0.46, 0, i ? 0.05 : -0.05], { lacet: i % 2 ? 0.28 * i : 0 }, () => {
      for (const x of [-0.22, 0.22]) e.boite('bois', [x, 0.55, 0], [0.035, 1.1, 0.035]);
      e.boite('toile_ecrue', [0, 0.6, 0], [0.41, 0.8, 0.012]);
      for (const y of [0.2, 0.6, 1]) e.boite('osier_fonce', [0, y, 0], [0.42, 0.03, 0.03]);
      e.boite(i ? 'teinture_indigo' : 'teinture_rouge', [0, 0.4, 0], [0.412, 0.1, 0.016]);
    }));
  } },
  tapis_rond: { titre: 'Tapis rond', famille: 'quotidien', ou: { place: 1, hamac: 1 }, faire: (e) => {
    (['teinture_rouge', 'toile_ecrue', 'teinture_indigo', 'toile_ocre', 'toile_ecrue'] as Couleur[]).forEach((c, i) => { const r = 0.75 - i * 0.15; e.tour(c, [0, 0.012 + i * 0.002, 0], [[r, -0.012], [r, 0.004], [Math.max(0.01, r - 0.15), 0.006]], 18); });
    e.ronde(18, (a) => e.tige('corde', [[Math.cos(a) * 0.74, 0.012, Math.sin(a) * 0.74], [Math.cos(a) * 0.82, 0.006, Math.sin(a) * 0.82]], 0.008, 3));
  } },
  etagere_bocaux: { titre: 'Étagère à bocaux', famille: 'quotidien', ou: { place: 1, jardins: 1, ateliers: 1 }, solide: 'box', faire: (e) => {
    for (const s of [-1, 1]) e.boite('bois', [s * 0.4, 0.5, 0], [0.04, 1, 0.24]);
    const c: Couleur[] = ['resine', 'cuivre_vert', 'teinture_rouge', 'lichen', 'teinture_jaune', 'argile'];
    for (let k = 0; k < 3; k++) { e.boite('bois_clair', [0, 0.12 + k * 0.33, 0], [0.8, 0.03, 0.24]);
      for (let i = 0; i < 4; i++) { const [r, h] = [e.entre(0.05, 0.08), e.entre(0.11, 0.2)]; const p = [-0.28 + i * 0.185, 0.135 + k * 0.33, e.entre(-0.03, 0.03)] as const;
        e.tour(c[(i + k * 2) % 6]!, p, [[0.01, 0], [r, 0], [r, h * 0.8], [r * 0.7, h]], 7); e.tour('corde', [p[0], p[1] + h, p[2]], [[r * 0.8, -0.01], [r * 0.75, 0.02], [0.01, 0.025]], 7); } }
  } },
  balai: { titre: 'Balai de ramilles', famille: 'quotidien', ou: { place: 1, ateliers: 1 }, faire: (e) => e.pose([0, 0.02, 0], { roulis: 0.16 }, () => {
    e.tige('bois_clair', [[0, 0.25, 0], [0, 1.15, 0]], 0.016);
    e.tour('osier_fonce', [0, 0, 0], [[0.13, 0], [0.1, 0.12], [0.035, 0.32], [0.01, 0.33]], 9);
    e.cerceau('teinture_rouge', [0, 0.26, 0], 0.05, 0.014, 'y', 9, 4);
  }) },
  seau: { titre: 'Seau de bois', famille: 'quotidien', ou: { riviere: 1, jardins: 1, ateliers: 1 }, faire: (e) => {
    e.tour('bois_clair', [0, 0, 0], [[0.01, 0.02], [0.12, 0], [0.16, 0.26], [0.14, 0.26], [0.13, 0.2]], 12);
    e.tour('toile_ciree', [0, 0.2, 0], [[0.132, 0], [0.01, 0.002]], 12);
    for (const y of [0.05, 0.2]) e.cerceau('cuivre', [0, y, 0], 0.124 + y * 0.16, 0.011, 'y', 12, 4);
    e.tige('corde', [[-0.155, 0.25, 0], [-0.1, 0.38, 0], [0.1, 0.38, 0], [0.155, 0.25, 0]], 0.01, 4, 2);
  } },
  arrosoir: { titre: 'Arrosoir de cuivre', famille: 'quotidien', ou: { jardins: 2 }, faire: (e) => {
    e.tour('cuivre', [0, 0, 0], [[0.01, 0], [0.13, 0], [0.13, 0.2], [0.09, 0.25], [0.07, 0.25]], 12);
    e.tige('cuivre', [[0.12, 0.07, 0], [0.25, 0.2, 0], [0.33, 0.31, 0]], [0.028, 0.016]);
    e.tour('cuivre_vert', [0.33, 0.31, 0], [[0.016, 0], [0.05, 0.05], [0.005, 0.06]], 8, [0.6, 0.8, 0]);
    e.tige('cuivre_vert', [[0.06, 0.25, 0], [0, 0.37, 0], [-0.13, 0.33, 0], [-0.13, 0.12, 0]], 0.012, 5, 2);
  } },
  quilles: { titre: 'Jeu de quilles', famille: 'quotidien', ou: { place: 2, hamac: 1 }, faire: (e) => {
    const c: Couleur[] = ['teinture_rouge', 'teinture_jaune', 'teinture_indigo'];
    let i = 0;
    for (let r = 0; r < 3; r++) for (let k = 0; k <= r; k++, i++) {
      const quille = (): void => { e.tour('bois_clair', [0, 0, 0], [[0.01, 0], [0.04, 0], [0.055, 0.09], [0.02, 0.2], [0.032, 0.25], [0.005, 0.28]], 8); e.tour(c[i % 3]!, [0, 0.1, 0], [[0.056, 0], [0.05, 0.035]], 8); };
      if (i === 4) e.pose([0.25, 0.055, 0.3], { roulis: PI / 2, lacet: 0.7 }, quille); else e.pose([r * 0.17, 0, (k - r / 2) * 0.2], {}, quille);
    }
    e.boule('cuivre_vert', [-0.45, 0.075, 0.1], 0.075, 7);
  } },
  bascule: { titre: 'Saute-mouton à bascule', famille: 'quotidien', ou: { place: 1, jardins: 1 }, solide: 'box', faire: (e) => {
    for (const s of [-1, 1]) { e.tige('bois', [[-0.42, 0.14, s * 0.15], [-0.18, 0.03, s * 0.15], [0.18, 0.03, s * 0.15], [0.42, 0.14, s * 0.15]], 0.026, 5, 3); for (const x of [-0.18, 0.18]) e.tige('bois_clair', [[x, 0.04, s * 0.15], [x * 0.8, 0.34, s * 0.07]], 0.022); }
    e.boule('osier_clair', [0, 0.42, 0], [0.3, 0.13, 0.13], 7);
    e.tige('osier_clair', [[0.22, 0.46, 0], [0.33, 0.62, 0]], [0.07, 0.055], 7);
    e.boule('osier_clair', [0.38, 0.67, 0], [0.12, 0.075, 0.07], 6);
    for (const s of [-1, 1]) { e.tige('ivoire', [[0.32, 0.72, s * 0.04], [0.26, 0.82, s * 0.1], [0.33, 0.86, s * 0.12]], [0.018, 0.006], 5, 2); e.boule('suie', [0.42, 0.7, s * 0.058], 0.014, 4); }
    e.boite('teinture_rouge', [-0.03, 0.53, 0], [0.24, 0.05, 0.22], { pince: 0.3 });
    e.tige('corde', [[-0.29, 0.44, 0], [-0.4, 0.36, 0]], [0.02, 0.04]);
  } },
  tambour: { titre: 'Tambour de fête', famille: 'quotidien', ou: { place: 2, hune: 1 }, solide: 'cyl', faire: (e) => {
    e.tour('teinture_rouge', [0, 0.04, 0], [[0.2, 0], [0.25, 0.2], [0.2, 0.4]], 14);
    e.tour('ivoire', [0, 0.44, 0], [[0.215, -0.02], [0.21, 0.01], [0.01, 0.015]], 14);
    for (const y of [0.04, 0.43]) e.cerceau('osier_fonce', [0, y, 0], 0.21, 0.02, 'y', 14, 5);
    e.ronde(10, (a) => { const b = a + PI / 10; e.tige('corde', [[Math.cos(a) * 0.22, 0.05, Math.sin(a) * 0.22], [Math.cos((a + b) / 2) * 0.262, 0.24, Math.sin((a + b) / 2) * 0.262], [Math.cos(b) * 0.22, 0.43, Math.sin(b) * 0.22]], 0.007, 3); });
    for (const s of [-1, 1]) { e.tige('bois_clair', [[-0.12, 0.475, s * 0.04], [0.16, 0.48, s * 0.09]], 0.01, 4); e.boule('toile_ecrue', [0.17, 0.485, s * 0.092], 0.026, 4); }
  } },
  carnets: { titre: 'Pile de carnets noués', famille: 'quotidien', ou: { musee: 1, hune: 1, place: 1 }, faire: (e) => {
    (['teinture_indigo', 'bois', 'cuivre_vert', 'teinture_rouge', 'toile_ocre'] as Couleur[]).forEach((c, i) => { const l = e.entre(-0.35, 0.35); const y = 0.025 + i * 0.05; e.boite('ivoire', [0, y, 0], [0.2, 0.034, 0.27], { lacet: l }); for (const s of [-1, 1]) e.boite(c, [0, y + s * 0.02, 0], [0.215, 0.008, 0.29], { lacet: l }); });
    e.tige('teinture_jaune', [[0, 0.255, -0.15], [0, 0.262, 0], [0.02, 0.255, 0.15], [0.03, 0.06, 0.17]], 0.007, 3);
  } },
  patere: { titre: 'Porte-manteau à branches', famille: 'quotidien', ou: { rampe: 1, place: 1 }, solide: 'cyl', faire: (e) => {
    e.ronde(3, (a) => e.tige('bois', [[Math.cos(a) * 0.22, 0.01, Math.sin(a) * 0.22], [0, 0.18, 0]], 0.022));
    e.tige('bois', [[0, 0.12, 0], [0.02, 0.7, 0.01], [0, 1.25, 0]], [0.03, 0.02], 6, 2);
    e.ronde(4, (a) => e.tige('bois_clair', [[0, 1.05, 0], [Math.cos(a) * 0.14, 1.12, Math.sin(a) * 0.14], [Math.cos(a) * 0.17, 1.23, Math.sin(a) * 0.17]], [0.015, 0.01], 4, 2));
    e.tour('toile_ocre', [0.17, 0.62, 0], [[0.13, 0], [0.09, 0.3], [0.05, 0.52], [0.01, 0.55]], 7);
    e.tour('osier_clair', [-0.17, 1.2, 0], [[0.17, 0], [0.08, 0.02], [0.06, 0.09], [0.01, 0.1]], 10);
  } },
  sablier: { titre: 'Sablier de vingt-deux minutes', famille: 'quotidien', ou: { musee: 1, hune: 1 }, faire: (e) => {
    for (const y of [0.015, 0.41]) e.tour('bois', [0, y, 0], [[0.01, -0.015], [0.13, -0.015], [0.13, 0.015], [0.01, 0.015]], 12);
    e.ronde(3, (a) => e.tige('cuivre', [[Math.cos(a) * 0.11, 0.02, Math.sin(a) * 0.11], [Math.cos(a) * 0.11, 0.41, Math.sin(a) * 0.11]], 0.009, 5));
    e.tour('lichen', [0, 0.03, 0], [[0.085, 0], [0.085, 0.07], [0.012, 0.18], [0.085, 0.3], [0.085, 0.37]], 12);
    e.tour('teinture_jaune', [0, 0.03, 0], [[0.088, 0], [0.088, 0.05], [0.05, 0.1]], 12);
  } },
  plateau_jeu: { titre: 'Table de jeu à pions', famille: 'quotidien', ou: { place: 2 }, solide: 'cyl', faire: (e) => {
    e.tour('bois', [0, 0, 0], [[0.18, 0], [0.05, 0.05], [0.05, 0.34], [0.2, 0.4]], 10);
    e.boite('bois_clair', [0, 0.42, 0], [0.5, 0.04, 0.5]);
    for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) if ((i + k) % 2) e.boite('bois', [-0.18 + i * 0.09, 0.441, -0.18 + k * 0.09], [0.088, 0.004, 0.088]);
    for (let i = 0; i < 6; i++) e.tour(i % 2 ? 'ivoire' : 'teinture_rouge', [-0.18 + Math.floor(e.entre(0, 5)) * 0.09, 0.443, -0.18 + (i % 5) * 0.09], [[0.028, 0], [0.016, 0.03], [0.022, 0.05], [0.004, 0.065]], 6);
  } },
};
