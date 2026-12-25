/**
 * Fabrication d'une tuile d'écorce hors du fil principal (EVO-06 S1) : logique pure, partagée par
 * le Web Worker (travailleur.ts) et par le repli synchrone, pour un résultat identique au bit près.
 */
import type { Monde } from '../monde';
import { type CleTuile, type Maillage, construireTuile, surfaceNets } from './maillage';
import { ArbreBlocs, type CleNiveau } from './blocs';
import { mailleCavite } from './mailleCavite';
import type { Vec3 } from '../../physics/vec3';

export interface DemandeTuile {
  id: number;
  corps: string;
  cle: CleTuile;
  segments: number;
  t: number;
}

/**
 * Demande du maillage d'une grotte (EVO-06 S5) : indice dans `forme.creusements.cavites`. Passé la
 * dernière grotte viennent les ouvrages sculptés de Cendre (EVO-15).
 */
export interface DemandeCavite {
  id: number;
  corps: string;
  cavite: number;
  t: number;
}

/** Demande d'un bloc de volume (`forme.blocs`). */
export interface DemandeBloc {
  id: number;
  corps: string;
  bloc: CleNiveau;
  t: number;
}

/** Bloc sans surface : rien à dessiner, mais la réponse compte. */
export interface BlocVide {
  id: number;
  vide: true;
}

export interface TuileFabriquee extends Maillage {
  id: number;
  /** Attribut `solLocal` (xyz : position dans le corps, w : altitude) du sol triplanaire. */
  solLocal: Float32Array;
}

/** Attribut `solLocal` d'une tuile : position dans le repère du corps et altitude (m). */
export function attributSol(positions: Float32Array, centre: Vec3, rayon: number): Float32Array {
  const n = positions.length / 3;
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = positions[i * 3]! + centre.x;
    const y = positions[i * 3 + 1]! + centre.y;
    const z = positions[i * 3 + 2]! + centre.z;
    out[i * 4] = x;
    out[i * 4 + 1] = y;
    out[i * 4 + 2] = z;
    out[i * 4 + 3] = Math.hypot(x, y, z) - rayon;
  }
  return out;
}

export function fabriquerTuile(monde: Monde, d: DemandeTuile): TuileFabriquee {
  const forme = monde.formes.get(d.corps);
  if (!forme) throw new Error(`Corps inconnu : ${d.corps}`);
  const m = construireTuile(forme, d.cle, d.segments, d.t);
  return { ...m, id: d.id, solLocal: attributSol(m.positions, m.centre, forme.rayon) };
}

export function fabriquerCavite(monde: Monde, d: DemandeCavite): TuileFabriquee {
  const forme = monde.formes.get(d.corps);
  if (!forme) throw new Error(`Corps inconnu : ${d.corps}`);
  const s = forme.ouvragesCendre?.sculptures[d.cavite - forme.creusements!.cavites.length];
  const m = s ? surfaceNets(s, s.cellules, d.t) : mailleCavite(forme, d.cavite, d.t);
  return { ...m, id: d.id, solLocal: attributSol(m.positions, m.centre, forme.rayon) };
}

export function fabriquerBloc(monde: Monde, d: DemandeBloc): TuileFabriquee | BlocVide {
  const forme = monde.formes.get(d.corps);
  if (!forme) throw new Error(`Corps inconnu : ${d.corps}`);
  const m = new ArbreBlocs(forme).mailler(d.bloc, d.t);
  if (!m) return { id: d.id, vide: true };
  return { ...m, id: d.id, solLocal: attributSol(m.positions, m.centre, forme.rayon) };
}

/** Tampons transférables (sans copie) d'une tuile fabriquée. */
export function transferables(t: TuileFabriquee): ArrayBuffer[] {
  const a = [t.positions, t.normales, t.couleurs, t.indices, t.solLocal];
  if (t.manteau) a.push(t.manteau);
  return a.map((x) => x.buffer as ArrayBuffer);
}
