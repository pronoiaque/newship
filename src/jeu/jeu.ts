import type { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Universe } from '../content/schema';
import {
  CAMERA,
  GAME_SPEED_DEFAUT,
  GAME_SPEED_PRESETS,
  DIEGESE,
  ECOLE,
  PHYSIQUE,
  PNJ,
  SUPPORTS,
  VAISSEAU,
  VOIX,
} from '../config/valeurs';
import { Monde } from '../monde/monde';
import { Horloge } from '../temps/horloge';
import { Savoir, type Stockage } from './savoir';
import { ecouterScenes } from './scenes';
import { VueVillage } from '../rendu/village';
import { VueHabitants } from '../rendu/habitants';
import { repondre } from '../pnj/dialogue';
import type { Habitant } from '../pnj/habitants';
import { suivreReactions } from './reactions';
import { GESTES, type Support, placerSupports, supportAPortee } from '../monde/supports';
import { ascenseursDe } from '../monde/chemins/passages';
import { Epingles } from './epingles';
import { SeuilGraine } from './seuil';
import { vibrer } from '../entrees/vibration';
import { Nacelle } from './nacelle';
import { VoyageFil, ecartAuPied, filDepuis } from './voyageFil';
import { COULEURS_EPINGLE } from '../modeles/reperes';
import { VueReperes } from '../rendu/reperes';
import type { Itineraire } from '../monde/chemins/itineraires';
import { Suiveur } from './itineraires';
import { VueSupports } from '../rendu/supports';
import { type LieuPose, lieuAPortee, lieuObserve, poserLieux } from './lieux';
import { Vaisseau, commandesNeutres, type CommandesVaisseau } from '../physique/vaisseau';
import { Joueur, type CommandesJoueur, commandesJoueurNeutres } from '../physique/joueur';
import { sdNasse } from '../physique/coqueNasse';
import { Passager } from '../physique/passager';
import { CameraVaisseau, type Pose, type VueVaisseau, vueSuivante } from './camera';
import { NASSE } from '../modeles/nasse';
import {
  type EtatMobile,
  graviteLocale,
  orientationMonde,
  versLocal,
  versMonde,
  vitesseMonde,
  altitude,
  hautLocal,
} from '../physique/repere';
import { FixedStepper } from '../physics/verlet';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';
import { type Quat, qConj, qRegard, qRot, qMul, qAxeAngle } from '../physics/quat';
import { dirLatLon } from '../monde/forme/formes';
import { Entrees } from '../entrees/entrees';
import { NOMS_MODES, modeDeSituation, modeSuivant } from '../entrees/joystick';
import { NOMS_NIVEAUX_COMMANDES, niveauDe } from '../entrees/niveaux';
import { installerTactile } from '../entrees/tactile';
import { VueSysteme } from '../rendu/scene';
import { Cockpit } from '../rendu/cockpit';
import { Cabine } from '../rendu/cabine';
import { Interface } from '../ui/interface';
import type { Repere } from '../ui/cadran';
import type { Signal } from '../ui/cornet';
import { type Melange, SonMondes, melangeJets, melangeLisiere } from '../audio/mondes';
import { Legendes } from '../ui/touches';
import { Diegese } from '../rendu/diegese/diegese';
import { degagerPancartes, piedsPancartes } from './hamac';
import { Carte } from '../ui/carte';
import { Journal, type Lecture } from '../ui/journal';
import { Recits } from '../recits/recits';
import { SouvenancesAuJeu } from './souvenances';
import { estNoeudInverse, peutLireARebours } from './peigne';
import { chargerTextes } from '../recits/charger';
import { type FichierDialogue, bavarder } from '../pnj/bavardage';
import { Ecole, ID_BILLE, LECONS } from './ecole';
import type { TexteLecon } from '../ui/ardoiseEcole';
import { type Allure, CorpsJoueur } from './corps';
import { Menu, NOMS_ACTIONS, type OptionsJeu } from '../ui/menu';
import { Audio } from '../audio/audio';
import { SonFaune } from '../audio/faune';
import { ATMOSPHERES, ESCARBILLE, PILOTAGE } from '../config/valeurs';
import { ShipAutopilotService } from '../pilotage/service';
import { TargetLockController } from '../pilotage/verrou';
import { relatif } from '../pilotage/referentiel';
import { vitessePermise } from '../pilotage/guidage';
import type { EtatQueteur } from '../rendu/queteur';
import { PreReglages } from '../config/preReglages';
import { LumiereProche } from '../rendu/lumiere';
import { PostTraitement } from '../rendu/post';
import { VegetationProche } from '../rendu/vegetation';
import { type Commande, type Monument, versCorps } from '../monde/monuments';
import { VueMonuments } from '../rendu/monuments';
import { Portes } from './portes';
import { VueMecanismes } from '../rendu/mecanismes';
import { DecorAstres } from '../rendu/decor';
import { VueFauneMondes } from '../rendu/fauneMondes';
import { AtelierTuiles } from '../rendu/atelierTuiles';
import { VueCorps } from '../rendu/vueCorps';
import { Brume } from '../rendu/brume';
import { airCavite } from '../rendu/cavite';
import { noyer } from '../rendu/soufflet';
import type { Climat } from '../rendu/diegese/visiere';
import { eclaircir } from '../rendu/derive';
import { Ciel, type EtatCiel, couleurVeilleuse } from '../rendu/ciel';
import { NUAGES_OSIER, NuagesOsier, nuagesActifs, ombreNuageAuSol } from '../rendu/nuages';

type Mode = 'vaisseau' | 'combinaison';
/** Le voyageur monte à cette distance du fil (m). */
const ECART_FIL_M = 1.6;

const DEG = 180 / Math.PI;
/** En deçà de cette altitude (en rayons du corps), le corps est « proche » : ombres et étalonnage. */
const RENDU_PROCHE_RAYONS = 3;

function stockageNavigateur(): Stockage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/**
 * La partie : horloge unique, monde (rails, formes, champ), vaisseau et scaphandre, savoir
 * persistant, entrées, rendu et interface. Une boucle de 22 minutes ; la supernova ou la mort
 * ramènent au Hamac d'Osier, le journal reste.
 */
export class Jeu {
  readonly monde: Monde;
  readonly horloge: Horloge;
  readonly savoir: Savoir;
  readonly lieux: LieuPose[];
  /** Rendu du village de Claie (EVO-06 S2). */
  village: VueVillage | null = null;
  /** Habitants de Claie et personnages des autres corps (EVO-06 S4). */
  habitants: VueHabitants | null = null;
  /** Ce que chacun a dit dans cette boucle, hors rumeurs neuves. */
  private echanges = new Map<string, string[]>();
  /** Textes des lieux, des fins et des habitants (M5), chargés après le démarrage. */
  private readonly recits = new Recits();
  private readonly dialogues = new Map<string, FichierDialogue>();
  vaisseau: Vaisseau;
  joueur: Joueur;
  mode: Mode = 'combinaison';
  readonly entrees: Entrees;
  readonly camera: FreeCamera;
  readonly vue: VueSysteme;
  private readonly nuages: NuagesOsier;
  private readonly cockpit: Cockpit;
  /** Mains du pilote, périscope et carte de bord. */
  readonly cabine: Cabine;
  /** Mode intérieur : `passager.aBord`, déduit de la position du joueur. */
  readonly passager: Passager;
  private readonly camVaisseau = new CameraVaisseau();
  /** Dernière vue rendue, relative au vaisseau : pour raccorder assis et debout. */
  private derniereVue: Pose | null = null;
  private readonly lumiereProche: LumiereProche;
  private readonly vegetation: VegetationProche;
  readonly decor: DecorAstres;
  /** Bêtes des autres mondes (EVO-19). */
  private readonly faune: VueFauneMondes;
  private readonly mecanismes: VueMecanismes;
  private readonly monuments: VueMonuments;
  private readonly portes: Portes;
  private readonly legendes: Legendes;
  private readonly post: PostTraitement;
  private readonly ciel: Ciel;
  private readonly brume: Brume;
  readonly ui: Interface;
  private readonly ancre: TransformNode;
  /** Informations portées par des objets du monde (EVO-06). */
  readonly diegese: Diegese;
  /** Répétition des gestes dans le carnet (ms). */
  private prochainePage = 0;
  readonly carte: Carte;
  readonly journal: Journal;
  private readonly menu: Menu;
  readonly audio = new Audio();
  readonly options: OptionsJeu = {
    vitesseIdx: GAME_SPEED_DEFAUT,
    assistance: true,
    pilotage: PILOTAGE.actif && !new URLSearchParams(location.search).has('sanspilote'),
    balancement: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    voix: false,
    volume: 0.7,
    musique: 0.7,
  };
  private readonly pas = new FixedStepper(1 / PHYSIQUE.hz, PHYSIQUE.pasMaxParFrame);
  enPause = false;
  /** Temps passé sans toucher le sol (s). */
  private enLair_s = 0;
  /** Foulée, réceptions, bras : l'effet du mouvement sur le corps du joueur. */
  readonly corps = new CorpsJoueur();
  private commandesCorps: CommandesJoueur = commandesJoueurNeutres();
  /** Quêteur : cible accrochée et pilote d'appoint (docs/PILOTAGE.md). */
  readonly verrou: TargetLockController;
  readonly pilote: ShipAutopilotService;
  /** Dernières commandes reçues par la Nasse : les manches les montrent. */
  private commandes = commandesNeutres();
  vueVol: VueVaisseau = 'cabine';
  get vueExterne(): boolean {
    return this.vueVol === 'externe';
  }
  private cornet = false;
  /** Le cornet joué (J-1), et le Seuil de la Graine qui l'écoute. */
  private readonly seuil: SeuilGraine;
  private readonly souvenances: SouvenancesAuJeu;
  private souffle = false;
  private readonly sonMondes = new SonMondes();
  private readonly sonFaune = new SonFaune();
  /** Froid et chaleur ressentis dans la combinaison, de 0 à 1 (Lisière, Frimas). */
  private climat: Climat = { froid: 0, chaud: 0, pression: 0, soleil: 0 };
  private lampe = false;
  /** Fin de la réplique en cours : le dernier soir ne coupe la parole à personne. */
  private finReplique_ms = 0;
  private cible: string | null = null;
  private trajectoire: Vec3[] = [];
  private derniereTraj = 0;
  private dernierRdv = 0;
  private lieuCourant: string | null = null;
  /** Objets qui portent les secrets (EVO-06 S5), et ascenseurs à contrepoids. */
  readonly supports: Support[];
  private readonly vueSupports: VueSupports;
  private readonly nacelles: Nacelle[];
  private readonly fil = new VoyageFil();
  private readonly epingles: Epingles;
  /** Apprentissage (`?ecole`) : leçons, pas de boucle, rien d'enregistré. */
  readonly ecole: Ecole | null;
  private agi = false;
  private avantEcole: { corps: string; p: Vec3; regard: Vec3 } | null = null;
  private readonly vueReperes: VueReperes;
  private suiveur: Suiveur | null = null;
  private finEnCours = false;
  private avertiCetteBoucle = false;
  private sequence: { fin: number; action: () => void } | null = null;
  /** Dernier cap/site du regard en vaisseau (vue libre au posé). */
  private regardLibre = { lacet: 0, site: 0 };

