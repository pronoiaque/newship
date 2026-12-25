import { limiterLumieres } from '../engine/limiteLumieres';
import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Maillage, Modele } from '../modeles/maillage';
import type { Matiere } from '../modeles/nasse';
import { vannerie } from '../modeles/textures';

/** Couleur, rugosité, métal, tressage. */
const MATIERES: Record<Matiere, [string, number, number, boolean?]> = {
  osier: ['#c39452', 0.75, 0, true],
  doublure: ['#d3aa70', 0.8, 0, true],
  osier_fonce: ['#6b4526', 0.7, 0],
  bois: ['#7d5433', 0.65, 0],
  cuivre: ['#c4703f', 0.42, 0.55],
  laiton: ['#d2a04a', 0.38, 0.55],
  toile: ['#9a9b76', 0.85, 0],
  tissu_rouge: ['#a2402f', 0.95, 0],
  tissu_bleu: ['#3f6076', 0.95, 0],
  tissu_creme: ['#e2d3b0', 0.95, 0],
  fer: ['#3b3734', 0.5, 0.4],
  feuille: ['#5d8a45', 0.7, 0],
  verre: ['#cfeaf0', 0.1, 0],
  lueur: ['#ffb765', 1, 0],
};
const NOMS = Object.keys(MATIERES) as Matiere[];
const lineaire = (m: Matiere): Color3 => Color3.FromHexString(MATIERES[m][0]).toLinearSpace();

/** Un dessin par groupe : tout ce qui est uni partage un matériau, la vannerie a le sien. */
export type Groupe = 'tresse' | 'uni' | 'verre';
const groupe = (m: Matiere): Groupe =>
  m === 'verre' ? 'verre' : MATIERES[m][3] ? 'tresse' : 'uni';

/**
 * Matières de la Nasse. La couleur voyage dans les sommets ; rugosité, métal et lueur se lisent
 * dans une palette (second jeu d'UV). Quatorze matières, trois matériaux, le même aspect.
 */
export class MatieresNasse {
  readonly groupes: Record<Groupe, PBRMaterial>;
  /** Teinte moyenne du tressage : le modèle allégé s'en sert à la place de la texture. */
  private readonly moyenne: number;

  constructor(private readonly scene: Scene) {
    const px = vannerie();
    let somme = 0;
    for (let i = 0; i < px.couleur.length; i += 64) somme += (px.couleur[i]! / 255) ** 2.2;
    this.moyenne = somme / Math.ceil(px.couleur.length / 64);
    const tex = (d: Uint8Array, gamma: boolean): RawTexture => {
      const t = RawTexture.CreateRGBATexture(
        d,
        px.taille,
        px.taille,
        scene,
        true,
        false,
        Texture.TRILINEAR_SAMPLINGMODE,
      );
      t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
      t.anisotropicFilteringLevel = 8;
      t.gammaSpace = gamma;
      return t;
    };
    const palette = (f: (m: Matiere) => [number, number, number]): RawTexture => {
      const d = new Uint8Array(NOMS.length * 4);
      NOMS.forEach((m, i) => d.set([...f(m).map((x) => Math.round(x * 255)), 255], i * 4));
      const t = RawTexture.CreateRGBATexture(
        d,
        NOMS.length,
        1,
        scene,
        false,
        false,
        Texture.NEAREST_SAMPLINGMODE,
      );
      t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
      t.coordinatesIndex = 1;
      t.gammaSpace = false;
      return t;
    };
    const surface = palette((m) => [1, MATIERES[m][1], MATIERES[m][2]]);
    const creer = (nom: Groupe): PBRMaterial => {
      const m = new PBRMaterial(`nasse-${nom}`, scene);
      m.albedoColor = Color3.White();
      limiterLumieres(m, 5);
      m.metallicTexture = surface;
      m.metallic = 1;
      m.roughness = 1;
      m.useRoughnessFromMetallicTextureAlpha = false;
      m.useRoughnessFromMetallicTextureGreen = true;
      m.useMetallnessFromMetallicTextureBlue = true;
      return m;
    };
    this.groupes = { tresse: creer('tresse'), uni: creer('uni'), verre: creer('verre') };
    const { tresse, uni, verre } = this.groupes;
    tresse.albedoTexture = tex(px.couleur, true);
    tresse.bumpTexture = tex(px.normale, false);
    uni.emissiveTexture = palette((m) => {
      const c = lineaire(m);
      return m === 'lueur' ? [c.r, c.g, c.b] : [0, 0, 0];
    });
    uni.emissiveColor = new Color3(1.6, 1.6, 1.6);
    verre.alpha = 0.1;
    verre.backFaceCulling = false;
  }

