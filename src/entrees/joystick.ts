import { ENTREES } from '../config/valeurs';
import type { Action } from './entrees';
import { expo, zoneMorte } from './filtres';

/**
 * Réglage complet du T.16000M : un profil par situation, 16 boutons sur deux couches, quatre axes
 * et le chapeau. Données et fonctions pures ; la lecture du matériel est dans `entrees.ts`.
 */

export const MODES_MANCHE = ['pied', 'astronaute', 'pesanteur', 'vide'] as const;
export type ModeManche = (typeof MODES_MANCHE)[number];
export const NOMS_MODES: Record<ModeManche, string> = {
  pied: 'À pied',
  astronaute: 'Astronaute',
  pesanteur: 'Vaisseau, sous gravité',
  vide: 'Vaisseau, dans le vide',
};

/** Rôle d'un bouton : une action du jeu, la couche Maj, ou rien. */
export type Bouton = Action | 'maj' | '';

export const ROLES_AXE = [
  'aucun',
  'avant',
  'lateral',
  'vertical',
  'tangage',
  'lacet',
  'roulis',
  'regardX',
  'regardY',
] as const;
export type RoleAxe = (typeof ROLES_AXE)[number];
export const NOMS_ROLES: Record<RoleAxe, string> = {
  aucun: '—',
  avant: 'Avancer, reculer',
  lateral: 'Gauche, droite',
  vertical: 'Monter, descendre',
  tangage: 'Tangage',
  lacet: 'Lacet',
  roulis: 'Roulis',
  regardX: 'Regard ↔',
  regardY: 'Regard ↕',
};

export interface ReglageAxe {
  role: RoleAxe;
  inverse: boolean;
  zoneMorte: number;
  courbe: number;
}
export const NOMS_AXES = ['Manche ↔', 'Manche ↕', 'Torsion', 'Gaz'] as const;

export interface Profil {
  boutons: Bouton[];
  maj: Bouton[];
  axes: ReglageAxe[];
  chapeauX: RoleAxe;
  chapeauY: RoleAxe;
}
export interface ReglagesJoystick {
  profils: Record<ModeManche, Profil>;
  /** Mode imposé par le joueur ; null : le jeu suit la situation. */
  impose: ModeManche | null;
}

export const NB_BOUTONS = 16;

const axe = (role: RoleAxe, zm: number = ENTREES.zoneMorte): ReglageAxe => ({
  role,
  inverse: false,
  zoneMorte: zm,
  courbe: ENTREES.expo,
});
const couche = (b: Partial<Record<number, Bouton>>): Bouton[] =>
  Array.from({ length: NB_BOUTONS }, (_, i) => b[i + 1] ?? '');

function profilDefaut(mode: ModeManche): Profil {
  const T = ENTREES.zoneMorteTorsion;
  if (mode === 'pied' || mode === 'astronaute') {
    const pied = mode === 'pied';
    return {
      boutons: couche({
        1: pied ? 'sauter' : 'monter',
        2: 'interagir',
        3: pied ? 'carte' : 'descendre',
        4: 'maj',
        5: 'cornet',
        6: 'lampe',
        7: 'enregistreur',
        8: 'peigne',
        9: 'menu',
        10: 'bracelet',
        11: 'journal',
        12: 'courir',
        16: 'modeManche',
      }),
      maj: couche({ 1: pied ? 'courir' : '', 2: 'journal', 3: pied ? 'journal' : 'carte' }),
      axes: [axe('lateral'), axe('avant'), axe('regardX', T), axe('aucun')],
      chapeauX: 'regardX',
      chapeauY: 'regardY',
    };
  }
  const vide = mode === 'vide';
  return {
    boutons: couche({
      1: 'boost',
      2: vide ? 'frein' : 'interagir',
      3: vide ? 'verrou' : 'carte',
      4: 'maj',
      5: vide ? 'rejoindre' : 'cornet',
      6: vide ? 'caler' : 'assistance',
      7: vide ? 'ciblePrec' : 'enregistreur',
      8: vide ? 'cibleSuiv' : 'frein',
      9: 'menu',
      10: 'vue',
      11: vide ? 'carte' : 'verrou',
      12: vide ? 'cornet' : 'rejoindre',
      13: vide ? 'enregistreur' : 'caler',
      14: vide ? 'interagir' : 'ciblePrec',
      15: vide ? 'journal' : 'cibleSuiv',
      16: 'modeManche',
    }),
    maj: couche({ 2: vide ? 'interagir' : 'frein', 3: vide ? 'carte' : 'journal' }),
    axes: [axe('roulis'), axe('tangage'), axe('lacet', T), axe('avant')],
    chapeauX: 'lateral',
    chapeauY: 'vertical',
  };
}

export const profilsDefaut = (): Record<ModeManche, Profil> => ({
  pied: profilDefaut('pied'),
  astronaute: profilDefaut('astronaute'),
  pesanteur: profilDefaut('pesanteur'),
  vide: profilDefaut('vide'),
});
export const joystickDefaut = (): ReglagesJoystick => ({ profils: profilsDefaut(), impose: null });