  constructor(
    private readonly scene: Scene,
    private readonly engine: AbstractEngine,
    readonly univers: Universe,
    canvas: HTMLCanvasElement,
    uiRacine: HTMLElement,
    readonly preReglages: PreReglages = new PreReglages(null, false),
  ) {
    this.monde = new Monde(univers);
    this.verrou = new TargetLockController(this.monde);
    this.pilote = new ShipAutopilotService(this.monde);
    this.passager = new Passager(this.monde);
    this.horloge = new Horloge(univers.boucle.duree_s, univers.boucle.avertissement_s);
    this.ecole = univers.corps.some((c) => c.id === ID_BILLE) ? new Ecole() : null;
    const stockage = this.ecole ? null : stockageNavigateur();
    this.savoir = new Savoir(univers, stockage);
    this.epingles = new Epingles(stockage);
    this.lieux = poserLieux(univers, this.monde);
    this.entrees = new Entrees(canvas);
    const mobile = matchMedia('(pointer: coarse)').matches;

    this.camera = new FreeCamera('camera', Vector3.Zero(), scene);
    this.camera.minZ = CAMERA.minZ;
    this.camera.maxZ = CAMERA.maxZ;
    this.camera.fov = (CAMERA.champ_deg * Math.PI) / 180;
    this.camera.rotationQuaternion = Quaternion.Identity();
    this.camera.inputs.clear();
    scene.setRenderingAutoClearDepthStencil(1, true, true, false);

    VueCorps.atelier ??= AtelierTuiles.creer(univers);
    this.brume = new Brume(scene);
    this.vue = new VueSysteme(scene, this.monde, mobile);
    this.nuages = new NuagesOsier(scene);
    this.nuages.mesh.parent = this.vue.corps.get('osier')!.racine;
    this.seuil = new SeuilGraine(this.monde.formes.get('graine')!.graine!);
    this.supports = placerSupports(this.lieux, (c) => this.monde.formes.get(c));
    this.souvenances = new SouvenancesAuJeu(scene, this.monde, this.supports, this.vue);
    this.vueSupports = new VueSupports(scene, this.vue.corps, this.supports, (l) =>
      this.savoir.aVisite(l),
    );
    this.nacelles = ascenseursDe(this.monde).map((a) => new Nacelle(a));
    this.vueReperes = new VueReperes(scene, this.vue.corps);
    // Village de Claie (EVO-06 S2), sous la racine d'Osier : éclairé et porteur d'ombres.
    const osier = this.vue.corps.get('osier');
    if (osier && this.monde.formes.village)
      this.village = new VueVillage(scene, osier, this.monde.formes.village, {
        preReglages,
        audio: this.audio,
      });
    if (this.monde.formes.village)
      this.habitants = new VueHabitants(
        scene,
        this.monde,
        (c) => this.vue.corps.get(c)?.racine ?? null,
        this.lieux,
        preReglages,
      );
    if (this.habitants) this.habitants.accueil.dire = (h, x) => void this.prononcer(h, x);
    this.lumiereProche = new LumiereProche(scene, this.camera, this.vue.lumiere, preReglages);
    this.post = new PostTraitement(scene, this.camera, preReglages);
    this.vegetation = new VegetationProche(scene, preReglages);
    this.monuments = new VueMonuments(scene, this.monde.monuments);
    this.portes = new Portes(this.monde);
    this.mecanismes = new VueMecanismes(scene, this.monde, this.lieux);
    this.decor = new DecorAstres(scene, this.monde, preReglages, this.lieux);
    this.faune = new VueFauneMondes(scene, this.monde, preReglages, (c, p) => this.decor.sdf(c, p));
    this.ancre = new TransformNode('ancre-invite', scene);
    this.ciel = new Ciel(scene, this.vue.ambiant);
    this.cabine = new Cabine(scene, this.vue.nasse, this.monde.rails);
    this.ui = new Interface(uiRacine);
    const legendes = (this.legendes = new Legendes(this.entrees));
    this.carte = new Carte(this.monde);
    this.journal = new Journal(
      univers,
      this.savoir,
      legendes,
      (t) => this.audio.dire(t),
      (id) => this.lectureDe(id),
    );
    void chargerTextes(this.recits, this.dialogues);
    const { corps: chez, lieu: idReveil } = univers.boucle.reveil;
    const hamac = this.lieux.find((l) => l.id === idReveil)!;
    const racineHamac = this.vue.corps.get(chez)?.racine;
    const pieds = piedsPancartes(this.monde, chez, hamac.p);
    degagerPancartes(this.monde, chez, pieds, hamac.p);
    this.diegese = new Diegese(scene, this.camera, {
      nasse: this.vue.nasse,
      ui: this.ui,
      journal: this.journal,
      carte: this.carte,
      legendes,
      graphe: () => this.audio.graphe,
      hamac: racineHamac
        ? {
            racine: racineHamac,
            pieds,
            regard: hamac.p,
          }
        : null,
    });
    this.cockpit = new Cockpit(scene, this.vue.nasse.tableau, this.diegese.etiquettes.toile.mat);
    this.menu = new Menu(
      uiRacine,
      this.entrees,
      legendes,
      this.ui,
      this.options,
      this.preReglages,
      {
        nouvellePartie: () => {
          this.savoir.effacer();
          this.vueSupports.toutActualiser();
          this.epingles.effacer();
          this.reveil(false);
        },
        appliquer: () => this.appliquerOptions(),
        apprentissage: (oui) => {
          const url = new URL(location.href);
          if (oui) url.searchParams.set('ecole', '');
          else url.searchParams.delete('ecole');
          location.assign(url);
        },
        lecon: this.ecole ? (sens) => this.ecole!.aller(this.ecole!.rang + sens) : null,
      },
    );
    installerTactile(uiRacine, this.entrees);
    this.audio.precharger();
    const geste = () => this.audio.demarrer();
    window.addEventListener('touchstart', geste, { passive: true, capture: true });
    window.addEventListener('pointerdown', geste, { passive: true, capture: true });
    window.addEventListener('keydown', geste);

    // Placeholders remplacés au réveil.
    this.joueur = new Joueur(this.monde, 'osier', v3(0, 400, 0));
    this.vaisseau = new Vaisseau(this.monde, {
      corps: 'osier',
      p: v3(0, 405, 0),
      v: v3(),
      q: { x: 0, y: 0, z: 0, w: 1 },
    });
    this.reveil(true);
  }

  private appliquerOptions(): void {
    if (!this.options.pilotage) {
      this.pilote.rendre();
      this.verrou.liberer();
    }
    this.vaisseau.assistance = this.options.assistance;
    this.audio.regler(this.options.volume, this.options.voix, this.options.musique);
  }

  /** Réveil au Hamac d'Osier (début de partie ou de boucle). */
  reveil(premier: boolean): void {
    this.audio.taire();
    const u = this.univers;
    const lieu = this.lieux.find((l) => l.id === u.boucle.reveil.lieu)!;
    const corps = u.boucle.reveil.corps;
    const n = normalize(lieu.p);
    this.monde.formes.get('quenouille')?.outil?.options.feu?.eteindre();
    this.joueur = new Joueur(this.monde, corps, add(lieu.p, scale(n, 0.1)));
    // Le vaisseau attend à 22 m, posé, le nez vers le joueur.
    const t1 = normalize(cross(n, Math.abs(n.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0)));
    const sol = this.monde.formes.poser(
      corps,
      add(scale(n, 1), scale(t1, 22 / this.monde.rails.def(corps).rayon)),
      0,
    );
    const nSol = normalize(sol);
    const q = qRegard(scale(t1, -1), nSol);
    this.vaisseau = new Vaisseau(this.monde, {
      corps,
      p: add(sol, scale(nSol, VAISSEAU.rayonCoque)),
      v: v3(),
      q,
    });
    this.vaisseau.vol = 'POSE';
    this.vueVol = 'cabine';
    this.pilote.rendre();
    this.verrou.liberer();
    this.passager.debarquer();
    for (const x of this.nacelles) x.reinitialiser();
    this.fil.annuler();
    for (const m of this.monuments.tous) m.reinitialiser();
    this.portes.reinitialiser();
    this.seuil.reinitialiser(this.savoir.boucles);
    this.souvenances.reinitialiser();
    this.camVaisseau.reinitialiser();
    this.corps.reinitialiser();
    this.equiper(this.joueur);
    this.echanges.clear();
    this.habitants?.finParole();
    this.appliquerOptions();
    // Le joueur regarde son vaisseau.
    this.joueur.cap = normalize(sub(t1, scale(n, dot(t1, n))));
    this.mode = 'combinaison';
    this.entrees.contexte = 'combinaison';
    this.lieuCourant = lieu.id;
    this.avertiCetteBoucle = false;
    this.dernierRdv = 0;
    this.ui.reveil();
    this.diegese.ranger();
    this.avantEcole = null;
    if (this.ecole) this.ui.annoncer('Suis l’ardoise pendue à ta ceinture.');
    else if (!premier) {
      const n2 = this.savoir.boucles;
      this.ui.annoncer(`Tu te réveilles au Hamac. Boucle ${n2 + 1}.`, 'grande');
    } else
      this.ui.annoncer(
        this.savoir.boucles > 0
          ? 'Le Hamac. Tu te souviens.'
          : 'Osier, le Hamac. Le vaisseau attend. Première fois ? L’apprentissage est au menu.',
        'grande',
      );
  }

  /** Le joueur se heurte à la Nasse posée et aux gros objets du décor. */
  private equiper(j: Joueur): void {
    j.obstacle = (corps, p) => {
      const v = this.vaisseau;
      const nasse = v.vol === 'POSE' && v.etat.corps === corps ? sdNasse(v.versBord(p)) : Infinity;
      return Math.min(
        nasse,
        this.decor?.sdf(corps, p) ?? Infinity,
        this.mecanismes?.sdf(corps, p) ?? Infinity,
        this.monuments?.sdf(corps, p, this.horloge.t) ?? Infinity,
      );
    };
    j.poids = (corps, p) => this.monuments?.poids(corps, p) ?? 1;
  }

  /** Position du joueur dans la Nasse, ou null s'il n'est pas à bord. */
  private placeABord(): Vec3 | null {
    return this.passager.aBord ? add(this.passager.p, v3(0, 0.5, 0)) : null;
  }

  private presDuSiege(): boolean {
    const p = this.placeABord();
    return !!p && Math.hypot(p.x, p.z - NASSE.oeil.z) < VAISSEAU.rayonSiege;
  }

  /** Fin de boucle : supernova (à 22:00) ou mort. */
  private finDeBoucle(cause: string): void {
    if (this.finEnCours) return;
    this.finEnCours = true;
    if (cause === 'supernova') {
      this.ui.eclair();
      this.audio.supernova();
    } else this.ui.annoncer(cause, 'grande');
    const appris = this.savoir.finDeBoucle(this.horloge.t);
    this.sequence = {
      fin: performance.now() + 2600,
      action: () => {
        this.horloge.reinitialiser();
        this.reveil(false);
        for (const id of appris) this.ui.annoncer(this.savoir.texte(id), 'savoir');
        this.finEnCours = false;
      },
    };
  }

