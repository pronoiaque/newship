import type { Scene } from '@babylonjs/core/scene';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { BORD } from '../config/valeurs';
import type { Rails } from '../monde/rails';
import type { Vec3 } from '../physics/vec3';
import { MaquetteSysteme } from './maquetteSysteme';
import type { VueNasse } from './nasse';
import { Periscope } from './periscope';
import { PiloteNasse } from './pilote';

export interface EtatCabine {
  /** Aux commandes, et l'œil au siège (0) ou dehors (1). */
  auxCommandes: boolean;
  bascule: number;
  /** Mode intérieur (`Passager.aBord`). */
  aBord: boolean;
  enVol: boolean;
  altitude: number;
  /** Nœud du monde survolé. */
  corps: TransformNode | null;
  t: number;
  /** Position et nez de la Nasse dans le repère du système. */
  position: Vec3;
  avant: Vec3;
  cible: string | null;
}

/** Ce qui vit dans la cabine : mains du pilote, périscope, carte de bord. */
export class Cabine {
  readonly pilote: PiloteNasse;
  readonly periscope: Periscope;
  readonly maquette: MaquetteSysteme;
  /** 0 = l'œil est dehors, 1 = dans la cabine (fondu de `BORD.fondu_s`). */
  interieur = 0;

  constructor(
    scene: Scene,
    private readonly nasse: VueNasse,
    rails: Rails,
  ) {
    const { tableau, matieres, racine } = nasse;
    this.pilote = new PiloteNasse(scene, tableau, matieres);
    this.periscope = new Periscope(scene, tableau, racine, matieres);
    this.maquette = new MaquetteSysteme(scene, tableau, matieres, rails);
    nasse.eclairer([this.pilote.mesh, ...this.periscope.meshes, ...this.maquette.meshes]);
  }

  mettreAJour(dt: number, e: EtatCabine): void {
    const dedans = e.auxCommandes ? e.bascule < 0.25 : e.aBord;
    const pas = dt / BORD.fondu_s;
    this.interieur = Math.max(0, Math.min(1, this.interieur + (dedans ? pas : -pas)));
    const s = performance.now() / 1000;
    this.pilote.mettreAJour(e.auxCommandes && e.bascule < 0.12, this.nasse.posesManches);
    this.periscope.mettreAJour(dt, s, dedans && e.enVol, e.altitude, e.corps);
    this.maquette.mettreAJour(s, dedans, e.t, e.position, e.avant, e.cible);
  }
}
