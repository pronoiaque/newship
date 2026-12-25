import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { TORRENT } from '../config/valeurs';
import { alea, hachage } from '../monde/forme/bruit';
import type { Torrent } from '../monde/mondes/refluxTorrent';
import { type Vec3, normalize, scale, sub } from '../physics/vec3';
import { PluginEau } from './materiaux/eau';
import { PluginLampes } from './materiaux/lampes';

const T = TORRENT;
const GOUTTES = 90;

/** Un sommet d'eau : place dans le plan du Pont, repère du courant, chute, profondeur, sens. */
interface Goutte {
  x: number;
  y: number;
  z: number;
  u: number;
  s: number;
  chute: number;
  fond: number;
  sens: Vec3;
}

/**
 * Le torrent de Reflux à l'écran (EVO-10) : le ruisseau, la nappe qui remonte la paroi, le bassin qui
 * se remplit, et les éclaboussures qui rentrent dans l'eau. La matière est celle de la rivière
 * d'Osier (`materiaux/eau.ts`), dont le courant est ici tourné vers le haut.
 */
export class VueTorrent {
  readonly meshes: Mesh[] = [];
  private readonly greffon: PluginEau;
  private readonly bassin: Mesh;
  private readonly fonds: number[] = [];
  private readonly eaux: number[] = [];
  private readonly places: number[] = [];
  private readonly gouttes: Mesh;
  private readonly matrices = new Float32Array(GOUTTES * 16);
  private readonly hasard: number[];
  private niveau = NaN;
  private avant = NaN;

  constructor(
    scene: Scene,
    private readonly o: Torrent,
    parent: TransformNode,
    lampes: Float32Array,
    /** Hauteur du sol au-dessus de la rive basse. */
    private readonly sol: (x: number, z: number) => number,
  ) {
    const mat = new StandardMaterial('eau-reflux', scene);
    mat.specularColor = new Color3(0.3, 0.32, 0.34);
    mat.specularPower = 120;
    mat.emissiveColor = new Color3(0.78, 0.84, 0.88);
    mat.alpha = 0.99;
    mat.backFaceCulling = false;
    this.greffon = new PluginEau(mat);
    new PluginLampes(mat, lampes);
    const poser = (m: Mesh, ordre: number): Mesh => {
      m.material = mat;
      m.alphaIndex = ordre;
      m.parent = parent;
      m.isPickable = false;
      this.meshes.push(m);
      return m;
    };
    poser(this.tisser(scene, 'eau-reflux-ruisseau', ...this.ruisseau()), 1);
    this.bassin = poser(this.tisser(scene, 'eau-reflux-bassin', ...this.cuve()), 1);
    poser(this.tisser(scene, 'eau-reflux-nappe', ...this.nappe()), 2);

    const r = alea(hachage('reflux-gouttes'));
    this.hasard = Array.from({ length: GOUTTES * 4 }, r);
    this.gouttes = CreateSphere('balises-reflux-gouttes', { diameter: 1, segments: 4 }, scene);
    const mg = new StandardMaterial('mat-reflux-gouttes', scene);
    mg.disableLighting = true;
    mg.emissiveColor = new Color3(0.55, 0.62, 0.66);
    this.gouttes.material = mg;
    this.gouttes.parent = parent;
    this.gouttes.isPickable = false;
    this.gouttes.alwaysSelectAsActiveMesh = true;
    this.gouttes.thinInstanceSetBuffer('matrix', this.matrices, 16, false);
    this.meshes.push(this.gouttes);
  }

  private tisser(scene: Scene, nom: string, sommets: Goutte[], ind: number[]): Mesh {
    const { site } = this.o;
    const pos: number[] = [];
    const eaux: number[] = [];
    const sens: number[] = [];
    for (const g of sommets) {
      const p = site.pt(g.x, g.z, g.y);
      pos.push(p.x, p.y, p.z);
      eaux.push(g.u, g.s, g.chute, g.fond);
      sens.push(g.sens.x, g.sens.y, g.sens.z);
    }
    const nor: number[] = [];
    VertexData.ComputeNormals(pos, ind, nor);
    for (let i = 0; i < nor.length; i += 3) {
      // Vers le ciel, et pour la nappe vers le vide de la gorge.
      const g = sommets[i / 3]!;
      const n = normalize({ x: pos[i]!, y: pos[i + 1]!, z: pos[i + 2]! });
      const vide = sub(site.pt(g.x - 1, g.z, g.y), { x: pos[i]!, y: pos[i + 1]!, z: pos[i + 2]! });
      const k = nor[i]! * (n.x + vide.x) + nor[i + 1]! * (n.y + vide.y) + nor[i + 2]! * (n.z + vide.z); // prettier-ignore
      if (k < 0) for (let j = 0; j < 3; j++) nor[i + j] = -nor[i + j]!;
    }
    const m = new Mesh(nom, scene);
    const vd = new VertexData();
    vd.positions = pos;
    vd.normals = nor;
    vd.indices = ind;
    vd.applyToMesh(m, true);
    m.setVerticesData('eau', eaux, true, 4);
    m.setVerticesData('courant', sens, false, 3);
    if (nom.endsWith('bassin')) {
      this.eaux.push(...eaux);
      this.places.push(...pos);
    }
    return m;
  }