  /** Apprentissage : ce que vient de faire le joueur, donné à la leçon en cours. */
  private suivreEcole(dt: number): void {
    const { ecole, joueur: j, vaisseau: v, monde: m, entrees: e } = this;
    if (!ecole) return;
    const t = this.horloge.t;
    const q = this.camera.rotationQuaternion!;
    const regard = qRot({ x: q.x, y: q.y, z: q.z, w: q.w }, v3(0, 0, 1));
    const { corps, p } = this.mode === 'vaisseau' ? v.etat : j.etat;
    const avant = this.avantEcole?.corps === corps ? this.avantEcole : null;
    this.avantEcole = { corps, p, regard };
    const nez = qRot(orientationMonde(m, v.etat, t), v3(0, 0, 1));
    const bille = sub(m.rails.position(ID_BILLE, t), versMonde(m, v.etat.corps, v.etat.p, t));
    const pas = avant && this.mode === 'combinaison' && j.auSol ? length(sub(p, avant.p)) : 0;
    const reussie = ecole.pas({
      dt,
      mode: this.mode,
      corps,
      auSol: j.auSol,
      aBord: this.passager.aBord,
      // Un pas de plus de 2 m par image n'est pas un pas : on vient d'être déplacé.
      marche_m: pas < 2 ? pas : 0,
      regard_rad: avant ? Math.acos(Math.max(-1, Math.min(1, dot(regard, avant.regard)))) : 0,
      court: e.enfoncee('courir'),
      gestes: new Set((['sauter', 'bracelet'] as const).filter((a) => e.vient(a))),
      agi: this.agi,
      vol: v.vol,
      altitude_m: this.mode === 'vaisseau' ? v.altitude(t) : altitude(m, j.etat, t),
      vitesse: length(v.etat.v),
      freine: e.enfoncee('frein'),
      ecartBille_rad: Math.acos(Math.max(-1, Math.min(1, dot(nez, normalize(bille))))),
    });
    this.agi = false;
    if (reussie) this.audio.carillon();
    // Diplôme : le niveau suivant s'ouvre.
    if (ecole.finie && e.reglages.niveau === 'basique') {
      e.reglages.niveau = 'simple';
      e.sauver();
    }
  }

  /** Texte de l'ardoise : leçon, touches réglées, aiguille vers le but. */
  private texteLecon(): TexteLecon | null {
    const { ecole, monde: m, vaisseau: v } = this;
    if (!ecole) return null;
    const l = ecole.lecon;
    if (!l)
      return {
        numero: 0,
        total: 0,
        titre: 'Te voilà Vannier',
        consigne: 'Tu sais marcher, voler et te poser. Ta vraie partie t’attend, au niveau Simple.',
        touches: this.legendes.touches('menu'),
        part: 1,
        reussie: false,
        aiguille: null,
      };
    let aiguille: number | null = null;
    if (l.vers) {
      const t = this.horloge.t;
      const but =
        l.vers === 'bille'
          ? m.rails.position(ID_BILLE, t)
          : versMonde(m, v.etat.corps, v.etat.p, t);
      const q = this.camera.rotationQuaternion!;
      const d = qRot(qConj({ x: q.x, y: q.y, z: q.z, w: q.w }), sub(but, this.positionMonde()));
      // À pied, une boussole ; aux commandes, le côté vers lequel tourner.
      aiguille = this.mode === 'vaisseau' ? Math.atan2(d.x, d.y) : Math.atan2(d.x, d.z);
    }
    return {
      numero: ecole.rang + 1,
      total: LECONS.length,
      titre: l.titre,
      consigne: l.consigne,
      touches: l.gestes.flatMap((g) => this.legendes.touches(g)),
      part: ecole.part,
      reussie: ecole.reussie,
      aiguille,
    };
  }

  /** Mode du joystick selon ce que l'on fait : à pied, au jet, sous gravité ou dans le vide. */
  private suivreSituation(): void {
    const dt = this.engine.getDeltaTime() / 1000;
    this.enLair_s = this.joueur.auSol ? 0 : this.enLair_s + dt;
    this.entrees.situation = modeDeSituation(
      {
        auxCommandes: this.mode === 'vaisseau',
        aBord: this.passager.aBord,
        auSol: this.joueur.auSol,
        enLair_s: this.enLair_s,
        pesanteur: length(graviteLocale(this.monde, this.vaisseau.etat, this.horloge.t)),
      },
      this.entrees.situation,
    );
  }

  /** Une frame complète. */
  frame(): void {
    const e = this.entrees;
    this.suivreSituation();
    e.lire();
    this.actionsGlobales();
    const bloque =
      this.menu.visible ||
      this.finEnCours ||
      (this.journal.visible && !(this.mode === 'vaisseau' && this.vaisseau.vol === 'POSE'));
    e.contexte = this.menu.visible ? 'menu' : this.mode;
    if (this.sequence && performance.now() > this.sequence.fin) {
      const s = this.sequence;
      this.sequence = null;
      s.action();
    }
    if (!bloque && !this.enPause) {
      this.jouerDuCornet(Math.min(0.1, this.engine.getDeltaTime() / 1000));
      const vitesse = GAME_SPEED_PRESETS[this.options.vitesseIdx]!.valeur;
      const r = this.pas.advance(this.engine.getDeltaTime() / 1000, vitesse);
      for (let i = 0; i < r.steps; i++) this.pasPhysique(this.pas.h, i === 0);
    } else this.pas.advance(0, 0);
    this.rendre();
    if (!bloque) this.suivreEcole(Math.min(0.1, this.engine.getDeltaTime() / 1000));
    e.finFrame();
  }

  private actionsGlobales(): void {
    const e = this.entrees;
    if (e.vient('menu') && !this.menu.occupe) {
      if (this.journal.visible) this.journal.basculer();
      else if (this.carte.visible) this.carte.basculer();
      else this.menu.basculer();
    }
    if (e.vient('commandes') && !this.menu.occupe) this.menu.commandes();
    if (this.menu.visible) {
      this.menu.mettreAJour();
      return;
    }
    const refusee = e.refusee();
    if (refusee)
      this.ui.annoncer(
        `${NOMS_ACTIONS[refusee]} : au niveau ${NOMS_NIVEAUX_COMMANDES[niveauDe(refusee)]} (${this.legendes.touches('commandes').join(' ')}).`,
      );
    if (e.vient('modeManche')) {
      const j = e.reglages.joystick;
      j.impose = modeSuivant(j.impose);
      e.sauver();
      this.ui.annoncer(
        `Joystick : ${j.impose ? NOMS_MODES[j.impose].toLowerCase() : 'automatique'}`,
      );
    }
    if (e.vient('journal')) this.journal.basculer();
    if (this.journal.visible) {
      this.feuilleter();
      return;
    }
    // Au joystick, le même bouton sert à la vue de poursuite quand on pilote.
    const partage = this.mode === 'vaisseau' && e.vient('vue');
    if (e.vient('bracelet') && !partage) this.diegese.bracelet.basculer();
    if (e.vient('carte')) this.carte.basculer();
    if (e.vient('cornet')) this.cornet = !this.cornet;
    if (e.vient('lampe')) {
      this.lampe = !this.lampe;
      this.vue.lampe.intensity = this.lampe ? 1.4 : 0;
    }
    if (e.vient('assistance')) {
      this.options.assistance = !this.options.assistance;
      this.appliquerOptions();
      this.ui.annoncer(`Atterrissage assisté : ${this.options.assistance ? 'actif' : 'coupé'}`);
    }
    if (e.vient('debug')) document.getElementById('debug')?.classList.toggle('cache');
    if (e.vient('enregistreur')) this.enregistrer();
    if (e.vient('peigne')) this.voyagerParFil();
    if (e.vient('interagir')) this.interagir();
    if (e.vient('vue') && this.mode === 'vaisseau') this.vueVol = vueSuivante(this.vueVol);
    if (this.mode === 'vaisseau' && this.options.pilotage) this.gestesQueteur();
  }

  /** Gestes du Quêteur, au siège : accrocher, changer de cible, rejoindre, caler la vitesse. */
  private gestesQueteur(): void {
    const e = this.entrees;
    const { verrou, pilote } = this;
    if (e.vient('verrou')) {
      if (verrou.ferme) {
        verrou.liberer();
        pilote.rendre();
      } else if (!verrou.accrocher())
        this.ui.annoncer('La griffe se referme sur rien : vise un astre.');
    }
    const sens = e.vient('cibleSuiv') ? 1 : e.vient('ciblePrec') ? -1 : 0;
    if (sens) {
      const v = this.vaisseau.etat;
      const oeil = versMonde(this.monde, v.corps, v.p, this.horloge.t);
      const id = verrou.cycler(oeil, this.horloge.t, sens);
      const { ordre } = pilote.lecture;
      if (id && pilote.actif && ordre) pilote.engager(ordre, id);
    }
    for (const [geste, ordre] of [
      ['rejoindre', 'APPROACH'],
      ['caler', 'MATCH_VEL'],
    ] as const) {
      if (!e.vient(geste)) continue;
      // Le même geste, une seconde fois, rend les manches.
      if (pilote.actif && pilote.lecture.ordre === ordre) pilote.rendre();
      else if (verrou.ferme || verrou.accrocher()) pilote.engager(ordre, verrou.lecture.cible!);
      else this.ui.annoncer('Le Quêteur attend une cible : vise un astre.');
    }
  }

  /** Un pas de la Nasse : le pilote d'appoint, s'il tient les manches, sinon le joueur. */
  private volerPas(h: number, t: number, manuel: CommandesVaisseau): void {
    const v = this.vaisseau;
    this.commandes = this.pilote.pas(h, t, v, manuel);
    // La pose aidée ajoute sa propre poussée : jamais les deux à la fois.
    v.assistance = this.options.assistance && !this.pilote.actif;
    v.pas(h, t, this.commandes);
    // Quenouille : une tuyère allumée trop près des fibres y met le feu.
    const feu = this.monde.formes.get(v.etat.corps)?.outil?.options.feu;
    feu?.souffler(v.etat.p, VAISSEAU.rayonCoque, v.intensitePoussee, t);
    const mot = this.pilote.prendreMot();
    if (mot) this.ui.annoncer(mot);
  }

  /** Carnet ouvert : les commandes de déplacement tournent les pages et changent de ligne. */
  private feuilleter(): void {
    const { lateral, avant } = this.entrees.axes;
    const dx = Math.abs(lateral) > 0.5 ? Math.sign(lateral) : 0;
    const dy = Math.abs(avant) > 0.5 ? -Math.sign(avant) : 0;
    const now = performance.now();
    if (!dx && !dy) this.prochainePage = 0;
    else if (now > this.prochainePage) {
      this.journal.naviguer(dx, dy);
      this.prochainePage = now + 280;
    }
    if (this.entrees.vient('peigne')) this.journal.retourner();
    if (this.entrees.vient('interagir')) this.journal.valider();
  }

  /**
   * Noter un repère (L) : marque datée, relue dans le carnet. À pied, plante aussi une épingle
   * tressée ; le même geste, à côté d'elle, la reprend.
   */
  private enregistrer(): void {
    const m = this.mode === 'vaisseau' ? this.vaisseau.etat : this.joueur.etat;
    let quoi = 'Noté';
    if (this.mode === 'combinaison' && !this.placeABord() && this.joueur.auSol) {
      const { geste, epingle } = this.epingles.basculer(m.corps, this.devantSoi());
      if (geste === 'reprise') {
        this.ui.annoncer('Épingle reprise.');
        return;
      }
      quoi = `Épingle ${epingle.teinte}`;
    }
    const d = normalize(m.p);
    const lat = Math.asin(d.y) * DEG;
    const lon = Math.atan2(d.z, d.x) * DEG;
    this.savoir.marquer({ corps: m.corps, lat, lon, t: this.horloge.t });
    this.ui.annoncer(
      `${quoi} : ${this.monde.rails.def(m.corps).nom} ${lat.toFixed(1)}°, ${lon.toFixed(1)}° à ${this.horloge.heure()}`,
    );
  }

  /** Point du sol à un pas devant le joueur. */
  private devantSoi(): Vec3 {
    const j = this.joueur;
    const q = add(j.etat.p, scale(j.cap, 0.9));
    const d = this.monde.formes.get(j.etat.corps)?.sdf(q, this.horloge.t) ?? 0;
    return Math.abs(d) < 0.6 ? sub(q, scale(j.haut, d)) : { ...j.etat.p };
  }

