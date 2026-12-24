import type { Scene } from '@babylonjs/core/scene';
import { Constants } from '@babylonjs/core/Engines/constants';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../physics/vec3';

/** Un ruban de la queue : un fil, ou un voile. */
interface Ruban {
  teinte: readonly [number, number, number];
  /** Éclat au départ. */
  eclat: number;
  /** Largeur au départ et au bout (m). */
  large: readonly [number, number];
  /** Longueur, par rapport à la queue entière. */
  long: number;
  /** Écart à l'axe au départ et au bout (m), et angle autour de lui. */
  ecart: readonly [number, number];
  angle: number;
  /** Courbure en arrière de la marche : la poussière traîne, le fil non. */
  traine: number;
  onde: number;
}

const PAS = 40;
const TRAVERS = 8;
const COMA = 24;
/** Un fil plus fin que cela à l'écran scintillerait : on l'élargit et on le pâlit d'autant (rad). */
const FINESSE = 0.0016;

const FIL = [0.55, 0.85, 1] as const;
const VOILE = [0.3, 0.55, 0.95] as const;
const POUSSIERE = [1, 0.84, 0.62] as const;

/**
 * La Queue-fil de l'Errante : des fils tisserands de lumière qui ondulent dans un voile bleu, à
 * l'opposé de l'étoile, et une traîne de poussière dorée qui se courbe. Tout s'allonge et
 * s'éclaire au périhélie. Un seul maillage, tourné vers l'œil à chaque image.
 */
export class Comete {
  readonly mesh: Mesh;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly rubans: Ruban[] = [];

  constructor(
    scene: Scene,
    private readonly rayon: number,
  ) {
    const R = rayon;
    this.rubans.push(
      { teinte: VOILE, eclat: 0.3, large: [R * 1.5, 620], long: 0.85, ecart: [0, 0], angle: 0, traine: 0.02, onde: 0 }, // prettier-ignore
      { teinte: POUSSIERE, eclat: 0.26, large: [R * 1.3, 1150], long: 0.6, ecart: [0, 0], angle: 0, traine: 0.34, onde: 0 }, // prettier-ignore
      { teinte: POUSSIERE, eclat: 0.16, large: [R, 700], long: 0.45, ecart: [0, 0], angle: 0, traine: 0.6, onde: 0 }, // prettier-ignore
    );
    for (let i = 0; i < 9; i++)
      this.rubans.push({
        teinte: FIL,
        eclat: 0.95 - 0.05 * i,
        large: [9, 26],
        long: 1 - 0.055 * ((i * 4) % 9),
        ecart: [R * 0.55, 90 + 28 * ((i * 5) % 9)],
        angle: i * 2.399963,
        traine: 0.02,
        onde: 10 + 5 * (i % 4),
      });
    const parRuban = (PAS + 1) * (TRAVERS + 1);
    const n = this.rubans.length * parRuban + 2 * (COMA + 1);
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 4);
    const ind: number[] = [];
    this.rubans.forEach((_, r) => {
      for (let i = 0; i < PAS; i++)
        for (let k = 0; k < TRAVERS; k++) {
          const a = r * parRuban + i * (TRAVERS + 1) + k;
          const b = a + TRAVERS + 1;
          ind.push(a, b, a + 1, a + 1, b, b + 1);
        }
    });
    const c = this.rubans.length * parRuban;
    for (let i = 0; i < COMA; i++) ind.push(c + i, c + i + 1, c + COMA + 1 + i, c + i + 1, c + COMA + 2 + i, c + COMA + 1 + i); // prettier-ignore
    const vd = new VertexData();
    vd.positions = this.pos;
    vd.colors = this.col;
    vd.indices = ind;
    const m = new Mesh('queue-fil', scene);
    vd.applyToMesh(m, true);
    const mat = new StandardMaterial('mat-queue-fil', scene);
    mat.disableLighting = true;
    mat.emissiveColor = Color3.White();
    mat.alphaMode = Constants.ALPHA_ADD;
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    mat.fogEnabled = false;
    m.material = mat;
    m.hasVertexAlpha = true;
    m.isPickable = false;
    m.alwaysSelectAsActiveMesh = true;
    this.mesh = m;
  }

  /**
   * `noyau` et `etoile` relatifs à l'œil ; `marche` : direction de la vitesse ; `force` : 0 à 1,
   * plein au périhélie.
   */
  mettreAJour(noyau: Vec3, etoile: Vec3, marche: Vec3, L: number, force: number, t: number): void {
    const axe = normalize(sub(noyau, etoile));
    const arriere = scale(normalize(sub(marche, scale(axe, dot(marche, axe)))), -1);
    const v = cross(axe, arriere);
    let o = 0;
    const poser = (p: Vec3, c: readonly number[], a: number): void => {
      this.pos.set([p.x, p.y, p.z], o * 3);
      this.col.set([c[0]!, c[1]!, c[2]!, a], o * 4);
      o++;
    };
    for (const r of this.rubans) {
      const centre = (k: number): Vec3 => {
        const s = L * r.long * k;
        const e = r.ecart[0] + (r.ecart[1] - r.ecart[0]) * k;
        const a = r.angle + 1.1 * k + 0.05 * t;
        const f = r.onde * k * Math.sin(9 * k - 0.8 * t + r.angle);
        return add(
          add(noyau, scale(axe, s)),
          add(
            scale(arriere, e * Math.cos(a) + f + r.traine * L * r.long * k * k),
            scale(v, e * Math.sin(a) + f * 0.6),
          ),
        );
      };
      for (let i = 0; i <= PAS; i++) {
        // Plus serré près du noyau, où l'œil peut s'approcher.
        const k = (i / PAS) ** 1.6;
        const p = centre(k);
        const tan = sub(centre(k + 0.01), p);
        const cote = cross(tan, p);
        const l = length(cote);
        const lateral = l > 1e-3 ? scale(cote, 1 / l) : v;
        const vraie = r.large[0] + (r.large[1] - r.large[0]) * k;
        const large = Math.max(vraie, length(p) * FINESSE);
        // De tout près, ou dans l'axe, un ruban plat se trahirait : il s'efface.
        const d = Math.max(length(p), 1);
        const plat = Math.min(1, l / (d * Math.max(length(tan), 1e-3)) / 0.35);
        const pres = Math.min(1, d / (vraie * 1.6)) ** 2;
        const a =
          plat *
          pres *
          r.eclat *
          force *
          (1 - k) ** 1.4 *
          Math.min(1, 0.15 + k * 14) *
          (vraie / large);
        for (let j = 0; j <= TRAVERS; j++) {
          const x = (j / TRAVERS) * 2 - 1;
          poser(add(p, scale(lateral, x * large)), r.teinte, a * (1 - x * x) ** 2);
        }
      }
    }
    // La chevelure : un halo autour du noyau, face à l'œil.
    const n = normalize(noyau);
    const h1 = normalize(cross(Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }, n)); // prettier-ignore
    const h2 = cross(n, h1);
    for (const [rayon, a] of [
      [this.rayon * 0.9, 0.55 * force],
      [this.rayon * (1.8 + 1.4 * force), 0],
    ] as const)
      for (let i = 0; i <= COMA; i++) {
        const b = (i / COMA) * 2 * Math.PI;
        poser(add(noyau, add(scale(h1, rayon * Math.cos(b)), scale(h2, rayon * Math.sin(b)))), VOILE, a); // prettier-ignore
      }
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.pos);
    this.mesh.updateVerticesData(VertexBuffer.ColorKind, this.col);
  }
}
