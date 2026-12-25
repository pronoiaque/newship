/**
 * Objets des autres astres : maillages fabriqués par le code à l'approche du corps (rien à
 * télécharger), dessinés en thin instances — un dessin par modèle, plus un pour ses parties
 * lumineuses. Le placement vient de src/monde/decor.ts, rempli sous budget de temps.
 */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { PreReglages } from '../config/preReglages';
import { DECOR } from '../config/valeurs';
import { alleger, type MaillageCouleur } from '../modeles/astres/alleger';
import { MONDES, ateliersDecor, type TypeDecor } from '../modeles/astres';
import {
  type Objet,
  type TypePose,
  degager,
  objetsCellule,
  parcourirVolume,
  sdObjets,
} from '../monde/decor';
import type { Forme } from '../monde/forme/formes';
import type { Monde } from '../monde/monde';
import { type CleCellule, celluleDe, cellulesAutour } from '../monde/vegetation';
import { type Vec3, cross, length, normalize, scale, sub, v3 } from '../physics/vec3';
import { PluginVent } from './vegetation';
import type { VueCorps } from './vueCorps';

interface Modele extends TypePose {
  type: TypeDecor;
  meshes: Mesh[];
  /** Version allégée, au-delà de `DECOR.lod_m`. */
  loin: Mesh[];
}

const cleC = (c: CleCellule): string => `${c.face}/${c.i}/${c.j}`;
/** Objets faits de givre (Lisière) : posés sur le manteau, ils fondent avec lui. */
const DE_GIVRE: ReadonlySet<string> = new Set(['plumes_givre', 'colonne_givre', 'penitents']);
const MAX_CACHE = 1200;
const MAX_ASTRES = 2;

export class DecorAstres {
  /** Modèles des derniers astres visités (deux au plus : planète et lune). */
  private readonly modeles = new Map<string, Modele[]>();
  private readonly mats: Record<'mat' | 'lueur', Record<'loin' | 'pres', StandardMaterial>>;
  private readonly plugins: { p: PluginVent; part: number }[] = [];
  private readonly cache = new Map<string, Objet[]>();
  private vue: VueCorps | null = null;
  private aFabriquer: (() => TypeDecor)[] = [];
  private volume: ReturnType<typeof parcourirVolume> | null = null;
  private voulues: CleCellule[] = [];
  private cle = '';
  private aJour = true;
  private prochainFluide = 0;
  /** Objets affichés, pour les collisions. */
  private poses: Objet[] = [];
  private proches: Objet[] = [];
  private centreProches: Vec3 = v3(Infinity);
  /** Objets sur le sol sec, avant le givre. */
  private secs: Objet[] = [];
  private origineSecs: Vec3 = v3();
  private prochainGivre = 0;
  instances = 0;
  private exclure: (p: Vec3, r: number) => boolean = () => false;

  constructor(
    private readonly scene: Scene,
    private readonly monde: Monde,
    private readonly preReglages: PreReglages,
    private readonly lieux: readonly { corps: string; p: Vec3 }[],
  ) {
    const creer = (lueur: boolean, part: number): StandardMaterial => {
      const m = new StandardMaterial(`decor-${lueur ? 'lueur' : 'mat'}-${part}`, scene);
      m.specularColor = Color3.Black();
      m.diffuseColor = Color3.White();
      if (lueur) m.emissiveColor = Color3.White();
      m.backFaceCulling = false;
      m.twoSidedLighting = true;
      this.plugins.push({ p: new PluginVent(m), part });
      return m;
    };
    const paire = (lueur: boolean): Record<'loin' | 'pres', StandardMaterial> => ({
      loin: creer(lueur, 1),
      pres: creer(lueur, DECOR.porteePetits),
    });
    this.mats = { mat: paire(false), lueur: paire(true) };
    preReglages.surChangement(() => {
      this.cle = '';
      this.cache.clear();
    });
  }

  /** Distance du joueur aux objets solides de l'astre (repère du corps). */
  sdf(corps: string, p: Vec3): number {
    if (!this.vue || this.vue.forme.id !== corps) return Infinity;
    // Les quelques objets à portée sont retenus : le contact interroge ce champ des dizaines de fois.
    if (length(sub(p, this.centreProches)) > 4) {
      this.centreProches = p;
      this.proches = this.poses.filter((o) => length(sub(o.p, p)) < 16);
    }
    return this.proches.length
      ? sdObjets(p, this.proches, this.modeles.get(corps) ?? [])
      : Infinity;
  }

