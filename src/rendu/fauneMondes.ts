import type { Scene } from '@babylonjs/core/scene';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { PreReglages } from '../config/preReglages';
import { FAUNE } from '../config/valeurs';
import { type NomBete, maillageBete, teinte } from '../modeles/faune';
import { Curieux, TERRIERS } from '../monde/faune/curieux';
import { type Cri, VoixCurieux, crisBanc, crisNuee, crisTroupeau } from '../monde/faune/cris';
import { Nuee, nueeReflux, nueeSoufflet } from '../monde/faune/nuee';
import { BASSINS, Banc } from '../monde/faune/poissons';
import { Passage, type Promeneur, voit } from '../monde/faune/passage';
import { cacher, ecrire, lisse, tourner } from '../monde/faune/pose';
import { Troupeau } from '../monde/faune/trouvhs';
import { dirLatLon } from '../monde/forme/repereCorps';
import type { PanLache } from '../monde/mondes/anneauOurlet';
import type { Monde } from '../monde/monde';
import { type Vec3, add, cross, length, scale, sub, v3 } from '../physics/vec3';
import type { VueCorps } from './vueCorps';

/** Un modèle, ses instances : un seul dessin. */
class Lot {
  readonly mesh: Mesh;
  readonly buf: Float32Array;

  constructor(scene: Scene, mat: StandardMaterial, parent: TransformNode, nom: NomBete, n: number, rayon: number, ombre = false) {
    const g = maillageBete(nom);
    const vd = new VertexData();
    vd.positions = g.positions;
    vd.normals = g.normales;
    vd.indices = g.indices;
    vd.colors = g.teintes.flatMap((t) => { const c = Color3.FromHexString(teinte(t)); return [c.r, c.g, c.b, 1]; });
    // « imp- » : sans ombre portée (lumiere.ts).
    this.mesh = new Mesh(`${ombre ? '' : 'imp-'}faune-${nom}`, scene);
    vd.applyToMesh(this.mesh);
    this.mesh.material = mat;
    this.mesh.parent = parent;
    this.mesh.isPickable = false;
    this.buf = new Float32Array(16 * n);
    this.mesh.thinInstanceSetBuffer('matrix', this.buf, 16, false);
    // Tout le groupe tient dans cette boîte : la caméra et les ombres trient sans la recalculer.
    const r = new Vector3(rayon, rayon, rayon);
    this.mesh.setBoundingInfo(new BoundingInfo(r.negate(), r));
  } // prettier-ignore

  envoyer(origine: Vec3): void {
    this.mesh.position.set(origine.x, origine.y, origine.z);
    this.mesh.thinInstanceBufferUpdated('matrix');
  }
}

interface Groupe {
  lots: Lot[];
  vue_m: number;
  centre(t: number): Vec3;
  dessiner(t: number, dt: number, joueur: Vec3 | null, origine: Vec3): void;
  /** Absent : toujours là. */
  actif?(): boolean;
  /** Ce qu'elles ont dit entre deux instants. */
  cris?(t0: number, t1: number): Cri[];
}

/** Plus loin (m), une nuée ne compte pas comme vue. */
const EN_VUE_M = 150;

/** Tous les combien (s) on revoit ce qui pousse. */
const PRE_S = 0.25;

/**
 * Les bêtes des autres mondes (EVO-19). Un groupe naît quand on approche de son astre et disparaît
 * quand on le quitte ; hors de vue, il ne coûte que le calcul de son centre.
 */
export class VueFauneMondes {
  private vue: VueCorps | null = null;
  private groupes: Groupe[] = [];
  /** Ce qui vient de s'entendre, à cette image (repère du corps proche). */
  cris: Cri[] = [];
  private dernier = 0;
  private passage: Passage | null = null;
  private readonly mat: StandardMaterial;
  /** Ce qui épouse le sol, lichen et bosses : éclairé comme lui. */
  private readonly matSol: StandardMaterial;
  private readonly matLueur: StandardMaterial;

