import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { PointLight } from '@babylonjs/core/Lights/pointLight';
import { CENDRE, OURLET, RELIEF } from '../config/valeurs';
import type { Forme } from '../monde/forme/formes';
import type { Croute } from '../monde/mondes/croute';
import {
  type CleTuile,
  type Maillage,
  construireTuile,
  directionTuile,
  espacementTuile,
  surfaceNets,
} from '../monde/forme/maillage';
import { type Vec3, dot, length, normalize, scale, sub } from '../physics/vec3';
import type { Quat } from '../physics/quat';
import { versMesh } from './maillageBabylon';
import { PluginSol } from './materiaux/sol';
import { PluginCavite, PluginDiapason } from './materiaux/diapason';
import { VueCoeur } from './cavite';
import { PluginLisiere } from './materiaux/lisiere';
import { PluginCendre } from './materiaux/cendre';
import { VueCarene } from './carene';
import { VueCendre } from './cendre';
import { VueBlocs } from './blocs';
import { PluginFrimas } from './materiaux/frimas';
import { VueFrimas } from './frimas';
import { VueBalise, VueGresil } from './confins';
import { VueDerive } from './derive';
import { PluginBoisNoir } from './materiaux/boisNoir';
import { attributSol } from '../monde/forme/tuileAtelier';
import type { AtelierTuiles } from './atelierTuiles';
import { VueCavites } from './cavites';
import { VueHarmonique } from './harmonique';
import { VueLueursChant } from './lueursChant';
import { VueNavette, dessinerQuai } from './navette';
import { VueSoufflet } from './soufflet';
import { VueGraine } from './graine';
import { PluginOurlet } from './materiaux/ourlet';
import { VueOurlet } from './ourlet';
import { VueMaille } from './maille';
import { PluginOmbrelle } from './materiaux/ombrelle';
import { VueOmbrelle } from './ombrelle';
import { VueJets, dessinerOuvrages } from './structures';
import { PluginReflux } from './materiaux/reflux';
import { LAMPES_MAX, PluginLampes } from './materiaux/lampes';
import { VuePetit } from './petitsCorps';
import { VueOutil } from './bourre';
import { VueFibres } from './fibres';
import { NUIT, VueReflux } from './reflux';
import { VueRemous } from './remous';
import { VueBatis } from './batir';
import { VueCite } from './lisiereCite';
import { nuancer } from './refluxDemeures';

/** Les murs de Frimas et ses blocs échoués dépassent de l'horizon (rad). */
const HORIZON_FRIMAS = 0.12;
/** Clé d'une tuile racine (« face/0/0/0 ») : jamais libérée. */
const RACINE = /^\d\/0\//;
const cle = (k: CleTuile): string => `${k.face}/${k.niveau}/${k.ix}/${k.iy}`;

interface Tuile {
  mesh: Mesh;
  vu: number;
}

/** Budget partagé entre tous les corps pour la frame courante. */
export const budget = { restantMs: RELIEF.budgetMs, tuilesFrame: 0 };

/**
 * Vue d'un corps : un nœud racine (position relative à la caméra, rotation propre) et
 * - écorce : tuiles sphère-cube en quadtree, raffinées selon l'erreur projetée en pixels,
 *   jupes contre les fissures, culling d'horizon ;
 * - volume : maillage surface nets (régénéré quand la forme change d'état), imposteur au loin.
 */