  private readonly seules = new Map<Matiere, PBRMaterial>();

  /** Une matière à part, pour les objets qui n'ont pas la palette dans leurs sommets. */
  matiere(m: Matiere): PBRMaterial {
    let x = this.seules.get(m);
    if (!x) {
      const [, rugosite, metal, tresse] = MATIERES[m];
      x = new PBRMaterial(`nasse-seule-${m}`, this.scene);
      x.albedoColor = lineaire(m);
      x.roughness = rugosite;
      x.metallic = metal;
      limiterLumieres(x, 5);
      if (tresse) {
        x.albedoTexture = this.groupes.tresse.albedoTexture;
        x.bumpTexture = this.groupes.tresse.bumpTexture;
      }
      if (m === 'verre') {
        x.alpha = 0.1;
        x.backFaceCulling = false;
      }
      if (m === 'lueur') x.emissiveColor = x.albedoColor.scale(1.6);
      this.seules.set(m, x);
    }
    return x;
  }

  /** UV2 constants : rugosité et métal d'une matière, pour un maillage déjà coloré. */
  palette(m: Matiere, sommets: number): Float32Array {
    const u = (NOMS.indexOf(m) + 0.5) / NOMS.length;
    return Float32Array.from({ length: sommets * 2 }, (_, i) => (i % 2 ? 0.5 : u));
  }

  /**
   * Fond un modèle en un maillage par groupe. `allege` : tout dans le groupe uni (un seul dessin),
   * la vannerie réduite à sa teinte moyenne.
   */
  fondre(modele: Modele<Matiere>, allege = false): Map<Groupe, VertexData> {
    const tas = new Map<Groupe, Maillage & { couleurs: number[]; uvs2: number[] }>();
    for (const [k, d] of modele.parts) {
      const g = allege ? 'uni' : groupe(k);
      let t = tas.get(g);
      if (!t)
        tas.set(
          g,
          (t = { positions: [], normales: [], uvs: [], indices: [], couleurs: [], uvs2: [] }),
        );
      const base = t.positions.length / 3;
      const c = lineaire(k).scale(allege && MATIERES[k][3] ? this.moyenne : 1);
      const u = (NOMS.indexOf(k) + 0.5) / NOMS.length;
      for (const x of d.positions) t.positions.push(x);
      for (const x of d.normales) t.normales.push(x);
      for (const x of d.uvs) t.uvs.push(x);
      for (let i = 0; i < d.positions.length / 3; i++) {
        t.couleurs.push(c.r, c.g, c.b, 1);
        t.uvs2.push(u, 0.5);
      }
      for (const i of d.indices) t.indices.push(base + i);
    }
    return new Map(
      [...tas].map(([g, t]) => {
        const v = new VertexData();
        v.positions = t.positions;
        v.normals = t.normales;
        v.uvs = t.uvs;
        v.uvs2 = t.uvs2;
        v.colors = t.couleurs;
        v.indices = t.indices;
        return [g, v];
      }),
    );
  }

  /** Pose un modèle sous `parent` : un maillage par groupe. */
  poser(modele: Modele<Matiere>, nom: string, parent: TransformNode, allege = false): Mesh[] {
    return [...this.fondre(modele, allege)].map(([g, v]) => {
      // « v-verre » : ne porte pas d'ombre (lumiere.ts).
      const mesh = new Mesh(g === 'verre' ? 'v-verre' : `${nom}-${g}`, this.scene);
      v.applyToMesh(mesh);
      mesh.material = this.groupes[g];
      mesh.parent = parent;
      mesh.isPickable = false;
      return mesh;
    });
  }
}
