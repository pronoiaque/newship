import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { angleGroupe } from '../monde/mondes/bourre/outil';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { SUPPORTS } from '../config/valeurs';
import { COULEURS_SUPPORT, type MatiereSupport, modeleSupport } from '../modeles/supports';
import { type Support, TYPES_SUPPORT, type TypeSupport } from '../monde/supports';
import { type Vec3, add, cross, scale } from '../physics/vec3';
import type { VueCorps } from './vueCorps';

/**
 * Rendu des supports de secret (EVO-06 S5), à la place des losanges : par corps, un maillage fusionné
 * pour les objets et un pour leurs signes luisants (ambre tant qu'ils ne sont pas lus, gris-bleu
 * ensuite). Fabriqués à la première approche, cachés au loin.
 */
interface Lot {
  id: string;
  /** Pièce tournante qui porte ces supports. */
  groupe: string | undefined;
  /** Un support porté par un sol qui bouge a son propre lot. */
  suit: Support['suit'];
  efface: Support['efface'];
  noeud: TransformNode | null;
  supports: Support[];
  corps: Mesh | null;
  signes: Mesh | null;
}

export class VueSupports {
  private readonly lots = new Map<string, Lot>();
  private readonly modeles = new Map<TypeSupport, ReturnType<typeof modeleSupport>>();
  private readonly matiere: StandardMaterial;
  private readonly lueur: StandardMaterial;
  private readonly teintes: Map<MatiereSupport, Color3>;

  constructor(
    private readonly scene: Scene,
    private readonly corps: ReadonlyMap<string, VueCorps>,
    supports: readonly Support[],
    private readonly lu: (lieu: string) => boolean,
  ) {
    for (const s of supports) {
      const seul = s.groupe ?? (s.suit || s.efface ? s.lieu : undefined);
      const cle = seul ? `${s.corps}/${seul}` : s.corps;
      let l = this.lots.get(cle);
      if (!l) {
        l = { id: s.corps, groupe: s.groupe, suit: s.suit, efface: s.efface, noeud: null, supports: [], corps: null, signes: null }; // prettier-ignore
        this.lots.set(cle, l);
      }
      l.supports.push(s);
    }
    for (const t of TYPES_SUPPORT) this.modeles.set(t, modeleSupport(t));
    this.teintes = new Map(
      Object.entries(COULEURS_SUPPORT).map(([k, h]) => [
        k as MatiereSupport,
        Color3.FromHexString(h),
      ]),
    );
    this.matiere = new StandardMaterial('mat-supports', scene);
    this.matiere.specularColor = Color3.Black();
    this.lueur = new StandardMaterial('mat-signes', scene);
    this.lueur.disableLighting = true;
    this.lueur.emissiveColor = Color3.White();
  }

  /** À chaque image : n'affiche que les supports du corps où l'on se trouve. */
  mettreAJour(corpsProche: string | null, t = 0): void {
    for (const l of this.lots.values()) {
      const ici = l.id === corpsProche;
      if (ici && !l.corps) this.construire(l);
      if (ici && l.noeud) this.tourner(l, t);
      const visible = ici && !l.efface?.(t);
      for (const m of [l.corps, l.signes]) {
        m?.setEnabled(visible);
        if (!visible || !m || !l.suit) continue;
        const [o, d] = [l.supports[0]!.p, l.suit(t)];
        m.position.set(o.x + d.x, o.y + d.y, o.z + d.z);
      }
    }
  }

  /** Un secret vient d'être lu : ses signes changent de couleur. */
  actualiser(corps: string): void {
    for (const l of this.lots.values()) {
      if (l.id !== corps || !l.signes) continue;
      l.signes.dispose();
      l.signes = this.fusionner(l, true);
    }
  }

  toutActualiser(): void {
    for (const id of new Set([...this.lots.values()].map((l) => l.id))) this.actualiser(id);
  }

  private construire(l: Lot): void {
    if (l.groupe) {
      l.noeud = new TransformNode(`supports-${l.id}-${l.groupe}`, this.scene);
      l.noeud.parent = this.corps.get(l.id)!.racine;
      l.noeud.rotationQuaternion = Quaternion.Identity();
    }
    l.corps = this.fusionner(l, false);
    l.signes = this.fusionner(l, true);
  }

  /** Les supports du moyeu de Rouet ne tournent pas avec la roue. */
  private tourner(l: Lot, t: number): void {
    const g = this.corps.get(l.id)?.forme.outil?.groupes.find((x) => x.nom === l.groupe);
    if (g)
      Quaternion.RotationAxisToRef(
        Vector3.UpReadOnly,
        angleGroupe(g, t),
        l.noeud!.rotationQuaternion!,
      );
  }

  private fusionner(l: Lot, signes: boolean): Mesh {
    const { id, supports } = l;
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    // Origine près des objets : les positions restent petites (précision des flottants).
    const o = supports[0]!.p;
    for (const s of supports) {
      const x = cross(s.haut, s.face);
      const tourner = (v: Vec3): Vec3 =>
        add(add(scale(x, v.x), scale(s.haut, v.y)), scale(s.face, v.z));
      const lu = this.lu(s.lieu);
      for (const [mat, d] of this.modeles.get(s.type)!.parts) {
        if ((mat === 'signe') !== signes) continue;
        const c = signes
          ? Color3.FromHexString(lu ? SUPPORTS.couleurLu : SUPPORTS.couleurSigne)
          : this.teintes.get(mat)!;
        const base = pos.length / 3;
        for (let i = 0; i < d.positions.length; i += 3) {
          const p = tourner({ x: d.positions[i]!, y: d.positions[i + 1]!, z: d.positions[i + 2]! });
          const n = tourner({ x: d.normales[i]!, y: d.normales[i + 1]!, z: d.normales[i + 2]! });
          pos.push(p.x + s.p.x - o.x, p.y + s.p.y - o.y, p.z + s.p.z - o.z);
          nor.push(n.x, n.y, n.z);
          col.push(c.r, c.g, c.b, 1);
        }
        for (const i of d.indices) idx.push(base + i);
      }
    }
    // « balises- » : les signes luisent, ils ne portent pas d'ombre (lumiere.ts).
    const mesh = new Mesh(signes ? `balises-signes-${id}` : `supports-${id}`, this.scene);
    const vd = new VertexData();
    vd.positions = pos;
    vd.normals = nor;
    vd.colors = col;
    vd.indices = idx;
    vd.applyToMesh(mesh);
    mesh.position.set(o.x, o.y, o.z);
    mesh.material = signes ? this.lueur : this.matiere;
    mesh.parent = l.noeud ?? this.corps.get(id)!.racine;
    mesh.isPickable = false;
    return mesh;
  }
}