export class VueCorps {
  readonly racine: TransformNode;
  readonly materiau: StandardMaterial;
  /** Atelier de tuiles partagé (Web Workers) ; null : maillage synchrone. */
  static atelier: AtelierTuiles | null = null;
  /** Tuiles demandées à l'atelier, pas encore revenues. */
  private readonly enVol = new Set<string>();
  /** Dernière position de la caméra dans le repère du corps (végétation, etc.). */
  camLocal: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly tuiles = new Map<string, Tuile>();
  private volume: Mesh | null = null;
  private versionVolume = '';
  /** Volume dessiné par blocs, à plusieurs niveaux de détail (`forme.blocs`). */
  private readonly blocs: VueBlocs | null = null;
  /** Outil géant de la Bourre (EVO-12). */
  private readonly outil: VueOutil | null = null;
  private readonly fibres: VueFibres | null = null;
  private imposteur: Mesh | null = null;
  private lueurs: VueLueursChant | null = null;
  private lune: VueHarmonique | null = null;
  private fuseau: VueNavette | null = null;
  private quai: Mesh[] | null = null;
  private horloge = 0;
  /** La face interne de Diapason se voit d'ici, mais on est dehors. */
  private dedansApres = false;
  private ouvrages: Mesh[] | null = null;
  private jets: VueJets | null = null;
  private batis: VueBatis | null = null;
  /** Glace autour de la tour habitée de Lisière (EVO-17c). */
  private cite: VueCite | null = null;
  /** Ruines qui remontent, et rougeoiement du sol (Reflux). */
  private ruines: VueReflux | null = null;
  private boucles: VueRemous | null = null;
  private readonly souvenir: PluginReflux | null = null;
  /** Cordes, lanternes et anneaux de Bobine, Pelote et Fanal (EVO-12). */
  private petit: VuePetit | null = null;
  private readonly lampes = new Float32Array(LAMPES_MAX * 4);
  /** Sol daté de Lisière (EVO-07). */
  private readonly aube: PluginLisiere | null = null;
  /** Sol daté de Cendre (EVO-15), et ce qui y vit. */
  private readonly feuillets: PluginCendre | null = null;
  private cendre: VueCendre | null = null;
  /** Étoffe d'Ourlet (EVO-11). */
  private readonly etoffe: PluginOurlet | null = null;
  private readonly anneau: VueOurlet | null = null;
  /** Sas de Maille : douze lames mobiles. */
  private sas: VueMaille | null = null;
  /** Ombrelle : voile, armature, rai de feu, Canal de matière, pendule et ombre sur la nacelle. */
  private readonly ombreOmbrelle: PluginOmbrelle | null = null;
  private vueOmbrelle: VueOmbrelle | null = null;
  /** Banquise, murs et aurores de Frimas (EVO-16). */
  private readonly glace: PluginFrimas | null = null;
  private aurores: VueFrimas | null = null;
  /** Stèles de Grésil, faisceau de la Balise (EVO-16). */
  private steles: VueGresil | null = null;
  private readonly faisceau: VueBalise | null = null;
  /** Meubles et outres de la Carène (EVO-13). */
  private carene: VueCarene | null = null;
  private derive: VueDerive | null = null;
  /** Cristal de Diapason (EVO-08), sa face interne et son Cœur. */
  private readonly cristal: PluginDiapason | null = null;
  private readonly dedans: VueCorps | null = null;
  private readonly coeur: VueCoeur | null = null;
  /** Nappe de brume et Valve de Soufflet (EVO-09). */
  private readonly poumon: VueSoufflet | null = null;
  /** Cocon et Métier (EVO-14). */
  private graine: VueGraine | null = null;
  /** Tuiles cachées : la caméra est de l'autre côté de la croûte. */
  private masquee = false;
  /** Nombre de tuiles affichées (debug). */
  affichees = 0;
  /** Grottes de l'écorce (EVO-06 S5). */
  readonly cavites: VueCavites | null = null;