  /** Voyage par fil (Peigne) : Dévidoir ↔ Rouet une fois le fil tendu (840 s). */
  private voyagerParFil(): void {
    if (!this.savoir.saitVoyagerParFil()) {
      this.ui.annoncer('Le Peigne vibre, mais tu ne sais pas encore t’en servir.');
      return;
    }
    if (this.mode !== 'combinaison') {
      this.ui.annoncer('Il faut être à pied, le Peigne à la main.');
      return;
    }
    if (this.fil.actif) return;
    const j = this.joueur;
    const { t } = this.horloge;
    // On ne monte pas à un fil invisible.
    const fil = filDepuis(this.monde, j.etat.corps, t)?.fil;
    if (!fil?.visible) {
      this.ui.annoncer('Aucun fil à portée.');
      return;
    }
    if (fil.portee_m && ecartAuPied(this.monde, j.etat.corps, j.etat.p, t) > fil.portee_m) {
      this.ui.annoncer('Le fil passe trop loin. Il glisse sur la coque : il reviendra.');
      return;
    }
    const ici = versMonde(this.monde, j.etat.corps, j.etat.p, t);
    const r = this.fil.demarrer(this.monde, j.etat.corps, t, undefined, ici);
    if (!r.ok) {
      this.ui.annoncer(
        r.raison === 'dedans' ? 'Le fil passe dehors.' : 'Le fil n’est pas encore tendu.',
      );
      return;
    }
    this.ui.annoncer(`Tiré par le fil vers ${this.monde.rails.def(r.destination).nom}.`, 'grande');
  }

  /** Une avancée le long du fil : il décide de la place, le voyageur garde son regard. */
  private glisserSurLeFil(h: number, t: number, c: CommandesJoueur): void {
    const { fil, joueur: j, monde: m } = this;
    const cap = qRot(m.rails.rotation(j.etat.corps, t), j.cap);
    const e = fil.pas(m, h, t);
    if (e.arrivee) {
      const { corps, pLocal } = e.arrivee;
      j.poserSur(corps, pLocal);
      const vu = qRot(qConj(m.rails.rotation(corps, t)), cap);
      j.cap = normalize(sub(vu, scale(j.haut, dot(vu, j.haut))));
      return;
    }
    const corps = e.progression < 0.5 ? fil.origine : fil.destination;
    let place = e.positionMonde;
    if (!e.approche) {
      // On monte à côté du fil, face à lui ; le corps bascule autour de cette direction.
      const d = e.directionMonde;
      fil.axe ??= normalize(sub(cap, scale(d, dot(cap, d))));
      const k = Math.min(1, 40 * e.progression, 40 * (1 - e.progression));
      place = add(place, scale(fil.axe, -ECART_FIL_M * k));
    }
    j.porter(corps, place, e.hautMonde, t, c);
  }

  private interagir(): void {
    if (this.mode === 'combinaison') {
      if (this.presDuSiege()) {
        this.mode = 'vaisseau';
        this.raccorderVue();
        this.regardLibre = { lacet: 0, site: 0 };
        this.ui.annoncer('Aux commandes.');
        return;
      }
      const { corps, p } = this.joueur.etat;
      if (this.nacelles.some((n) => n.occupee)) return;
      if (this.peutSouffler()) {
        this.souffle = true;
        return;
      }
      this.agi = true;
      if (this.nacelles.some((n) => n.agir(corps, p))) {
        this.corps.tendre('prendre', null);
        return;
      }
      const levier = this.commandeEnMain();
      if (levier) {
        this.corps.tendre('prendre', versCorps(levier.m.pose, levier.c.poignee));
        levier.m.agir(levier.c);
        return;
      }
      const porte = this.passager.aBord ? null : this.portes.agir(this.joueur, this.horloge.t);
      if (porte) return this.corps.tendre('prendre', porte);
      const s = this.supportEnMain();
      const h = this.interlocuteur();
      if (h && !(s && this.regarde(s.p))) {
        this.corps.tendre('saluer', null);
        this.parler(h);
      } else if (s) {
        this.corps.tendre('toucher', add(s.p, scale(s.haut, 1)));
        this.decouvrir(this.lieux.find((l) => l.id === s.lieu)!);
      } else this.agi = false;
      return;
    }
    const v = this.vaisseau;
    if (Passager.peutSeLever(v)) {
      // On se lève derrière le siège. En vol libre aussi : la cabine garde sa pesanteur.
      this.joueur = Object.assign(new Joueur(this.monde, v.etat.corps, v.deboutPresDuSiege()), {
        o2: this.joueur.o2,
        jetpack: this.joueur.jetpack,
      });
      this.equiper(this.joueur);
      this.joueur.haut = normalize(qRot(v.etat.q, v3(0, 1, 0)));
      this.joueur.cap = normalize(qRot(v.etat.q, v3(0.35, 0, -1)));
      this.passager.embarquer(this.joueur, v);
      this.vueVol = 'cabine';
      this.camVaisseau.quitter();
      this.raccorderVue();
      this.mode = 'combinaison';
    } else this.ui.annoncer('Pas maintenant : la Nasse a besoin de tes mains.');
  }

  /** Le changement de place se fait en glissant depuis la vue actuelle, sans coupure. */
  private raccorderVue(): void {
    if (this.derniereVue) this.camVaisseau.partirDe(this.derniereVue);
  }

  /** Support de secret à portée de main. */
  private supportEnMain(): Support | null {
    const j = this.joueur.etat;
    const portee = (s: Support): number =>
      this.monde.formes.get(s.corps)?.type === 'ecorce'
        ? SUPPORTS.portee_m
        : SUPPORTS.porteeStructure_m;
    return supportAPortee(this.supports, j.corps, j.p, portee, this.horloge.t);
  }

  private regarde(p: Vec3): boolean {
    const d = sub(p, this.joueur.etat.p);
    return dot(d, this.joueur.cap) > 0.6 * length(d);
  }

  /** Commande d'un monument, à portée de main et sous le regard. */
  private commandeEnMain(): { m: Monument; c: Commande } | null {
    const j = this.joueur;
    if (this.mode !== 'combinaison' || this.passager.aBord) return null;
    const regard = add(scale(j.cap, Math.cos(j.site)), scale(j.haut, Math.sin(j.site)));
    for (const m of this.monuments.sur(j.etat.corps)) {
      const c = m.offre(j.oeil(), regard);
      if (c) return { m, c };
    }
    return null;
  }

  /** Ce que propose la touche d'action, dans le même ordre que `interagir`. */
  private inviteProche(
    h: Habitant | null,
    noeud: TransformNode | null | undefined,
  ): { nom: string; texte: string; noeud: TransformNode } | null {
    const { corps, p } = this.joueur.etat;
    if (this.nacelles.some((n) => n.occupee)) return null;
    const nacelle = this.nacelles.find((n) => n.offre(corps, p));
    if (nacelle)
      return {
        nom: 'La nacelle',
        texte: nacelle.offre(corps, p)!,
        noeud: this.ancrer(corps, add(p, scale(this.joueur.cap, 1.5))),
      };
    const levier = this.commandeEnMain();
    if (levier)
      return {
        nom: levier.m.def.titre,
        texte: levier.m.texte(levier.c),
        noeud: this.ancrer(corps, versCorps(levier.m.pose, levier.c.poignee)),
      };
    const porte = this.passager.aBord ? null : this.portes.offre(this.joueur, this.horloge.t);
    if (porte) return { ...porte, noeud: this.ancrer(corps, porte.p) };
    if (this.cornet && this.seuil.entend(corps, p, this.horloge.t))
      return this.seuil.cornet.auxLevres
        ? null
        : {
            nom: 'Le voile du Seuil',
            texte: 'souffler dans le cornet',
            noeud: this.ancrer(corps, add(p, scale(this.joueur.cap, 1.5))),
          };
    const s = this.supportEnMain();
    if (h && noeud && !(s && this.regarde(s.p))) return { nom: h.nom, texte: 'parler', noeud };
    if (!s) return null;
    const nom = this.lieux.find((l) => l.id === s.lieu)?.nom ?? '';
    return {
      nom,
      texte: GESTES[s.type],
      noeud: this.ancrer(s.corps, add(s.p, scale(s.haut, 1.5))),
    };
  }

  /** Point du monde où accrocher le ruban d'invite (qui vise 1,22 m au-dessus du pivot). */
  private ancrer(corps: string, p: Vec3): TransformNode {
    this.ancre.parent = this.vue.corps.get(corps)?.racine ?? null;
    this.ancre.position.set(p.x, p.y - 1.22, p.z);
    return this.ancre;
  }

  private interlocuteur(): Habitant | null {
    const j = this.joueur;
    return this.habitants?.aPortee(j.etat.corps, j.etat.p, j.cap) ?? null;
  }

  /** Un échange avec un habitant : une rumeur nouvelle s'il en a, sinon il bavarde. */
  private parler(h: Habitant): void {
    const t = this.horloge.t;
    const dits = this.echanges.get(h.id) ?? [];
    this.echanges.set(h.id, dits);
    const p = this.univers.personnages.find((x) => x.id === h.id);
    const lieu = this.univers.lieux.find((l) => l.id === p?.lieu);
    const peut = !lieu || lieu.requis.every((r) => this.savoir.connait(r) || r === `K-${lieu.id}`);
    const r = repondre(
      h,
      p?.donne ?? [],
      (id) => this.savoir.connait(id),
      (id) => this.savoir.texte(id),
      peut,
      dits.length,
      t,
    );
    if (!r.apprend) {
      const ecrites = this.dialogues.get(h.nomme ? h.id : 'villageois')?.repliques ?? [];
      const sues = (p?.donne ?? []).flatMap((d) =>
        this.savoir.connait(d) && h.paroles[d] ? [h.paroles[d]] : [],
      );
      const connait = (id: string): boolean => this.savoir.connait(id);
      r.texte = bavarder(h, ecrites, [...h.repliques, ...sues], dits, connait, t) || r.texte;
      dits.push(r.texte);
    }
    this.habitants?.parlerA(h);
    this.habitants?.scenes.tenir(this.prononcer(h, r.texte));
    if (r.apprend) {
      this.savoir.apprendre([r.apprend], t, lieu?.id ?? null);
      this.ui.annoncer(this.savoir.texte(r.apprend), 'savoir');
      this.audio.carillon();
    }
  }

  /** Un habitant dit quelque chose : sa voix, et le ruban tendu près de lui. Rend la durée (s). */
  private prononcer(h: Habitant, texte: string): number {
    this.diegese.locuteur = this.habitants?.noeud(h) ?? null;
    const dit = this.audio.parler(h.id, h.voix, [texte]);
    const duree = Math.max(PNJ.replique_s, dit + VOIX.marge_s);
    this.finReplique_ms = performance.now() + duree * 1000;
    this.ui.sousTitrer(`${h.nom} : ${texte}`, duree * 1000);
    return duree;
  }

  private commandesVaisseau(): CommandesVaisseau {
    const ax = this.entrees.axes;
    const e = this.entrees;
    const c = commandesNeutres();
    if (this.journal.visible) return c;
    c.poussee = { x: ax.lateral, y: ax.vertical, z: ax.avant };
    // Souris / stick : attitude (tangage, lacet) ; Q / E ou torsion : roulis.
    c.rotation = {
      x: Math.max(-1, Math.min(1, ax.tangage + ax.regardY * 25)),
      y: Math.max(-1, Math.min(1, ax.lacet + ax.regardX * 25)),
      z: -ax.roulis,
    };
    c.boost = e.enfoncee('boost');
    c.freinMatch = e.enfoncee('frein');
    return c;
  }

