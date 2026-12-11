import type { Scene } from '@babylonjs/core/scene';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { VILLAGE } from '../config/valeurs';
import type { Village } from '../monde/village/village';
import { normalize, scale } from '../physics/vec3';

/**
 * L'eau de Claie (EVO-06 S2, venue de S1) : la rivière lente est un ruban posé sur la spline du
 * plan (`riviere.points`, lissée par la combe), au niveau d'eau calculé par la combe (jamais plus
 * haut que l'amont). Normales qui défilent dans le sens du courant (carte de normales générée,
 * tuilable), écume en couleur de sommet le long des berges, dans les chutes et au gué.
 * Matériau standard (pas de shader propre : rien à écrire en GLSL et en WGSL).
 */
export class Eau {
  readonly mesh: Mesh;
  private readonly normales: Texture;
  private decalage = 0;

  constructor(scene: Scene, racine: TransformNode, village: Village) {
    const c = village.combe;
    const L = c.longueurRiviere;
    const demi = VILLAGE.litDemiLargeur_m * 0.92;
    const N = Math.ceil(L);
    const pos: number[] = [];
    const uv: number[] = [];
    const col: number[] = [];
    const ind: number[] = [];
    const [gx, gz] = village.plan.riviere.gue;
    const TRAVERS = 6;
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * L;
      const [x, z] = c.pointRiviere(u);
      const [x2, z2] = c.pointRiviere(Math.min(L, u + 0.5));
      const [x0, z0] = c.pointRiviere(Math.max(0, u - 0.5));
      const tx = x2 - x0;
      const tz = z2 - z0;
      const l = Math.hypot(tx, tz) || 1;
      const nx = -tz / l;
      const nz = tx / l;
      const eau = c.niveauEau(u);
      // Chute : l'eau descend vite → écume sur toute la largeur.
      const chute = Math.min(1, Math.abs(c.niveauEau(Math.min(L, u + 2)) - eau) / 0.6);
      const gue = Math.max(0, 1 - Math.hypot(x - gx, z - gz) / 6);
      for (let k = 0; k <= TRAVERS; k++) {
        const s = (k / TRAVERS) * 2 - 1;
        const px = x + nx * s * demi;
        const pz = z + nz * s * demi;
        const p = scale(village.repere.dir(px, pz), village.rayon + eau);
        pos.push(p.x, p.y, p.z);
        uv.push(u / VILLAGE.eauEchelleNormales_m, ((s + 1) * demi) / VILLAGE.eauEchelleNormales_m);
        const bord = Math.max(0, 1 - (demi - Math.abs(s) * demi) / VILLAGE.eauEcume_m);
        const e = Math.min(1, Math.max(bord, chute * 0.8, gue * 0.7));
        col.push(0.2 + 0.8 * e, 0.36 + 0.64 * e, 0.38 + 0.62 * e, 0.78 + 0.2 * e);
      }
      if (i < N)
        for (let k = 0; k < TRAVERS; k++) {
          const a = i * (TRAVERS + 1) + k;
          const b = a + TRAVERS + 1;
          ind.push(a, b, a + 1, a + 1, b, b + 1);
        }
    }
    const m = new Mesh('eau-riviere', scene);
    const vd = new VertexData();
    vd.positions = pos;
    vd.uvs = uv;
    vd.colors = col;
    vd.indices = ind;
    const nrm: number[] = [];
    VertexData.ComputeNormals(pos, ind, nrm);
    // Normales orientées vers le haut (le sens de la bande dépend du sens de la rivière).
    for (let i = 0; i < nrm.length; i += 3) {
      const up = normalize({ x: pos[i]!, y: pos[i + 1]!, z: pos[i + 2]! });
      if (nrm[i]! * up.x + nrm[i + 1]! * up.y + nrm[i + 2]! * up.z < 0) {
        nrm[i] = -nrm[i]!;
        nrm[i + 1] = -nrm[i + 1]!;
        nrm[i + 2] = -nrm[i + 2]!;
      }
    }
    vd.normals = nrm;
    vd.applyToMesh(m);
    const mat = new StandardMaterial('eau-riviere', scene);
    mat.diffuseColor = new Color3(1, 1, 1);
    mat.specularColor = new Color3(0.55, 0.6, 0.6);
    mat.specularPower = 96;
    mat.alpha = 0.9;
    mat.backFaceCulling = false;
    this.normales = carteNormales(scene);
    mat.bumpTexture = this.normales;
    mat.bumpTexture.level = 0.6;
    m.material = mat;
    m.useVertexColors = true;
    m.hasVertexAlpha = true;
    m.parent = racine;
    m.isPickable = false;
    m.receiveShadows = true;
    this.mesh = m;
  }

  /** Les normales défilent dans le sens du courant. */
  animer(dt: number): void {
    this.decalage =
      (this.decalage + (dt * VILLAGE.eauVitesse_ms) / VILLAGE.eauEchelleNormales_m) % 1;
    this.normales.uOffset = -this.decalage;
  }
}

/** Carte de normales tuilable (somme de sinus), 128 × 128, encodée en RGBA. */
function carteNormales(scene: Scene): Texture {
  const N = 128;
  const h = (x: number, y: number): number => {
    const a = (2 * Math.PI) / N;
    return (
      Math.sin(a * (3 * x + 1 * y)) * 0.5 +
      Math.sin(a * (-2 * x + 5 * y) + 1.3) * 0.35 +
      Math.sin(a * (7 * x - 3 * y) + 2.1) * 0.2 +
      Math.sin(a * (11 * x + 9 * y) + 0.4) * 0.1
    );
  };
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * 4;
      const dy = (h(x, y + 1) - h(x, y - 1)) * 4;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * N + x) * 4;
      d[i] = Math.round(((-dx / l) * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round(((-dy / l) * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round(((1 / l) * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  const t = RawTexture.CreateRGBATexture(
    d,
    N,
    N,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  t.wrapU = Texture.WRAP_ADDRESSMODE;
  t.wrapV = Texture.WRAP_ADDRESSMODE;
  return t;
}