  constructor(
    private readonly scene: Scene,
    readonly forme: Forme,
    palette: string[],
    private readonly mobile: boolean,
    /** Face interne (Diapason) : un second relief, sous le même nœud. */
    interne: Forme | null = null,
  ) {
    this.racine = new TransformNode(`corps-${forme.id}`, scene);
    this.racine.rotationQuaternion = Quaternion.Identity();
    this.materiau = new StandardMaterial(`mat-${forme.id}`, scene);
    this.materiau.specularColor = Color3.Black();
    this.materiau.diffuseColor = Color3.White();
    if (forme.emission) this.materiau.emissiveColor = new Color3(...forme.emission);
    // Écorce : sol triplanaire à quatre matières (EVO-06 S1).
    if (forme.givre) this.aube = new PluginLisiere(this.materiau);
    else if (forme.epluche) this.feuillets = new PluginCendre(this.materiau);
    else if (forme.etoffe) this.etoffe = new PluginOurlet(this.materiau, forme.etoffe);
    else if (forme.banquise) this.glace = new PluginFrimas(this.materiau, forme.banquise);
    else if (forme.croute || forme.interne)
      this.cristal = forme.interne
        ? new PluginCavite(this.materiau)
        : new PluginDiapason(this.materiau);
    else if (forme.type === 'ecorce') new PluginSol(this.materiau, forme.id !== 'osier');
    if (forme.reflux) {
      this.souvenir = new PluginReflux(this.materiau, forme.reflux.versSoleil);
      new PluginLampes(this.materiau, this.lampes);
      this.materiau.emissiveColor = NUIT.clone();
    }
    if (forme.petit) new PluginLampes(this.materiau, this.lampes);
    if (forme.epave) {
      new PluginBoisNoir(this.materiau, false);
      new PluginLampes(this.materiau, this.lampes);
    }
    if (forme.derive) new PluginLampes(this.materiau, this.lampes);
    if (forme.ombrelle) {
      this.ombreOmbrelle = new PluginOmbrelle(this.materiau, forme.ombrelle);
      new PluginLampes(this.materiau, this.lampes);
    }
    if (forme.croute && interne) {
      this.dedans = new VueCorps(scene, interne, palette, mobile);
      this.dedans.racine.parent = this.racine;
      this.coeur = new VueCoeur(scene, forme.croute, this.racine);
    }
    if (forme.ouvragesOurlet)
      this.anneau = new VueOurlet(scene, forme.ouvragesOurlet, this.racine, this.materiau, (d) =>
        forme.hauteur!(d, 0),
      );
    if (forme.respirant) this.poumon = new VueSoufflet(scene, forme.respirant, this.racine);
    if (forme.creusements) this.cavites = new VueCavites(scene, forme, this.racine, this.materiau);
    if (forme.blocs) this.blocs = new VueBlocs(scene, forme, this.racine, this.materiau, mobile);
    if (forme.outil) this.outil = new VueOutil(scene, forme.outil, this.racine);
    const feu = forme.outil?.options.feu;
    if (feu) this.fibres = new VueFibres(scene, feu, this.racine);
    if (forme.emetteur) this.faisceau = new VueBalise(scene, forme.emetteur, this.racine);
    if (forme.type === 'volume' && !forme.navette) {
      this.imposteur = CreateSphere(
        `imp-${forme.id}`,
        { diameter: forme.rayon * 1.6, segments: 12 },
        scene,
      );
      const m = new StandardMaterial(`mimp-${forme.id}`, scene);
      m.diffuseColor = Color3.FromHexString(
        (forme.graine && palette[1]) || (palette[0] ?? '#888888'),
      );
      m.specularColor = Color3.Black();
      if (forme.emission) m.emissiveColor = new Color3(...forme.emission).scale(2);
      this.imposteur.material = m;
      this.imposteur.parent = this.racine;
      this.imposteur.isPickable = false;
    }
  }

  /** Place le corps (coordonnées de rendu, relatives à la caméra). */
  placer(pRendu: Vec3, q: Quat): void {
    this.racine.position.set(pRendu.x, pRendu.y, pRendu.z);
    this.racine.rotationQuaternion!.set(q.x, q.y, q.z, q.w);
  }