  /** Cornet en main, la touche d'action souffle : au Seuil toujours, ailleurs si rien n'est à portée. */
  private peutSouffler(): boolean {
    const { corps, p } = this.joueur.etat;
    if (!this.cornet || this.mode !== 'combinaison' || this.passager.aBord) return false;
    if (this.seuil.entend(corps, p, this.horloge.t)) return true;
    const pris = this.nacelles.some((n) => n.offre(corps, p)) || this.commandeEnMain();
    return !pris && !this.supportEnMain() && !this.interlocuteur();
  }

  /** Une image du cornet : le geste, ce que le Seuil en entend, ce qu'il répond. */
  private jouerDuCornet(dt: number): void {
    const e = this.entrees;
    const { corps, p } = this.joueur.etat;
    const t = this.horloge.t;
    if (!e.enfoncee('interagir') || !this.cornet || this.mode !== 'combinaison')
      this.souffle = false;
    if (!this.cornet) this.seuil.cornet.poser();
    const r = this.seuil.pas(
      dt,
      t,
      { souffle: this.souffle, regard: -e.axes.regardY, pousse: e.axes.avant },
      this.seuil.entend(corps, p, t),
    );
    vibrer(r.secousse);
    // Le témoin est dans l'étoffe : une place par seconde.
    this.monde.formes.get('graine')!.graine!.tissu.noter(t, this.positionMonde());
    if (r.reussis.length) this.audio.carillon();
    if (r.ouvre) this.decouvrir(this.lieux.find((l) => l.id === 'gr1')!);
  }

  private commandesJoueur(): CommandesJoueur {
    const ax = this.entrees.axes;
    const e = this.entrees;
    const auSol = this.joueur.auSol;
    // Le cornet aux lèvres, le regard et les pas règlent la note.
    if (this.seuil.cornet.auxLevres) return commandesJoueurNeutres();
    return {
      deplacement: { x: ax.lateral, y: ax.avant },
      courir: e.enfoncee('courir'),
      sauter: auSol && e.enfoncee('sauter'),
      jetpack: auSol ? v3() : { x: ax.lateral * 0.5, y: ax.vertical, z: ax.avant * 0.5 },
      lacet: ax.regardX,
      site: -ax.regardY,
    };
  }

  private pasPhysique(h: number, premier: boolean): void {
    const t = this.horloge.t;
    if (this.mode === 'vaisseau') {
      this.volerPas(h, t, this.commandesVaisseau());
      if (this.vaisseau.vol === 'IMPACT')
        this.finDeBoucle(
          this.vaisseau.chaleur >= 1
            ? 'La Nasse a brûlé hors de l’ombre.'
            : 'Le vaisseau s’est écrasé.',
        );
    } else {
      const c = this.suiveur?.commandes(this.joueur, h) ?? this.commandesJoueur();
      this.commandesCorps = c;
      if (!premier && !this.suiveur) {
        c.lacet = 0;
        c.site = 0;
      }
      // Le vaisseau, sans pilote, continue de subir la physique (s'il n'est pas posé).
      // Le pilote d'appoint, lui, garde les manches tant qu'on est à bord.
      if (!this.passager.aBord) this.pilote.rendre();
      if (this.vaisseau.vol !== 'POSE' || this.pilote.actif)
        this.volerPas(h, t, commandesNeutres());
      else this.vaisseau.suivreSol(h, t);
      this.joueur.abri = this.passager.aBord;
      if (this.passager.aBord) {
        this.passager.pas(h, t, this.joueur, this.vaisseau, c);
        if (this.vaisseau.vol === 'IMPACT')
          this.finDeBoucle(
            this.vaisseau.chaleur >= 1
              ? 'La Nasse a brûlé hors de l’ombre.'
              : 'Le vaisseau s’est écrasé.',
          );
      } else if (this.fil.actif) this.glisserSurLeFil(h, t, c);
      else {
        const porte = this.nacelles.some((n) => n.occupee);
        this.joueur.pas(
          h,
          t,
          porte ? { ...commandesJoueurNeutres(), lacet: c.lacet, site: c.site } : c,
        );
        if (this.joueur.anneauFranchi) {
          // On l'a vécu : inutile d'aller lire l'inscription du Gué.
          this.joueur.anneauFranchi = false;
          for (const k of this.savoir.apprendre(['K-os11'], t, 'os11')) {
            this.ui.annoncer(this.savoir.texte(k), 'savoir');
            this.audio.carillon();
          }
        }
        // Porte franchie à pied : le mode intérieur s'installe seul.
        this.passager.guetter(this.joueur, this.vaisseau);
      }
      if (this.joueur.mort) {
        const causes: Record<string, string> = {
          chute: 'Chute mortelle.',
          asphyxie: 'Plus d’oxygène.',
          givre: 'Pris par le givre.',
          cristal: 'Pris dans le cristal.',
          pierre: 'Heurté par une pierre.',
          pression: 'Écrasé sous la brume.',
          feu: 'Pris dans les fibres en feu.',
          soleil: 'Brûlé par la Veilleuse.',
          lest: 'Pris sous un pan de l’anneau.',
        };
        this.finDeBoucle(causes[this.joueur.mort] ?? 'Mort.');
      }
    }
    this.portes.garder(this.joueur, t);
    const tenu = this.entrees.enfoncee('interagir') ? this.commandeEnMain() : null;
    for (const m of this.monuments.sur(this.joueur.etat.corps))
      m.avancer(h, tenu?.m === m ? tenu.c.nom : null);
    for (const n of this.nacelles) {
      const r = n.pas(h);
      if (!r) continue;
      // Porté par la nacelle : elle décide de la position, le passager garde son regard.
      this.joueur.etat.p = r.p;
      this.joueur.etat.v = v3();
      this.joueur.auSol = true;
    }
    // Mort par l'étoile ou engloutissement de Cendre (15:00).
    const corpsActif = (this.mode === 'vaisseau' ? this.vaisseau.etat : this.joueur.etat).corps;
    if (!this.monde.rails.visible(corpsActif, t))
      this.finDeBoucle('Cendre a été engloutie par la Veilleuse.');
    const pos = this.positionMonde();
    if (
      length(sub(pos, this.monde.rails.position('veilleuse', t))) <
      this.monde.rails.rayon('veilleuse', t) + 30
    )
      this.finDeBoucle('Brûlé par la Veilleuse.');
    const fini = this.horloge.avancer(h);
    // À l'école, le ciel recommence sa journée ; personne ne meurt de l'étoile.
    if (this.ecole) {
      if (this.horloge.t > ECOLE.fin_s) this.horloge.t = ECOLE.debut_s;
    } else if (fini) this.finDeBoucle('supernova');
    this.decouvertes();
    this.evenements();
  }

  /** Position monde (double précision) de l'acteur courant. */
  positionMonde(): Vec3 {
    const t = this.horloge.t;
    const m = this.mode === 'vaisseau' ? this.vaisseau.etat : this.joueur.etat;
    return versMonde(this.monde, m.corps, this.mode === 'vaisseau' ? m.p : this.joueur.oeil(), t);
  }

  private decouvertes(): void {
    const t = this.horloge.t;
    let lieu: LieuPose | null = null;
    if (this.mode === 'combinaison')
      lieu = lieuAPortee(this.lieux, this.joueur.etat.corps, this.joueur.etat.p);
    else if (this.vaisseau.etat.corps === 'veilleuse') {
      const regard = qRot(this.vaisseau.etat.q, v3(0, 0, 1));
      lieu = lieuObserve(
        this.lieux,
        this.vaisseau.etat.p,
        regard,
        this.monde.rails.rayon('veilleuse', t),
      );
    } else if (this.vaisseau.vol === 'POSE')
      lieu = lieuAPortee(this.lieux, this.vaisseau.etat.corps, this.vaisseau.etat.p);
    if (!lieu || lieu.id === this.lieuCourant) {
      if (!lieu) this.lieuCourant = null;
      return;
    }
    this.lieuCourant = lieu.id;
    // On arrive : le lieu dit son nom ; son secret se lit sur l'objet qui le porte (F).
    if (this.supports.some((s) => s.lieu === lieu.id)) this.ui.annoncer(lieu.nom, 'lieu');
    else this.decouvrir(lieu);
  }

  /** Lit le secret d'un lieu : sur son support (F), ou à vue pour ceux de la Veilleuse. */
  private decouvrir(lieu: LieuPose): void {
    const t = this.horloge.t;
    const deja = this.savoir.aVisite(lieu.id);
    const v = this.savoir.visiter(lieu.id, t, !this.habitants?.pret);
    this.ui.annoncer(`${lieu.nom}`, deja ? 'lieu' : 'lieu neuf');
    const recit = this.lectureDe(lieu.id);
    if (v.manque.length > 0 && !recit)
      this.ui.annoncer(`« ${lieu.indice} » Il manque quelque chose pour comprendre.`, 'savoir');
    const pnj = this.univers.personnages.find((p) => p.lieu === lieu.id);
    const nouveaux = v.appris.filter((x) => !x.startsWith('K-'));
    if (pnj && !this.habitants?.pret && v.manque.length === 0) {
      const textes = pnj.donne.map((d) => this.savoir.texte(d));
      const dit = this.audio.parler(pnj.id, pnj.id, textes);
      const duree = Math.max(9, dit + VOIX.marge_s);
      this.ui.sousTitrer(`${pnj.nom} : ${textes.join(' ')}`, duree * 1000);
    }
    for (const id of nouveaux) this.ui.annoncer(this.savoir.texte(id), 'savoir');
    if (nouveaux.length) this.audio.carillon();
    if (!deja) this.vueSupports.actualiser(lieu.corps);
    const choix = lieu.corps === 'graine' && this.savoir.connait('V-CHOIX');
    if (!recit) {
      if (choix) this.proposerFin();
      return;
    }
    // Un lieu observé en vol n'arrache pas les mains des commandes : la page attend dans le carnet.
    const enMain = this.supports.some((s) => s.lieu === lieu.id);
    this.journal.ouvrir(recit, enMain, choix ? () => this.proposerFin() : null);
    if (enMain) this.direRecit(recit);
    if (enMain && recit.fragment) this.souvenances.lire(lieu.id, this.joueur, t);
  }

  /** Le récit d'un lieu pour cette boucle ; sans son fragment s'il manque un savoir. */
  private lectureDe(id: string): Lecture | null {
    const r = this.recits.lieu(id, this.savoir.boucles);
    const l = r && this.univers.lieux.find((x) => x.id === id);
    if (!r || !l) return null;
    const connait = (q: string): boolean => this.savoir.connait(q);
    // Un nœud tissé à l'envers se montre toujours : sans F-REFLUX-SENS, il reste illisible.
    const muet = r.voix === 'tisserand' && estNoeudInverse(l.corps) && !peutLireARebours(connait);
    const complet = muet || l.requis.every((q) => connait(q) || q === `K-${id}`);
    const { corps, nom, indice } = l;
    return { ...r, lieu: id, corps, nom, indice, fragment: complet ? r.fragment : '' };
  }

  /** À voix haute : le journal lit, sauf les fils (babil des Tisserands) et les notes de Vime. */
  private direRecit(r: Lecture): void {
    if (r.fragment && (r.voix === 'tisserand' || r.voix === 'vime'))
      this.audio.parler(r.voix, r.voix, [r.fragment]);
    else this.audio.dire(r.fragment ? [r.description, r.fragment] : [r.description]);
  }