  constructor(
    private readonly scene: Scene,
    private readonly monde: Monde,
    private readonly preReglages: PreReglages,
    /** Obstacles posés sur les astres (décor). */
    private readonly sdf: (corps: string, p: Vec3) => number,
  ) {
    const creer = (nom: string, deuxFaces: boolean): StandardMaterial => {
      const m = new StandardMaterial(nom, scene);
      m.specularColor = Color3.Black();
      m.backFaceCulling = false;
      m.twoSidedLighting = deuxFaces;
      return m;
    };
    this.mat = creer('faune-mondes', true);
    this.matSol = creer('faune-sol', false);
    this.matLueur = creer('faune-lueur', false);
    this.matLueur.emissiveColor = Color3.White();
    preReglages.surChangement(() => this.vider());
  }

  /**
   * `joueur` : ses pieds dans le repère du corps proche, ou null s'il n'y est pas à pied ; `marche` :
   * de même, son regard et s'il est à l'air libre.
   */
  mettreAJour(
    vue: VueCorps | null,
    dt: number,
    t: number,
    joueur: Vec3 | null,
    marche: Omit<Promeneur, 'oeil'> | null,
  ): void {
    if (vue !== this.vue) {
      this.vider();
      this.vue = vue;
      if (vue) this.groupes = this.peupler(vue);
    }
    this.cris = [];
    // En pause, rien ; après un saut de l'horloge, on ne rattrape pas ce qu'on a manqué.
    const [t0, ecoule] = [this.dernier, t - this.dernier];
    this.dernier = t;
    const oeil = vue?.camLocal;
    if (this.passage && oeil)
      this.passage.pas(t, joueur && marche ? { oeil, ...marche } : null, oeil, () =>
        this.groupes.some((g) => {
          if (g.actif?.() === false) return false;
          const c = g.centre(t);
          return length(sub(c, oeil)) < EN_VUE_M && voit(vue.forme, oeil, c, t);
        }),
      );
    for (const g of this.groupes) {
      if (g.actif?.() === false) {
        for (const l of g.lots) if (l.mesh.isEnabled(false)) l.mesh.setEnabled(false);
        continue;
      }
      const c = g.centre(t);
      const d = length(sub(vue!.camLocal, c));
      const pres = d < g.vue_m;
      for (const l of g.lots) if (l.mesh.isEnabled(false) !== pres) l.mesh.setEnabled(pres);
      if (pres) g.dessiner(t, dt, joueur, c);
      if (g.cris && d < FAUNE.sons.ecoute_m && ecoule > 0 && ecoule < 0.5)
        this.cris.push(...g.cris(t0, t));
    }
  }

  private vider(): void {
    for (const g of this.groupes) for (const l of g.lots) l.mesh.dispose();
    this.groupes = [];
    this.passage = null;
    this.vue = null;
  }

  /** Individus affichés (diagnostic). */
  get effectif(): number {
    return this.groupes.reduce((n, g) => n + (g.lots[0]!.mesh.isEnabled(false) ? g.lots[0]!.mesh.thinInstanceCount : 0), 0); // prettier-ignore
  }

  private peupler(vue: VueCorps): Groupe[] {
    const f = vue.forme;
    const lieu = (id: string): Vec3 => {
      const p = this.monde.univers.lieux.find((l) => l.id === id)!.position!;
      return dirLatLon(p.lat, p.lon);
    };
    if (f.id === 'lisiere')
      return FAUNE.trouvhs.lats.flatMap((_, i) => this.troupeau(new Troupeau(f, i), vue.racine));
    const passage = (rebours: number | null, nom: NomBete): Groupe => {
      const p = new Passage(f, rebours, (q) => this.sdf(f.id, q));
      this.passage = p;
      return { ...this.nuee(p.nuee, vue.racine, nom), actif: () => p.enCours };
    };
    if (f.id === 'soufflet')
      return [this.nuee(nueeSoufflet(f, lieu('so1')), vue.racine, 'sansonnet_lueur'), passage(null, 'sansonnet_lueur')]; // prettier-ignore
    if (f.id === 'reflux') {
      const duree = this.monde.univers.boucle.duree_s;
      return [this.nuee(nueeReflux(f, duree), vue.racine), passage(duree, 'sansonnet')];
    }
    if (f.id === 'ourlet')
      return BASSINS.map((d) => this.banc(new Banc(f, d), f.etoffe!.anneau.lachers, vue.racine));
    if (f.id === 'diapason') return TERRIERS.map((d) => this.famille(new Curieux(f, d, (p) => this.sdf(f.id, add(p, scale(p, 0.3 / length(p)))) < 0.25), vue.racine)); // prettier-ignore
    return [];
  }

