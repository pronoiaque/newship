import type { Etabli } from '../objets/kit';
import type { RecetteAstre, Role } from './recettes';

type E = Etabli<Role>;
type P3 = readonly [number, number, number];
const PI = Math.PI;
const rond = (a: number, r: number, y = 0): P3 => [Math.cos(a) * r, y, Math.sin(a) * r];

/** Écheveau de fil autour d'une boule : trois jeux d'anneaux qui se croisent. */
function enrouler(e: E, c: Role, y: number, r: number): void {
  for (const k of [-0.6, -0.2, 0.2, 0.6]) {
    const [s, q] = [r * Math.sqrt(1 - k * k), k * r];
    e.cerceau(c, [0, y + q, 0], s, 0.045, 'y', 14, 3);
    e.cerceau(c, [q, y, 0], s, 0.045, 'x', 14, 3);
  }
}

/** Objets de Bobine, de Pelote et du Fanal (EVO-12). Mètres, base à y = 0. */
// prettier-ignore
export const PETITS_OBJETS = {
  // ------------------------------------------------------------------ Bobine
  boucle_fil: { titre: 'Boucle de fil qui sort du sol', solide: 0.3, faire: (e) => { for (let i = 0; i < 3; i++) { const [r, z] = [e.entre(0.5, 1.1), (i - 1) * 0.35]; e.tige(i === 1 ? 'metal' : 'fil', Array.from({ length: 9 }, (_, k): P3 => { const a = -0.25 + (k / 8) * (PI + 0.5); return [Math.cos(a) * r, Math.sin(a) * r * 1.2, z + 0.2 * Math.cos(a)]; }), 0.075, 6); } } },
  canettes: { titre: 'Canettes de cuivre', solide: 0.45, faire: (e) => { for (let i = 0; i < 5; i++) { const p = i < 4 ? rond(i * 1.57 + e.entre(-0.2, 0.2), 0.32) : ([0, 0.36, 0] as P3); e.tour(i % 2 ? 'metal' : 'accent', p, [[0.02, 0], [0.24, 0], [0.24, 0.05], [0.15, 0.07], [0.17, 0.17], [0.15, 0.28], [0.24, 0.3], [0.24, 0.35], [0.02, 0.35]], 11); } } },
  fuseau_plante: { titre: 'Fuseau planté', solide: 0.3, faire: (e) => e.pose([0, 0, 0], { roulis: e.entre(-0.3, 0.3), lacet: e.entre(0, 6) }, () => { const h = e.entre(1.8, 2.8); e.tour('sombre', [0, -0.4, 0], [[0.03, 0], [0.08, 0.4], [0.05, h + 0.3], [0.01, h + 0.4]], 7); e.tour('metal', [0, h * 0.25, 0], [[0.06, 0], [0.24, h * 0.14], [0.34, h * 0.28], [0.22, h * 0.45], [0.06, h * 0.6]], 12); e.cerceau('accent', [0, h * 0.24, 0], 0.3, 0.05, 'y', 14, 4); }) },
  // ------------------------------------------------------------------ Pelote
  pelote_laine: { titre: 'Pelote de laine', solide: 0.6, faire: (e) => { const r = e.entre(0.45, 0.75); e.boule('accent', [0, r * 0.85, 0], r, 9); enrouler(e, 'fil', r * 0.85, r * 1.01); e.tige('fil', [[r * 0.8, 0.1, 0], [r * 1.5, 0.03, 0.4], [r * 2, 0.03, -0.1], [r * 2.6, 0.02, 0.5]], 0.035, 4, 4); } },
  petit_cadran: { titre: 'Petit cadran de berger', solide: 0.25, faire: (e) => { e.tour('roche', [0, -0.3, 0], [[0.3, 0], [0.2, 0.4], [0.18, 0.95], [0.42, 1.05], [0.42, 1.13], [0.01, 1.14]], 12); e.tige('metal', [[0, 0.83, -0.12], [0, 1.25, 0.2]], [0.025, 0.012], 4); for (let i = 0; i < 7; i++) e.boule('clair', rond((i / 6) * PI, 0.33, 0.85), 0.03, 4); } },
  lanterne_eteinte: { titre: 'Lanterne d’osier sur sa perche', solide: 0.14, faire: (e) => { const h = e.entre(1.7, 2.3); e.tige('sombre', [[0, -0.3, 0], [0.05, h * 0.6, 0], [0.18, h, 0], [0.45, h + 0.06, 0]], [0.06, 0.035], 6, 3); e.tige('fil', [[0.45, h + 0.05, 0], [0.45, h - 0.2, 0]], 0.012, 3); for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; e.tige('metal', [[0.45, h - 0.2, 0], [0.45 + 0.17 * Math.cos(a), h - 0.38, 0.17 * Math.sin(a)], [0.45, h - 0.58, 0]], 0.014, 3, 3); } e.boule('lueur', [0.45, h - 0.4, 0], 0.07, 5); } },
  // ------------------------------------------------------------------ Fanal
  lampion: { titre: 'Lampion au bout d’un fil', faire: (e) => { const h = e.entre(1, 1.7); e.tige('fil', [[0, -0.05, 0], [0.08, h * 0.5, 0.05], [0, h, 0]], 0.014, 3, 4); e.tour('lueur', [0, h, 0], [[0.03, 0], [0.16, 0.08], [0.22, 0.22], [0.16, 0.36], [0.03, 0.44]], 10); for (const [y, r] of [[0.08, 0.17], [0.22, 0.23], [0.36, 0.17]] as const) e.cerceau('sombre', [0, h + y, 0], r, 0.014, 'y', 12, 3); } },
  poignee_ecole: { titre: 'Poignée d’élève', faire: (e) => { for (const x of [-0.35, 0.35]) e.tour('sombre', [x, -0.05, 0], [[0.13, 0], [0.13, 0.08], [0.05, 0.12], [0.05, 0.4]], 8); e.tige('metal', [[-0.35, 0.34, 0], [0, 0.46, 0], [0.35, 0.34, 0]], 0.05, 6, 4); e.boule(e.hasard() > 0.5 ? 'accent' : 'clair', [0, 0.46, 0], [0.12, 0.075, 0.075], 6); } },
  filet_provisions: { titre: 'Filet à provisions', solide: 0.4, faire: (e) => { for (let i = 0; i < 5; i++) e.boule((['clair', 'accent', 'roche'] as const)[i % 3]!, i < 4 ? rond(i * 1.57, 0.2, 0.2) : [0, 0.45, 0], 0.2, 6); enrouler(e, 'fil', 0.34, 0.46); } },
} satisfies Record<string, RecetteAstre>;