  private evenements(): void {
    const t = this.horloge.t;
    const rdv = this.monde.ev.rendezVous();
    for (const r of rdv)
      if (r.t > this.dernierRdv && r.t <= t && r.corps !== 'veilleuse')
        this.ui.annoncer(`${this.horloge.heure()} — ${r.texte}`, 'rdv');
    this.dernierRdv = t;
    if (!this.avertiCetteBoucle && this.horloge.enAvertissement()) {
      this.avertiCetteBoucle = true;
      this.ui.annoncer('La Veilleuse se boursoufle. Deux minutes.', 'grande');
    }
  }

  /** Les trois fins (deux visibles, une secrète) : une page du carnet attend la réponse. */
  private proposerFin(): void {
    const fins = this.savoir.finsDisponibles();
    if (!fins.length || this.journal.enChoix) return;
    this.enPause = true;
    this.journal.proposer(
      'La Graine s’ouvre au témoin.',
      this.savoir.texte('V-CHOIX'),
      [...fins, { id: '', nom: 'Pas encore' }],
      (id) => {
        const fin = fins.find((f) => f.id === id);
        if (!fin) {
          this.enPause = false;
          return;
        }
        this.savoir.conclure(fin.id);
        this.jouerFin(fin, 0);
      },
    );
  }

  /** Une fin se lit temps par temps dans le carnet, puis la boucle peut reprendre. */
  private jouerFin(fin: Universe['fins'][number], k: number): void {
    const scene = this.recits.fin(fin.id);
    const temps = scene?.temps[k];
    if (scene && temps) {
      this.audio.dire([temps.texte]);
      this.journal.proposer(scene.titre, temps.texte, [{ id: '', nom: 'Tourner la page' }], () =>
        this.jouerFin(fin, k + 1),
      );
      return;
    }
    this.audio.dire([fin.resume]);
    this.journal.proposer(
      fin.nom,
      `${fin.resume} — Fins vues : ${this.savoir.fins().length} sur ${this.univers.fins.length}.`,
      [{ id: '', nom: 'Revivre la boucle' }],
      () => {
        this.enPause = false;
        this.horloge.reinitialiser();
        this.reveil(false);
      },
    );
  }

  // ------------------------------------------------------------------ Rendu

  private rendre(): void {
    const t = this.horloge.t;
    const m = this.monde;
    const v = this.vaisseau;
    let oeil: Vec3;
    let q: Quat;
    const dt = this.enPause ? 0 : Math.min(0.1, this.engine.getDeltaTime() / 1000);
    const qVaisseau = orientationMonde(m, v.etat, t);
    const pVaisseau = versMonde(m, v.etat.corps, v.etat.p, t);
    const vaisseau = { p: pVaisseau, q: qVaisseau };
    if (this.mode === 'vaisseau') {
      if (v.vol === 'POSE') {
        // Posé : regard libre, dans le cockpit ou autour de la Nasse.
        this.regardLibre.lacet += this.entrees.axes.regardX;
        this.regardLibre.site = Math.max(
          -1.2,
          Math.min(1.2, this.regardLibre.site + this.entrees.axes.regardY),
        );
      } else this.regardLibre = { lacet: 0, site: 0 };
      const f = m.formes.get(v.etat.corps);
      const pose = this.camVaisseau.pas(dt, {
        vaisseau,
        poussee: v.vol === 'POSE' ? v3() : qRot(qConj(v.etat.q), v.derniereAcc),
        externe: this.vueVol === 'externe',
        vue: this.vueVol,
        regard: this.regardLibre,
        haut: qRot(
          m.rails.rotation(v.etat.corps, t),
          hautLocal(graviteLocale(m, v.etat, t), v.etat.p),
        ),
        distanceSol: (p) => f?.sdf(versLocal(m, v.etat.corps, p, t), t) ?? Infinity,
      });
      oeil = pose.p;
      q = pose.q;
    } else {
      const j = this.joueur;
      const rot = m.rails.rotation(j.etat.corps, t);
      const a = this.vivre(dt);
      const vue = qMul(qMul(rot, qRegard(j.regard(), j.haut)), a.vue);
      const pose = this.camVaisseau.raccorder(
        dt,
        {
          p: add(versMonde(m, j.etat.corps, j.oeil(), t), qRot(vue, a.oeil)),
          q: vue,
        },
        vaisseau,
      );
      oeil = pose.p;
      q = pose.q;
    }
    this.derniereVue = CameraVaisseau.relative({ p: oeil, q }, vaisseau);
    this.camera.position.set(0, 0, 0);
    this.camera.rotationQuaternion!.set(q.x, q.y, q.z, q.w);
    const pxParRad = this.engine.getRenderHeight() / this.camera.fov;
    this.vue.mettreAJour(t, oeil, this.camera, pxParRad, vaisseau);
    this.vueReperes.mettreAJour(this.epingles.toutes(), this.nacelles);
    this.vueSupports.mettreAJour(
      this.mode === 'vaisseau' ? v.etat.corps : this.joueur.etat.corps,
      t,
    );
    const jv = this.joueur;
    if (this.habitants) suivreReactions(this.habitants, t, this.mode === 'combinaison' && !this.passager.aBord ? jv : null, v, { lampe: this.lampe, cornet: this.seuil.cornet.hz !== null, silence: performance.now() > this.finReplique_ms }, (h, x) => void this.prononcer(h, x)); // prettier-ignore
    this.habitants?.mettreAJour(
      this.enPause ? 0 : Math.min(0.1, this.engine.getDeltaTime() / 1000),
      t,
      this.mode === 'combinaison' ? { corps: jv.etat.corps, p: jv.etat.p, oeil: jv.oeil() } : null,
      this.mode === 'vaisseau'
        ? { corps: v.etat.corps, p: v.etat.p }
        : { corps: jv.etat.corps, p: jv.oeil() },
    );
    if (!this.enPause && !this.journal.visible) ecouterScenes(this, t);
    // Les manches montrent ce que reçoit le vaisseau, souris comprise.
    const cmd = this.pilote.actif
      ? this.commandes
      : this.mode === 'vaisseau'
        ? this.commandesVaisseau()
        : commandesNeutres();
    this.vue.nasse.mettreAJour(dt, {
      poussee: v.intensitePoussee,
      ouverte: v.vol === 'POSE',
      manches: {
        tangage: cmd.rotation.x,
        lacet: cmd.rotation.y,
        roulis: -cmd.rotation.z,
        avant: cmd.poussee.z,
        lateral: cmd.poussee.x,
        vertical: cmd.poussee.y,
      },
      aiguilles: [
        Math.sqrt(v.vitesse() / 400),
        Math.log10(1 + Math.max(0, v.altitude(t))) / 5,
        length(graviteLocale(m, v.etat, t)) / 20,
        v.carburant / VAISSEAU.carburant_s,
        1 - v.degats,
        t / this.horloge.duree,
      ],
      distance: length(sub(pVaisseau, oeil)),
      interieur: this.cabine.interieur,
    });
    const declics = this.cabine.mettreAJour(dt, {
      auxCommandes: this.mode === 'vaisseau',
      bascule: Math.max(this.camVaisseau.bascule, this.camVaisseau.enVerriere),
      aBord: this.passager.aBord,
      enVol: v.vol !== 'POSE',
      altitude: v.altitude(t),
      corps: this.vue.corps.get(v.etat.corps)?.racine ?? null,
      t,
      position: pVaisseau,
      avant: qRot(qVaisseau, v3(0, 0, 1)),
      cible: this.cible,
      queteur: this.options.pilotage ? this.lireQueteur(t, pVaisseau, qVaisseau) : null,
      mainsLibres: this.pilote.actif,
    });
    if (this.mode === 'vaisseau' || this.passager.aBord) {
      if (declics.cran) this.diegese.sons.cran();
      if (declics.griffe) this.diegese.sons.griffe(declics.griffe === 'fermee');
    }
    this.audio.interieur(this.cabine.interieur);
    // Atmosphère : voilée quand on est dedans (on la voit au-dessus de soi).
    const corpsCourant = this.mode === 'vaisseau' ? v.etat.corps : this.joueur.etat.corps;
    const alt = altitude(m, this.mode === 'vaisseau' ? v.etat : this.joueur.etat, t);
    const rayonCourant = m.rails.def(corpsCourant).rayon;
    this.vue.atmosphereVue(
      corpsCourant,
      alt < (ATMOSPHERES[corpsCourant]?.epaisseurR ?? 0) * rayonCourant,
    );
    // Corps proche : éclairé par la directionnelle à ombres (EVO-06 S1) tant qu'on en est près.
    const proche = alt < RENDU_PROCHE_RAYONS * rayonCourant ? corpsCourant : null;
    // Sur la Dérive, la Veilleuse est trop loin : tout le jour vient du mur de lumière.
    const fixe = m.formes.get(corpsCourant)?.lumiereFixe;
    const dirLumiere = fixe
      ? qRot(m.rails.rotation(corpsCourant, t), fixe.dir)
      : normalize(sub(m.rails.position(corpsCourant, t), m.rails.position('veilleuse', t)));
    this.lumiereProche.mettreAJour(
      proche ? (this.vue.corps.get(proche)?.racine ?? null) : null,
      dirLumiere,
      [this.vue.vaisseau, this.diegese.mains],
    );
    this.post.etalonner(proche);
    const vueProche = proche ? (this.vue.corps.get(proche) ?? null) : null;
    this.decor.mettreAJour(vueProche, t);
    const pieds = this.mode === 'combinaison' && this.joueur.etat.corps === proche;
    const j = this.joueur;
    const brume = m.formes.get(j.etat.corps)?.respirant?.respiration.profondeur(j.etat.p, t) ?? 0;
    const dehors = pieds && !j.abri && brume <= 0 && this.sousTerre() < 0.5;
    this.faune.mettreAJour(vueProche, dt, t, pieds ? j.etat.p : null, pieds ? { cap: j.cap, dehors } : null); // prettier-ignore
    this.mecanismes.mettreAJour(vueProche, t);
    this.monuments.mettreAJour(vueProche, t);
    this.souvenances.mettreAJour(dt, t, oeil, this.mode === 'combinaison' ? this.joueur : null, this.journal.enLecture); // prettier-ignore
    this.vegetation.mettreAJour(
      proche ? (this.vue.corps.get(proche) ?? null) : null,
      t,
      performance.now() / 1000,
    );
    // Ciel (EVO-06 S1) : dôme de diffusion dans l'atmosphère, couleur de la Veilleuse qui rougit.
    const pCorps = m.rails.position(corpsCourant, t);
    const pEtoile = m.rails.position('veilleuse', t);
    const versEtoile = sub(pEtoile, oeil);
    const dEtoile = length(versEtoile);
    const atm = ATMOSPHERES[corpsCourant];
    const epaisseur = (atm?.epaisseurR ?? 0) * rayonCourant;
    const couleur = couleurVeilleuse(t / this.horloge.duree);
    this.vue.lumiere.diffuse = couleur;
    this.lumiereProche.soleil.diffuse = couleur.scale(
      1 - this.ennuager(corpsCourant, oeil, t, couleur),
    );
    // Ourlet : à l'ombre de l'anneau, le soleil baisse pour tout ce qui entoure l'œil.
    const etoffe = proche && m.formes.get(proche)?.etoffe;
    if (etoffe) {
      etoffe.clarteOeil = etoffe.clarte(sub(oeil, pCorps), t);
      this.lumiereProche.soleil.diffuse = couleur.scale(etoffe.clarteOeil);
    }
    const omb = proche && m.formes.get(proche)?.ombrelle;
    if (omb) {
      const oeilLoc = qRot(qConj(m.rails.rotation(proche, t)), sub(oeil, pCorps));
      this.lumiereProche.soleil.diffuse = couleur.scale(0.14 + 0.86 * omb.clarte(oeilLoc, t));
    }
    if (fixe) this.lumiereProche.soleil.diffuse.set(...fixe.couleur);
    const etatCiel: EtatCiel = {
      haut: normalize(sub(oeil, pCorps)),
      soleil: scale(versEtoile, 1 / dEtoile),
      demiAngle: Math.atan(m.rails.rayon('veilleuse', t) / dEtoile),
      couleurAtm: atm?.couleur ?? null,
      densite: atm ? Math.min(1, Math.max(0, 1 - alt / epaisseur)) : 0,
      couleurSoleil: couleur,
      grotte: this.sousTerre(),
    };
    const jour = this.ciel.mettreAJour(etatCiel);
    if (fixe) eclaircir(this.vue.ambiant, scale(dirLumiere, -1));
    this.brume.mettreAJour(corpsCourant, rayonCourant, etatCiel, qRot(q, v3(0, 0, 1)), jour);
    const souffles = m.formes.get(corpsCourant)?.respirant;
    if (souffles) noyer(this.scene, souffles.respiration.profondeur(qRot(qConj(m.rails.rotation(corpsCourant, t)), sub(oeil, pCorps)), t), jour); // prettier-ignore
    if (corpsCourant === 'diapason') airCavite(this.scene, m.formes.get('diapason')!.croute!, sub(oeil, pCorps)); // prettier-ignore
    this.habitants?.eclairer(jour);
    this.interfaceFrame(oeil, q);
  }

