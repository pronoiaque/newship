/**
 * T.16000M en volume pour le menu. Petit moteur WebGL2 à part : il ne touche pas à la scène du jeu
 * et ne travaille que lorsque quelque chose a bougé. Pièces : `public/assets/ui/t16000m.glb`
 * (tools/objets/joystick.ts), en mètres une fois l'échelle appliquée, Y en haut, X à droite,
 * le joueur du côté +Z.
 */
export type M4 = number[];
type V3 = readonly [number, number, number];

/** Matrices 4×4 rangées par colonnes, main droite. */
export const mul = (a: M4, b: M4): M4 => {
  const o = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++)
    for (let l = 0; l < 4; l++)
      for (let k = 0; k < 4; k++) o[c * 4 + l]! += a[k * 4 + l]! * b[c * 4 + k]!;
  return o;
};
const deplacer = ([x, y, z]: V3): M4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
/** Tourne de `a` radians autour de l'axe unitaire `u` passant par `o`. */
export function tourner(o: V3, [x, y, z]: V3, a: number): M4 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const t = 1 - c;
  // prettier-ignore
  const r = [t*x*x+c, t*x*y+s*z, t*x*z-s*y, 0, t*x*y-s*z, t*y*y+c, t*y*z+s*x, 0, t*x*z+s*y, t*y*z-s*x, t*z*z+c, 0, 0, 0, 0, 1];
  return mul(mul(deplacer(o), r), deplacer([-o[0], -o[1], -o[2]]));
}
export const projeter = (m: M4, [x, y, z]: V3): V3 => {
  const w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
  return [0, 1, 2].map((i) => (m[i]! * x + m[4 + i]! * y + m[8 + i]! * z + m[12 + i]!) / w) as unknown as V3; // prettier-ignore
};

const rad = Math.PI / 180;
const PIED: V3 = [0, 0.03, 0];
const CHAPEAU: V3 = [0, 0.2191, -0.0198];
const GLISSIERE: V3 = [0, -0.15988, 0.98714];
/** Sens d'enfoncement des boutons du manche ; ceux du socle descendent. */
const ENFONCE: Record<number, V3> = {
  0: [0, 0, 1],
  1: [0, -0.766, -0.6428],
  2: [0.5736, -0.6275, -0.5265],
  3: [-0.5736, -0.6275, -0.5265],
};

/** Bouton de la manette → pièce du modèle : l'interrupteur du socle échange les deux groupes. */
export const piece = (bouton: number, echange: boolean): number =>
  !echange || bouton < 4 ? bouton : bouton < 10 ? bouton + 6 : bouton - 6;

export interface Pose {
  axes: readonly number[];
  chapeau: { x: number; y: number };
  boutons: readonly boolean[];
}

const borne = (x: number | undefined): number => Math.max(-1, Math.min(1, x ?? 0));

/** Matrice de chaque pièce pour une position de la manette : torsion d'abord, puis inclinaison. */
export function poser(p: Pose, echange: boolean): Map<string, M4> {
  const [x, y, z, g] = [0, 1, 2, 3].map((i) => borne(p.axes[i])) as [number, number, number, number]; // prettier-ignore
  // Inclinaison totale bornée à 16° ; manche poussé (y < 0) : il part vers −Z.
  const l = Math.hypot(x, y);
  const a = Math.min(1, l) * 16 * rad;
  const manche = mul(
    l > 1e-4 ? tourner(PIED, [y / l, 0, -x / l], a) : deplacer([0, 0, 0]),
    tourner(PIED, [0, 1, 0], -z * 15 * rad),
  );
  const m = new Map<string, M4>();
  const fixe = deplacer([0, 0, 0]);
  m.set('socle', fixe).set('lisere', fixe).set('manche', manche);
  m.set('gaz', deplacer(GLISSIERE.map((c) => c * g * 0.009) as unknown as V3));
  const { x: hx, y: hy } = p.chapeau;
  m.set(
    'chapeau',
    mul(
      manche,
      mul(
        tourner(CHAPEAU, [1, 0, 0], -hy * 10 * rad),
        tourner(CHAPEAU, [0, 0.642788, -0.766044], hx * 10 * rad),
      ),
    ),
  );
  for (let i = 0; i < 16; i++) {
    const d = (ENFONCE[i] ?? [0, -1, 0]).map((c) => (p.boutons[i] ? c * 0.0014 : 0));
    const q = deplacer(d as unknown as V3);
    m.set(`b${piece(i, echange) + 1}`, i < 4 ? mul(manche, q) : q);
  }
  return m;
}

interface Piece {
  vao: WebGLVertexArrayObject;
  n: number;
  /** Début de ses indices : toutes les pièces partagent le même bloc. */
  debut: number;
  echelle: number;
  centre: V3;
}

