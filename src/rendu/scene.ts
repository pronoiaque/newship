import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Comete } from './comete';
import { FilExode } from './filExode';
import { VueNasse } from './nasse';
import type { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { SpotLight } from '@babylonjs/core/Lights/spotLight';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { ATMOSPHERES } from '../config/valeurs';
import { MateriauVeilleuse } from './materiaux/veilleuse';
import type { Monde } from '../monde/monde';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../physics/vec3';
import { type Quat, qConj, qRot } from '../physics/quat';
import { VueCorps, budget } from './vueCorps';
import { RELIEF } from '../config/valeurs';

const dirVers = (v: Vec3): Vector3 => new Vector3(v.x, v.y, v.z);

/** Oriente un cylindre unitaire (axe Y, hauteur 1) de a vers b (coordonnées de rendu). */
/** Longueur d'un tour de la torsade (m). */
const PAS_TORSADE_M = 3;

/** Trois brins de laine tordus, un nœud de couleur par tour : c'est lui qui dit la vitesse. */
function torsade(scene: Scene): DynamicTexture {
  const n = 128;
  const tex = new DynamicTexture('tex-fil', { width: n, height: n }, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  const img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const brin = (((x + y) / n) * 3) % 1;
      const creux = Math.sin(Math.PI * brin) ** 0.6;
      const fibre = 0.88 + 0.12 * Math.sin(((x + y) / n) * 2 * Math.PI * 24 + Math.sin(y * 0.4));
      const k = (0.22 + 0.78 * creux) * fibre;
      const noeud = y < n * 0.12;
      const c = noeud ? [0.78, 0.3, 0.16] : [1, 0.86, 0.58];
      for (let i = 0; i < 3; i++) img.data[(y * n + x) * 4 + i] = 255 * k * c[i]!;
      img.data[(y * n + x) * 4 + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  tex.update();
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 8;
  return tex;
}

function segment(m: Mesh, a: Vec3, b: Vec3, rayon: number): void {
  const d = sub(b, a);
  const L = length(d);
  m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  m.scaling.set(rayon, Math.max(L, 1e-3), rayon);
  const y = new Vector3(0, 1, 0);
  const n = L > 1e-6 ? dirVers(scale(d, 1 / L)) : y;
  const axe = Vector3.Cross(y, n);
  const ang = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(y, n))));
  m.rotationQuaternion =
    axe.lengthSquared() < 1e-10
      ? Quaternion.Identity()
      : Quaternion.RotationAxis(axe.normalize(), ang);
}

/**
 * La scène du système : rendu relatif à la caméra (la caméra est à l'origine du rendu, tout le
 * reste est placé en `monde − caméra`), donc sans gigue à 40 km du centre.
 */
export class VueSysteme {
  readonly corps = new Map<string, VueCorps>();
  private readonly etoile: Mesh;
  private readonly surface: MateriauVeilleuse;
  private readonly halo: Mesh;
  readonly lumiere: PointLight;
  readonly ambiant: HemisphericLight;
  readonly lampe: SpotLight;
  private readonly atmos = new Map<string, Mesh>();
  private readonly anneau: Mesh[] = [];
  private readonly fil: Mesh;
  private readonly brins: DynamicTexture;
  private readonly comete: Comete;
  /** Fil de la Carène à la Dérive (EVO-13). */
  private readonly filExode: FilExode;
  private readonly fond: Mesh;
  readonly vaisseau: TransformNode;
  readonly nasse: VueNasse;
  private derniereIles = 1;

  constructor(
    private readonly scene: Scene,
    private readonly monde: Monde,
    mobile: boolean,
  ) {
    scene.clearColor = new Color4(0.006, 0.008, 0.018, 1);
    const ambiant = new HemisphericLight('ambiant', new Vector3(0, 1, 0), scene);
    this.ambiant = ambiant;
    ambiant.intensity = 0.1;
    ambiant.diffuse = new Color3(0.55, 0.6, 0.8);
    ambiant.groundColor = new Color3(0.2, 0.17, 0.22);
    ambiant.specular = Color3.Black();
    this.lumiere = new PointLight('veilleuse-lumiere', Vector3.Zero(), scene);
    this.lumiere.intensity = 1.25;
    this.lumiere.diffuse = Color3.FromHexString('#ffe0bd');
    this.lumiere.specular = Color3.Black();
    this.lampe = new SpotLight(
      'lampe',
      Vector3.Zero(),
      new Vector3(0, 0, 1),
      Math.PI / 3,
      6,
      scene,
    );
    this.lampe.intensity = 0;
    this.lampe.range = 60;
    this.lampe.diffuse = new Color3(1, 0.95, 0.85);
    this.lampe.specular = Color3.Black();

    // --- Étoile et halo ---
    const R0 = monde.rails.def('veilleuse').rayon;
    this.etoile = CreateSphere('veilleuse', { diameter: 2 * R0, segments: 48 }, scene);
    this.surface = new MateriauVeilleuse(scene);
    this.etoile.material = this.surface.material;
    this.etoile.isPickable = false;
    this.halo = CreatePlane('halo', { size: R0 * 6 }, scene);
    const tex = new DynamicTexture('tex-halo', { width: 256, height: 256 }, scene, false);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255,220,170,1)');
    grad.addColorStop(0.3, 'rgba(255,170,100,0.55)');
    grad.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    tex.update();
    tex.hasAlpha = true;
    const mh = new StandardMaterial('mat-halo', scene);
    mh.disableLighting = true;
    mh.emissiveTexture = tex;
    mh.opacityTexture = tex;
    mh.alphaMode = 1; // additif
    mh.backFaceCulling = false;
    this.halo.material = mh;
    this.halo.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.halo.isPickable = false;