  private lot(r: TransformNode, nom: NomBete, n: number, rayon: number, ombre = false): Lot {
    const mat = nom.startsWith('sansonnet')
      ? this.matLueur
      : nom === 'mpoutochj' || nom === 'bosse'
        ? this.matSol
        : this.mat;
    return new Lot(this.scene, mat, r, nom, n, rayon, ombre);
  }

  /** Part des effectifs que ce réglage peut se permettre. */
  private get part(): number {
    return Math.sqrt(this.preReglages.valeurs.vegetation);
  }

  private troupeau(tr: Troupeau, r: TransformNode): Groupe[] {
    const n = FAUNE.trouvhs.nombre;
    const corps = this.lot(r, 'trouvh_corps', n, 40, true);
    const tete = this.lot(r, 'trouvh_tete', n, 40);
    const patte = this.lot(r, 'trouvh_patte', 4 * n, 40);
    const pre = this.lot(r, 'mpoutochj', FAUNE.mpoutochj.max, 200);
    const part = this.part;
    let prochain = -1;
    const betes: Groupe = {
      lots: [corps, tete, patte],
      cris: (t0, t1) => crisTroupeau(tr, t0, t1),
      vue_m: FAUNE.trouvhs.vue_m,
      centre: (t) => tr.centre(t),
      dessiner: (t, _dt, _j, o) => {
        for (let i = 0; i < n; i++) {
          const b = tr.bete(i, t);
          const k = b.taille;
          const cote = cross(b.haut, b.avant);
          const baisse = -0.62 * k * b.couche + 0.025 * Math.abs(b.pas) * k;
          const p = add(b.p, scale(b.haut, baisse));
          const en = (x: number, y: number, z: number): Vec3 =>
            add(p, add(scale(cote, x * k), add(scale(b.haut, y * k), scale(b.avant, z * k))));
          ecrire(corps.buf, i, { ...b, p }, o, k, k, k);
          const nez = tourner(b.avant, cote, 0.08 + 1.0 * b.broute + 0.12 * b.couche);
          // Le cou s'allonge vers le sol quand elle broute.
          const nuque = en(0, 1.5 - 0.62 * b.broute, 1.02 + 0.2 * b.broute);
          ecrire(tete.buf, i, { p: nuque, haut: b.haut, avant: nez }, o, k, k, k, true);
          for (let j = 0; j < 4; j++) {
            const [x, z] = [j % 2 ? 0.33 : -0.33, j < 2 ? 0.62 : -0.62];
            // Au pas : une patte avant et la patte arrière opposée ensemble. Couché, elles se replient.
            const a = (j === 0 || j === 3 ? 1 : -1) * b.pas * (1 - b.couche);
            const h = tourner(b.haut, cote, a);
            const plie = k * (1 - 0.72 * b.couche);
            ecrire(patte.buf, 4 * i + j, { p: en(x, 0.8, z), haut: h, avant: tourner(b.avant, cote, a) }, o, k, plie, k); // prettier-ignore
          }
        }
        for (const l of [corps, tete, patte]) l.envoyer(o);
      },
    };
    const herbe: Groupe = {
      lots: [pre],
      vue_m: FAUNE.trouvhs.vue_m,
      centre: (t) => tr.centre(t),
      dessiner: (t, _dt, _j, o) => {
        if (Math.abs(t - prochain) < PRE_S) return;
        prochain = t;
        const touffes = tr.pre(t, part);
        touffes.forEach((x, i) => {
          const haut = scale(x.p, 1 / length(x.p));
          const est = cross(v3(0, 1, 0), haut);
          ecrire(pre.buf, i, { p: x.p, haut, avant: tourner(est, haut, x.angle) }, o, 1.5 * x.taille, 1.5 * x.taille, 1.5 * x.taille); // prettier-ignore
        });
        pre.mesh.thinInstanceCount = touffes.length;
        pre.envoyer(o);
      },
    };
    return [betes, herbe];
  }