interface Gltf {
  nodes: { name: string; mesh?: number; scale?: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: { bufferView: number; byteOffset?: number; count: number; min?: number[]; max?: number[]; componentType: number; }[]; // prettier-ignore
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
}

const VS = `#version 300 es
in vec3 p; in vec3 n; uniform mat4 m, vp; uniform float e; out vec3 vn, vp3;
void main() { vec4 q = m * vec4(p * e, 1.); vp3 = q.xyz; vn = mat3(m) * n; gl_Position = vp * q; }`;
/** Lumière d'atelier : lampe chaude à gauche, reflet froid à droite, un peu de ciel. */
const FS = `#version 300 es
precision highp float; in vec3 vn, vp3; uniform vec3 c, oeil; uniform float lueur; out vec4 o;
void main() {
  vec3 n = normalize(vn), v = normalize(oeil - vp3);
  vec3 a = normalize(vec3(-.55, .9, .45)), b = normalize(vec3(.8, .35, -.3));
  float s = pow(max(dot(n, normalize(a + v)), 0.), 38.) * .32 + pow(max(dot(n, normalize(b + v)), 0.), 20.) * .14;
  vec3 l = vec3(1., .9, .76) * max(dot(n, a), 0.) * 1.5 + vec3(.5, .66, .8) * max(dot(n, b), 0.) * .6
    + mix(vec3(.2, .15, .1), vec3(.62, .58, .52), n.y * .5 + .5);
  float bord = pow(1. - max(dot(n, v), 0.), 3.) * .18;
  o = vec4(sqrt(c * c * (l + lueur * 1.6) + s + bord * vec3(1., .82, .55)), 1.);
}`;

const COULEURS: Record<string, V3> = {
  socle: [0.27, 0.28, 0.3],
  lisere: [0.5, 0.4, 0.24],
  manche: [0.22, 0.23, 0.25],
  chapeau: [0.42, 0.44, 0.47],
  gaz: [0.42, 0.44, 0.47],
};
const BOUTON: V3 = [0.4, 0.41, 0.44];
const CHANGE: V3 = [0.86, 0.42, 0.1];
const PRESSE: V3 = [1, 0.89, 0.68];

/** Vue par défaut : derrière le joueur, d'assez haut pour voir tout le socle. */
export const VUE = { tour: 0, haut: 56 * rad } as const;

export class Joystick3d {
  private readonly gl: WebGL2RenderingContext | null;
  private readonly pieces = new Map<string, Piece>();
  private prog: WebGLProgram | null = null;
  private cle = '';
  private points: [number, number][] = [];
  tour: number = VUE.tour;
  haut: number = VUE.haut;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
    // Contexte repris par le navigateur : on revient au dessin à plat.
    canvas.addEventListener('webglcontextlost', () => this.pieces.clear());
  }

  get pret(): boolean {
    return this.pieces.size > 0;
  }

  /** Redessine à la prochaine image, même si rien n'a bougé. */
  oublier(): void {
    this.cle = '';
  }

  /** Lit le glb et prépare les pièces. Faux si le navigateur ou le fichier fait défaut. */
  async charger(url: string): Promise<boolean> {
    const { gl } = this;
    if (!gl) return false;
    try {
      const rep = await fetch(url);
      if (!rep.ok) return false;
      this.preparer(gl, await rep.arrayBuffer());
      return this.pret;
    } catch {
      return false;
    }
  }

