import type { Scene } from '@babylonjs/core/scene';
import type { Material } from '@babylonjs/core/Materials/material';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { BLOCS } from '../config/valeurs';
import { ArbreBlocs, type CleNiveau, cleBlocId } from '../monde/forme/blocs';
import type { Forme } from '../monde/forme/formes';
import type { Maillage } from '../monde/forme/maillage';
import { attributSol } from '../monde/forme/tuileAtelier';
import type { Vec3 } from '../physics/vec3';
import type { AtelierTuiles } from './atelierTuiles';
import { versMesh } from './maillageBabylon';
import { budget } from './vueCorps';

interface Bloc {
  k: CleNiveau;
  /** null : aucune surface n'y passe. */
  mesh: Mesh | null;
  version: string;
  vu: number;
}

type Recu = Maillage & { solLocal: Float32Array };

/**
 * Un volume dessiné par blocs (`forme.blocs`) : fins autour de la caméra, de plus en plus larges au
 * loin. Les blocs sont maillés par les Web Workers, ou ici, un ou deux par image, s'il n'y en a pas.
 * Le contact n'en dépend pas : il lit le champ, comme eux.
 */
export class VueBlocs {
  private readonly arbre: ArbreBlocs;
  private readonly blocs = new Map<string, Bloc>();
  private readonly enVol = new Set<string>();
  /** Revenus des Workers, à envoyer à la carte graphique quand l'image en a le temps. */
  private readonly recus: { k: CleNiveau; version: string; m: Recu | null }[] = [];
  private montres: Mesh[] = [];
  private horloge = 0;

  constructor(
    private readonly scene: Scene,
    private readonly forme: Forme,
    private readonly racine: TransformNode,
    private readonly materiau: Material,
    private readonly mobile: boolean,
  ) {
    this.arbre = new ArbreBlocs(forme);
  }

  /** Blocs dessinés à cette image, avant l'élimination de ceux qui sont hors du champ. */
  get affiches(): number {
    return this.montres.length;
  }

  masquer(): void {
    for (const m of this.montres) m.setEnabled(false);
    this.montres = [];
  }

  /** Rend faux tant que le corps n'a pas encore de quoi se montrer en entier. */
  mettreAJour(cam: Vec3, t: number, pxParRad: number, atelier: AtelierTuiles | null): boolean {
    this.horloge++;
    const version = this.forme.version?.(t) ?? '';
    while (this.recus.length && budget.restantMs > 0) {
      const t0 = performance.now();
      const { k, version: v, m } = this.recus.shift()!;
      this.poser(k, v, m);
      budget.restantMs -= performance.now() - t0;
    }
    const tol =
      (this.mobile ? BLOCS.tolerancePxMobile : BLOCS.tolerancePxPC) *
      (this.forme.blocs?.tolerance ?? 1);
    const pret = (id: string): boolean => this.blocs.has(id);
    const { montrer, utiles, demander } = this.arbre.choisir(cam, pxParRad, tol, pret, t);
    const actifs: Mesh[] = [];
    const perimes: CleNiveau[] = [];
    for (const id of utiles) this.blocs.get(id)!.vu = this.horloge;
    for (const id of montrer) {
      const b = this.blocs.get(id)!;
      if (b.mesh) actifs.push(b.mesh);
      // La forme a changé d'état : l'ancien bloc reste là jusqu'au retour du nouveau.
      if (b.version !== version) perimes.push(b.k);
    }
    const voulus = new Set(actifs);
    for (const m of this.montres) if (!voulus.has(m) && !m.isDisposed()) m.setEnabled(false);
    for (const m of actifs) m.setEnabled(true);
    this.montres = actifs;
    this.demander([...perimes, ...demander], version, t, atelier);
    if (this.horloge % 120 === 0) this.oublier();
    return montrer.length > 0 && demander.every((k) => k.niveau < this.arbre.niveaux);
  }

  private demander(
    l: CleNiveau[],
    version: string,
    t: number,
    atelier: AtelierTuiles | null,
  ): void {
    for (const k of l) {
      if (!atelier) {
        if (budget.restantMs <= 0) return;
        const t0 = performance.now();
        const m = this.arbre.mailler(k, t);
        this.poser(k, version, m && { ...m, solLocal: attributSol(m.positions, m.centre, this.forme.rayon) }); // prettier-ignore
        budget.restantMs -= performance.now() - t0;
        continue;
      }
      if (this.enVol.size >= BLOCS.enVolMax) return;
      const id = `${cleBlocId(k)}@${version}`;
      if (this.enVol.has(id)) continue;
      this.enVol.add(id);
      void atelier.demanderBloc(this.forme.id, k, t).then((r) => {
        this.enVol.delete(id);
        if (this.racine.isDisposed()) return;
        this.recus.push({ k, version, m: r && !('vide' in r) ? r : null });
      });
    }
  }

  private poser(k: CleNiveau, version: string, m: Recu | null): void {
    const id = cleBlocId(k);
    const avant = this.blocs.get(id)?.mesh;
    const montre = avant ? this.montres.indexOf(avant) : -1;
    let mesh: Mesh | null = null;
    if (m) {
      // « tuile- » : comme le relief, ne porte d'ombre que dans les cascades proches (lumiere.ts).
      mesh = versMesh(`tuile-bloc-${this.forme.id}-${id}`, m, this.scene);
      mesh.setVerticesData('solLocal', m.solLocal, false, 4);
      mesh.material = this.materiau;
      mesh.parent = this.racine;
      mesh.setEnabled(montre >= 0);
    }
    if (montre >= 0) this.montres.splice(montre, 1, ...(mesh ? [mesh] : []));
    avant?.dispose();
    this.blocs.set(id, { k, mesh, version, vu: this.horloge });
  }

  /** Rend la mémoire des blocs fins quittés depuis longtemps ; les racines restent. */
  private oublier(): void {
    for (const [id, b] of this.blocs) {
      if (b.k.niveau === this.arbre.niveaux || this.horloge - b.vu < BLOCS.oubli_images) continue;
      b.mesh?.dispose();
      this.blocs.delete(id);
    }
  }
}
