import type { Scene } from '@babylonjs/core/scene';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import palette from '../../content/palette-claie.json';
import { GESTES, PNJ } from '../config/valeurs';
import { fabriquerOutil } from '../modeles/outils';
import { type Vec3, distance } from '../physics/vec3';
import { type Couche, type Retouches, appliquer } from '../pnj/gestes/pose';
import { type Local, OS_GESTE, Pose, type Repere, Squelette } from '../pnj/gestes/squelette';
import type { Journees } from '../pnj/journee';
import { VueOuvrages } from './ouvrages';

const lire = (n: TransformNode): Local => {
  const [p, q] = [n.position, n.rotationQuaternion ?? Quaternion.Identity()];
  return { p: { x: p.x, y: p.y, z: p.z }, q: { x: q.x, y: q.y, z: q.z, w: q.w } };
};

/** Ossature de tous les habitants : la même pour chacun, relevée une fois sur le premier. */
let ossature: Squelette | null = null;

/** Écrit les gestes (calcul pur, `src/pnj/gestes/`) sur les os d'un habitant, puis les retire. */
export class PoseurDeGestes {
  private readonly pose: Pose;
  /** Pose de l'animation de fond (place, puis rotation), rendue aux os avant l'image suivante. */
  private readonly fond = new Float64Array(OS_GESTE.length * 7);
  private gestePose = false;

  private constructor(
    s: Squelette,
    private readonly os: readonly TransformNode[],
  ) {
    this.pose = new Pose(s);
  }

  /** null si le modèle n'a pas l'ossature attendue. À appeler sur un modèle au repos. */
  static pour(noeuds: ReadonlyMap<string, TransformNode>): PoseurDeGestes | null {
    const os = OS_GESTE.map((n) => noeuds.get(n));
    if (os.some((n) => !n?.rotationQuaternion)) return null;
    ossature ??= new Squelette((nom) => {
      const n = noeuds.get(nom)!;
      return { parent: nom === 'root' ? null : (n.parent?.name ?? null), local: lire(n) };
    });
    return new PoseurDeGestes(ossature, os as TransformNode[]);
  }

  /** Joue les couches, de la journée à la réaction. Rend la place de l'objet tenu, s'il y en a un. */
  poser(journee: Couche | null, reaction: Couche | null, r: Retouches): Repere | null {
    const { fond, pose, os } = this;
    // Lecture en miroir (voir `miroir`), sans objet intermédiaire : c'est fait à chaque image.
    for (let i = 0, k = 0; i < os.length; i++, k += 7) {
      const p = os[i]!.position;
      const q = os[i]!.rotationQuaternion!;
      fond[k] = p.x;
      fond[k + 1] = p.y;
      fond[k + 2] = p.z;
      fond[k + 3] = q.x;
      fond[k + 4] = q.y;
      fond[k + 5] = q.z;
      fond[k + 6] = q.w;
      pose.l[i] = { p: { x: -p.x, y: p.y, z: p.z }, q: { x: q.x, y: -q.y, z: -q.z, w: q.w } };
    }
    const avant = pose.l.slice();
    let objet = appliquer(pose, journee, r);
    if (reaction) {
      // Une main qui tient quelque chose ne le lâche pas pour une réaction.
      const neutre: Retouches = { profil: { ...r.profil, voute: 0 }, regard: [0, 0] };
      objet = appliquer(pose, reaction, neutre, objet !== null) ?? objet;
    }
    for (let i = 0; i < os.length; i++) {
      const l = pose.l[i]!;
      if (l === avant[i]) continue;
      os[i]!.position.set(-l.p.x, l.p.y, l.p.z);
      os[i]!.rotationQuaternion!.set(l.q.x, -l.q.y, -l.q.z, l.q.w);
    }
    this.gestePose = true;
    return objet;
  }

  /** Rend aux os la pose de l'animation de fond. */
  rendre(): void {
    if (!this.gestePose) return;
    this.gestePose = false;
    const f = this.fond;
    this.os.forEach((n, i) => {
      const k = i * 7;
      n.position.set(f[k]!, f[k + 1]!, f[k + 2]!);
      n.rotationQuaternion!.set(f[k + 3]!, f[k + 4]!, f[k + 5]!, f[k + 6]!);
    });
  }
}

/** Les objets que les habitants tiennent, posent et reprennent, et les sièges où ils s'installent. */
export class VueObjets {
  private readonly materiau: StandardMaterial;
  private readonly modeles = new Map<string, VertexData>();
  private readonly objets: Mesh[];
  private readonly stadesObjets: number[];
  private readonly sieges: Mesh[];
  private readonly ouvrages: VueOuvrages;

