/**
 * Les outils géants de la Bourre à l'écran (EVO-12) : un nœud par groupe qui bouge, et tout le reste
 * dans un seul maillage. Les faces du dedans sont à part : l'étoile ne traverse pas le bois, seules les
 * lampes de la salle les éclairent. Géométrie : `monde/mondes/bourre/maillage.ts`.
 */
import type { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { filParti } from '../monde/mondes/bourre/horloge';
import { type Brut, brutVide, etapes, finesseFil } from '../monde/mondes/bourre/maillage';
import { type Groupe, type Outil, angleGroupe, fixe } from '../monde/mondes/bourre/outil';
import { type Element, Helice } from '../monde/mondes/bourre/tournage';
import { v3 } from '../physics/vec3';
import { PluginBois } from './materiaux/bois';
import { LAMPES_MAX, PluginLampes } from './materiaux/lampes';

type Face = 'dehors' | 'dedans' | 'lueur';
const FACES: readonly Face[] = ['dehors', 'dedans', 'lueur'];
/** Lumières de l'étoile : elles n'entrent pas dans les salles. */
const ETOILE = ['soleil-proche', 'veilleuse-lumiere'];

/** Force des lampes : les salles ont quatre-vingts mètres de large. */
const FORCE = { dehors: 1, dedans: 1.8 };

interface Mobile {
  g: Groupe;
  noeud: TransformNode;
  rouage: TransformNode | null;
}

export class VueOutil {
  private readonly materiaux: Record<Face, StandardMaterial>;
  private readonly lampes = {
    dehors: new Float32Array(LAMPES_MAX * 4),
    dedans: new Float32Array(LAMPES_MAX * 4),
  };
  private readonly mobiles: Mobile[] = [];
  private readonly noeud: TransformNode;
  private readonly chantier: Generator<void>;
  private fil: { mesh: Mesh; total: number; element: Helice } | null = null;
  private pret = false;
  private montrable = false;
  private readonly mailles: Mesh[] = [];
  private readonly tmp = new Vector3();

  constructor(
    private readonly scene: Scene,
    private readonly o: Outil,
    private readonly parent: TransformNode,
  ) {
    this.noeud = new TransformNode(`outil-${o.id}`, scene);
    this.noeud.parent = parent;
    const mat = (nom: Face): StandardMaterial => {
      const m = new StandardMaterial(`mat-${o.id}-${nom}`, scene);
      m.specularColor = Color3.Black();
      return m;
    };
    this.materiaux = { dehors: mat('dehors'), dedans: mat('dedans'), lueur: mat('lueur') };
    for (const f of ['dehors', 'dedans'] as const) {
      new PluginBois(this.materiaux[f]);
      new PluginLampes(this.materiaux[f], this.lampes[f]);
    }
    // Sans atmosphère, l'ombre serait noire : un reste de clair d'étoiles dehors, de lampes dedans.
    this.materiaux.dehors.emissiveColor = new Color3(0.13, 0.13, 0.16);
    this.materiaux.dedans.emissiveColor = new Color3(0.32, 0.24, 0.17);
    this.materiaux.lueur.disableLighting = true;
    this.materiaux.lueur.emissiveColor = Color3.White();
    this.chantier = this.batir();
  }

  /** Bâtit pendant `budget_ms`, puis fait tourner ; rend vrai quand l'ouvrage est entier. */
  mettreAJour(t: number, visible: boolean, budget_ms: number): boolean {
    const fin = performance.now() + budget_ms;
    while (visible && !this.pret && performance.now() < fin) {
      this.pret = this.chantier.next().done === true;
    }
    // Tout ou rien : sans sa coque, prête une seconde trop tard, on verrait à travers.
    this.montrable ||= this.pret && this.mailles.every((m) => m.isReady());
    const montre = visible && this.montrable;
    this.noeud.setEnabled(montre);
    if (montre) this.bouger(t);
    return montre;
  }

  private bouger(t: number): void {
    for (const { g, noeud, rouage } of this.mobiles) {
      const c = g.tourne?.centre ?? v3();
      Quaternion.RotationAxisToRef(
        Vector3.UpReadOnly,
        angleGroupe(g, t),
        noeud.rotationQuaternion!,
      );
      // Le mécanisme tremble tant qu'il est en charge.
      const tremble =
        g.vibre && t < (this.o.options.arret ?? Infinity) ? 0.02 * Math.sin(t * 47) : 0;
      noeud.position.set(c.x, (g.leve?.(t) ?? 0) + tremble, c.z);
      if (rouage && g.rouage) {
        const { hz, fin = Infinity } = g.rouage;
        Quaternion.RotationAxisToRef(
          Vector3.UpReadOnly,
          2 * Math.PI * ((hz * Math.min(t, fin)) % 1),
          rouage.rotationQuaternion!,
        );
      }
    }
    if (this.fil) {
      const { mesh, total, element: e } = this.fil;
      const part = 1 - Math.min(1, filParti(t) / (e.phi1 - e.phi0));
      const { segments, pans } = finesseFil(e);
      const n = Math.round(((e.phi1 - e.phi0) / (2 * Math.PI)) * segments);
      // Deux anneaux de bout, puis les segments encore enroulés.
      mesh.subMeshes[0]!.indexCount =
        part > 0 ? Math.min(total, (2 + Math.ceil(n * part)) * pans * 6) : 0;
      mesh.setEnabled(part > 0);
    }
    // Les lampes suivent leur groupe ; elles se lisent dans le repère de la scène.
    const place = { dehors: 0, dedans: 0 };
    const w = this.parent.getWorldMatrix();
    for (const l of this.o.lampes) {
      const p = this.o.placeDe(l.groupe, l, t);
      Vector3.TransformCoordinatesFromFloatsToRef(p.x, p.y, p.z, w, this.tmp);
      const f = this.o.clos(l) ? 'dedans' : 'dehors';
      const i = place[f]++ * 4;
      if (i < LAMPES_MAX * 4)
        this.lampes[f].set([this.tmp.x, this.tmp.y, this.tmp.z, FORCE[f] * (l.force ?? 1)], i);
    }
  }

  /** Une pièce par pas : l'approche ne fige pas l'image. */
  private *batir(): Generator<void> {
    const fixes = this.o.groupes.filter(fixe);
    yield* this.maille(
      'fixe',
      fixes.flatMap((g) => g.elements),
      this.noeud,
      0,
      0,
    );
    for (const g of this.o.groupes) {
      if (fixe(g)) continue;
      const noeud = new TransformNode(`outil-${this.o.id}-${g.nom}`, this.scene);
      noeud.parent = this.noeud;
      noeud.rotationQuaternion = Quaternion.Identity();
      const c = g.tourne?.centre ?? v3();
      let porte = noeud;
      let [dx, dz] = [c.x, c.z];
      if (g.rouage) {
        porte = new TransformNode(`outil-${this.o.id}-${g.nom}-rouage`, this.scene);
        porte.parent = noeud;
        porte.rotationQuaternion = Quaternion.Identity();
        const r = g.rouage.centre;
        porte.position.set(r.x - c.x, 0, r.z - c.z);
        [dx, dz] = [r.x, r.z];
      }
      this.mobiles.push({ g, noeud, rouage: g.rouage ? porte : null });
      yield* this.maille(g.nom, g.elements, porte, dx, dz);
    }
  }

  private *maille(
    nom: string,
    elements: readonly Element[],
    parent: TransformNode,
    dx: number,
    dz: number,
  ): Generator<void> {
    const lots: Record<Face, Brut> = { dehors: brutVide(), dedans: brutVide(), lueur: brutVide() };
    for (const e of elements) {
      const b = brutVide();
      yield* etapes(b, e);
      yield* this.trier(b, e.matiere === 'lueur', lots);
      yield;
    }
    for (const f of FACES) {
      const b = lots[f];
      if (!b.indices.length) continue;
      const m = this.poser(
        `${f === 'lueur' ? 'balises' : 'vol'}-${this.o.id}-${nom}-${f}`,
        b,
        dx,
        dz,
      );
      m.parent = parent;
      this.mailles.push(m);
      m.material = this.materiaux[f];
      if (f === 'dedans')
        for (const l of ETOILE) this.scene.getLightByName(l)?.excludedMeshes.push(m);
      const h = elements[0];
      if (nom === 'fil' && h instanceof Helice)
        this.fil = { mesh: m, total: b.indices.length, element: h };
      yield;
    }
  }

  /** Range chaque triangle : dehors, dans une salle, ou lumineux. */
  private *trier(b: Brut, lueur: boolean, lots: Record<Face, Brut>): Generator<void> {
    const { positions: p, normales: n, couleurs: c, indices } = b;
    const deja: Record<Face, Map<number, number>> = { dehors: new Map(), dedans: new Map(), lueur: new Map() }; // prettier-ignore
    for (let t = 0; t < indices.length; t += 3) {
      if (t % 6000 === 0) yield;
      const [i, j, k] = [indices[t]! * 3, indices[t + 1]! * 3, indices[t + 2]! * 3];
      // Un peu devant la face : c'est l'air qu'elle borde qui compte.
      const o = (d: number): number => (p[i + d]! + p[j + d]! + p[k + d]!) / 3 + (n[i + d]! + n[j + d]! + n[k + d]!) * 0.1; // prettier-ignore
      const f: Face = lueur ? 'lueur' : this.o.clos(v3(o(0), o(1), o(2))) ? 'dedans' : 'dehors';
      const lot = lots[f];
      for (let s = 0; s < 3; s++) {
        const q = indices[t + s]!;
        let r = deja[f].get(q);
        if (r === undefined) {
          r = lot.positions.length / 3;
          deja[f].set(q, r);
          for (let d = 0; d < 3; d++) {
            lot.positions.push(p[q * 3 + d]!);
            lot.normales.push(n[q * 3 + d]!);
          }
          for (let d = 0; d < 4; d++) lot.couleurs.push(c[q * 4 + d]!);
        }
        lot.indices.push(r);
      }
    }
  }

  private poser(nom: string, b: Brut, dx: number, dz: number): Mesh {
    const m = new Mesh(nom, this.scene);
    const pos = new Float32Array(b.positions);
    const col = new Float32Array(b.couleurs);
    const local = new Float32Array(col.length);
    for (let i = 0; i < pos.length / 3; i++) {
      pos[i * 3]! -= dx;
      pos[i * 3 + 2]! -= dz;
      local.set([pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!, col[i * 4 + 3]!], i * 4);
      col[i * 4 + 3] = 1;
    }
    const vd = new VertexData();
    vd.positions = pos;
    vd.normals = new Float32Array(b.normales);
    vd.colors = col;
    vd.indices = b.indices;
    vd.applyToMesh(m);
    if (!nom.startsWith('balises')) m.setVerticesData('boisLocal', local, false, 4);
    m.isPickable = false;
    return m;
  }
}
