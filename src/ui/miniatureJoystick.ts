import {
  type Bouton,
  NB_BOUTONS,
  NOMS_ROLES,
  type Profil,
  type ReglagesJoystick,
} from '../entrees/joystick';
import type { Chapeau } from '../entrees/filtres';

/**
 * Miniature du T.16000M vu de dessus, pour le menu : chaque bouton porte son numéro et l'action
 * réglée. Elle bouge et s'allume avec le vrai joystick. Disposition : manuel du constructeur ;
 * un interrupteur sous le socle échange les deux groupes de six boutons.
 */
type P = readonly [number, number];

/** Dessin en unités du croquis ; `MX` : axe de symétrie. */
const MX = 376;
const ici = ([x, y]: P): P => [380 + (x - MX) * 0.66, 34 + (y - 235) * 0.7];
const miroir = ([x, y]: P): P => [2 * MX - x, y];

/** Groupe de gauche, dans l'ordre des numéros 5 à 10. */
const GROUPE: readonly (readonly P[])[] = [
  [
    [150, 425],
    [172, 365],
    [187, 378],
    [183, 460],
  ],
  [
    [187, 378],
    [217, 410],
    [213, 490],
    [183, 460],
  ],
  [
    [217, 410],
    [255, 452],
    [255, 535],
    [213, 490],
  ],
  [
    [213, 490],
    [255, 535],
    [255, 642],
    [215, 605],
    [209, 570],
  ],
  [
    [183, 460],
    [213, 490],
    [209, 570],
    [178, 535],
  ],
  [
    [150, 425],
    [183, 460],
    [178, 535],
    [146, 500],
  ],
];
const TETE: readonly (readonly P[])[] = [
  [
    [340, 268],
    [342, 242],
    [354, 235],
    [398, 235],
    [410, 242],
    [412, 268],
  ],
  [
    [354, 466],
    [398, 466],
    [402, 512],
    [350, 512],
  ],
  [
    [238, 355],
    [292, 374],
    [302, 392],
    [302, 470],
    [292, 486],
    [280, 480],
  ],
];

/** Contour de chaque bouton (0 à 15), en unités du dessin. */
export function contours(echange: boolean): P[][] {
  const g = GROUPE.map((c) => c.map(ici));
  const d = GROUPE.map((c) => c.map(miroir).map(ici));
  const tete = [...TETE, TETE[2]!.map(miroir)].map((c) => c.map(ici));
  return [...tete, ...(echange ? [...d, ...g] : [...g, ...d])];
}

export const milieu = (c: readonly P[]): P => [
  c.reduce((s, p) => s + p[0], 0) / c.length,
  c.reduce((s, p) => s + p[1], 0) / c.length,
];

const pts = (c: readonly P[]): string =>
  c.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
const contour = (...c: P[]): string => pts([...c, ...c.map(miroir).reverse()].map(ici));

export interface Etiquette {
  bouton: number;
  x: number;
  y: number;
  /** Texte calé à droite (colonne de gauche) ou à gauche. */
  fin: boolean;
}

/** Étiquettes : deux colonnes, rangées comme les boutons pour que les traits ne se croisent pas. */
export function etiquettes(echange: boolean): Etiquette[] {
  const [a, b] = echange ? [10, 4] : [4, 10];
  // Dans un groupe : 5, 6, 7 en haut, puis 10, 9, 8 en dessous.
  const ordre = [0, 1, 2, 5, 4, 3];
  const colonne = (base: number, x: number, y: number, fin: boolean): Etiquette[] =>
    ordre.map((k, i) => ({ bouton: base + k, x, y: y + i * 38, fin }));
  return [
    { bouton: 0, x: 196, y: 40, fin: true },
    { bouton: 2, x: 196, y: 84, fin: true },
    { bouton: 1, x: 196, y: 128, fin: true },
    { bouton: 3, x: 564, y: 84, fin: false },
    ...colonne(a, 196, 172, true),
    ...colonne(b, 564, 128, false),
  ];
}

