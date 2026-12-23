import type { Couleur, Recette } from './kit';

const PI = Math.PI;
/** Le travail : fil, bois, terre, eau. */
// prettier-ignore
export const ARTISANAT: Record<string, Recette> = {
  rouet_fil: { titre: 'Rouet', famille: 'artisanat', ou: { ateliers: 2 }, solide: 'box', faire: (e) => {
    e.boite('bois', [0, 0.32, 0], [0.8, 0.05, 0.16], { roulis: 0.12 });
    for (const [x, z] of [[-0.3, -0.12], [-0.3, 0.12], [0.33, 0]] as const) e.tige('bois', [[x * 1.15, 0, z * 1.4], [x, 0.31, z * 0.4]], 0.02);
    for (const s of [-1, 1]) e.tige('bois_clair', [[-0.18, 0.3, s * 0.06], [-0.18, 0.68, s * 0.06]], 0.018);
    e.cerceau('osier_fonce', [-0.18, 0.68, 0], 0.29, 0.02, 'z', 18, 5);
    e.ronde(8, (a) => e.tige('bois_clair', [[-0.18, 0.68, 0], [-0.18 + Math.cos(a) * 0.28, 0.68 + Math.sin(a) * 0.28, 0]], 0.01, 4));
    e.tige('bois', [[0.3, 0.36, 0], [0.3, 0.62, 0]], 0.018);
    e.tour('toile_ecrue', [0.3, 0.6, -0.09], [[0.02, 0], [0.05, 0.05], [0.05, 0.12], [0.02, 0.17]], 8, [0, 0, 1]);
    e.tige('toile_ecrue', [[-0.18, 0.97, 0], [0.3, 0.65, 0]], 0.004, 3);
  } },
  devidoir_fil: { titre: 'Dévidoir à écheveau', famille: 'artisanat', ou: { ateliers: 2 }, solide: 'cyl', faire: (e) => {
    e.ronde(3, (a) => e.tige('bois', [[Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22], [0, 0.14, 0]], 0.02));
    e.tige('bois', [[0, 0.1, 0], [0, 0.86, 0]], 0.018);
    e.ronde(6, (a) => { const [x, z] = [Math.cos(a) * 0.27, Math.sin(a) * 0.27]; e.tige('bois_clair', [[0, 0.42, 0], [x, 0.6, z], [0, 0.78, 0]], 0.01, 4); });
    e.m.tube('teinture_rouge', Array.from({ length: 6 }, (_, i) => ({ x: Math.cos((i * PI) / 3) * 0.28, y: 0.6, z: Math.sin((i * PI) / 3) * 0.28 })), 0.035, 6, true);
  } },
  bobines: { titre: 'Bobines de fil', famille: 'artisanat', ou: { ateliers: 3 }, faire: (e) => {
    const c: Couleur[] = ['teinture_rouge', 'teinture_indigo', 'teinture_jaune', 'toile_ecrue', 'cuivre_vert'];
    c.forEach((k, i) => { const f = (): void => { e.tour('bois_clair', [0, 0, 0], [[0.01, 0], [0.075, 0], [0.075, 0.018], [0.03, 0.02], [0.03, 0.18], [0.075, 0.18], [0.075, 0.2], [0.01, 0.2]], 9); e.tour(k, [0, 0.02, 0], [[0.05, 0], [0.068, 0.04], [0.068, 0.12], [0.05, 0.16]], 9); };
      if (i === 4) e.pose([0.2, 0.075, 0.14], { roulis: PI / 2, lacet: 0.6 }, f); else e.pose([(i % 2) * 0.17 - 0.08, 0, Math.floor(i / 2) * 0.17 - 0.08], {}, f); });
  } },
  pelotes: { titre: 'Panier de pelotes', famille: 'artisanat', ou: { ateliers: 2, place: 1 }, faire: (e) => {
    e.panier([0, 0, 0], 0.16, 0.21, 0.18);
    const c: Couleur[] = ['teinture_rouge', 'teinture_jaune', 'teinture_indigo', 'toile_ecrue', 'cuivre_vert', 'toile_ocre'];
    c.forEach((k, i) => { const a = i * 1.25; const p = [i ? Math.cos(a) * 0.105 : 0, i ? 0.17 : 0.22, i ? Math.sin(a) * 0.105 : 0] as const; e.boule(k, p, 0.072, 6); });
    e.tige('teinture_rouge', [[0.02, 0.29, 0.02], [0.18, 0.24, 0.1], [0.24, 0.04, 0.2], [0.4, 0.008, 0.22]], 0.006, 3, 3);
  } },
  quenouilles: { titre: 'Râtelier de quenouilles', famille: 'artisanat', ou: { ateliers: 1 }, solide: 'box', faire: (e) => {
    for (const s of [-1, 1]) e.boite('bois', [s * 0.36, 0.38, 0], [0.04, 0.76, 0.16], { pince: 0.3 });
    for (const y of [0.2, 0.62]) e.boite('bois', [0, y, 0], [0.72, 0.035, 0.06]);
    (['toile_ecrue', 'teinture_jaune', 'toile_ecrue', 'lichen'] as Couleur[]).forEach((c, i) => { const x = -0.24 + i * 0.16; e.tige('bois_clair', [[x, 0.1, 0.06], [x, 0.95, 0.03]], 0.01); e.tour(c, [x, 0.66, 0.045], [[0.015, 0], [0.055, 0.07], [0.05, 0.17], [0.012, 0.27]], 7); });
  } },
  echelle: { titre: 'Échelle de cueillette', famille: 'artisanat', ou: { jardins: 1, ateliers: 1 }, solide: 'box', faire: (e) => {
    for (const s of [-1, 1]) for (const k of [-1, 1]) e.tige('bois_clair', [[s * 0.26, 0, k * 0.36], [s * 0.12, 1.45, k * 0.03]], 0.022);
    for (let i = 1; i < 6; i++) { const t = i / 6; const x = 0.26 - 0.14 * t; e.tige('bois', [[-x, 1.45 * t, 0.36 - 0.33 * t], [x, 1.45 * t, 0.36 - 0.33 * t]], 0.016); }
    e.tige('bois', [[-0.13, 1.45, 0], [0.13, 1.45, 0]], 0.03);
    e.tige('corde', [[0.2, 0.6, 0.22], [0.2, 0.52, 0], [0.2, 0.6, -0.22]], 0.008, 4, 2);
  } },
  brouette: { titre: 'Brouette', famille: 'artisanat', ou: { jardins: 2, ateliers: 1 }, solide: 'box', faire: (e) => {
    e.cerceau('bois', [0.48, 0.16, 0], 0.15, 0.024, 'z', 14, 5);
    e.ronde(3, (a) => e.tige('bois_clair', [[0.48 - Math.cos(a / 2) * 0.14, 0.16 - Math.sin(a / 2) * 0.14, 0], [0.48 + Math.cos(a / 2) * 0.14, 0.16 + Math.sin(a / 2) * 0.14, 0]], 0.012, 4));
    for (const s of [-1, 1]) { e.tige('bois', [[0.5, 0.17, s * 0.06], [-0.1, 0.26, s * 0.17], [-0.62, 0.4, s * 0.22]], 0.022); e.tige('bois', [[-0.2, 0.28, s * 0.18], [-0.24, 0, s * 0.2]], 0.02); }
    e.m.nappe('osier_clair', 12, 3, (u, v) => { const a = u * 2 * PI; const k = 0.75 + 0.35 * v; return { x: 0.02 + Math.cos(a) * 0.32 * k, y: 0.27 + v * 0.2, z: Math.sin(a) * 0.23 * k }; }, { boucleU: true });
    e.boule('feuille', [0.02, 0.38, 0], [0.29, 0.13, 0.2], 6, 0.12);
    for (let i = 0; i < 4; i++) e.boule('resine', [e.entre(-0.15, 0.2), 0.5, e.entre(-0.1, 0.1)], 0.05, 5);
  } },
  chevalet_scie: { titre: 'Chevalet et sa bûche', famille: 'artisanat', ou: { ateliers: 1 }, solide: 'box', faire: (e) => {
    for (const x of [-0.24, 0.24]) for (const s of [-1, 1]) e.tige('bois', [[x, 0, s * 0.24], [x, 0.62, -s * 0.13]], 0.026);
    e.tige('bois', [[-0.26, 0.2, 0], [0.26, 0.2, 0]], 0.018);
    e.tour('bois_clair', [-0.48, 0.52, 0], [[0.01, 0], [0.085, 0], [0.09, 0.5], [0.08, 0.96], [0.01, 0.96]], 9, [1, 0, 0]);
    e.boite('cuivre', [0.33, 0.66, 0], [0.008, 0.14, 0.5], { tangage: 0.2 });
    e.boite('bois', [0.33, 0.6, 0.28], [0.03, 0.14, 0.05]);
  } },
  tonneau: { titre: 'Tonneau cerclé', famille: 'artisanat', ou: { ateliers: 1, rampe: 1, place: 1 }, solide: 'cyl', faire: (e) => {
    e.tour('bois_clair', [0, 0, 0], [[0.01, 0.02], [0.2, 0], [0.26, 0.2], [0.26, 0.42], [0.2, 0.62], [0.18, 0.6], [0.01, 0.59]], 14);
    for (const [y, r] of [[0.07, 0.226], [0.2, 0.262], [0.42, 0.262], [0.55, 0.226]] as const) e.cerceau('cuivre', [0, y, 0], r, 0.012, 'y', 14, 4);
    e.tour('bois', [0.25, 0.14, 0], [[0.025, 0], [0.02, 0.08], [0.005, 0.085]], 6, [1, 0, 0]);
  } },
  caisse: { titre: 'Caisse à claire-voie', famille: 'artisanat', ou: { rampe: 3, ateliers: 1, riviere: 1 }, solide: 'box', faire: (e) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) e.boite('bois', [x * 0.23, 0.2, z * 0.18], [0.045, 0.4, 0.045]);
    for (let i = 0; i < 3; i++) { const y = 0.07 + i * 0.13; for (const s of [-1, 1]) { e.boite('bois_clair', [0, y, s * 0.21], [0.52, 0.09, 0.016]); e.boite('bois_clair', [s * 0.26, y, 0], [0.016, 0.09, 0.42]); } }
    e.boite('bois', [0, 0.03, 0], [0.48, 0.02, 0.38]);
    for (let i = 0; i < 5; i++) e.boule(i % 2 ? 'feuille_claire' : 'teinture_jaune', [e.entre(-0.15, 0.15), 0.34, e.entre(-0.1, 0.1)], 0.075, 5);
  } },
  planches: { titre: 'Pile de planches', famille: 'artisanat', ou: { ateliers: 2, rampe: 1 }, solide: 'box', faire: (e) => {
    for (const x of [-0.4, 0.4]) e.boite('bois', [x, 0.03, 0], [0.07, 0.06, 0.44]);
    for (let y = 0; y < 4; y++) for (let k = 0; k < 3; k++) e.boite((y + k) % 3 ? 'bois_clair' : 'bois', [e.entre(-0.05, 0.05), 0.083 + y * 0.048, -0.15 + k * 0.15], [1.15, 0.04, 0.135], { lacet: e.entre(-0.02, 0.02) });
  } },
  rondins: { titre: 'Tas de rondins', famille: 'artisanat', ou: { ateliers: 1, canopee: 1, hamac: 1 }, solide: 'box', faire: (e) => {
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - r; k++) { const p = [-0.35 + e.entre(-0.03, 0.03), 0.075 + r * 0.128, (k - (3 - r) / 2) * 0.15] as const; e.tour('bois', p, [[0.072, 0], [0.074, 0.7]], 7, [1, 0, 0]); for (const [x, s] of [[0, -1], [0.7, 1]] as const) e.tour('osier_clair', [p[0] + x, p[1], p[2]], [[0.072, 0], [0.005, 0.004]], 7, [s, 0, 0]); }
    for (const s of [-1, 1]) e.tige('bois_clair', [[s * 0.2, 0, 0.33], [s * 0.2, 0.42, 0.36]], 0.018);
  } },
  enclume: { titre: 'Enclume sur billot', famille: 'artisanat', ou: { ateliers: 1, rampe: 1 }, solide: 'cyl', faire: (e) => {
    e.tour('bois', [0, 0, 0], [[0.23, 0], [0.2, 0.05], [0.19, 0.36], [0.01, 0.36]], 11);
    e.boite('suie', [0, 0.39, 0], [0.26, 0.06, 0.18], { pince: 0.3 });
    e.boite('suie', [0, 0.45, 0], [0.13, 0.08, 0.1]);
    e.boite('pierre', [-0.02, 0.52, 0], [0.32, 0.08, 0.14]);
    e.tour('pierre', [0.13, 0.52, 0], [[0.06, 0], [0.045, 0.1], [0.005, 0.2]], 8, [1, 0.1, 0]);
    e.tige('bois_clair', [[-0.1, 0.59, -0.05], [0.13, 0.59, 0.19]], 0.012); e.boite('cuivre', [-0.1, 0.595, -0.05], [0.07, 0.06, 0.13], { lacet: 0.8 });
  } },
  soufflet_forge: { titre: 'Soufflet de forge', famille: 'artisanat', ou: { ateliers: 1 }, faire: (e) => e.pose([0, 0.1, 0], { roulis: 0.05 }, () => {
    for (const [y, r] of [[-0.07, 0], [0.12, 0.2]] as const) e.pose([0, y, 0], { roulis: r }, () => { e.boite('bois', [0, 0, 0], [0.42, 0.022, 0.3], { pince: 0 }); e.boite('bois', [-0.32, 0, 0], [0.24, 0.022, 0.06]); });
    e.m.nappe('toile_ocre', 12, 4, (u, v) => { const a = u * 2 * PI; const k = 1 - 0.14 * Math.abs(Math.sin(v * 2 * PI)); return { x: Math.cos(a) * 0.2 * k, y: -0.06 + v * (0.17 - Math.cos(a) * 0.04 + 0.04), z: Math.sin(a) * 0.145 * k }; }, { boucleU: true });
    e.tour('cuivre', [0.2, -0.04, 0], [[0.045, 0], [0.025, 0.08], [0.015, 0.2]], 8, [1, 0, 0]);
  }) },
  tour_potier: { titre: 'Tour de potier', famille: 'artisanat', ou: { ateliers: 2 }, solide: 'cyl', faire: (e) => {
    e.tour('pierre', [0, 0.04, 0], [[0.01, 0], [0.3, 0], [0.3, 0.07], [0.01, 0.07]], 14);
    e.tige('bois', [[0, 0, 0], [0, 0.5, 0]], 0.03);
    e.tour('bois_clair', [0, 0.48, 0], [[0.02, 0], [0.19, 0], [0.19, 0.03], [0.01, 0.03]], 12);
    e.tour('argile', [0, 0.51, 0], [[0.06, 0], [0.11, 0.07], [0.1, 0.14], [0.06, 0.18], [0.075, 0.21], [0.05, 0.2]], 11);
    e.ronde(3, (a) => e.tige('bois', [[Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], [Math.cos(a) * 0.32, 0.4, Math.sin(a) * 0.32]], 0.022));
    e.cerceau('bois', [0, 0.4, 0], 0.32, 0.022, 'y', 12, 5);
  } },
  pots_empiles: { titre: 'Pots à sécher', famille: 'artisanat', ou: { ateliers: 2, jardins: 1 }, faire: (e) => {
    const pot = (r: number, c: Couleur): void => e.tour(c, [0, 0, 0], [[0.01, 0], [r * 0.65, 0], [r, r * 1.3], [r * 1.12, r * 1.3], [r * 1.12, r * 1.6], [r * 0.9, r * 1.6], [r * 0.6, 0.1 * r]], 9);
    e.pose([-0.13, 0, 0], {}, () => pot(0.11, 'argile')); e.pose([0.13, 0, 0.03], {}, () => pot(0.12, 'argile')); e.pose([0, 0.19, 0.01], {}, () => pot(0.1, 'chapeau')); e.pose([0.02, 0.09, 0.27], { roulis: 1.45, lacet: 0.8 }, () => pot(0.08, 'argile'));
  } },
  presse: { titre: 'Presse à lichen', famille: 'artisanat', ou: { ateliers: 1, jardins: 1 }, solide: 'box', faire: (e) => {
    e.boite('bois', [0, 0.1, 0], [0.55, 0.12, 0.42]);
    for (const s of [-1, 1]) e.boite('bois', [s * 0.24, 0.5, 0], [0.06, 0.8, 0.09]);
    e.boite('bois', [0, 0.88, 0], [0.62, 0.1, 0.13]);
    e.tour('cuivre', [0, 0.45, 0], [[0.03, 0], [0.03, 0.6], [0.05, 0.62], [0.01, 0.64]], 8);
    e.tige('bois_clair', [[-0.24, 1.05, 0.05], [0.24, 1.05, -0.05]], 0.015);
    e.tour('osier_fonce', [0, 0.16, 0], [[0.17, 0], [0.17, 0.22], [0.15, 0.22]], 12); e.tour('lichen', [0, 0.35, 0], [[0.15, 0], [0.01, 0.03]], 12); e.tour('bois', [0, 0.4, 0], [[0.13, 0], [0.13, 0.05], [0.01, 0.06]], 10);
    e.tour('resine', [0, 0, 0.29], [[0.05, 0], [0.09, 0.1], [0.08, 0.1], [0.01, 0.07]], 9);
  } },
  claie_sechage: { titre: 'Claie de séchage', famille: 'artisanat', ou: { jardins: 2, riviere: 1 }, solide: 'box', faire: (e) => {
    for (const x of [-0.42, 0.42]) for (const z of [-0.24, 0.24]) e.tige('bois', [[x, 0, z], [x, 0.56 + (z > 0 ? 0 : 0.14), z]], 0.02);
    for (const z of [-0.24, 0.24]) e.tige('bois', [[-0.45, z > 0 ? 0.53 : 0.67, z], [0.45, z > 0 ? 0.53 : 0.67, z]], 0.018);
    for (let i = 0; i < 9; i++) e.tige('osier_clair', [[-0.4 + i * 0.1, 0.545, 0.26], [-0.4 + i * 0.1, 0.69, -0.26]], 0.009, 3);
    const c: Couleur[] = ['chapeau', 'feuille_claire', 'resine', 'champignon'];
    for (let i = 0; i < 9; i++) { const z = e.entre(-0.18, 0.18); e.boule(c[i % 4]!, [-0.36 + i * 0.09, 0.64 - z * 0.29, z], [0.05, 0.016, 0.045], 4); }
  } },
  ecorces: { titre: 'Rouleaux d’écorce', famille: 'artisanat', ou: { ateliers: 1, musee: 1, canopee: 1 }, faire: (e) => {
    for (const [x, z, y, l] of [[0, -0.1, 0.085, 0.05], [0.03, 0.09, 0.085, -0.04], [-0.02, 0, 0.23, 0.1]] as const) e.pose([x, y, z], { lacet: l }, () => { e.m.nappe('bois', 14, 1, (u, v) => { const a = u * 3.6 * PI; const r = 0.03 + 0.055 * u; return { x: (v - 0.5) * 0.62, y: Math.cos(a) * r, z: Math.sin(a) * r }; }); e.cerceau('corde', [0.14, 0, 0], 0.088, 0.009, 'x', 9, 3); });
  } },
  traineau: { titre: 'Traîneau à gerbes', famille: 'artisanat', ou: { ateliers: 1, jardins: 1 }, solide: 'box', faire: (e) => {
    for (const s of [-1, 1]) { e.tige('bois', [[-0.5, 0.03, s * 0.2], [0.35, 0.03, s * 0.2], [0.55, 0.1, s * 0.2], [0.6, 0.27, s * 0.2]], 0.024, 5, 3); for (const x of [-0.35, 0, 0.3]) e.tige('bois', [[x, 0.03, s * 0.2], [x, 0.17, s * 0.2]], 0.018); }
    for (let i = 0; i < 6; i++) e.boite('bois_clair', [-0.4 + i * 0.15, 0.18, 0], [0.1, 0.022, 0.48]);
    for (const s of [-1, 1]) e.tour(s > 0 ? 'osier_clair' : 'feuille_claire', [-0.38, 0.27, s * 0.11], [[0.11, 0], [0.07, 0.3], [0.12, 0.66]], 8, [1, 0, 0]);
    e.tige('corde', [[0.58, 0.24, -0.2], [0.78, 0.1, 0], [0.58, 0.24, 0.2]], 0.01, 4, 3);
  } },
  charrette: { titre: 'Charrette à bras', famille: 'artisanat', ou: { rampe: 1, place: 1, jardins: 1 }, solide: 'box', faire: (e) => {
    for (const s of [-1, 1]) { e.cerceau('bois', [0, 0.32, s * 0.36], 0.3, 0.026, 'z', 18, 5); e.ronde(8, (a) => e.tige('bois_clair', [[0, 0.32, s * 0.36], [Math.cos(a) * 0.29, 0.32 + Math.sin(a) * 0.29, s * 0.36]], 0.012, 4)); }
    e.tige('bois', [[0, 0.32, -0.42], [0, 0.32, 0.42]], 0.028);
    e.boite('bois_clair', [0, 0.38, 0], [0.95, 0.035, 0.56]);
    for (const s of [-1, 1]) { e.boite('bois_clair', [0, 0.49, s * 0.275], [0.95, 0.15, 0.025]); e.tige('bois', [[0.4, 0.38, s * 0.24], [1.05, 0.3, s * 0.2]], 0.022); }
    e.boite('bois_clair', [-0.47, 0.49, 0], [0.025, 0.15, 0.56]);
    e.tour('toile_ecrue', [-0.2, 0.4, 0.05], [[0.16, 0], [0.19, 0.15], [0.09, 0.32], [0.11, 0.38], [0.01, 0.36]], 9); e.tour('toile_ocre', [0.18, 0.4, -0.08], [[0.14, 0], [0.16, 0.12], [0.07, 0.25], [0.09, 0.3], [0.01, 0.29]], 9);
  } },
  barque: { titre: 'Barque de vannerie', famille: 'artisanat', ou: { riviere: 1 }, solide: 'box', faire: (e) => {
    e.m.nappe('osier_clair', 12, 6, (u, v) => { const x = (u - 0.5) * 2; const l = (1 - x ** 4) ** 0.5; const a = (v - 0.5) * PI; return { x: x * 0.95, y: 0.02 + 0.33 * (1 - Math.cos(a) * l) + 0.12 * x * x * x * x, z: Math.sin(a) * 0.36 * l }; });
    e.m.nappe('osier_fonce', 12, 6, (u, v) => { const x = (u - 0.5) * 2; const l = (1 - x ** 4) ** 0.5; const a = (v - 0.5) * PI; return { x: x * 0.92, y: 0.05 + 0.31 * (1 - Math.cos(a) * l) + 0.12 * x * x * x * x, z: Math.sin(a) * 0.33 * l }; });
    for (const s of [-1, 1]) e.tige('bois', Array.from({ length: 13 }, (_, i) => { const x = i / 6 - 1; return [x * 0.95, 0.355 + 0.12 * x ** 4, s * 0.36 * (1 - x ** 4) ** 0.5] as const; }), 0.02);
    for (const x of [-0.4, 0.3]) e.boite('bois_clair', [x, 0.29, 0], [0.15, 0.025, 0.64]);
    e.tige('bois_clair', [[-0.75, 0.34, 0.08], [0.6, 0.42, -0.12]], 0.015); e.boite('bois_clair', [0.68, 0.425, -0.132], [0.24, 0.015, 0.1], { lacet: 0.15 });
  } },
  rames: { titre: 'Rames contre un pieu', famille: 'artisanat', ou: { riviere: 2 }, faire: (e) => {
    e.tige('bois', [[0, 0, 0], [0.02, 0.95, 0]], [0.05, 0.04], 7); e.cerceau('corde', [0.015, 0.78, 0], 0.052, 0.014, 'y', 8, 4);
    for (const s of [-1, 1]) e.pose([0.22, 0, s * 0.09], { roulis: 0.16, tangage: s * 0.04 }, () => { e.tige('bois_clair', [[0, 0.3, 0], [0, 1.25, 0]], 0.015); e.boule(s > 0 ? 'teinture_rouge' : 'teinture_indigo', [0, 0.2, 0], [0.014, 0.2, 0.07], 5); });
  } },
  casier: { titre: 'Casiers à crabes d’eau douce', famille: 'artisanat', ou: { riviere: 2 }, solide: 'box', faire: (e) => {
    const f = (): void => { for (const x of [-0.24, -0.08, 0.08, 0.24]) e.tige('osier_fonce', [[x, 0, -0.17], [x, 0.17, -0.16], [x, 0.27, 0], [x, 0.17, 0.16], [x, 0, 0.17]], 0.011, 4, 2); for (const [y, z] of [[0.01, -0.17], [0.01, 0.17], [0.16, -0.16], [0.16, 0.16], [0.27, 0], [0.01, 0]] as const) e.tige('osier_clair', [[-0.25, y, z], [0.25, y, z]], 0.009, 4); };
    f(); e.pose([0.04, 0.27, 0], { lacet: 0.35 }, f);
    e.boule('teinture_rouge', [0.42, 0.07, 0.1], 0.07, 6); e.tige('corde', [[0.2, 0.1, 0.18], [0.32, 0.01, 0.2], [0.42, 0.02, 0.12]], 0.008, 3, 2);
  } },
  bouees: { titre: 'Flotteurs de filet', famille: 'artisanat', ou: { riviere: 2, rampe: 1 }, faire: (e) => {
    e.tige('bois', [[0, 0, 0], [0, 0.8, 0]], [0.035, 0.028], 6); e.tige('bois', [[-0.22, 0.72, 0], [0.22, 0.72, 0]], 0.018);
    (['teinture_rouge', 'ivoire', 'teinture_jaune', 'cuivre_vert'] as Couleur[]).forEach((c, i) => { const x = -0.19 + i * 0.127; const y = 0.42 - (i % 2) * 0.12; e.tige('corde', [[x, 0.72, 0], [x, y + 0.07, 0.03]], 0.006, 3); e.boule(c, [x, y, 0.035], [0.055, 0.075, 0.055], 6); });
  } },
  epuisette: { titre: 'Épuisettes', famille: 'artisanat', ou: { riviere: 1, jardins: 1 }, faire: (e) => {
    for (const s of [-1, 1]) e.pose([s * 0.12, 0, 0], { roulis: -s * 0.1, lacet: s * 0.2 }, () => { e.tige('bois_clair', [[0, 0, 0], [0, 0.9, 0]], 0.013); e.cerceau('osier_fonce', [0, 1.05, 0], 0.15, 0.012, 'z', 12, 4); e.m.nappe('toile_ecrue', 10, 3, (u, v) => { const a = u * 2 * PI; const r = 0.15 * (1 - v * v * 0.85); return { x: Math.cos(a) * r, y: 1.05 + Math.sin(a) * r - v * 0.08, z: v * 0.2 }; }, { boucleU: true }); });
    e.boule('pierre', [0, 0.05, 0], [0.16, 0.07, 0.13], 5, 0.15);
  } },
};