  /** Appelé à chaque image : `vue` = corps proche ou null. */
  mettreAJour(vue: VueCorps | null, t: number): void {
    // Racine : ces astres n'ont pas d'herbe, on peut garder plus d'objets sur les réglages légers.
    const densite = Math.sqrt(this.preReglages.valeurs.vegetation);
    const f = vue?.forme;
    if (!vue || !f || !MONDES[f.id] || densite <= 0) {
      if (this.vue) this.masquer();
      this.vue = null;
      return;
    }
    if (vue !== this.vue) {
      this.masquer();
      this.vue = vue;
      this.cache.clear();
      this.cle = '';
      this.exclure = this.exclusions(f);
      if (!this.modeles.has(f.id)) {
        this.modeles.set(f.id, []);
        this.aFabriquer = ateliersDecor(f.id);
        this.oublier(f.id);
      }
    }
    // Un astre s'habille en quelques images : quelques modèles à la fois.
    const t0 = performance.now();
    while (this.aFabriquer.length) {
      this.modeles.get(f.id)!.push(this.fabriquer(this.aFabriquer.shift()!(), vue));
      if (performance.now() - t0 > DECOR.budgetMs) return;
    }
    const types = this.modeles.get(f.id)!;
    const exclure = this.exclure;
    if (f.type !== 'ecorce') {
      const cle = `${f.id}@${densite}`;
      if (cle !== this.cle) {
        this.cle = cle;
        this.portee(f.rayonEnglobant * 3);
        this.volume = parcourirVolume(f, types, densite, exclure);
      }
      while (this.volume && performance.now() - t0 < DECOR.budgetMs) {
        const r = this.volume.next();
        if (!r.done) continue;
        this.volume = null;
        this.reconstruire(r.value, types, v3());
      }
      return;
    }
    const rayonVue = DECOR.rayonVue_m * Math.sqrt(densite);
    const dir = normalize(vue.camLocal);
    // Les îles de Frimas coulent : ce qu'elles portent descend avec elles.
    if (f.fluide && t > this.prochainFluide) {
      const bouge = Math.abs(this.monde.ev.ilesFrimas(t) - this.monde.ev.ilesFrimas(t - 1)) > 1e-6;
      this.prochainFluide = t + 0.5;
      if (bouge) this.cache.clear();
      if (bouge) this.cle = '';
    } else if (t < this.prochainFluide - 2) this.prochainFluide = t;
    const cle = `${cleC(celluleDe(dir, f.rayon, DECOR.cellule_m))}@${densite}`;
    if (cle !== this.cle) {
      this.cle = cle;
      this.voulues = cellulesAutour(dir, f.rayon, rayonVue, DECOR.cellule_m);
      this.aJour = false;
      this.portee(rayonVue);
    }
    // Lisière : ce qui tient au givre suit le manteau, deux fois par seconde.
    if (f.givre && this.aJour && Math.abs(t - this.prochainGivre) > 0.5) {
      this.prochainGivre = t;
      this.reconstruire(this.secs, types, this.origineSecs, t);
    }
    if (this.aJour) return;
    const t1 = performance.now();
    for (const c of this.voulues) {
      const k = cleC(c);
      if (this.cache.has(k)) continue;
      if (performance.now() - t1 > DECOR.budgetMs) return;
      this.cache.set(k, objetsCellule(f.sec ?? f, c, types, densite, t, exclure));
    }
    this.aJour = true;
    this.reconstruire(
      this.voulues.flatMap((c) => this.cache.get(cleC(c)) ?? []),
      types,
      scale(dir, f.rayon),
      t,
    );
    if (this.cache.size > MAX_CACHE) {
      const gardees = new Set(this.voulues.map(cleC));
      for (const k of this.cache.keys()) if (!gardees.has(k)) this.cache.delete(k);
    }
  }

  private portee(m: number): void {
    for (const { p, part } of this.plugins) p.rayonVue = m * part;
  }

  private masquer(): void {
    const id = this.vue?.forme.id;
    for (const m of (id && this.modeles.get(id)) || [])
      for (const x of [...m.meshes, ...m.loin]) x.setEnabled(false);
    // Astre quitté avant d'être fini : on le refera entier au retour.
    if (id && this.aFabriquer.length) this.liberer(id);
    this.aFabriquer = [];
    this.volume = null;
    this.poses = this.proches = [];
    this.centreProches = v3(Infinity);
    this.instances = 0;
  }

  private liberer(id: string): void {
    for (const m of this.modeles.get(id) ?? [])
      for (const x of [...m.meshes, ...m.loin]) x.dispose();
    this.modeles.delete(id);
  }

  /** Ne garde que les derniers astres visités. */
  private oublier(actuel: string): void {
    for (const id of [...this.modeles.keys()]) {
      if (this.modeles.size <= MAX_ASTRES) return;
      if (id !== actuel) this.liberer(id);
    }
  }

  private exclusions(f: Forme): (p: Vec3, r: number) => boolean {
    // La Navette est meublée à la main, et l'on doit pouvoir y passer.
    if (f.navette) return () => true;
    const village = f.id === 'osier' ? this.monde.formes.village : null;
    const libre = degager(
      this.lieux.filter((l) => l.corps === f.id).map((l) => l.p),
      village ? scale(village.repere.dir(0, 0), f.rayon) : null,
    );
    // Cendre : rien sur les feuillets que l'aube arrachera (ni enterré avant, ni flottant après).
    const ep = f.epluche;
    return ep ? (p, r) => libre(p, r) || ep.epaisseur(normalize(p), 0) > 0.05 : libre;
  }