/** Dessin complet. `defaut` : le profil d'origine, pour marquer ce que le joueur a changé. */
export function dessinerMiniature(
  p: Profil,
  defaut: Profil,
  r: Pick<ReglagesJoystick, 'baseEchangee'>,
  nom: (b: Bouton) => string,
): string {
  const c = contours(r.baseEchangee);
  const change = (i: number): string => (p.boutons[i] !== defaut.boutons[i] ? ' change' : '');
  const touche = (i: number): string => {
    const [x, y] = milieu(c[i]!);
    return `<g class="t${change(i)}" data-mini="${i}" tabindex="0" role="button" aria-label="Bouton ${i + 1} : ${nom(p.boutons[i]!)}"><circle class="cible" r="15"/><polygon points="${pts(c[i]!)}"/><text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}">${i + 1}</text></g>`;
  };
  const rang = (i: number): string => {
    const e = etiquettes(r.baseEchangee).find((q) => q.bouton === i)!;
    const [x, y] = milieu(c[i]!);
    const s = e.fin ? 1 : -1;
    return `<g class="l${change(i)}" data-mini="${i}"><polyline points="${e.x + s * 5},${e.y} ${e.x + s * 22},${e.y} ${x.toFixed(1)},${y.toFixed(1)}"/>
      <text x="${e.x}" y="${e.y + 4}" text-anchor="${e.fin ? 'end' : 'start'}"><tspan class="n">${i + 1}</tspan> ${nom(p.boutons[i]!)}</text></g>`;
  };
  const tous = Array.from({ length: NB_BOUTONS }, (_, i) => i);
  const [hx, hy] = ici([MX, 412]);
  const [gx, gy] = ici([MX, 745]);
  return `<svg class="ns-mini" viewBox="0 0 760 440" role="group" aria-label="Miniature du T.16000M">
    <polygon class="socle" points="${contour([318, 330], [200, 338], [172, 352], [140, 410], [122, 490], [128, 590], [150, 680], [210, 760], [300, 802])}"/>
    <rect class="rail" x="${gx - 5}" y="${gy - 34}" width="10" height="68" rx="5"/>
    <rect class="gaz" data-m="gaz" x="${gx - 22}" y="${gy - 8}" width="44" height="16" rx="4"/>
    ${tous.slice(4).map(touche).join('')}
    <circle class="soufflet" cx="${hx}" cy="${hy + 70}" r="82"/>
    <g data-m="tete">
      ${touche(0)}
      <polygon class="tete" points="${contour([366, 268], [280, 272], [246, 288], [233, 320], [240, 390], [286, 500], [312, 580], [350, 612])}"/>
      ${touche(2)}${touche(3)}${touche(1)}
      <circle class="puits" cx="${hx}" cy="${hy}" r="27"/>
      <circle class="chapeau" data-m="chapeau" cx="${hx}" cy="${hy}" r="15"/>
    </g>
    ${[...tous.slice(4), 0, 2, 3, 1].map(rang).join('')}
    <text class="axe" x="564" y="34">Chapeau ↔ : ${NOMS_ROLES[p.chapeauX]}</text>
    <text class="axe" x="564" y="52">Chapeau ↕ : ${NOMS_ROLES[p.chapeauY]}</text>
    <text class="axe" x="564" y="376">Gaz : ${NOMS_ROLES[p.axes[3]!.role]}</text>
    <text class="axe" x="380" y="434" text-anchor="middle">Torsion : ${NOMS_ROLES[p.axes[2]!.role]}</text>
  </svg>`;
}

/** Fait vivre la miniature : boutons pressés, manche, torsion, gaz et chapeau. */
export function animerMiniature(
  svg: Element,
  boutons: readonly boolean[],
  axes: readonly number[],
  chapeau: Chapeau,
): void {
  svg.querySelectorAll('[data-mini]').forEach((g) => {
    g.classList.toggle('presse', !!boutons[Number(g.getAttribute('data-mini'))]);
  });
  const [cx, cy] = ici([MX, 520]);
  const a = (i: number): number => Math.max(-1, Math.min(1, axes[i] ?? 0));
  const poser = (m: string, t: string): void =>
    svg.querySelector(`[data-m="${m}"]`)?.setAttribute('transform', t);
  poser(
    'tete',
    `translate(${(a(0) * 12).toFixed(1)} ${(a(1) * 12).toFixed(1)}) rotate(${(a(2) * 14).toFixed(1)} ${cx} ${cy})`,
  );
  poser('gaz', `translate(0 ${(a(3) * 26).toFixed(1)})`);
  poser('chapeau', `translate(${chapeau.x * 9} ${-chapeau.y * 9})`);
}

/** Le modèle en volume est sous le dessin : numéros et traits suivent ses vrais boutons. */
export function suivreVolume(svg: Element, points: readonly (readonly [number, number])[]): void {
  points.forEach(([px, py], i) => {
    const [x, y] = [(px * 760).toFixed(1), (py * 440).toFixed(1)];
    const t = svg.querySelector(`.t[data-mini="${i}"]`);
    t?.querySelector('circle')?.setAttribute('transform', `translate(${x} ${y})`);
    t?.querySelector('text')?.setAttribute('x', x);
    t?.querySelector('text')?.setAttribute('y', (py * 440 + 4).toFixed(1));
    const l = svg.querySelector(`.l[data-mini="${i}"] polyline`);
    const debut = l?.getAttribute('points')?.split(' ').slice(0, 2).join(' ');
    if (debut) l?.setAttribute('points', `${debut} ${x},${y}`);
  });
}
