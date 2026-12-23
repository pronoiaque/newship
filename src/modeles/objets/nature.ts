import type { Couleur, Recette } from './kit';

const PI = Math.PI;
/** Pierres, plantes et petites traces de vie de la combe. */
// prettier-ignore
export const NATURE: Record<string, Recette> = {
  galets_riviere: { titre: 'Galets de rivière', famille: 'nature', ou: { riviere: 3 }, faire: (e) => {
    for (let i = 0; i < 9; i++) { const a = i * 2.4; const d = 0.13 * Math.sqrt(i); const r = e.entre(0.05, 0.12); e.boule(i % 4 === 1 ? 'lichen' : 'pierre', [Math.cos(a) * d, r * 0.35, Math.sin(a) * d], [r, r * 0.55, r * e.entre(0.7, 1)], 5, 0.12); }
  } },
  rocher_moussu: { titre: 'Rocher moussu', famille: 'nature', ou: { canopee: 2, hamac: 1, jardins: 1 }, solide: 'cyl', faire: (e) => {
    e.boule('pierre', [0, 0.22, 0], [0.45, 0.33, 0.37], 8, 0.2); e.boule('pierre', [0.42, 0.08, 0.2], [0.17, 0.13, 0.15], 6, 0.2);
    e.boule('feuille', [-0.04, 0.42, 0], [0.32, 0.12, 0.26], 7, 0.18); e.boule('lichen', [0.24, 0.3, 0.2], [0.11, 0.08, 0.09], 5, 0.2);
  } },
  cairn: { titre: 'Cairn', famille: 'nature', ou: { hune: 2, canopee: 1, musee: 1 }, faire: (e) => {
    let y = 0; for (let i = 0; i < 6; i++) { const r = 0.24 * 0.78 ** i; const h = r * 0.42; e.boule(i === 3 ? 'lichen' : 'pierre', [e.entre(-0.02, 0.02), y + h * 0.9, e.entre(-0.02, 0.02)], [r, h, r * e.entre(0.8, 1)], 6, 0.09); y += h * 1.72; }
    e.tige('teinture_rouge', [[0, y - 0.03, 0], [0.08, y - 0.1, 0.05], [0.13, y - 0.24, 0.07]], 0.008, 3, 2);
  } },
  grande_fougere: { titre: 'Fougère', famille: 'nature', ou: { canopee: 3, hamac: 1, riviere: 1 }, faire: (e) => {
    e.ronde(11, (a, i) => e.feuille(i % 3 ? 'feuille' : 'feuille_claire', [0, 0.02, 0], a + e.entre(-0.2, 0.2), e.entre(0.42, 0.62), 0.13, e.entre(0.9, 1.3), e.entre(0.7, 1), 5));
    for (let i = 0; i < 3; i++) { const a = i * 2.2; e.tige('feuille_claire', [[0, 0, 0], [Math.cos(a) * 0.06, 0.28, Math.sin(a) * 0.06], [Math.cos(a) * 0.12, 0.33, Math.sin(a) * 0.12], [Math.cos(a) * 0.11, 0.28, Math.sin(a) * 0.11]], [0.013, 0.008], 4, 3); }
  } },
  fleurs_etoiles: { titre: 'Touffe de fleurs étoilées', famille: 'nature', ou: { canopee: 2, hune: 1, jardins: 1 }, faire: (e) => {
    const c: Couleur[] = ['teinture_jaune', 'teinture_rouge', 'ivoire'];
    e.ronde(6, (a) => e.feuille('feuille', [0, 0, 0], a, 0.22, 0.07, 0.6, 0.5));
    for (let i = 0; i < 7; i++) { const a = i * 2.4; const d = 0.06 * Math.sqrt(i); const [x, z, h] = [Math.cos(a) * d * 1.6, Math.sin(a) * d * 1.6, e.entre(0.2, 0.38)]; e.tige('feuille_claire', [[x * 0.3, 0, z * 0.3], [x, h, z]], 0.007, 3); e.ronde(5, (b) => e.feuille(c[i % 3]!, [x, h, z], b, 0.065, 0.045, 0.4, 0.3, 2)); e.boule('resine', [x, h + 0.01, z], 0.015, 3); }
  } },
  roseaux_massettes: { titre: 'Roseaux à massettes', famille: 'nature', ou: { riviere: 3 }, faire: (e) => {
    for (let i = 0; i < 12; i++) { const a = i * 2.4; const d = 0.07 * Math.sqrt(i); const [x, z] = [Math.cos(a) * d, Math.sin(a) * d]; const h = e.entre(0.7, 1.25); e.tige(i % 2 ? 'feuille' : 'feuille_claire', [[x, 0, z], [x * 1.3, h * 0.6, z * 1.3], [x * 1.9, h, z * 1.9]], [0.011, 0.005], 3, 2); if (i % 3 === 0) e.tour('bois', [x * 1.7, h * 0.87, z * 1.7], [[0.005, 0], [0.024, 0.02], [0.024, 0.13], [0.005, 0.15]], 6); }
    e.ronde(7, (a) => e.feuille('feuille', [0, 0, 0], a, 0.35, 0.05, 1.9, 1.1, 4));
  } },
  souche_creuse: { titre: 'Souche creuse', famille: 'nature', ou: { canopee: 2, jardins: 1 }, solide: 'cyl', faire: (e) => {
    e.m.nappe('bois', 14, 4, (u, v) => { const a = u * 2 * PI; const r = (0.27 + 0.14 * (1 - v) ** 3) * (1 + 0.09 * Math.sin(a * 5)); return { x: Math.cos(a) * r, y: v * (0.36 + 0.1 * Math.sin(a * 2 + 1)), z: Math.sin(a) * r }; }, { boucleU: true });
    e.m.nappe('suie', 14, 2, (u, v) => { const a = u * 2 * PI; const r = 0.23 * (1 - v * 0.95) * (1 + 0.09 * Math.sin(a * 5)); return { x: Math.cos(a) * r, y: 0.12 + (1 - v) * (0.24 + 0.1 * Math.sin(a * 2 + 1)), z: Math.sin(a) * r }; }, { boucleU: true });
    e.m.nappe('bois_clair', 14, 1, (u, v) => { const a = u * 2 * PI; const r = (v ? 0.23 : 0.272) * (1 + 0.09 * Math.sin(a * 5)); return { x: Math.cos(a) * r, y: 0.36 + 0.1 * Math.sin(a * 2 + 1), z: Math.sin(a) * r }; }, { boucleU: true });
    e.boule('feuille', [0.3, 0.07, 0.12], [0.14, 0.05, 0.12], 5, 0.2);
    for (let i = 0; i < 3; i++) { const [x, z] = [-0.33 - i * 0.02, -0.08 + i * 0.09]; e.tige('champignon', [[x + 0.04, 0.1 + i * 0.05, z], [x, 0.14 + i * 0.05, z]], 0.013, 4); e.tour('chapeau', [x, 0.13 + i * 0.05, z], [[0.05, 0], [0.035, 0.025], [0.004, 0.035]], 7); }
  } },
  tronc_couche: { titre: 'Tronc couché', famille: 'nature', ou: { canopee: 2, hamac: 1 }, solide: 'box', faire: (e) => {
    e.m.tube('bois', [[-0.95, 0.2], [-0.4, 0.17], [0.2, 0.18], [0.9, 0.15]].map(([x, y]) => ({ x: x!, y: y!, z: 0.05 * Math.sin(x! * 3) })), (k) => 0.2 - 0.06 * k, 9);
    for (const [x, r, s] of [[-0.951, 0.17, -1], [0.901, 0.115, 1]] as const) e.tour('osier_clair', [x, s < 0 ? 0.2 : 0.15, 0.05 * Math.sin(x * 3)], [[r, 0], [0.01, 0.006]], 9, [s, 0, 0]);
    e.tige('bois', [[0.1, 0.25, 0], [0.18, 0.45, 0.12], [0.3, 0.55, 0.16]], [0.045, 0.02], 5); e.boule('feuille', [-0.35, 0.33, 0], [0.32, 0.05, 0.13], 6, 0.2); e.boule('lichen', [0.45, 0.29, 0.04], [0.14, 0.03, 0.08], 5, 0.2);
  } },
  champignons_geants: { titre: 'Champignons en parasol', famille: 'nature', ou: { canopee: 2, hamac: 1, musee: 1 }, faire: (e) => {
    for (const [x, z, h, r] of [[0, 0, 0.62, 0.27], [0.27, 0.14, 0.38, 0.17], [-0.2, 0.2, 0.25, 0.12], [0.08, -0.24, 0.17, 0.08]] as const) { e.tige('champignon', [[x, 0, z], [x + 0.03, h * 0.5, z], [x, h, z]], [r * 0.24, r * 0.15], 7, 2); e.tour('chapeau', [x, h - r * 0.12, z], [[r, 0], [r * 0.85, r * 0.3], [r * 0.45, r * 0.52], [0.004, r * 0.6]], 11); e.tour('champignon', [x, h - r * 0.12, z], [[0.01, r * 0.12], [r, 0]], 11); for (let i = 0; i < 4; i++) { const a = i * 1.7 + x * 9; e.boule('ivoire', [x + Math.cos(a) * r * 0.62, h + r * 0.27, z + Math.sin(a) * r * 0.62], r * 0.1, 3); } }
  } },
  buisson_baies: { titre: 'Buisson à baies', famille: 'nature', ou: { jardins: 2, canopee: 2, rampe: 1 }, faire: (e) => {
    for (const [x, y, z, r] of [[0, 0.3, 0, 0.3], [0.24, 0.2, 0.1, 0.22], [-0.2, 0.2, 0.14, 0.22], [0, 0.19, -0.22, 0.21]] as const) e.boule(x ? 'feuille' : 'feuille_claire', [x, y, z], [r, r * 0.85, r], 6, 0.2);
    for (let i = 0; i < 14; i++) { const a = i * 2.4; const h = 0.15 + (i / 14) * 0.38; const r = 0.41 - h * 0.35; e.boule(i % 4 ? 'teinture_rouge' : 'teinture_jaune', [Math.cos(a) * r, h, Math.sin(a) * r], 0.028, 3); }
  } },
  nid: { titre: 'Nid tombé et ses œufs', famille: 'nature', ou: { canopee: 1, hamac: 1 }, faire: (e) => {
    e.tour('osier_fonce', [0, 0, 0], [[0.03, 0], [0.15, 0.02], [0.2, 0.09], [0.17, 0.11], [0.12, 0.05], [0.01, 0.035]], 12);
    for (let i = 0; i < 9; i++) { const a = i * 0.7; e.tige(i % 2 ? 'osier_clair' : 'bois', [[Math.cos(a) * 0.19, 0.05, Math.sin(a) * 0.19], [Math.cos(a + 0.6) * 0.21, 0.1, Math.sin(a + 0.6) * 0.21], [Math.cos(a + 1.3) * 0.22, 0.08 + (i % 3) * 0.02, Math.sin(a + 1.3) * 0.22]], 0.007, 3); }
    for (let i = 0; i < 3; i++) e.boule(i ? 'cuivre_vert' : 'ivoire', [Math.cos(i * 2.1) * 0.05, 0.08, Math.sin(i * 2.1) * 0.05], [0.037, 0.05, 0.037], 6);
  } },
  courges: { titre: 'Courges sur leur liane', famille: 'nature', ou: { jardins: 3 }, faire: (e) => {
    const f = (x: number, z: number, r: number, c: Couleur): void => { e.m.nappe(c, 6, 16, (u, v) => { const a = (u - 0.5) * PI; const b = v * 2 * PI; const q = r * Math.cos(a) * (1 + 0.09 * Math.cos(b * 8)); return { x: x + Math.cos(b) * q, y: r * 0.72 + Math.sin(a) * r * 0.72, z: z + Math.sin(b) * q }; }, { boucleV: true }); e.tige('feuille', [[x, r * 1.4, z], [x + 0.03, r * 1.4 + 0.07, z + 0.02]], [0.022, 0.012], 4); };
    f(0, 0, 0.2, 'toile_ocre'); f(0.34, 0.12, 0.14, 'resine'); f(-0.22, 0.27, 0.11, 'feuille_claire');
    e.tige('feuille', [[0.42, 0.02, -0.1], [0.15, 0.03, -0.24], [-0.22, 0.02, -0.08], [-0.36, 0.02, 0.22]], 0.014, 4, 4); for (const [x, z, a] of [[0.2, -0.2, -1], [-0.24, -0.06, 3], [-0.34, 0.15, 2.6]] as const) e.feuille('feuille', [x, 0.02, z], a, 0.2, 0.2, 0.8, 0.5);
  } },
  mare_nenuphars: { titre: 'Nénuphars échoués', famille: 'nature', ou: { riviere: 2 }, faire: (e) => {
    for (let i = 0; i < 6; i++) { const a = i * 2.4; const d = 0.16 * Math.sqrt(i); const r = e.entre(0.1, 0.17); e.m.nappe(i % 2 ? 'feuille' : 'feuille_claire', 10, 1, (u, v) => { const b = 0.25 + u * (2 * PI - 0.5) + i; return { x: Math.cos(a) * d + Math.cos(b) * r * v, y: 0.012 + i * 0.004 + v * 0.012, z: Math.sin(a) * d + Math.sin(b) * r * v }; }); }
    for (const [x, z] of [[0.02, 0.02], [-0.2, 0.22]] as const) { e.ronde(7, (a) => e.feuille('ivoire', [x, 0.03, z], a, 0.09, 0.05, 1, 0.2, 2)); e.boule('teinture_jaune', [x, 0.05, z], 0.02, 4); }
  } },
  coquille: { titre: 'Grande coquille spirale', famille: 'nature', ou: { riviere: 2, musee: 1 }, faire: (e) => {
    const n = 30; e.m.tube('ivoire', Array.from({ length: n }, (_, i) => { const t = i / (n - 1); const a = t * 5.2 * PI; const r = 0.2 * t ** 1.5; return { x: Math.cos(a) * r, y: 0.115 + (1 - t) * 0.17, z: Math.sin(a) * r }; }), (k) => 0.012 + 0.103 * k ** 1.5, 8);
    e.boule('champignon', [0.17, 0.12, -0.11], [0.09, 0.08, 0.09], 5);
  } },
  lianes: { titre: 'Arceau de lianes', famille: 'nature', ou: { canopee: 2, jardins: 1 }, faire: (e) => {
    for (const s of [-0.05, 0.05]) e.tige('osier_fonce', Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [Math.cos(t * PI) * 0.5, Math.sin(t * PI) * 1.0, s * Math.sin(t * 14) * 1.2] as const; }), 0.024, 5);
    for (let i = 1; i < 14; i++) { const t = i / 14; e.feuille(i % 2 ? 'feuille' : 'feuille_claire', [Math.cos(t * PI) * 0.5, Math.sin(t * PI) * 1.0, 0], i * 2.1, 0.15, 0.1, 0.5, 0.8); }
    for (const [x, y] of [[-0.3, 0.76], [0.1, 0.93], [0.4, 0.55]] as const) { e.tige('feuille', [[x, y, 0.02], [x, y - 0.13, 0.03]], 0.005, 3); e.tour('teinture_indigo', [x, y - 0.24, 0.03], [[0.05, 0], [0.028, 0.05], [0.012, 0.11]], 6); }
  } },
  racines: { titre: 'Racines affleurantes', famille: 'nature', ou: { canopee: 2, hamac: 1 }, faire: (e) => {
    e.ronde(5, (a) => { const b = a + e.entre(-0.25, 0.25); const l = e.entre(0.38, 0.6); e.tige('bois', [[0, 0.1, 0], [Math.cos(b) * l * 0.4, e.entre(0.13, 0.2), Math.sin(b) * l * 0.4], [Math.cos(b + 0.2) * l * 0.8, 0.05, Math.sin(b + 0.2) * l * 0.8], [Math.cos(b + 0.1) * l, 0.005, Math.sin(b + 0.1) * l]], [0.075, 0.018], 6, 3); });
    e.boule('feuille', [0, 0.13, 0], [0.17, 0.09, 0.15], 6, 0.2); e.boule('lichen', [0.2, 0.12, 0.1], [0.07, 0.04, 0.06], 4, 0.2);
  } },
  fourmiliere: { titre: 'Dôme de fourmis tisseuses', famille: 'nature', ou: { canopee: 1, jardins: 1 }, solide: 'cyl', faire: (e) => {
    e.boule('osier_fonce', [0, 0.05, 0], [0.38, 0.42, 0.36], 9, 0.1); for (let i = 0; i < 12; i++) { const a = i * 2.4; const h = 0.1 + i * 0.026; const r = 0.37 * Math.sqrt(1 - (h / 0.5) ** 2); e.boule('suie', [Math.cos(a) * r, h, Math.sin(a) * r], [0.03, 0.026, 0.03], 3); }
    for (let i = 0; i < 9; i++) { const a = i * 1.9; e.tige('osier_clair', [[Math.cos(a) * 0.37, 0.12, Math.sin(a) * 0.37], [Math.cos(a + 0.8) * 0.28, 0.34, Math.sin(a + 0.8) * 0.28]], 0.009, 3); }
  } },
  cristaux: { titre: 'Bouquet de résine figée', famille: 'nature', ou: { musee: 2, hune: 1, canopee: 1 }, faire: (e) => {
    e.boule('pierre', [0, 0.04, 0], [0.25, 0.09, 0.22], 6, 0.15);
    for (let i = 0; i < 8; i++) { const a = i * 2.4; const p = i ? 0.42 : 0; const h = i ? e.entre(0.14, 0.3) : 0.42; const r = h * 0.17; e.tour(i % 3 === 2 ? 'teinture_jaune' : 'resine', [Math.cos(a) * 0.09 * (i ? 1 : 0), 0.05, Math.sin(a) * 0.09 * (i ? 1 : 0)], [[r * 0.8, 0], [r, h * 0.75], [0.003, h]], 6, [Math.cos(a) * p, 1, Math.sin(a) * p]); }
  } },
};