  /** Un modèle → un maillage aux couleurs de sommet, et un second pour ce qui brille. */
  private fabriquer(type: TypeDecor, vue: VueCorps): Modele {
    const couleurs = MONDES[type.cle.split('/')[0]!]!.couleurs;
    const portee = type.hauteur < DECOR.petit_m ? 'pres' : 'loin';
    const meshes: Mesh[] = [];
    const loin: Mesh[] = [];
    for (const lueur of [false, true]) {
      const g: MaillageCouleur = { positions: [], normales: [], couleurs: [], indices: [] };
      for (const [role, d] of type.etabli.m.parts) {
        if ((role === 'lueur') !== lueur) continue;
        const base = g.positions.length / 3;
        const c = Color3.FromHexString(couleurs[role]);
        for (const x of d.positions) g.positions.push(x);
        for (const x of d.normales) g.normales.push(x);
        for (const i of d.indices) g.indices.push(base + i);
        for (let i = 0; i < d.positions.length; i += 3) g.couleurs.push(c.r, c.g, c.b, 1);
      }
      if (!g.indices.length) continue;
      const creer = (x: MaillageCouleur, nom: string): Mesh => {
        const vd = new VertexData();
        vd.positions = x.positions;
        vd.normals = x.normales;
        vd.colors = x.couleurs;
        vd.indices = x.indices;
        const m = new Mesh(`imp-decor-${type.cle}-${nom}${lueur ? '-lueur' : ''}`, this.scene);
        vd.applyToMesh(m);
        m.material = this.mats[lueur ? 'lueur' : 'mat'][portee];
        m.parent = vue.racine;
        m.isPickable = false;
        m.alwaysSelectAsActiveMesh = true;
        m.setEnabled(false);
        return m;
      };
      meshes.push(creer(g, 'pres'));
      loin.push(creer(alleger(g, lueur ? DECOR.lodTriangles / 4 : DECOR.lodTriangles), 'loin'));
    }
    const { poids, rayon, hauteur, recette } = type;
    return {
      type,
      meshes,
      loin,
      poids,
      rayon,
      hauteur,
      solide: recette.solide,
      givre: DE_GIVRE.has(type.nom),
    };
  }

  private reconstruire(secs: Objet[], types: Modele[], origine: Vec3, t = 0): void {
    const f = this.vue?.forme;
    const g = f?.givre;
    this.secs = secs;
    this.origineSecs = origine;
    const objets = !g
      ? secs
      : secs.flatMap((o) => {
          const m = types[o.type]!;
          if (!m.givre) return [o];
          const d = normalize(o.p);
          const k = g.moment(d, t).givre;
          if (k < 0.02) return [];
          // En fondant, l'objet s'enfonce dans le manteau qui baisse.
          const dy = k * g.epaisseur(d, f.sec!.hauteur!(d, t)) - (1 - k) * m.hauteur * o.echelle;
          return [{ ...o, p: scale(d, length(o.p) + dy) }];
        });
    this.poses = objets;
    this.centreProches = v3(Infinity);
    this.instances = objets.length;
    // Une structure entière tient sous l'œil : tout y est détaillé ; sur un astre, seul le proche.
    const proche = (o: Objet): boolean =>
      length(origine) === 0 || length(sub(o.p, origine)) < DECOR.lod_m;
    types.forEach((m, k) => {
      const siens = objets.filter((o) => o.type === k);
      for (const [meshes, liste] of [
        [m.meshes, siens.filter(proche)],
        [m.loin, siens.filter((o) => !proche(o))],
      ] as const) {
        const mats = new Float32Array(liste.length * 16);
        liste.forEach((o, i) => matrice(o, sub(o.p, origine)).copyToArray(mats, i * 16));
        for (const x of meshes) {
          x.setEnabled(liste.length > 0);
          if (!liste.length) continue;
          x.position.set(origine.x, origine.y, origine.z);
          x.thinInstanceSetBuffer('matrix', mats, 16, true);
        }
      }
    });
  }
}

/** Repère direct de Babylon (main gauche) : x × y = z. */
function matrice(o: Objet, pos: Vec3): Matrix {
  const y = o.n;
  const x0 = normalize(cross(Math.abs(y.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), y));
  const z0 = cross(x0, y);
  const [c, s, e] = [Math.cos(o.angle), Math.sin(o.angle), o.echelle];
  const x = v3(x0.x * c + z0.x * s, x0.y * c + z0.y * s, x0.z * c + z0.z * s);
  const z = cross(x, y);
  return Matrix.FromValues(
    x.x * e, x.y * e, x.z * e, 0,
    y.x * e, y.y * e, y.z * e, 0,
    z.x * e, z.y * e, z.z * e, 0,
    pos.x, pos.y, pos.z, 1,
  ); // prettier-ignore
}
