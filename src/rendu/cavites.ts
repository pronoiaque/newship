import type { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Material } from '@babylonjs/core/Materials/material';
import { CREUSEMENTS } from '../config/valeurs';
import type { Forme } from '../monde/forme/formes';
import { mailleCavite } from '../monde/forme/mailleCavite';
import type { Maillage } from '../monde/forme/maillage';
import { attributSol } from '../monde/forme/tuileAtelier';
import { type Vec3, length, scale, sub } from '../physics/vec3';
import type { AtelierTuiles } from './atelierTuiles';
import { versMesh } from './maillageBabylon';

/**
 * Grottes d'une écorce (EVO-06 S5) : un maillage par grotte, fabriqué par l'atelier de tuiles à la
 * première approche puis gardé, avec le matériau du sol. Un dessin par grotte dans le champ.
 */
export class VueCavites {
  private readonly meshes: (Mesh | null)[];
  private readonly demandees: boolean[];

  constructor(
    private readonly scene: Scene,
    private readonly forme: Forme,
    private readonly racine: TransformNode,
    private readonly materiau: Material,
  ) {
    const n = forme.creusements!.cavites.length;
    this.meshes = new Array<Mesh | null>(n).fill(null);
    this.demandees = new Array<boolean>(n).fill(false);
  }

  /** Toutes les grottes demandées sont-elles affichables ? (sondes visuelles) */
  get pretes(): boolean {
    return this.demandees.every((d, i) => !d || this.meshes[i] !== null);
  }

  mettreAJour(camLocal: Vec3, t: number, atelier: AtelierTuiles | null): void {
    this.forme.creusements!.cavites.forEach((z, i) => {
      const proche =
        length(sub(camLocal, scale(z.repere.n, this.forme.rayon))) < CREUSEMENTS.visible_m;
      const mesh = this.meshes[i];
      if (mesh) {
        mesh.setEnabled(proche);
        return;
      }
      if (!proche || this.demandees[i]) return;
      this.demandees[i] = true;
      // Arrivée directe sous terre (ex. téléportation) : mailler aussitôt pour éviter toute paroi transparente.
      if (!atelier || (this.forme.creusements?.percee(camLocal) ?? 1) < 1.0) {
        const m = mailleCavite(this.forme, i, t);
        this.ajouter(i, m, attributSol(m.positions, m.centre, this.forme.rayon));
      } else
        void atelier.demanderCavite(this.forme.id, i, t).then((m) => {
          if (m && !this.racine.isDisposed()) this.ajouter(i, m, m.solLocal);
        });
    });
  }

  private ajouter(i: number, m: Maillage, solLocal: Float32Array): void {
    const nom = this.forme.creusements!.cavites[i]!.nom;
    const mesh = versMesh(`grotte-${nom}`, m, this.scene);
    mesh.setVerticesData('solLocal', solLocal, false, 4);
    // Rien de daté sous terre ; sans cet attribut, le shader (Lisière, Cendre) lirait n'importe quoi.
    if (this.forme.givre || this.forme.epluche) {
      const nu = new Float32Array((m.positions.length / 3) * 4);
      for (let v = 0; v < nu.length / 4; v++) nu.set(m.normales.subarray(v * 3, v * 3 + 3), v * 4);
      mesh.setVerticesData('manteau', nu, false, 4);
    }
    mesh.material = this.materiau;
    mesh.parent = this.racine;
    this.meshes[i] = mesh;
  }
}
