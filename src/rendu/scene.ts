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
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { ATMOSPHERES, VAISSEAU } from '../config/valeurs';
import type { Monde } from '../monde/monde';
import { type Vec3, add, length, normalize, scale, sub } from '../physics/vec3';
import { type Quat, qConj, qRot } from '../physics/quat';
import type { LieuPose } from '../jeu/lieux';
import { VueCorps, budget } from './vueCorps';
import { RELIEF } from '../config/valeurs';

const dirVers = (v: Vec3): Vector3 => new Vector3(v.x, v.y, v.z);

/** Oriente un cylindre unitaire (axe Y, hauteur 1) de a vers b (coordonnées de rendu). */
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
  private readonly halo: Mesh;
  readonly lumiere: PointLight;
  readonly ambiant: HemisphericLight;
  readonly lampe: SpotLight;
  private readonly atmos = new Map<string, Mesh>();
  private readonly anneau: Mesh[] = [];
  private readonly fil: Mesh;
  private readonly queue: Mesh;
  private readonly fond: Mesh;
  readonly vaisseau: TransformNode;
  private readonly flamme: Mesh;
  private readonly balises = new Map<string, Mesh>();
  private derniereIles = 1;

  constructor(
    private readonly scene: Scene,
    private readonly monde: Monde,
    lieux: readonly LieuPose[],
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
    const me = new StandardMaterial('mat-etoile', scene);
    me.disableLighting = true;
    me.emissiveColor = Color3.FromHexString('#ffd2a0');
    this.etoile.material = me;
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
      this.corps.set(d.id, new VueCorps(scene, f, d.palette, mobile));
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
    mf.emissiveColor = Color3.FromHexString('#ffe9b0');
    this.fil = CreateCylinder('fil', { height: 1, diameter: 2, tessellation: 6 }, scene);
    this.fil.material = mf;
    this.fil.isPickable = false;
    const mq = new StandardMaterial('mat-queue', scene);
    mq.disableLighting = true;
    mq.emissiveColor = Color3.FromHexString('#9fd8ff');
    mq.alpha = 0.35;
    this.queue = CreateCylinder(
      'queue',
      { height: 1, diameterTop: 0, diameterBottom: 2, tessellation: 12 },
      scene,
    );
    this.queue.material = mq;
    this.queue.isPickable = false;

    // --- Balises des lieux (une par corps, fusionnées) ---
    this.construireBalises(lieux, new Set());

    // --- Fond d'étoiles (points sur une grande sphère, suit la caméra) ---
    this.fond = this.creerFond();

    // --- Vaisseau ---
    this.vaisseau = new TransformNode('vaisseau', scene);
    this.vaisseau.rotationQuaternion = Quaternion.Identity();
    const coque = new StandardMaterial('mat-coque', scene);
    coque.diffuseColor = Color3.FromHexString('#c9b48c');
    coque.specularColor = new Color3(0.1, 0.1, 0.1);
    const bois = new StandardMaterial('mat-bois', scene);
    bois.diffuseColor = Color3.FromHexString('#7a5634');
    bois.specularColor = Color3.Black();
    const corpsV = CreateCapsule('v-corps', { radius: 1.6, height: 6.4, tessellation: 16 }, scene);
    corpsV.rotation.x = Math.PI / 2;
    corpsV.material = coque;
    corpsV.parent = this.vaisseau;
    const verriere = CreateSphere('v-verriere', { diameter: 2.2, segments: 12 }, scene);
    verriere.position.set(0, 0.9, 1.6);
    const mv = new StandardMaterial('mat-verre', scene);
    mv.diffuseColor = new Color3(0.4, 0.6, 0.7);
    mv.alpha = 0.35;
    verriere.material = mv;
    verriere.parent = this.vaisseau;
    for (const [x, z] of [
      [1.6, 1.5],
      [-1.6, 1.5],
      [0, -2.2],
    ] as const) {
      const pied = CreateCylinder('v-patin', { height: 2.2, diameter: 0.25 }, scene);
      pied.position.set(x, -1.6, z);
      pied.material = bois;
      pied.parent = this.vaisseau;
      const sabot = CreateCylinder('v-sabot', { height: 0.15, diameter: 0.9 }, scene);
      sabot.position.set(x, -2.7, z);
      sabot.material = bois;
      sabot.parent = this.vaisseau;
    }
    for (const x of [-1, 1]) {
      const aile = CreateBox('v-aile', { width: 2.6, height: 0.18, depth: 2.2 }, scene);
      aile.position.set(x * 2.4, -0.2, -0.6);
      aile.material = bois;
      aile.parent = this.vaisseau;
    }
    this.flamme = CreateCylinder(
      'v-flamme',
      { height: 3, diameterTop: 1.1, diameterBottom: 0 },
      scene,
    );
    this.flamme.rotation.x = Math.PI / 2;
    this.flamme.position.set(0, 0, -5);
    const mfl = new StandardMaterial('mat-flamme', scene);
    mfl.disableLighting = true;
    mfl.emissiveColor = Color3.FromHexString('#ffb46b');
    mfl.alpha = 0.7;
    this.flamme.material = mfl;
    this.flamme.parent = this.vaisseau;
    for (const m of this.vaisseau.getChildMeshes()) m.isPickable = false;
  }

  /** Reconstruit les balises (une couleur pour les lieux déjà visités). */
  construireBalises(lieux: readonly LieuPose[], visites: ReadonlySet<string>): void {
    for (const b of this.balises.values()) b.dispose();
    this.balises.clear();
    const parCorps = new Map<string, LieuPose[]>();
    for (const l of lieux) {
      if (l.observe) continue;
      const tab = parCorps.get(l.corps) ?? [];
      tab.push(l);
      parCorps.set(l.corps, tab);
    }
    for (const [corps, tab] of parCorps) {
      const vue = this.corps.get(corps);
      if (!vue) continue;
      const pos: number[] = [];
      const col: number[] = [];
      const idx: number[] = [];
      for (const l of tab) {
        const n = normalize(l.p);
        // Repère tangent pour une petite flèche verticale (pilier à 4 faces).
        const t1 = normalize(
          Math.abs(n.y) < 0.9 ? { x: -n.z, y: 0, z: n.x } : { x: 1, y: 0, z: 0 },
        );
        const t2 = {
          x: n.y * t1.z - n.z * t1.y,
          y: n.z * t1.x - n.x * t1.z,
          z: n.x * t1.y - n.y * t1.x,
        };
        // Losange lumineux flottant au-dessus du lieu (jamais autour de l'œil du joueur).
        const h = l.critique ? 14 : 10;
        const w = l.critique ? 0.9 : 0.6;
        const base = pos.length / 3;
        const c = visites.has(l.id)
          ? [0.55, 0.85, 1, 1]
          : l.critique
            ? [1, 0.78, 0.35, 1]
            : [0.95, 0.9, 0.75, 1];
        const centre = add(l.p, scale(n, h));
        const pts = [
          add(centre, scale(t1, w)),
          add(centre, scale(t2, w)),
          add(centre, scale(t1, -w)),
          add(centre, scale(t2, -w)),
          add(centre, scale(n, w * 1.6)),
          add(centre, scale(n, -w * 1.6)),
        ];
        for (const p of pts) {
          pos.push(p.x, p.y, p.z);
          col.push(...c);
        }
        for (let k = 0; k < 4; k++) {
          const a = base + k;
          const b = base + ((k + 1) % 4);
          idx.push(a, b, base + 4, b, a, base + 5);
        }
      }
      const mesh = new Mesh(`balises-${corps}`, this.scene);
      const vd = new VertexData();
      vd.positions = pos;
      vd.colors = col;
      vd.indices = idx;
      const nor: number[] = [];
      VertexData.ComputeNormals(pos, idx, nor);
      vd.normals = nor;
      vd.applyToMesh(mesh);
      const m = new StandardMaterial(`mat-balises-${corps}`, this.scene);
      m.disableLighting = true;
      m.emissiveColor = Color3.White();
      m.backFaceCulling = false;
      mesh.material = m;
      mesh.parent = vue.racine;
      mesh.isPickable = false;
      this.balises.set(corps, mesh);
    }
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
    vaisseau: { p: Vec3; q: Quat; poussee: number; visible: boolean },
  ): void {
    const m = this.monde;
    budget.restantMs = RELIEF.budgetMs;
    budget.tuilesFrame = 0;
    const pE = m.rails.position('veilleuse', t);
    const rE = m.rails.rayon('veilleuse', t);
    const relE = sub(pE, cam);
    this.etoile.position.set(relE.x, relE.y, relE.z);
    this.etoile.scaling.setAll(rE / m.rails.def('veilleuse').rayon);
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
    segment(this.fil, sub(pD, cam), sub(add(pD, scale(sub(pR, pD), f)), cam), 1.2);

    // Queue de l'Errante : à l'opposé de l'étoile, plus longue près du périhélie.
    const pEr = m.rails.position('errante', t);
    const dE = length(sub(pEr, pE));
    const Lq = Math.min(9000, 2.5e7 / Math.max(dE, 1500));
    const bout = add(pEr, scale(normalize(sub(pEr, pE)), Lq));
    segment(this.queue, sub(bout, cam), sub(pEr, cam), 90);

    // Vaisseau.
    this.vaisseau.setEnabled(vaisseau.visible);
    const rv = sub(vaisseau.p, cam);
    this.vaisseau.position.set(rv.x, rv.y, rv.z);
    this.vaisseau.rotationQuaternion!.set(vaisseau.q.x, vaisseau.q.y, vaisseau.q.z, vaisseau.q.w);
    this.flamme.setEnabled(vaisseau.poussee > 0.05);
    this.flamme.scaling.y = 0.4 + vaisseau.poussee;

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

  /** Hauteur de coque pour la pose (débogage visuel). */
  static readonly hauteurPatins = VAISSEAU.hauteurPatins;
}