  /**
   * Met à jour le niveau de détail. `camLocal` : caméra dans le repère du corps ;
   * `pxParRad` : pixels par radian à l'écran.
   */
  mettreAJour(camLocal: Vec3, t: number, pxParRad: number): void {
    this.horloge++;
    this.camLocal = camLocal;
    const dist = length(camLocal);
    const f = this.forme;
    if (f.navette) return (this.fuseau ??= new VueNavette(this.scene, f.navette, this.racine)).mettreAJour(f.navette, f.ouverture!(t)); // prettier-ignore
    if (f.petit && dist < 20 * f.rayon)
      (this.petit ??= new VuePetit(this.scene, f.petit, this.racine, this.lampes)).mettreAJour(camLocal, t); // prettier-ignore
    if (f.type === 'volume') {
      this.faisceau?.mettreAJour(t);
      // Un volume se maille quand il couvre assez de pixels pour en valoir la peine.
      const px = (f.rayonEnglobant / Math.max(dist, 1)) * pxParRad;
      if (f.graine) {
        const pres = px > 25;
        if (pres) this.graine ??= new VueGraine(this.scene, f.graine, this.racine);
        this.graine?.mettreAJour(t, camLocal, pres);
        this.imposteur?.setEnabled(!pres);
        return;
      }

      if (this.outil) {
        const montre = this.outil.mettreAJour(
          t,
          px > 8,
          px > 200 ? 25 : px > 60 ? 12 : budget.restantMs,
        );
        this.imposteur?.setEnabled(!montre);
        this.fibres?.mettreAJour(t, montre);
        return;
      }
      if (this.blocs) {
        if (this.ombreOmbrelle) this.ombreOmbrelle.t = t;
        if (f.ombrelle) {
          const vis = dist < 2400;
          if (vis)
            this.vueOmbrelle ??= new VueOmbrelle(this.scene, f.ombrelle, this.racine, this.lampes);
          this.vueOmbrelle?.mettreAJour(t, camLocal, vis);
        }
        const montre = px > 25 && this.blocs.mettreAJour(camLocal, t, pxParRad, VueCorps.atelier);
        if (!montre) this.blocs.masquer();
        this.imposteur?.setEnabled(!montre && !f.ombrelle);
        this.affichees = this.blocs.affiches;
        if (f.epave && dist < 700)
          this.carene ??= new VueCarene(this.scene, f.epave, this.racine, this.lampes);
        this.carene?.mettreAJour(camLocal);
        return;
      }
      const version = f.version?.(t) ?? '';
      if (px > 40 && (!this.volume || version !== this.versionVolume) && budget.restantMs > 0) {
        const t0 = performance.now();
        const m = surfaceNets(f.coque ?? f.sec ?? f, f.cellules ?? RELIEF.cellulesVolume, t);
        this.volume?.dispose();
        this.volume = versMesh(`vol-${f.id}`, m, this.scene);
        this.volume.material = this.materiau;
        this.volume.parent = this.racine;
        this.versionVolume = version;
        budget.restantMs -= performance.now() - t0;
      }
      if (f.maille && dist < 6 * f.rayon)
        this.sas ??= new VueMaille(this.scene, f.maille, this.racine);
      this.sas?.mettreAJour(t, dist < 6 * f.rayon);
      if (f.batis) (this.batis ??= new VueBatis(this.scene, f.batis, this.racine, undefined, VueCorps.atelier && { file: VueCorps.atelier, corps: f.id })).mettreAJour(camLocal, t); // prettier-ignore
      const proche = !!this.volume && px > 25;
      this.volume?.setEnabled(proche);
      this.imposteur?.setEnabled(!proche);
      return;
    }
    if (f.type !== 'ecorce') return;
    if (f.derive && dist < 5000)
      this.derive ??= new VueDerive(this.scene, f.derive, this.racine, this.lampes);
    this.derive?.mettreAJour(camLocal, t);
    if (f.croute) this.chanter(f.croute, camLocal, t, pxParRad);
    if (this.aube && f.givre) this.aube.ciel = f.givre.ciel(t);
    if (this.etoffe) this.etoffe.t = t;
    this.anneau?.mettreAJour(t, camLocal, dist < 5 * f.rayon);
    if (this.feuillets && f.epluche) {
      this.feuillets.ciel = f.epluche.ciel(t);
      this.feuillets.contact = f.epluche.etatFin(t).fraction;
      this.feuillets.temps = t;
      const pres = dist < 5 * f.rayon;
      if (pres)
        this.cendre ??= new VueCendre(
          this.scene,
          f.epluche,
          f.ouvragesCendre!,
          this.racine,
          f.creusements!.cavites.length,
          VueCorps.atelier,
        );
      this.cendre?.mettreAJour(camLocal, t, pres);
    }
    if (f.fresques && dist < 5 * f.rayon)
      this.steles ??= new VueGresil(this.scene, f.fresques, this.racine);
    this.steles?.mettreAJour(t, dist < 5 * f.rayon);
    if (this.glace && f.banquise) {
      this.glace.t = t;
      this.aurores ??= new VueFrimas(this.scene, f.banquise, this.racine);
      this.aurores.mettreAJour(t, dist < 5 * f.rayon);
    }
    if (
      f.batis &&
      (this.batis ??= new VueBatis(
        this.scene,
        f.batis,
        this.racine,
        f.reflux && nuancer(f.reflux),
        VueCorps.atelier && { file: VueCorps.atelier, corps: f.id },
      ))
    )
      this.batis.mettreAJour(camLocal, t);
    if (f.cite) (this.cite ??= new VueCite(this.scene, f.cite, this.racine)).mettreAJour(camLocal, t); // prettier-ignore
    if (f.structures) {
      const pres = dist < 5 * f.rayon;
      if (pres && !this.ouvrages) {
        this.ouvrages = dessinerOuvrages(this.scene, f.structures.ouvrages, this.racine);
        if (f.petit) new PluginLampes(this.ouvrages[0]!.material as StandardMaterial, this.lampes);
      }
      for (const m of this.ouvrages ?? []) m.setEnabled(pres);
      if (pres && f.jets && !this.jets) this.jets = new VueJets(this.scene, f.jets, this.racine);
      this.jets?.mettreAJour(t, pres);
      if (pres && f.chantants && f.croute)
        this.lueurs ??= new VueLueursChant(this.scene, f.chantants, this.racine);
      this.lueurs?.mettreAJour(
        f.croute!.chant.etat(t),
        f.croute!.chant.reste(t),
        f.chantants!.porte(t),
        t,
        pres && !this.masquee,
      );
    }
    if (f.remous)
      (this.boucles ??= new VueRemous(this.scene, f.remous, this.racine)).mettreAJour(t, dist < 5 * f.rayon); // prettier-ignore
    if (f.amarre) {
      if (dist < 5 * f.rayon) this.quai ??= dessinerQuai(this.scene, f.amarre, this.racine);
      for (const m of this.quai ?? []) m.setEnabled(dist < 5 * f.rayon && !this.masquee);
    }
    if (f.harmonique) (this.lune ??= new VueHarmonique(this.scene, f.harmonique, this.racine)).mettreAJour(camLocal, t); // prettier-ignore
    if (f.reflux) {
      this.souvenir!.t = t;
      const pres = dist < 5 * f.rayon;
      if (pres)
        this.ruines ??= new VueReflux(
          this.scene,
          f.reflux,
          this.racine,
          this.lampes,
          this.ouvrages ?? [],
        );
      this.ruines?.mettreAJour(t, pres, camLocal, pres && f.creusements!.percee(camLocal) < 0);
    }
    this.cavites?.mettreAJour(camLocal, t, VueCorps.atelier);
    if (this.masquee) {
      for (const tu of this.tuiles.values()) tu.mesh.setEnabled(false);
      this.affichees = 0;
      return;
    }
    const tol = this.mobile ? RELIEF.tolerancePxMobile : RELIEF.tolerancePxPC;
    const resol = this.mobile ? RELIEF.resolutionMobile : RELIEF.resolutionPC;
    const plafond = this.mobile ? RELIEF.tuilesMaxMobile : RELIEF.tuilesMaxPC;
    const S = RELIEF.segmentsTuile;
    const camDir = dist > 1e-6 ? scale(camLocal, 1 / dist) : { x: 0, y: 1, z: 0 };
    // Horizon : au-delà, les tuiles sont cachées par la courbure. Dans un creux (caméra sous le
    // rayon nominal), il reste les collines voisines.
    const horizon = dist > f.rayon ? Math.acos(f.rayon / dist) + 0.15 : RELIEF.horizonCreux_rad;
    // Dans la cavité, aucun horizon : le sol remonte jusqu'au-dessus de la tête.
    const visible = (dirT: Vec3, demiAngle: number): boolean =>
      f.interne ||
      Math.acos(Math.max(-1, Math.min(1, dot(dirT, camDir)))) <=
        horizon +
          demiAngle +
          (f.banquise ? HORIZON_FRIMAS : 0) +
          (f.creusements?.margeHorizon(dirT, demiAngle) ?? 0);
    const choisies: CleTuile[] = [];
    // Raffinement par ordre d'erreur à l'écran : quand le plafond est atteint, ce sont les tuiles
    // lointaines qui restent grossières, jamais le sol sous les pieds.
    const file: { k: CleTuile; px: number }[] = [];
    const proposer = (k: CleTuile): void => {
      const dirT = directionTuile(k);
      const demiAngle = (Math.PI / 4) * 2 ** -k.niveau * 1.5;
      if (k.niveau > 0 && !visible(dirT, demiAngle)) return;
      const e = espacementTuile(f.rayon, k.niveau, S);
      const dTuile = Math.max(1, length(sub(camLocal, scale(dirT, f.rayon))) - f.rayon * demiAngle);
      const px = (e / dTuile) * pxParRad;
      if (px <= tol || e <= resol || k.niveau >= 20) {
        choisies.push(k);
        return;
      }
      // Tas binaire : la plus grande erreur en tête.
      let i = file.length;
      file.push({ k, px });
      while (i > 0) {
        const pere = (i - 1) >> 1;
        if (file[pere]!.px >= file[i]!.px) break;
        [file[pere], file[i]] = [file[i]!, file[pere]!];
        i = pere;
      }
    };
    const tirer = (): CleTuile => {
      const tete = file[0]!;
      const fin = file.pop()!;
      if (file.length) {
        file[0] = fin;
        let i = 0;
        for (;;) {
          let m = i;
          for (const c of [2 * i + 1, 2 * i + 2])
            if (c < file.length && file[c]!.px > file[m]!.px) m = c;
          if (m === i) break;
          [file[m], file[i]] = [file[i]!, file[m]!];
          i = m;
        }
      }
      return tete.k;
    };
    for (let face = 0; face < 6; face++) {
      const racine = { face, niveau: 0, ix: 0, iy: 0 };
      if (!this.tuiles.has(cle(racine))) this.construireUne(racine, t);
      proposer(racine);
    }
    while (file.length) {
      const k = tirer();
      if (choisies.length + file.length + 4 > plafond) {
        choisies.push(k);
        continue;
      }
      const enfants: CleTuile[] = [];
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 2; i++)
          enfants.push({ face: k.face, niveau: k.niveau + 1, ix: k.ix * 2 + i, iy: k.iy * 2 + j });
      // On ne descend que si les enfants sont prêts (ou constructibles) : pas de trou.
      const prets = enfants.every((en) => this.tuiles.has(cle(en)));
      if (!prets && !this.construire(enfants, t)) {
        choisies.push(k);
        continue;
      }
      // Un ancêtre dont les enfants sont affichés reste en mémoire : s'il était libéré, le
      // quadtree s'arrêterait au-dessus de lui et le sol retomberait d'un coup sur une tuile
      // très grossière (trou sous les pieds) le temps de le reconstruire.
      const moi = this.tuiles.get(cle(k));
      if (moi) moi.vu = this.horloge;
      // De même pour les quatre enfants, y compris ceux que l'horizon cache.
      for (const en of enfants) {
        const tu = this.tuiles.get(cle(en));
        if (tu) tu.vu = this.horloge;
      }
      for (const en of enfants) proposer(en);
    }
    const actives = new Set(choisies.map(cle));
    for (const [k, tu] of this.tuiles) {
      const on = actives.has(k);
      tu.mesh.setEnabled(on);
      if (on) tu.vu = this.horloge;
    }
    this.affichees = actives.size;
    this.poumon?.mettreAJour(t, camLocal, dist < 5 * f.rayon);
    // Libération des tuiles inutilisées depuis longtemps (les racines restent).
    if (this.horloge % 120 === 0) {
      for (const [k, tu] of this.tuiles) {
        if (!RACINE.test(k) && this.horloge - tu.vu > 600) {
          tu.mesh.dispose();
          this.tuiles.delete(k);
        }
      }
    }
    // Vue du dehors, la face interne passe après : l'atelier sert d'abord le sol sous les pieds.
    if (this.dedansApres) this.dedans!.mettreAJour(camLocal, t, pxParRad);
  }

  /**
   * Diapason : une seule face en détail à la fois. Dehors, la face interne n'apparaît que par les
   * ventres ouverts ; dans la cavité, la face externe disparaît (sauf pendant le Chant : le ciel se
   * voit au travers).
   */
  private chanter(croute: Croute, cam: Vec3, t: number, pxParRad: number): void {
    const e = croute.chant.etat(t);
    if (this.cristal) {
      this.cristal.chanter(e, t);
      const c = this.racine.position;
      const s = (this.scene.getLightByName('veilleuse-lumiere') as PointLight | null)?.position;
      this.cristal.centre = { x: c.x, y: c.y, z: c.z };
      if (s) this.cristal.soleil = normalize({ x: s.x - c.x, y: s.y - c.y, z: s.z - c.z });
    }
    if (!this.dedans) return;
    const cavite = croute.dansCavite(cam);
    const pres = length(cam) < 3 * croute.R;
    const montrer =
      cavite || (pres && (e.actif || croute.altitude(cam) < 0 || !!croute.breche?.proche(cam)));
    this.dedans.setEnabled(montrer);
    this.dedans.cristal?.chanter(e, t);
    if (cavite) this.dedans.mettreAJour(cam, t, pxParRad);
    this.dedansApres = montrer && !cavite;
    this.coeur?.mettreAJour(t, montrer);
    this.masquee = cavite;
  }

  private construire(enfants: CleTuile[], t: number): boolean {
    const atelier = VueCorps.atelier;
    if (atelier) {
      // Asynchrone : la tuile parente reste affichée jusqu'au retour des quatre enfants.
      if (atelier.enCours >= RELIEF.tuilesEnVolMax) return false;
      for (const k of enfants) this.demander(atelier, k, t);
      return false;
    }
    if (budget.restantMs <= 0) return false;
    for (const k of enfants) if (!this.tuiles.has(cle(k))) this.construireUne(k, t);
    return true;
  }

  private demander(atelier: AtelierTuiles, k: CleTuile, t: number): void {
    const c = cle(k);
    if (this.tuiles.has(c) || this.enVol.has(c)) return;
    this.enVol.add(c);
    void atelier.demander(this.forme.id, k, RELIEF.segmentsTuile, t).then((m) => {
      this.enVol.delete(c);
      if (!m || this.tuiles.has(c) || this.racine.isDisposed()) return;
      this.ajouter(c, m, m.solLocal);
    });
  }

  private ajouter(c: string, m: Maillage, solLocal: Float32Array): void {
    const mesh = versMesh(`tuile-${this.forme.id}-${c}`, m, this.scene);
    mesh.setVerticesData('solLocal', solLocal, false, 4);
    if (this.etoffe) {
      // L'onde lève les sommets : la boîte la contient.
      const [b, h] = [mesh.getBoundingInfo().boundingBox, OURLET.onde.hauteur_m];
      const marge = new Vector3(h, h, h);
      mesh.setBoundingInfo(new BoundingInfo(b.minimum.subtract(marge), b.maximum.add(marge)));
    }
    if (m.manteau) {
      mesh.setVerticesData('manteau', m.manteau, false, 4);
      // Le shader lève les sommets : la boîte englobante doit contenir l'état gelé.
      const b = mesh.getBoundingInfo().boundingBox;
      let e = 0;
      if (this.feuillets) e = CENDRE.haut_m + CENDRE.bas_m;
      else for (let i = 3; i < m.manteau.length; i += 4) e = Math.max(e, m.manteau[i]!);
      const marge = new Vector3(e, e, e);
      mesh.setBoundingInfo(new BoundingInfo(b.minimum.subtract(marge), b.maximum.add(marge)));
    }
    mesh.material = this.materiau;
    mesh.parent = this.racine;
    mesh.setEnabled(false);
    this.poumon?.napper(mesh, solLocal);
    this.tuiles.set(c, { mesh, vu: this.horloge });
  }

  private construireUne(k: CleTuile, t: number): void {
    const t0 = performance.now();
    const m = construireTuile(this.forme, k, RELIEF.segmentsTuile, t);
    this.ajouter(cle(k), m, attributSol(m.positions, m.centre, this.forme.rayon));
    budget.restantMs -= performance.now() - t0;
    budget.tuilesFrame++;
  }

  setEnabled(on: boolean): void {
    this.racine.setEnabled(on);
  }

  /** Direction de la caméra dans le repère local (utile au mini-globe). */
  static directionLocale(camLocal: Vec3): Vec3 {
    return normalize(camLocal);
  }
}