  private nuee(nuee: Nuee, r: TransformNode, nom: NomBete = 'sansonnet'): Groupe {
    const n = Math.round(FAUNE.nuee.nombre * this.part);
    const lot = this.lot(r, nom, n, 60);
    return {
      lots: [lot],
      cris: (t0, t1) => crisNuee(nuee, t0, t1),
      vue_m: FAUNE.nuee.vue_m,
      centre: (t) => nuee.centre(t),
      dessiner: (t, _dt, _j, o) => {
        // Le soir, elle s'étale entre le ciel et le sol : la boîte doit suivre les oiseaux.
        let sum = v3();
        const tous = Array.from({ length: n }, (_, i) => nuee.oiseau(i, t));
        for (const b of tous) sum = add(sum, b.p);
        const c = length(sum) ? scale(sum, 1 / n) : o;
        tous.forEach((b, i) => {
          const e = 1.6;
          const ferme = 1 - 0.65 * lisse((b.pose - 0.9) / 0.1);
          const leve = b.pose >= 1 ? 0.1 : 0;
          const p = leve ? add(b.p, scale(b.haut, leve)) : b.p;
          ecrire(lot.buf, i, { p, haut: b.haut, avant: b.avant }, c, e * ferme, e * (b.pose >= 1 ? 1 : 0.15 + b.aile), e, b.pose < 1); // prettier-ignore
        });
        lot.envoyer(c);
      },
    };
  }

  private banc(banc: Banc, chutes: readonly PanLache[], r: TransformNode): Groupe {
    const n = FAUNE.poissons.nombre;
    const poissons = this.lot(r, 'poisson', n, 48);
    const bosses = this.lot(r, 'bosse', n, 48);
    return {
      lots: [poissons, bosses],
      cris: (t0, t1) => crisBanc(banc, chutes, t0, t1),
      vue_m: FAUNE.poissons.vue_m,
      centre: (t) => banc.centre(t),
      dessiner: (t, _dt, _j, o) => {
        for (let i = 0; i < n; i++) {
          const b = banc.poisson(i, t);
          if (b.altitude < -0.5) cacher(poissons.buf, i);
          else ecrire(poissons.buf, i, b, o, 1.3, 1.3, 1.3, true);
          if (b.bosse < 0.02) cacher(bosses.buf, i);
          else ecrire(bosses.buf, i, { ...b, p: b.sol }, o, 1, b.bosse, 1);
        }
        poissons.envoyer(o);
        bosses.envoyer(o);
      },
    };
  }

  private famille(fam: Curieux, r: TransformNode): Groupe {
    const n = FAUNE.curieux.nombre;
    const R = FAUNE.curieux.suit_m + 20;
    const corps = this.lot(r, 'curieux_corps', n, R);
    const tete = this.lot(r, 'curieux_tete', n, R);
    const oreilles = this.lot(r, 'curieux_oreilles', n, R);
    const centre = fam.centre;
    const voix = new VoixCurieux(fam);
    return {
      lots: [corps, tete, oreilles],
      cris: (t0, t1) => voix.cris(t0, t1),
      vue_m: FAUNE.curieux.vue_m,
      centre: () => centre,
      dessiner: (t, dt, joueur, o) => {
        fam.pas(dt, t, joueur);
        fam.betes.forEach((b, i) => {
          const k = b.taille * 1.15;
          const bas = Curieux.tasse(b, t);
          const plat = sub(b.avant, scale(b.haut, b.avant.x * b.haut.x + b.avant.y * b.haut.y + b.avant.z * b.haut.z)); // prettier-ignore
          const avant = scale(plat, 1 / (length(plat) || 1));
          ecrire(corps.buf, i, b, o, k / Math.sqrt(bas), k * bas, k);
          const cou = add(b.p, add(scale(b.haut, 0.4 * k * bas), scale(avant, 0.03 * k)));
          const penche = tourner(b.haut, avant, b.penche);
          ecrire(tete.buf, i, { p: cou, haut: penche, avant }, o, k, k, k);
          // Couchées, les oreilles basculent vers l'arrière.
          const a = -1.35 * (1 - b.oreilles);
          const cote = cross(penche, avant);
          ecrire(oreilles.buf, i, { p: cou, haut: tourner(penche, cote, a), avant: tourner(avant, cote, a) }, o, k, k, k); // prettier-ignore
        });
        for (const l of [corps, tete, oreilles]) l.envoyer(o);
      },
    };
  }
}
