import type { Material } from '@babylonjs/core/Materials/material';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';

/**
 * Le chargeur glTF de Babylon, à chaque modèle, porte la limite de lumières de **tous** les matériaux
 * de la scène au nombre total de lumières (21, avec les lanternes de Claie). La limite fait partie du
 * shader : tous étaient refaits, d'un coup, plusieurs fois pendant l'arrivée. On ignore ce relèvement ;
 * un matériau garde ses 4 lumières, ou la limite donnée par `limiterLumieres`.
 */
let voulu = false;

type AvecLimite = Material & { maxSimultaneousLights?: number };

export function limiterLumieres(m: Material, n: number): void {
  const x = m as AvecLimite;
  if (x.maxSimultaneousLights === undefined) return;
  voulu = true;
  x.maxSimultaneousLights = n;
  voulu = false;
}

let garde = false;

/** À appeler une fois, avant de charger des modèles. */
export function garderLimiteLumieres(): void {
  if (garde) return;
  garde = true;
  for (const proto of [StandardMaterial.prototype, PBRMaterial.prototype]) {
    const d = Object.getOwnPropertyDescriptor(proto, 'maxSimultaneousLights');
    if (!d?.set || !d.get) throw new Error('Babylon a changé : maxSimultaneousLights introuvable');
    const { get, set } = d;
    Object.defineProperty(proto, 'maxSimultaneousLights', {
      ...d,
      set(this: AvecLimite, n: number) {
        const parLeChargeur =
          !voulu && n === this.getScene().lights.length && n > (get.call(this) as number);
        if (!parLeChargeur) set.call(this, n);
      },
    });
  }
}