const borne = (v: unknown, min: number, max: number, defaut: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : defaut;

/** Relit des réglages sauvegardés : tout ce qui manque ou n'existe plus reprend son défaut. */
export function relireJoystick(brut: unknown, connue: (a: string) => boolean): ReglagesJoystick {
  const d = joystickDefaut();
  if (!brut || typeof brut !== 'object') return d;
  const b = brut as { profils?: Record<string, Partial<Profil>>; impose?: unknown };
  const role = (r: unknown, defaut: RoleAxe): RoleAxe =>
    ROLES_AXE.includes(r as RoleAxe) ? (r as RoleAxe) : defaut;
  for (const m of MODES_MANCHE) {
    const s = b.profils?.[m];
    const p = d.profils[m];
    if (!s || typeof s !== 'object') continue;
    for (const c of ['boutons', 'maj'] as const)
      p[c] = p[c].map((x, i) => {
        const v = Array.isArray(s[c]) ? s[c][i] : undefined;
        return v === '' || v === 'maj' || (typeof v === 'string' && connue(v)) ? v : x;
      });
    p.axes = p.axes.map((x, i) => {
      const v = Array.isArray(s.axes) ? s.axes[i] : undefined;
      if (!v || typeof v !== 'object') return x;
      return {
        role: role(v.role, x.role),
        inverse: v.inverse === true,
        zoneMorte: borne(v.zoneMorte, 0, 0.5, x.zoneMorte),
        courbe: borne(v.courbe, 0, 1, x.courbe),
      };
    });
    p.chapeauX = role(s.chapeauX, p.chapeauX);
    p.chapeauY = role(s.chapeauY, p.chapeauY);
  }
  if (MODES_MANCHE.includes(b.impose as ModeManche)) d.impose = b.impose as ModeManche;
  return d;
}

/** Touche séquentielle : automatique, puis chaque mode, puis automatique. */
export function modeSuivant(impose: ModeManche | null): ModeManche | null {
  const i = impose ? MODES_MANCHE.indexOf(impose) : -1;
  return MODES_MANCHE[i + 1] ?? null;
}

export interface Situation {
  aBord: boolean;
  auxCommandes: boolean;
  auSol: boolean;
  /** Temps passé sans toucher le sol (s) et pesanteur ressentie (m/s²). */
  enLair_s: number;
  pesanteur: number;
}

/** Mode qui convient à la situation. `avant` : le mode en cours, pour ne pas hésiter à la limite. */
export function modeDeSituation(s: Situation, avant: ModeManche): ModeManche {
  const { videDebut_ms2, videFin_ms2, saut_s } = ENTREES.modes;
  if (s.auxCommandes)
    return s.pesanteur < (avant === 'vide' ? videFin_ms2 : videDebut_ms2) ? 'vide' : 'pesanteur';
  return s.aBord || s.auSol || s.enLair_s < saut_s ? 'pied' : 'astronaute';
}

/** Valeur filtrée d'un axe, dans [-1, 1]. */
export const valeurAxe = (v: number, a: ReglageAxe): number =>
  expo(zoneMorte(v, a.zoneMorte), a.courbe) * (a.inverse ? -1 : 1);

/**
 * Sens naturel d'un axe du manche : tirer vers soi donne +1. On avance, on monte et on baisse les
 * yeux en poussant.
 */
export const sensNaturel = (axeManche: number, role: RoleAxe): number =>
  axeManche === 1 && (role === 'avant' || role === 'vertical' || role === 'regardY') ? -1 : 1;

/** Boutons à presser pour une action, dans un profil : ['B5'], ou ['B4', 'B3'] avec la couche Maj. */
export function boutonsPour(p: Profil, a: Bouton): string[] | null {
  const i = p.boutons.indexOf(a);
  if (i >= 0) return [`B${i + 1}`];
  const k = p.maj.indexOf(a);
  const m = p.boutons.indexOf('maj');
  return k >= 0 && m >= 0 ? [`B${m + 1}`, `B${k + 1}`] : null;
}

/** Noms des commandes physiques qui portent ces rôles. */
export function axesPour(p: Profil, roles: readonly RoleAxe[]): string[] {
  const noms: string[] = p.axes.flatMap((a, i) => (roles.includes(a.role) ? [NOMS_AXES[i]!] : []));
  const x = roles.includes(p.chapeauX);
  const y = roles.includes(p.chapeauY);
  if (x || y) noms.push(x && y ? 'Chapeau' : x ? 'Chapeau ↔' : 'Chapeau ↕');
  // Les deux sens du manche ensemble : « Manche ».
  if (noms.includes(NOMS_AXES[0]) && noms.includes(NOMS_AXES[1]))
    return ['Manche', ...noms.filter((n) => !n.startsWith('Manche'))];
  return noms;
}