  constructor(
    private readonly scene: Scene,
    private readonly journees: Journees,
    private readonly racine: () => TransformNode | null,
  ) {
    const m = new StandardMaterial('gestes-objets', scene);
    m.specularColor = new Color3(0.05, 0.045, 0.04);
    m.emissiveColor = new Color3(PNJ.appointNuit, PNJ.appointNuit, PNJ.appointNuit);
    m.backFaceCulling = false;
    this.materiau = m;
    this.objets = journees.objets.map((o) => this.mesh(o.outil, `geste-${o.id}`));
    this.stadesObjets = journees.objets.map(() => -1);
    this.sieges = journees.sieges.map((s, i) => this.mesh(s.outil, `geste-siege-${i}`));
    this.ouvrages = new VueOuvrages(scene, m, journees.ouvrages);
  }

  private mesh(outil: string, nom: string): Mesh {
    let vd = this.modeles.get(outil);
    if (!vd) this.modeles.set(outil, (vd = modeler(outil)));
    const m = new Mesh(nom, this.scene);
    vd.applyToMesh(m);
    m.material = this.materiau;
    m.isPickable = false;
    m.rotationQuaternion = Quaternion.Identity();
    m.setEnabled(false);
    return m;
  }

  /**
   * `heure` : l'heure que vit un habitant ; `main` : son pivot et la place de l'objet dans sa main,
   * s'il est à l'écran. Sans place (foule entre deux poses), l'objet reste où il était.
   */
  mettreAJour(
    t: number,
    camera: { corps: string; p: Vec3 },
    heure: (habitant: string) => number,
    main: (habitant: string) => {
      pivot: TransformNode;
      place: Repere | null;
      /** Laissé au sol le temps d'une réaction. */
      depose?: { place: Repere; echelle: number } | undefined;
    } | null,
  ): void {
    const racine = this.racine();
    const loin = (p: Vec3): boolean =>
      camera.corps !== 'osier' || distance(p, camera.p) > GESTES.objetVisible_m;
    const poser = (m: Mesh, r: Repere, echelle: number): void => {
      m.setEnabled(!!racine && !loin(r.p));
      if (m.isEnabled(false)) placer(m, racine!, r, echelle);
    };
    this.journees.sieges.forEach((s, i) => poser(this.sieges[i]!, s.place, s.echelle));
    this.ouvrages.mettreAJour(camera, racine, heure);
    this.journees.objets.forEach((o, i) => {
      const m = this.objets[i]!;
      const maj = this.ouvrages.stadeObjetEnMain(o.id, heure, this.stadesObjets[i]!);
      if (maj) {
        maj.vd.applyToMesh(m);
        this.stadesObjets[i] = maj.stade;
      }
      const e = this.journees.objet(o, heure);
      if ('pose' in e) {
        poser(m, e.pose, e.echelle);
        return;
      }
      const a = main(e.tenu);
      if (a?.depose) {
        poser(m, a.depose.place, a.depose.echelle);
        return;
      }
      if (!a) m.setEnabled(false);
      if (!a?.place) return;
      m.setEnabled(true);
      placer(m, a.pivot, a.place, 1);
    });
  }

  dispose(): void {
    this.ouvrages.dispose();
    for (const m of [...this.objets, ...this.sieges]) m.dispose();
    this.materiau.dispose();
  }
}

function placer(m: Mesh, parent: TransformNode, r: Repere, echelle: number): void {
  m.parent = parent;
  m.position.set(r.p.x, r.p.y, r.p.z);
  m.rotationQuaternion!.set(r.q.x, r.q.y, r.q.z, r.q.w);
  m.scaling.setAll(echelle);
}

/** Triangles d'un outil, couleurs de la palette de Claie dans les sommets. */
function modeler(nom: string): VertexData {
  const e = fabriquerOutil(nom);
  const vd = new VertexData();
  const [positions, normals, colors, indices]: number[][] = [[], [], [], []];
  for (const [couleur, d] of e.m.parts) {
    const base = positions!.length / 3;
    const c = Color3.FromHexString(palette.couleurs[couleur]);
    for (const x of d.positions) positions!.push(x);
    for (const x of d.normales) normals!.push(x);
    for (let i = 0; i < d.positions.length / 3; i++) colors!.push(c.r, c.g, c.b, 1);
    for (const x of d.indices) indices!.push(base + x);
  }
  Object.assign(vd, { positions, normals, colors, indices });
  return vd;
}