  private preparer(gl: WebGL2RenderingContext, buf: ArrayBuffer): void {
    const prog = gl.createProgram();
    for (const [t, src] of [
      [gl.VERTEX_SHADER, VS],
      [gl.FRAGMENT_SHADER, FS],
    ] as const) {
      const s = gl.createShader(t)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.bindAttribLocation(prog, 0, 'p');
    gl.bindAttribLocation(prog, 1, 'n');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    this.prog = prog;
    const dv = new DataView(buf);
    const nJson = dv.getUint32(12, true);
    const g = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, nJson))) as Gltf;
    const bin = 20 + nJson + 8;
    for (const nd of g.nodes) {
      const pr = g.meshes[nd.mesh!]!.primitives[0]!;
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const lier = (i: number, cible: number): Gltf['accessors'][number] => {
        const a = g.accessors[i]!;
        const v = g.bufferViews[a.bufferView]!;
        gl.bindBuffer(cible, gl.createBuffer());
        gl.bufferData(cible, new Uint8Array(buf, bin + (v.byteOffset ?? 0), v.byteLength), gl.STATIC_DRAW); // prettier-ignore
        return a;
      };
      const attribut = (
        nom: string,
        lieu: number,
        normalise: boolean,
        pas: number,
      ): Gltf['accessors'][number] => {
        // prettier-ignore
        const a = lier(pr.attributes[nom]!, gl.ARRAY_BUFFER);
        gl.enableVertexAttribArray(lieu);
        gl.vertexAttribPointer(lieu, 3, a.componentType, normalise, g.bufferViews[a.bufferView]!.byteStride ?? pas, a.byteOffset ?? 0); // prettier-ignore
        return a;
      };
      const pos = attribut('POSITION', 0, false, 8);
      attribut('NORMAL', 1, true, 4);
      const idx = lier(pr.indices, gl.ELEMENT_ARRAY_BUFFER);
      const echelle = nd.scale?.[0] ?? 1;
      const centre = [0, 1, 2].map((k) => ((pos.min![k]! + pos.max![k]!) / 2) * echelle);
      this.pieces.set(nd.name, {
        vao,
        n: idx.count,
        debut: idx.byteOffset ?? 0,
        echelle,
        centre: centre as unknown as V3,
      });
    }
    gl.bindVertexArray(null);
  }

  /** Caméra : regarde le pied du manche. Renvoie la matrice et l'œil. */
  private camera(rapport: number): { vp: M4; oeil: V3 } {
    const d = 0.92;
    const [ct, st, ch, sh] = [Math.cos(this.tour), Math.sin(this.tour), Math.cos(this.haut), Math.sin(this.haut)]; // prettier-ignore
    const cible: V3 = [0, 0.075, 0];
    const oeil: V3 = [cible[0] + d * ch * st, cible[1] + d * sh, cible[2] + d * ch * ct];
    // Colonnes de la vue : droite, haut et arrière de la caméra.
    // prettier-ignore
    const vue = mul([ct, -sh * st, ch * st, 0, 0, ch, sh, 0, -st, -sh * ct, ch * ct, 0, 0, 0, 0, 1], deplacer([-oeil[0], -oeil[1], -oeil[2]]));
    const f = 1 / Math.tan(9.6 * rad);
    const [n, l] = [0.3, 2];
    const proj = [f / rapport, 0, 0, 0, 0, f, 0, 0, 0, 0, (l + n) / (n - l), -1, 0, 0, (2 * l * n) / (n - l), 0]; // prettier-ignore
    return { vp: mul(proj, vue), oeil };
  }

  /**
   * Dessine si quelque chose a changé ; renvoie alors la place de chaque bouton, en parts de
   * l'image (0 à 1), sinon null.
   */
  dessiner(
    pose: Pose,
    change: readonly boolean[],
    vise: number,
    echange: boolean,
  ): [number, number][] | null {
    // prettier-ignore
    const { gl, prog, canvas } = this;
    if (!gl || !prog || !this.pret) return null;
    const px = Math.min(2, globalThis.devicePixelRatio || 1);
    const [w, h] = [Math.round(canvas.clientWidth * px), Math.round(canvas.clientHeight * px)];
    if (!w || !h) return null;
    const cle = JSON.stringify([w, h, pose.axes.map((a) => a.toFixed(3)), pose.chapeau, pose.boutons, change, vise, echange, this.tour, this.haut]); // prettier-ignore
    if (cle === this.cle) return null;
    this.cle = cle;
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    const { vp, oeil } = this.camera(w / h);
    const poses = poser(pose, echange);
    const u = (n: string): WebGLUniformLocation | null => gl.getUniformLocation(prog, n);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(u('vp'), false, vp);
    gl.uniform3f(u('oeil'), ...oeil);
    const [um, ue, uc, ul] = [u('m'), u('e'), u('c'), u('lueur')];
    const tracer = (nom: string, c: V3, lueur: number): void => {
      const p = this.pieces.get(nom);
      if (!p) return;
      gl.uniformMatrix4fv(um, false, poses.get(nom)!);
      gl.uniform1f(ue, p.echelle);
      gl.uniform3f(uc, ...c);
      gl.uniform1f(ul, lueur);
      gl.bindVertexArray(p.vao);
      gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_SHORT, p.debut);
    };
    for (const [nom, c] of Object.entries(COULEURS)) tracer(nom, c, 0);
    this.points = [];
    for (let i = 0; i < 16; i++) {
      const nom = `b${piece(i, echange) + 1}`;
      const appuye = !!pose.boutons[i];
      tracer(nom, appuye ? PRESSE : change[i] ? CHANGE : BOUTON, appuye ? 1 : vise === i ? 0.7 : 0);
      const [x, y] = projeter(mul(vp, poses.get(nom)!), this.pieces.get(nom)!.centre);
      this.points.push([x / 2 + 0.5, 0.5 - y / 2]);
    }
    gl.bindVertexArray(null);
    return this.points;
  }
}