  /** Vers où va l'eau, du point `a` au point `b` du plan. */
  private vers(a: [number, number, number], b: [number, number, number]): Vec3 {
    const { site } = this.o;
    return normalize(sub(site.pt(b[0], b[2], b[1]), site.pt(a[0], a[2], a[1])));
  }

  /** Nappe plate découpée aux berges : le ruisseau et la vasque du pied d'un seul tenant. */
  private ruisseau(): [Goutte[], number[]] {
    const y = this.o.ruisseau;
    const pas = 0.5;
    const out: Goutte[] = [];
    const ind: number[] = [];
    const rang = new Map<string, number>();
    const mouille = (x: number, z: number): boolean => this.sol(x, z) < y + 0.35;
    const sommet = (x: number, z: number): number => {
      const c = `${x},${z}`;
      let i = rang.get(c);
      if (i === undefined) {
        const { u, s, cap } = this.o.courant(x, z);
        const sens = this.vers([x, y, z], [x + cap[0], y, z + cap[1]]);
        const pied = Math.max(0, 1 - Math.abs(x - this.o.pied) / 2.2) * (Math.abs(z - T.z_m) < T.demi_m ? 1 : 0); // prettier-ignore
        i = out.push({ x, y, z, u, s, chute: 0.15 + 0.8 * pied, fond: y - this.sol(x, z), sens }) - 1; // prettier-ignore
        rang.set(c, i);
      }
      return i;
    };
    const [premier] = T.lit;
    for (let x = premier![0] - 4; x < this.o.pied + 1; x += pas)
      for (let z = premier![1] - 4; z < T.z_m + T.vasque_m + 4; z += pas) {
        const coins = [[x, z], [x + pas, z], [x, z + pas], [x + pas, z + pas]] as const; // prettier-ignore
        // Tout près du lit seulement : la gorge a d'autres creux.
        if (Math.abs(this.o.courant(x, z).s) > T.vasque_m + 3) continue;
        if (!coins.some(([a, b]) => mouille(a, b))) continue;
        const [a, b, c, d] = coins.map(([p, q]) => sommet(p, q)) as [number, number, number, number]; // prettier-ignore
        ind.push(a, b, c, c, b, d);
      }
    return [out, ind];
  }