  /** Nuages d'Osier, vus du sol comme de l'espace ; renvoie l'ombre du nuage qui passe sur l'œil. */
  private ennuager(corps: string, oeil: Vec3, t: number, couleurSoleil: Color3): number {
    const { rails } = this.monde;
    const p = rails.position('osier', t);
    const versLocal = qConj(rails.rotation('osier', t));
    const o = qRot(versLocal, sub(oeil, p));
    const soleil = qRot(versLocal, normalize(sub(rails.position('veilleuse', t), p)));
    // Ils s'effacent avec la distance : 1 jusqu'à 12 rayons, 0 à 30.
    const loin = length(o) / rails.def('osier').rayon;
    const densiteAir = Math.min(1, Math.max(0, (30 - loin) / 18));
    const { niveau } = this.preReglages;
    const couche = rails.def('osier').rayon + NUAGES_OSIER.altitude_m;
    this.nuages.mettreAJour({
      oeil: scale(o, 1 / couche),
      soleil,
      couleurSoleil,
      temps_s: t,
      densiteAir,
      niveau,
    });
    const dessous = length(o) < couche;
    return corps === 'osier' && dessous && nuagesActifs(niveau) ? ombreNuageAuSol(o, soleil, t) : 0;
  }

  /** Le corps du joueur suit ce que fait la physique (repères de l'œil et du corps). */
  private vivre(dt: number): Allure {
    const j = this.joueur;
    const c = this.commandesCorps;
    const v = this.passager.aBord ? sub(j.etat.v, this.vaisseau.etat.v) : j.etat.v;
    const regard = j.regard();
    const droite = j.droite();
    const dessus = cross(regard, droite);
    const oeil = j.oeil();
    const pousse = j.jetpack > 0 ? c.jetpack : v3();
    return this.corps.pas(dt, {
      v: v3(dot(v, droite), dot(v, j.haut), dot(v, j.cap)),
      auSol: j.auSol,
      gravite: length(j.gravite),
      jet: pousse,
      tenu: this.entrees.enfoncee('interagir'),
      balancement: this.options.balancement,
      versOeil: (p) => {
        const d = sub(p, oeil);
        return v3(dot(d, droite), dot(d, dessus), dot(d, regard));
      },
    });
  }

  /** Ce que montre le Quêteur : utile aussi quand on pilote soi-même (les deux perles). */
  private lireQueteur(t: number, p: Vec3, q: Quat): EtatQueteur {
    const { cible, prise } = this.verrou.lecture;
    const l = this.pilote.lecture;
    const base = { prise, etat: l.etat, urgence: l.urgence };
    if (!cible) return { ...base, dir: null, rapprochement_ms: 0, permise_ms: 0 };
    const { rails } = this.monde;
    const r = relatif(
      sub(rails.position(cible, t), p),
      sub(rails.vitesse(cible, t), vitesseMonde(this.monde, this.vaisseau.etat, t)),
    );
    return {
      ...base,
      dir: qRot(qConj(q), r.r),
      rapprochement_ms: r.rapprochement,
      permise_ms: vitessePermise(this.monde, cible, r.d, t),
    };
  }

  /** 0 dehors, 1 à 1,5 m ou plus à l'intérieur du vide d'une grotte. */
  private sousTerre(): number {
    if (this.mode !== 'combinaison') return 0;
    const j = this.joueur;
    const oeil = add(j.etat.p, scale(j.haut, 1));
    if (this.monde.formes.get(j.etat.corps)?.outil?.clos(oeil)) return 1;
    const s = this.monde.formes.get(j.etat.corps)?.creusements?.percee(oeil) ?? 1;
    return Math.max(0, Math.min(1, -s / 1.5));
  }

  private interfaceFrame(oeil: Vec3, q: Quat): void {
    const t = this.horloge.t;
    const m = this.monde;
    const v = this.vaisseau;
    const now = performance.now();
    const mobile = this.mode === 'vaisseau' ? v.etat : this.joueur.etat;
    const g = graviteLocale(m, mobile, t);
    // Cible : le corps le plus proche du centre de la vue (cône de 10°), sinon le dominant.
    const avant = qRot(q, v3(0, 0, 1));
    let meilleur: string | null = null;
    let cosMax = Math.cos(10 / DEG);
    for (const id of m.rails.ids) {
      if (!m.rails.visible(id, t)) continue;
      const d = sub(m.rails.position(id, t), oeil);
      const c = dot(normalize(d), avant);
      if (c > cosMax && length(d) > m.rails.def(id).rayon * 1.2) {
        cosMax = c;
        meilleur = id;
      }
    }
    if (meilleur) this.cible = meilleur;
    if (this.options.pilotage) {
      // Le Quêteur suit le regard tant que sa griffe est ouverte.
      const mot = this.verrou.mettreAJour(oeil, avant, t, now / 1000);
      if (mot) this.ui.annoncer(mot);
      this.cible = this.verrou.lecture.cible;
    }
    document.body.classList.toggle(
      'ns-au-siege',
      this.mode === 'vaisseau' && this.options.pilotage,
    );
    const { prise, cachee_par } = this.verrou.lecture;
    const obstacle = this.pilote.lecture.obstacle;
    const cible = this.cible ?? mobile.corps;
    const vMonde = vitesseMonde(m, mobile, t);
    const vCible = m.rails.vitesse(cible, t);
    const vRel = sub(vMonde, vCible);
    const dCible = sub(m.rails.position(cible, t), oeil);
    const distCible = Math.max(0, length(dCible) - m.rails.def(cible).rayon);
    const vApproche = dot(vRel, normalize(dCible));
    const alt = this.mode === 'vaisseau' ? v.altitude(t) : altitude(m, this.joueur.etat, t);
    const approche =
      this.mode === 'vaisseau' &&
      v.vol !== 'POSE' &&
      alt < 400 &&
      length(v.etat.v) > Math.max(12, alt * 0.12);

    // Trajectoire prédite (2 min), rafraîchie 4 fois par seconde.
    if (now - this.derniereTraj > 250) {
      this.derniereTraj = now;
      this.trajectoire = this.predire(mobile, t);
    }

    const corpsNom = m.rails.def(mobile.corps).nom;
    const atm = ATMOSPHERES[mobile.corps];
    const dansAtm = !!atm && alt < atm.epaisseurR * m.rails.def(mobile.corps).rayon;
    // Boussole du bracelet : azimut dans le plan local (nord = +Y du corps projeté).
    const j = this.joueur;
    const nord = normalize(sub(v3(0, 1, 0), scale(j.haut, dot(v3(0, 1, 0), j.haut))));
    const est = cross(j.haut, nord);
    const azimut = (d: Vec3): number => (Math.atan2(dot(d, est), dot(d, nord)) * DEG + 360) % 360;
    const cap = azimut(j.cap);
    const reperes: Repere[] = [];
    if (this.mode === 'combinaison') {
      const reperer = (nom: string, d: Vec3, genre: Repere['genre'], couleur?: string): void => {
        const h = dot(d, j.haut);
        const niveau = h > 2 ? 1 : h < -2 ? -1 : 0;
        reperes.push({ nom, azimut_deg: azimut(d), niveau, distance: length(d), genre, couleur });
      };
      for (const l of this.lieux) {
        if (l.corps !== j.etat.corps || l.observe) continue;
        const dl = sub(l.p, j.etat.p);
        if (length(dl) > DIEGESE.porteeReperes_m) continue;
        // Un lieu jamais visité ne se signale pas : on le trouve à l'œil, à l'oreille, à la carte.
        if (this.savoir.aVisite(l.id)) reperer(l.nom, dl, 'visite');
      }
      for (const e of this.epingles.toutes())
        if (e.corps === j.etat.corps)
          reperer(`Épingle ${e.teinte}`, sub(e.p, j.etat.p), 'epingle', COULEURS_EPINGLE[e.teinte]);
      reperes.sort((a, b) => a.distance - b.distance);
      const pv = versLocal(m, j.etat.corps, versMonde(m, v.etat.corps, v.etat.p, t), t);
      reperer('La Nasse', sub(pv, j.etat.p), 'vaisseau');
      reperes.unshift(reperes.pop()!);
    }
    const pj = normalize(j.etat.p);
    const lieuxGlobe = this.lieux
      .filter((l) => l.corps === j.etat.corps && !l.observe && this.savoir.aVisite(l.id))
      .map((l) => {
        const d = normalize(l.p);
        return {
          lat: Math.asin(d.y) * DEG,
          lon: Math.atan2(d.z, d.x) * DEG,
        };
      });
    const qv = orientationMonde(m, v.etat, t);
    const versBord = (d: Vec3): Vec3 => qRot(qConj(qv), d);
    const aBordAPied = this.mode === 'combinaison' && this.placeABord() !== null;
    const h = this.mode === 'combinaison' && !aBordAPied ? this.interlocuteur() : null;
    const noeud = h ? this.habitants?.noeud(h) : null;
    this.ui.mettreAJour();
    const dtVue = Math.min(0.1, this.engine.getDeltaTime() / 1000);
    this.diegese.mettreAJour(dtVue, {
      climat: this.ressentir(this.enPause ? 0 : dtVue, t),
      allure: this.corps.allure,
      pilote: this.mode === 'vaisseau',
      aBord: aBordAPied,
      pose: v.vol === 'POSE',
      dehors: this.vueVol !== 'cabine',
      bracelet: {
        cap_deg: cap,
        reperes,
        o2_s: j.o2,
        jetpack_s: j.jetpack,
        gravite: length(g),
        air: dansAtm
          ? atm!.respirable
            ? 'Air respirable'
            : `Atmosphère${atm!.givrante ? ' givrante' : ' étouffante'}`
          : 'Vide',
        corps: corpsNom,
        t,
        avertissement: this.horloge.enAvertissement(),
        globe:
          this.mode === 'combinaison'
            ? { lat: Math.asin(pj.y) * DEG, lon: Math.atan2(pj.z, pj.x) * DEG, lieux: lieuxGlobe }
            : null,
      },
      boucle: this.savoir.boucles,
      vol: {
        vitesse: length(vRel) > 0.5 ? versBord(vRel) : null,
        cible: {
          nom: m.rails.def(cible).nom,
          dir: versBord(dCible),
          distance: distCible,
          eta_s: vApproche > 0.5 ? distCible / vApproche : null,
          prise,
          cachee_par: cachee_par ? m.rails.def(cachee_par).nom : null,
        },
        obstacle: obstacle ? versBord(sub(m.rails.position(obstacle, t), oeil)) : null,
        approche,
        essence: v.carburant < VAISSEAU.carburant_s * DIEGESE.essenceBasse,
      },
      signaux: this.cornet ? this.ecouter(oeil, q) : null,
      joue: this.seuil.joue,
      joueur: this.positionMonde(),
      trajectoire: this.trajectoire,
      connu: (id) =>
        this.savoir.connait(id) ||
        this.lieux.some((l) => l.corps === id.slice(2) && this.savoir.aVisite(l.id)),
      lecon: this.texteLecon(),
      invite: this.mode === 'combinaison' && !aBordAPied ? this.inviteProche(h, noeud) : null,
    });
    if (this.mode === 'vaisseau' || aBordAPied) {
      const loc = this.trajectoire.map((p) =>
        qRot(qConj(qv), sub(p, versMonde(m, v.etat.corps, v.etat.p, t))),
      );
      this.cockpit.mettreAJour({
        vitesse: v.vitesse(),
        altitude: alt,
        carburant: v.carburant / VAISSEAU.carburant_s,
        degats: v.degats,
        etat: v.vol,
        assistance: v.assistance,
        corps: corpsNom,
        cible: m.rails.def(cible).nom,
        distanceCible: distCible,
        t,
        duree: this.horloge.duree,
        gravite: length(g),
        trajectoire: loc.map((p) => ({ x: p.x, z: p.z })),
        alerte: approche,
        message: this.diegese.messageArdoise,
        echelle: this.ui.echelleTexte,
      });
    }
    // Audio : chant de Diapason si l'on est près de Diapason / Harmonique.
    const dDiap = length(sub(m.rails.position('diapason', t), oeil));
    // Huit secondes avant le Chant, la note de la figure à venir monte doucement.
    const etat = m.formes.get('diapason')?.croute?.chant.etat(t);
    const voix = etat ? (etat.actif ? 1 : 0.35 * etat.frisson) : 0;
    const chant = voix * Math.max(0, 1 - dDiap / 8000);
    // Le cornet joué emprunte la voix du Chant, à la hauteur soufflée (Do 4 = 1).
    const { hz } = this.seuil.cornet;
    this.audio.mettreAJour(
      t / this.horloge.duree,
      this.mode === 'vaisseau'
        ? v.intensitePoussee
        : length(this.entrees.axes.vertical ? v3(0, 1, 0) : v3()) * 0.3,
      hz ? 1 : chant,
      dansAtm ? 0.5 : 0,
      hz ? hz / 261.63 : etat ? (etat.actif ? etat.figure : etat.suivante).note : 1,
    );
    // La combe de Claie est centrée sur le Hamac.
    const place = this.lieux.find((l) => l.id === this.univers.boucle.reveil.lieu)!;
    const alerte = this.horloge.avertissement;
    const forme = m.formes.get(mobile.corps);
    const phase = forme?.givre?.moment(normalize(mobile.p), t).phase;
    const respiration = forme?.respirant?.respiration;
    const sousBrume = (respiration?.profondeur(mobile.p, t) ?? 0) > 0;
    const harpes = this.lieux.find((l) => l.id === 'li7');
    this.audio.jouerMusique(
      {
        corps: mobile.corps,
        altitudeR: alt / m.rails.def(mobile.corps).rayon,
        village_m: mobile.corps === place.corps ? length(sub(mobile.p, place.p)) : Infinity,
        fin: this.ecole ? -1 : (t - alerte) / (this.horloge.duree - alerte),
        sousTerre: sousBrume ? 1 : this.sousTerre(),
        jour: phase ? { nuit: 0, bande: 0.5, jour: 1 }[phase] : 0.5,
        souffle: respiration?.souffle(t) ?? 0,
        harpes_m:
          harpes && harpes.corps === mobile.corps ? length(sub(mobile.p, harpes.p)) : Infinity,
        reste_s: this.ecole ? Infinity : this.horloge.restant(),
        finie: this.finEnCours,
      },
      chant,
    );
    this.sonMondes.mettreAJour(this.audio.graphe, alt < 400 ? this.melangeMonde(mobile, t) : null);
    if (this.faune.cris.length) {
      // L'oreille est à l'œil : sa droite, dans le repère de l'astre, donne le côté.
      const inverse = qConj(m.rails.rotation(mobile.corps, t));
      const p = qRot(inverse, sub(oeil, m.rails.position(mobile.corps, t)));
      const droite = qRot(inverse, qRot(q, v3(1, 0, 0)));
      // Sous la brume de Soufflet comme sous terre, les voix s'étouffent.
      this.sonFaune.jouer(
        this.audio.graphe,
        this.faune.cris,
        { p, droite },
        sousBrume ? 0.6 : this.sousTerre(),
      );
    }
  }