    // --- Corps (formes procédurales) ---
    for (const d of monde.defs) {
      if (d.type === 'etoile') continue;
      const f = monde.formes.get(d.id)!;
      this.corps.set(
        d.id,
        new VueCorps(scene, f, d.palette, mobile, f.croute ? monde.formes.interne : null),
      );
      const atm = ATMOSPHERES[d.id];
      if (atm) {
        const s = CreateSphere(
          `atm-${d.id}`,
          { diameter: 2 * d.rayon * (1 + atm.epaisseurR), segments: 32 },
          scene,
        );
        const m = new StandardMaterial(`mat-atm-${d.id}`, scene);
        m.emissiveColor = Color3.FromHexString(atm.couleur).scale(0.55);
        m.diffuseColor = Color3.FromHexString(atm.couleur);
        m.specularColor = Color3.Black();
        m.alpha = 0.16;
        m.backFaceCulling = false;
        m.disableDepthWrite = true;
        s.material = m;
        s.isPickable = false;
        s.parent = this.corps.get(d.id)!.racine;
        this.atmos.set(d.id, s);
      }
    }

    // --- Anneau d'Ourlet (4 pans ; trois tombent aux heures du lore) ---
    const Ro = monde.rails.def('ourlet').rayon;
    const ma = new StandardMaterial('mat-anneau', scene);
    ma.diffuseColor = Color3.FromHexString('#e6d6b0');
    ma.specularColor = Color3.Black();
    ma.emissiveColor = new Color3(0.05, 0.045, 0.03);
    for (let k = 0; k < 4; k++) {
      const pts: Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const a = ((k + i / 24) / 4) * Math.PI * 2;
        pts.push(new Vector3(Math.cos(a) * Ro * 2.2, 0, Math.sin(a) * Ro * 2.2));
      }
      const tube = CreateTube(
        `anneau-${k}`,
        { path: pts, radius: Ro * 0.12, tessellation: 8 },
        scene,
      );
      tube.scaling.y = 0.25;
      tube.material = ma;
      tube.parent = this.corps.get('ourlet')!.racine;
      tube.isPickable = false;
      this.anneau.push(tube);
    }

    // --- Fil de Dévidoir, queue de l'Errante ---
    const mf = new StandardMaterial('mat-fil', scene);
    mf.disableLighting = true;
    // La torsade s'ajoute à la couleur propre : elle porte donc toute la lumière.
    mf.emissiveColor = Color3.Black();
    this.fil = CreateCylinder('fil', { height: 1, diameter: 2, tessellation: 12, cap: 0 }, scene);
    this.fil.material = mf;
    this.brins = torsade(scene);
    mf.emissiveTexture = this.brins;
    this.fil.isPickable = false;
    this.filExode = new FilExode(scene);
    this.comete = new Comete(scene, monde.rails.def('errante').rayon);

    // --- Fond d'étoiles (points sur une grande sphère, suit la caméra) ---
    this.fond = this.creerFond();

    // --- Vaisseau ---
    this.vaisseau = new TransformNode('vaisseau', scene);
    this.vaisseau.rotationQuaternion = Quaternion.Identity();
    this.nasse = new VueNasse(scene, this.vaisseau);
  }

  private creerFond(): Mesh {
    const n = 2500;
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    let s = 1234567;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1;
      const a = r() * Math.PI * 2;
      const k = Math.sqrt(1 - u * u);
      const d = { x: k * Math.cos(a), y: u, z: k * Math.sin(a) };
      const t1 = normalize(Math.abs(d.y) < 0.9 ? { x: -d.z, y: 0, z: d.x } : { x: 1, y: 0, z: 0 });
      const t2 = {
        x: d.y * t1.z - d.z * t1.y,
        y: d.z * t1.x - d.x * t1.z,
        z: d.x * t1.y - d.y * t1.x,
      };
      const R = 300000;
      const taille = 260 + r() * 420;
      const c = scale(d, R);
      const b = pos.length / 3;
      for (const [i1, i2] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ] as const) {
        const p = add(c, add(scale(t1, i1 * taille), scale(t2, i2 * taille)));
        pos.push(p.x, p.y, p.z);
        const lum = 0.45 + r() * 0.55;
        const chaud = r();
        col.push(lum, lum * (0.9 + chaud * 0.1), lum * (0.85 + (1 - chaud) * 0.15), 1);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const m = new Mesh('fond-etoiles', this.scene);
    const vd = new VertexData();
    vd.positions = pos;
    vd.colors = col;
    vd.indices = idx;
    vd.applyToMesh(m);
    const mat = new StandardMaterial('mat-fond', this.scene);
    mat.disableLighting = true;
    mat.emissiveColor = Color3.White();
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    m.material = mat;
    m.isPickable = false;
    m.infiniteDistance = true;
    m.renderingGroupId = 0;
    return m;
  }

  /**
   * Place tout pour la frame : `cam` = position monde de la caméra (double précision).
   * `pxParRad` sert au niveau de détail des reliefs.
   */
  mettreAJour(
    t: number,
    cam: Vec3,
    camera: Camera,
    pxParRad: number,
    vaisseau: { p: Vec3; q: Quat },
  ): void {
    const m = this.monde;
    budget.restantMs = RELIEF.budgetMs;
    budget.tuilesFrame = 0;
    const pE = m.rails.position('veilleuse', t);
    const rE = m.rails.rayon('veilleuse', t);
    const relE = sub(pE, cam);
    this.etoile.position.set(relE.x, relE.y, relE.z);
    this.etoile.scaling.setAll(rE / m.rails.def('veilleuse').rayon);
    this.surface.mettreAJour(t, undefined, camera.globalPosition);
    this.halo.position.copyFrom(this.etoile.position);
    this.halo.scaling.setAll(rE / m.rails.def('veilleuse').rayon);
    this.lumiere.position.copyFrom(this.etoile.position);

    // Îles de Frimas : on renouvelle les tuiles par paliers pendant qu'elles coulent.
    const iles = m.ev.ilesFrimas(t);
    if (Math.abs(iles - this.derniereIles) > 0.1) {
      this.corps.get('frimas')?.invalider();
      this.derniereIles = iles;
    }

    // Ordre : les corps les plus proches d'abord (ils consomment le budget en premier).
    const ordre = [...this.corps.entries()]
      .map(([id, v]) => ({ id, v, d: length(sub(m.rails.position(id, t), cam)) }))
      .sort((a, b) => a.d - b.d);
    for (const { id, v } of ordre) {
      const vis = m.rails.visible(id, t);
      v.setEnabled(vis);
      if (!vis) continue;
      const p = m.rails.position(id, t);
      const q = m.rails.rotation(id, t);
      v.placer(sub(p, cam), q);
      const camLocal = qRot(qConj(q), sub(cam, p));
      v.mettreAJour(camLocal, t, pxParRad);
    }

    // Anneau : les pans tombent aux heures du lore.
    const chutes = m.ev.chutesOurlet(t);
    this.anneau.forEach((a, i) => a.setEnabled(i >= chutes));

    // Fil de Dévidoir vers Rouet.
    const pD = m.rails.position('devidoir', t);
    const pR = m.rails.position('rouet', t);
    const f = m.ev.filDevidoir(t);
    const [bas, haut] = [sub(pD, cam), sub(add(pD, scale(sub(pR, pD), f)), cam)];
    // Une corde de près, un trait encore visible de loin.
    const long = Math.max(1, length(sub(haut, bas)));
    const d = scale(sub(haut, bas), 1 / long);
    const u = Math.min(long, Math.max(0, -dot(bas, d)));
    const ecart = length(add(bas, scale(d, u)));
    segment(this.fil, bas, haut, Math.min(1.2, 0.3 + ecart * 0.004));
    this.brins.vScale = long / PAS_TORSADE_M;

    this.filExode.mettreAJour(m, cam, t);

    // Queue de l'Errante : à l'opposé de l'étoile, plus longue près du périhélie.
    const pEr = m.rails.position('errante', t);
    const dE = length(sub(pEr, pE));
    const Lq = Math.min(9000, 2.5e7 / Math.max(dE, 1500));
    const marche = sub(m.rails.position('errante', t + 0.5), pEr);
    this.comete.mettreAJour(sub(pEr, cam), sub(pE, cam), marche, Lq, 0.25 + 0.75 * (Lq / 9000), t);

    // Vaisseau.
    const rv = sub(vaisseau.p, cam);
    this.vaisseau.position.set(rv.x, rv.y, rv.z);
    this.vaisseau.rotationQuaternion!.set(vaisseau.q.x, vaisseau.q.y, vaisseau.q.z, vaisseau.q.w);

    // Le fond suit la caméra (infiniteDistance) ; la lampe aussi.
    this.lampe.position.copyFrom(camera.position);
    this.lampe.direction.copyFrom(camera.getDirection(Vector3.Forward()));
    void this.fond;
  }

  /** Nombre total de tuiles affichées (debug). */
  tuilesAffichees(): number {
    let n = 0;
    for (const v of this.corps.values()) n += v.affichees;
    return n;
  }

  /** Coquille d'atmosphère : visible de l'extérieur seulement. */
  atmosphereVue(corps: string | null, dedans: boolean): void {
    // De l'intérieur, le dôme de ciel (ciel.ts) remplace la coquille.
    for (const [id, a] of this.atmos) a.setEnabled(!(id === corps && dedans));
  }
}
