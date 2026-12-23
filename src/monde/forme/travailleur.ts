/// <reference lib="webworker" />
/**
 * Web Worker de maillage des tuiles d'écorce (EVO-06 S1). Reçoit l'univers une fois, puis des
 * demandes de tuiles ; renvoie les tampons transférés sans copie.
 */
import type { Universe } from '../../content/schema';
import { Monde } from '../monde';
import {
  type DemandeCavite,
  type DemandeTuile,
  fabriquerCavite,
  fabriquerTuile,
  transferables,
} from './tuileAtelier';

declare const self: DedicatedWorkerGlobalScope;
let monde: Monde | null = null;

self.onmessage = (e: MessageEvent<{ univers: Universe } | DemandeTuile | DemandeCavite>) => {
  const d = e.data;
  if ('univers' in d) {
    monde = new Monde(d.univers);
    return;
  }
  if (!monde) return;
  try {
    const t = 'cavite' in d ? fabriquerCavite(monde, d) : fabriquerTuile(monde, d);
    self.postMessage(t, transferables(t));
  } catch (err) {
    self.postMessage({ id: d.id, erreur: String(err) });
  }
};