  /** Ce que l'on entend du monde où l'on est. */
  private melangeMonde(e: { corps: string; p: Vec3 }, t: number): Melange | null {
    const f = this.monde.formes.get(e.corps);
    const pres = (pts: readonly Vec3[]): number =>
      Math.min(Infinity, ...pts.map((p) => length(sub(p, e.p))));
    if (f?.givre) {
      const harpes = this.lieux.filter((l) => l.id === 'li7').map((l) => l.p);
      return melangeLisiere(f.givre.moment(normalize(e.p), t), this.sousTerre(), pres(harpes));
    }
    if (f?.jets)
      return melangeJets(
        f.jets.depuis(t),
        f.jets.periode,
        f.jets.duree,
        ESCARBILLE.annonce_s,
        pres(f.jets.sources),
      );
    return null;
  }

  /** Le froid gagne et s'en va lentement : une demi-minute pour givrer la visière. */
  private ressentir(dt: number, t: number): Climat {
    const j = this.joueur;
    const f = this.monde.formes.get(j.etat.corps);
    const dehors = this.mode === 'combinaison' && !j.abri && this.sousTerre() < 0.5;
    const phase = dehors ? f?.givre?.moment(normalize(j.etat.p), t).phase : undefined;
    const vers = (x: number, but: number): number =>
      x + Math.max(-dt / 8, Math.min(dt / 30, but - x));
    this.climat = {
      froid: Math.max(j.givre, vers(this.climat.froid, phase === 'nuit' ? 1 : 0)),
      chaud: vers(this.climat.chaud, phase === 'jour' ? 1 : 0),
      pression: j.pression,
      soleil: Math.max(
        j.brulure,
        this.mode === 'vaisseau' || this.passager.aBord ? this.vaisseau.chaleur : 0,
      ),
    };
    return this.climat;
  }

  /** Cornet d'écoute : personnages et lieux critiques non visités, à moins de 20 km. */
  private ecouter(oeil: Vec3, q: Quat): Signal[] {
    const t = this.horloge.t;
    const avant = qRot(q, v3(0, 0, 1));
    const droite = qRot(q, v3(1, 0, 0));
    const out: Signal[] = [];
    for (const l of this.lieux) {
      if (!(l.personnage || l.critique) || this.savoir.aVisite(l.id)) continue;
      const d = sub(versMonde(this.monde, l.corps, l.p, t), oeil);
      const L = length(d);
      if (L > 20000) continue;
      const n = normalize(d);
      out.push({
        nom: l.personnage ?? '?',
        relatif_deg: Math.atan2(dot(n, droite), dot(n, avant)) * DEG,
        force: (1 - L / 20000) * Math.max(0, dot(n, avant)),
      });
    }
    return out.sort((a, b) => b.force - a.force);
  }

  /** Trajectoire balistique sur 2 minutes (pas de 1 s), en coordonnées monde. */
  private predire(e: EtatMobile, t: number): Vec3[] {
    const m = this.monde;
    const sim: EtatMobile = { corps: e.corps, p: e.p, v: e.v, q: e.q };
    const out: Vec3[] = [versMonde(m, sim.corps, sim.p, t)];
    const f = m.formes.get(sim.corps);
    for (let k = 1; k <= 120; k++) {
      const tt = t + k;
      const g = graviteLocale(m, sim, tt);
      sim.v = add(sim.v, g);
      sim.p = add(sim.p, sim.v);
      if (f && f.sdf(sim.p, tt) < 0) break;
      out.push(versMonde(m, sim.corps, sim.p, tt));
    }
    return out;
  }

  /** Informations de débogage (F3). */
  infosDebug(): string[] {
    const t = this.horloge.t;
    const m = this.mode === 'vaisseau' ? this.vaisseau.etat : this.joueur.etat;
    return [
      `T+ ${this.horloge.heure()} · boucle ${this.savoir.boucles + 1} · ${GAME_SPEED_PRESETS[this.options.vitesseIdx]!.nom}${this.enPause ? ' · PAUSE' : ''}`,
      `${this.mode} · ${this.monde.rails.def(m.corps).nom} · alt ${altitude(this.monde, m, t).toFixed(1)} m · ${this.mode === 'vaisseau' ? this.vaisseau.vol : this.joueur.auSol ? 'au sol' : 'en l’air'}`,
      `tuiles ${this.vue.tuilesAffichees()} · savoir ${this.savoir.connus().length}`,
    ];
  }

  /** Accès de test : téléporte le vaisseau au-dessus d'un lieu (sondes visuelles). */
  allerA(corps: string, lat: number, lon: number, alt: number, aBord = true): void {
    this.fil.annuler();
    const d = dirLatLon(lat, lon);
    const sol = this.monde.formes.poser(corps, d, this.horloge.t);
    const n = normalize(sol);
    const t1 = normalize(cross(n, Math.abs(n.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0)));
    if (aBord) {
      this.vaisseau.etat = {
        corps,
        p: add(sol, scale(n, alt + VAISSEAU.rayonCoque)),
        v: v3(),
        q: qMul(qAxeAngle(t1, 0.35), qRegard(t1, n)),
      };
      this.vaisseau.vol = alt < 1 ? 'POSE' : 'APPROCHE';
      this.mode = 'vaisseau';
      this.passager.embarquer(this.joueur, this.vaisseau);
      this.camVaisseau.reinitialiser();
    } else {
      this.joueur = new Joueur(this.monde, corps, add(sol, scale(n, alt + 0.1)));
      this.joueur.cap = t1;
      this.passager.debarquer();
      this.camVaisseau.reinitialiser();
      this.equiper(this.joueur);
      this.mode = 'combinaison';
    }
  }

  /** Rejoue un itinéraire à l'écran (contrôle visuel, `__newship.suivreItineraire`) ; null : arrête. */
  suivreItineraire(it: Itineraire | null): Suiveur | null {
    this.suiveur = it ? new Suiveur(it) : null;
    if (!it || !this.suiveur) return null;
    const p = this.suiveur.depart;
    this.joueur = new Joueur(this.monde, it.corps, add(p, scale(normalize(p), 0.1)));
    this.equiper(this.joueur);
    this.mode = 'combinaison';
    return this.suiveur;
  }

  /** État de l'itinéraire rejoué (sondes visuelles). */
  suivi(): { etat: string; avancement: [number, number]; ecartMax: number } | null {
    const s = this.suiveur;
    return s && { etat: s.etat, avancement: s.avancement, ecartMax: s.ecartMax };
  }

  /** Matrice de vue inutilisée (caméra à l'origine) — exposée pour les étiquettes éventuelles. */
  static vueIdentite(): Matrix {
    return Matrix.Identity();
  }
}
