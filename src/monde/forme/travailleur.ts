/// <reference lib="webworker" />
/**
 * Web Worker de maillage des tuiles d'écorce (EVO-06 S1). Reçoit l'univers une fois, puis des
 * demandes de tuiles ; renvoie les tampons transférés sans copie.
 */
import type { Universe } from '../../content/schema';
import { type DemandeBati, fabriquerBati, tamponsBati } from '../../modeles/batirAtelier';
import { Monde } from '../monde';
import {
  type DemandeBloc,
  type DemandeCavite,
  type DemandeTuile,
  fabriquerBloc,
  fabriquerCavite,
  fabriquerTuile,
  transferables,
} from './tuileAtelier';

declare const self: DedicatedWorkerGlobalScope;
let monde: Monde | null = null;

type Demande = DemandeTuile | DemandeCavite | DemandeBloc | DemandeBati;

self.onmessage = (e: MessageEvent<{ univers: Universe } | Demande>) => {
  const d = e.data;
  if ('univers' in d) {
    monde = new Monde(d.univers);
    return;
  }
  if (!monde) return;
  try {
    if ('bati' in d) {
      const b = fabriquerBati(monde, d);
      self.postMessage(b, tamponsBati(b));
      return;
    }
    if ('bloc' in d) {
      const b = fabriquerBloc(monde, d);
      self.postMessage(b, 'vide' in b ? [] : transferables(b));
      return;
    }
    const t = 'cavite' in d ? fabriquerCavite(monde, d) : fabriquerTuile(monde, d);
    self.postMessage(t, transferables(t));
  } catch (err) {
    self.postMessage({ id: d.id, erreur: String(err) });
  }
};