  /** Le voile qui monte : il épouse la paroi, passe la lèvre et retombe dans le bassin. */
  private nappe(): [Goutte[], number[]] {
    const { levre, ruisseau, pied } = this.o;
    const profil: [number, number][] = [];
    const ecart = 0.32;
    for (let k = 0; k <= 40; k++) {
      const y = ruisseau - 0.1 + ((levre + 0.35 - ruisseau) * k) / 40;
      profil.push([pied + (y + T.fond_m) / T.pente - ecart, y]);
    }
    // Au-dessus de la lèvre, un dos rond, puis la chute dans le bassin.
    const arc: [number, number][] = [[0.15, 0.62], [0.6, 0.78], [1.2, 0.72], [1.9, 0.5], [2.6, 0.05], [3.2, -0.6], [3.9, -1.5]]; // prettier-ignore
    for (const [x, y] of arc) profil.push([T.levre_x_m + x, levre + y]);
    const TRAVERS = 16;
    const out: Goutte[] = [];
    const ind: number[] = [];
    let u = this.o.longueur;
    profil.forEach(([x, y], i) => {
      const [x0, y0] = profil[Math.max(0, i - 1)]!;
      const [x1, y1] = profil[Math.min(profil.length - 1, i + 1)]!;
      u += Math.hypot(x - x0, y - y0);
      for (let k = 0; k <= TRAVERS; k++) {
        const s = ((k / TRAVERS) * 2 - 1) * (T.demi_m - 0.15);
        const z = T.z_m + s;
        const bord = 1 - Math.abs(s) / T.demi_m;
        // Des filets inégaux : la nappe se gonfle et s'amincit.
        const gonfle = 0.16 * Math.sin(s * 2.3 + 0.4 * i) * Math.min(1, bord * 4);
        const fond = 0.9 * Math.min(1, bord * 3.2) + 0.25 * Math.sin(s * 3.1);
        out.push({ x: x - gonfle, y, z, u, s, chute: 1.3, fond, sens: this.vers([x0, y0, z], [x1, y1, z]) }); // prettier-ignore
        if (i + 1 < profil.length && k < TRAVERS) {
          const a = i * (TRAVERS + 1) + k;
          const b = a + TRAVERS + 1;
          ind.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    });
    return [out, ind];
  }

  /** Le bassin : un disque plat, dont le niveau suit l'heure. */
  private cuve(): [Goutte[], number[]] {
    const out: Goutte[] = [];
    const ind: number[] = [];
    const [RAYONS, TOURS] = [12, 40];
    const y = this.o.levre;
    for (let k = 0; k <= RAYONS; k++)
      for (let j = 0; j <= TOURS; j++) {
        const a = (j / TOURS) * 2 * Math.PI;
        const r = ((T.bassin_m + 0.9) * k) / RAYONS;
        const [dx, dz] = [r * Math.cos(a), r * Math.sin(a)];
        const [x, z] = [T.bassin_x_m + dx, T.z_m + dz];
        this.fonds.push(this.sol(x, z));
        out.push({ x, y, z, u: dx * 0.5, s: dz, chute: Math.max(0, 0.7 - Math.hypot(x - T.levre_x_m - 3.4, dz * 0.6) / 4), fond: 1, sens: this.vers([x, y, z], [x + 1, y, z]) }); // prettier-ignore
        if (k < RAYONS && j < TOURS) {
          const o = k * (TOURS + 1) + j;
          ind.push(o, o + TOURS + 1, o + 1, o + 1, o + TOURS + 1, o + TOURS + 2);
        }
      }
    return [out, ind];
  }

  montrer(oui: boolean): void {
    for (const m of this.meshes) m.setEnabled(oui);
    this.avant = NaN;
  }

  mettreAJour(t: number): void {
    // Le courant suit l'horloge du monde : figer l'heure fige l'eau.
    this.greffon.temps = t;
    const n = this.o.niveau(t);
    if (!(Math.abs(n - this.niveau) < 0.004)) {
      this.niveau = n;
      const R = this.o.site.R + this.o.site.h + n;
      const pos = this.places.slice();
      this.fonds.forEach((f, i) => {
        const p = scale(normalize({ x: pos[i * 3]!, y: pos[i * 3 + 1]!, z: pos[i * 3 + 2]! }), R);
        pos.splice(i * 3, 3, p.x, p.y, p.z);
        this.eaux[i * 4 + 3] = n - f;
      });
      this.bassin.updateVerticesData('position', pos);
      this.bassin.updateVerticesData('eau', this.eaux);
    }
    if (t === this.avant) return;
    this.avant = t;
    // Les éclaboussures naissent de la vasque et finissent dans la nappe.
    const { site, pied, ruisseau } = this.o;
    for (let i = 0; i < GOUTTES; i++) {
      const [a, b, c, d] = this.hasard.slice(i * 4, i * 4 + 4) as [number, number, number, number];
      const vie = 0.7 + 0.5 * b;
      const k = (t / vie + a) % 1;
      const loin = (1.2 + 2.4 * c) * (1 - k);
      const h = (0.5 + 1.6 * d) * 4 * k * (1 - k) + 0.9 * k;
      const z = T.z_m + (a * 7919 - Math.floor(a * 7919) - 0.5) * 2 * T.demi_m * (1 + 0.25 * (1 - k)); // prettier-ignore
      const p = site.pt(pied - 0.2 - loin, z, ruisseau + h);
      const g = 0.035 + 0.05 * b;
      this.matrices.set([g, 0, 0, 0, 0, g, 0, 0, 0, 0, g, 0, p.x, p.y, p.z, 1], i * 16);
    }
    this.gouttes.thinInstanceBufferUpdated('matrix');
  }
}
