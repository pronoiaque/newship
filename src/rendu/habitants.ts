import type { Scene } from '@babylonjs/core/scene';
import type { Observer } from '@babylonjs/core/Misc/observable';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { MorphTargetManager } from '@babylonjs/core/Morph/morphTargetManager';
import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { GESTES, PNJ } from '../config/valeurs';
import type { PreReglages } from '../config/preReglages';
import type { Monde } from '../monde/monde';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';
import { qRegard } from '../physics/quat';
import { delaiPrise } from '../pnj/gestes/pose';
import type { Repere } from '../pnj/gestes/squelette';
import { type Acte, type Habitant, peupler, vitesseMarche } from '../pnj/habitants';
import { Journees, type Moment, orienter } from '../pnj/journee';
import { Fil, type Proposition, arbitrer, avecEcart, suspend } from '../pnj/priorite';
import { type Reactions, vivreEnsemble } from '../pnj/reactions';
import { Reseau, versPoint } from '../pnj/reseau';
import type { Routines } from '../pnj/routine';
import { SuiteScenes } from '../pnj/scenes';
import { Accueil } from '../pnj/foyers/accueil';
import { Portier } from '../pnj/foyers/portes';
import { chargerAsset } from './assets/chargeur';
import { type PisteClip, clePiste, memes, posesTenues } from './pistes';
import { VueFoyers } from './foyers';
import { PoseurDeGestes, VueObjets } from './gestes';
import { VuePerches } from './scenes';

interface Articulation {
  n: TransformNode;
  /** Axes du personnage (x droite, y haut) exprimés dans le repère du parent, en pose de repos. */
  x: Vector3;
  y: Vector3;
  /** Pose du clip avant retouche, rendue à l'os avant l'image suivante. */
  clip: Quaternion;
  retouche: boolean;
}

interface Avatar {
  h: Habitant;
  corps: string;
  pivot: TransformNode;
  lods: [AbstractMesh[], AbstractMesh[]];
  noeuds: Map<string, TransformNode>;
  clips: Map<string, AnimationGroup>;
  clip: string;
  /** Clip lancé avec fondu (habitant complet) ou sans (foule). */
  fondu: boolean;
  tete?: Articulation | undefined;
  buste?: Articulation | undefined;
  morph: MorphTargetManager | null;
  /** Position et orientation dans le repère du corps. */
  p: Vec3;
  haut: Vec3;
  avant: Vec3;
  /** Sa journée, suspendue par une conversation ou une réaction. */
  fil: Fil;
  /** Gestes sur l'ossature, moment vécu, et objet accroché à la main (repère de l'habitant). */
  gestes: PoseurDeGestes | null;
  moment: Moment | null;
  reaction: Proposition | null;
  objet: Repere | null;
  /** Regard vers le joueur, lissé : lacet et site (rad). */
  regard: [number, number];
  actif: boolean;
  d: number;
  acte: Acte;
  vitesse: number;
}

const valeurs = (v: unknown): number[] =>
  typeof v === 'number' ? [v] : ((v as Vector3 | null)?.asArray?.() ?? []);

const pistesDe = (g: AnimationGroup): PisteClip[] =>
  g.targetedAnimations.map(({ target, animation }) => ({
    noeud: (target as { name: string }).name,
    propriete: animation.targetProperty,
    cles: animation.getKeys().map((k) => valeurs(k.value)),
  }));

export interface JoueurVu {
  corps: string;
  /** Pieds et œil, repère du corps. */
  p: Vec3;
  oeil: Vec3;
}

/** Une source d'écarts datés à la journée (réactions) : ce qu'elle demande à cet habitant, ou null. */
export type SourceDePropositions = (
  h: Habitant,
  t: number,
  place: {
    corps: string;
    p: Vec3;
    avant?: Vec3;
    moment?: Moment | null;
    fil?: { retard: number };
  },
  joueur: JoueurVu | null,
) => Proposition | null;

const CLIP_DE: Record<Acte, string> = {
  attente: 'attente',
  regarder: 'attente',
  parole: 'parole',
  accroupi: 'accroupi',
  designer: 'designer',
  appeler: 'appeler',
  saluer: 'saluer',
};

/**
 * Les habitants à l'écran (EVO-06 S4) : 9 personnages nommés et ~40 villageois. La position vient
 * des routines (fonction pure de l'horloge) ; ici on ne fait que montrer. Les plus proches sont
 * animés à chaque image (regard, clignements, buste) dans la limite du préréglage ; les autres
 * passent au modèle léger et avancent par paliers, puis se figent au loin.
 */
export class VueHabitants {
  readonly avatars: Avatar[] = [];
  private readonly habitants: Habitant[];
  readonly journees: Journees;
  readonly routines: Routines;
  /** Réactions branchées sur le village (EVO-18d). */
  readonly reactions: SourceDePropositions[] = [];
  /** Ce que le village voit et entend ; le jeu le lui dit à chaque image (`vivre`). */
  readonly ecarts: Reactions;
  private readonly objets: VueObjets;
  /** Scènes à plusieurs, face au joueur (EVO-18c). */
  readonly scenes: SuiteScenes;
  private readonly perches: VuePerches;
  private readonly parId = new Map<string, Avatar>();
  /** La vie chez soi (EVO-18e) : portes, accueil, lanternes. */
  readonly accueil: Accueil;
  private readonly portier: Portier;
  private readonly foyers: VueFoyers;
  /** Temps passé aux gestes sur la dernière image (ms), pour le banc. */
  gestes_ms = 0;
  readonly reseau = new Reseau();
  private readonly materiau: StandardMaterial;
  private readonly observateur: Observer<Scene>;
  private readonly avantClips: Observer<Scene>;
  private enParole: Avatar | null = null;
  /** Clips d'origine, par nom. */
  private readonly sources = new Map<string, AnimationGroup>();
  /** Poses qu'aucun clip ne change (`pistes.ts`). */
  private tenues = new Map<string, readonly number[]>();
  private image = 0;
  private tPrec = 0;
  pret = false;
  /** Squelettes animés à chaque image (diagnostic, banc). */
  actifs = 0;

  constructor(
    private readonly scene: Scene,
    private readonly monde: Monde,
    private readonly racines: (corps: string) => TransformNode | null,
    lieux: readonly { id: string; corps: string; p: Vec3 }[],
    private readonly preReglages: PreReglages,
  ) {
    const village = monde.formes.village!;
    this.journees = new Journees(
      this.reseau,
      village,
      peupler((a, b) => this.reseau.trajet(a, b).longueur),
    );
    this.habitants = this.journees.habitants;
    this.routines = this.journees.routines;
    this.ecarts = vivreEnsemble(monde, this.journees, this.reseau);
    this.reactions.push(this.ecarts.source);
    const m = new StandardMaterial('habitants', scene);
    m.specularColor = new Color3(0.06, 0.055, 0.05);
    m.specularPower = 24;
    // Couleurs en RGBA dans les glb : sans ceci, Babylon les croit transparentes et ne trie plus en
    // profondeur (l'intérieur des vêtements passe devant les visages).
    m.transparencyMode = Material.MATERIAL_OPAQUE;
    // Le sens des faces est celui que le chargeur glTF a posé sur chaque maillage.
    m.sideOrientation = null;
    this.materiau = m;
    this.objets = new VueObjets(scene, this.journees, () => this.racines('osier'));
    this.perches = new VuePerches(scene, this.journees, () => this.racines('osier'));
    this.scenes = new SuiteScenes(this.journees.scenes);
    this.reactions.push((h, t) => this.scenes.reagir(h, this.heure(h.id, t)));
    const batis = monde.formes.get('osier')!.batis!;
    this.accueil = new Accueil(batis, this.journees);
    this.portier = new Portier(batis, this.journees.passages);
    this.foyers = new VueFoyers(scene, batis, () => this.racines('osier'));
    this.reactions.push(this.accueil.proposer);
    this.avantClips = scene.onBeforeAnimationsObservable.add(() => this.rendrePoses());
    this.observateur = scene.onAfterAnimationsObservable.add(() => this.animerActifs());
    void this.charger(lieux);
  }

  private async charger(lieux: readonly { id: string; corps: string; p: Vec3 }[]): Promise<void> {
    const habitants = this.habitants;
    try {
      const anims = await chargerAsset(this.scene, 'personnages/vannier/vannier_anims.glb');
      for (const g of anims.animationGroups) this.sources.set(g.name.replace(/^.*[|.]/, ''), g);
      this.tenues = posesTenues([...this.sources.values()].map(pistesDe));
    } catch (e) {
      console.warn('habitants : animations introuvables', e);
      return;
    }
    // Quatre modèles à la fois, les nommés d'abord : le village se peuple sans à-coup.
    const file = [...new Set(habitants.map((h) => h.modele))];
    const ouvrier = async (): Promise<void> => {
      for (let modele = file.shift(); modele; modele = file.shift()) {
        try {
          const c = await chargerAsset(this.scene, `personnages/habitants/${modele}.glb`);
          for (const mesh of c.meshes) this.preparer(mesh);
          for (const h of habitants.filter((x) => x.modele === modele)) {
            const lieu = h.fixe ? lieux.find((l) => l.id === h.fixe) : undefined;
            const racine = this.racines(lieu?.corps ?? 'osier');
            if (!racine) continue;
            const a = this.incarner(h, c, racine, lieu);
            this.avatars.push(a);
            this.parId.set(h.id, a);
          }
        } catch (e) {
          console.warn(`habitant ${modele} introuvable`, e);
        }
      }
    };
    await Promise.all([ouvrier(), ouvrier(), ouvrier(), ouvrier()]);
    this.pret = true;
  }

  /** COLOR_0 est linéaire ; le StandardMaterial attend du sRGB. */
  private preparer(mesh: AbstractMesh): void {
    const c = mesh.getVerticesData(VertexBuffer.ColorKind);
    if (!c) return;
    const pas = c.length / mesh.getTotalVertices();
    const out = new Float32Array(c.length);
    for (let i = 0; i < c.length; i++) out[i] = i % pas === 3 ? 1 : Math.max(0, c[i]!) ** (1 / 2.2);
    mesh.setVerticesData(VertexBuffer.ColorKind, out, false, pas);
  }

  private incarner(
    h: Habitant,
    c: AssetContainer,
    racine: TransformNode,
    lieu?: { corps: string; p: Vec3 },
  ): Avatar {
    const inst = c.instantiateModelsToScene((n) => n, false, { doNotInstantiate: true });
    const pivot = new TransformNode(`pnj-${h.id}`, this.scene);
    pivot.rotationQuaternion = Quaternion.Identity();
    const modele = inst.rootNodes[0] as TransformNode;
    modele.parent = pivot;
    pivot.scaling.setAll(h.echelle);
    const noeuds = new Map<string, TransformNode>();
    for (const n of modele.getDescendants(false)) noeuds.set(n.name, n as TransformNode);
    const lods: Avatar['lods'] = [[], []];
    let morph: MorphTargetManager | null = null;
    for (const m of modele.getChildMeshes(false)) {
      const lod1 = /LOD1/.test(m.name) || /LOD1/.test(m.parent?.name ?? '');
      lods[lod1 ? 1 : 0].push(m);
      m.name = `pnj-${h.id}-${lod1 ? 1 : 0}`;
      m.material = this.materiau;
      m.isPickable = false;
      m.setEnabled(false);
      if (!lod1) morph = m.morphTargetManager ?? null;
    }
    const a: Avatar = {
      h,
      corps: lieu?.corps ?? 'osier',
      pivot,
      lods,
      noeuds,
      clips: new Map(),
      clip: '',
      fondu: false,
      tete: this.articulation(noeuds.get('Head'), pivot),
      buste: this.articulation(noeuds.get('spine_02'), pivot),
      morph,
      p: lieu?.p ?? v3(),
      haut: v3(0, 1, 0),
      avant: v3(0, 0, 1),
      fil: new Fil(),
      gestes: PoseurDeGestes.pour(noeuds),
      moment: null,
      reaction: null,
      objet: null,
      regard: [0, 0],
      actif: false,
      d: Infinity,
      acte: 'attente',
      vitesse: 0,
    };
    pivot.parent = racine;
    if (lieu) {
      a.haut = normalize(lieu.p);
      const t = normalize(cross(a.haut, Math.abs(a.haut.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0)));
      // À côté du point du lieu, pas dessus.
      a.p = this.monde.formes.poser(a.corps, add(lieu.p, scale(t, 1.6)), 0);
      a.avant = scale(t, -1);
    }
    return a;
  }

  private articulation(
    n: TransformNode | undefined,
    pivot: TransformNode,
  ): Articulation | undefined {
    if (!n?.parent) return undefined;
    pivot.computeWorldMatrix(true);
    const parent = n.parent as TransformNode;
    const chaine: TransformNode[] = [];
    for (
      let q: TransformNode | null = parent;
      q && q !== pivot;
      q = q.parent as TransformNode | null
    )
      chaine.unshift(q);
    for (const q of chaine) q.computeWorldMatrix(true);
    const rel = parent.getWorldMatrix().multiply(Matrix.Invert(pivot.getWorldMatrix()));
    const inv = Matrix.Invert(rel);
    // Le chargeur glTF met la racine en miroir : le sens des rotations s'inverse.
    const s = rel.determinant() < 0 ? -1 : 1;
    return {
      n,
      x: Vector3.TransformNormal(new Vector3(s, 0, 0), inv).normalize(),
      y: Vector3.TransformNormal(new Vector3(0, s, 0), inv).normalize(),
      clip: new Quaternion(),
      retouche: false,
    };
  }

  /** Clip d'un habitant, cloné à la première utilisation. */
  private clip(a: Avatar, nom: string): AnimationGroup | undefined {
    let g = a.clips.get(nom);
    const source = this.sources.get(nom);
    if (!g && source) {
      g = new AnimationGroup(`${a.h.id}-${nom}`, this.scene);
      for (const { target, animation } of source.targetedAnimations) {
        // Les cibles absentes (racine de l'armature d'origine) gardent leur pose.
        const n = a.noeuds.get((target as { name: string }).name);
        if (!n) continue;
        const tenue = this.tenues.get(clePiste(n.name, animation.targetProperty));
        // La réécrire à chaque image ne changerait rien, si ce modèle a la même pose de repos.
        if (tenue && memes(tenue, valeurs(n[animation.targetProperty as 'position']), 1e-3))
          continue;
        g.addTargetedAnimation(animation, n);
      }
      g.from = source.from;
      g.to = source.to;
      a.clips.set(nom, g);
    }
    return g;
  }

  private jouer(a: Avatar, nom: string, vitesse: number, fondu: boolean): void {
    const g = this.clip(a, nom);
    if (!g) return;
    if (a.clip !== nom || a.fondu !== fondu) {
      a.clips.get(a.clip)?.stop();
      a.clip = nom;
      a.fondu = fondu;
      g.enableBlending = fondu;
      g.blendingSpeed = 0.09;
      g.start(true, vitesse);
      g.goToFrame(g.from + (g.to - g.from) * a.h.phase);
    }
    g.speedRatio = vitesse;
  }

  /** Lumière renvoyée par le sol et l'herbe, selon le jour (0 à 1). */
  eclairer(jour: number): void {
    const k = PNJ.appointNuit + (PNJ.appointJour - PNJ.appointNuit) * jour;
    this.materiau.emissiveColor.set(k, k * 0.98, k * 0.9);
  }

  /** L'heure que vit un habitant : celle de la boucle, moins son retard. */
  private heure(id: string, t: number): number {
    return this.parId.get(id)?.fil.heure(t) ?? t;
  }

  /** Place tout le monde pour l'image ; `t` = horloge de la boucle. */
  mettreAJour(
    dt: number,
    t: number,
    joueur: JoueurVu | null,
    camera: { corps: string; p: Vec3 },
  ): void {
    this.image++;
    if (t < this.tPrec) {
      for (const a of this.avatars) a.fil.retard = 0;
      this.portier.reinitialiser();
      this.accueil.reinitialiser();
    }
    // Le retard se compte en temps de la boucle, qui peut aller plus vite que l'image.
    const dtBoucle = Math.min(1, Math.max(0, t - this.tPrec));
    this.tPrec = t;
    const village = this.monde.formes.village!;
    const P = this.preReglages.valeurs;
    if (this.enParole && joueur && length(sub(this.enParole.p, joueur.p)) > PNJ.finParler_m)
      this.enParole = null;
    if (this.enParole && this.scenes.liberer(this.enParole.h, this.enParole.fil.heure(t)))
      this.enParole = null;
    this.scenes.mettreAJour(dt, t, joueur?.corps === 'osier' ? joueur.p : null, (id) => {
      const a = this.parId.get(id);
      return a ? { heure: a.fil.heure(t), p: a.p, parle: a === this.enParole } : null;
    });
    const proches: Avatar[] = [];
    for (const a of this.avatars) {
      const cause = a === this.enParole;
      a.reaction = null;
      if (cause) this.ecarts.retenir(a.h.id);
      for (const s of this.reactions) a.reaction ??= s(a.h, t, a, joueur);
      const m = a.h.fixe ? null : avecEcart(this.journees.a(a.h, a.fil.heure(t)), a.reaction);
      const choix = arbitrer([cause ? { source: 'parler', acte: 'parole' } : null, a.reaction, m]);
      const arret = suspend(choix.source);
      a.fil.avancer(dtBoucle, arret);
      a.moment = m;
      if (m) {
        const e = m.etat;
        a.p = versPoint(village, e.p);
        const { haut, avant: cap } = orienter(village, e.p, e.dir);
        a.haut = haut;
        const k = this.image < 3 ? 1 : Math.min(1, dt * 6);
        const mi = add(scale(a.avant, 1 - k), scale(cap, k));
        const plan = sub(mi, scale(a.haut, dot(mi, a.haut)));
        a.avant = length(plan) > 0.05 ? normalize(plan) : cap;
        a.acte = e.acte;
        const rythme = a.reaction?.place
          ? 1
          : arret
            ? 0
            : a.fil.retard > 0
              ? 1 + PNJ.rattrapage
              : 1;
        a.vitesse = cause ? 0 : e.vitesse * rythme;
      } else {
        a.acte = a.h.routine[0]![2];
        a.vitesse = 0;
      }
      if (choix.acte) a.acte = choix.acte;
      const face = cause ? joueur?.p : choix.vers;
      if (face && !this.occupe(a)) {
        // En conversation, on se tourne vers le joueur ; une réaction dit vers quoi.
        const v = sub(face, a.p);
        const f = sub(v, scale(a.haut, dot(v, a.haut)));
        if (length(f) > 0.1) {
          const m = add(a.avant, scale(normalize(f), Math.min(1, dt * 5)));
          a.avant = normalize(sub(m, scale(a.haut, dot(m, a.haut))));
        }
      }
      a.d = camera.corps === a.corps ? length(sub(a.p, camera.p)) : Infinity;
      const visible = a.d < PNJ.fouleVisible_m;
      a.pivot.setEnabled(visible);
      if (!visible) {
        a.actif = false;
        a.objet = null;
        continue;
      }
      a.pivot.position.set(a.p.x, a.p.y, a.p.z);
      const q = qRegard(a.avant, a.haut);
      a.pivot.rotationQuaternion!.set(q.x, q.y, q.z, q.w);
      if (a.d < P.distancePnjComplet + (a.actif ? PNJ.hysteresis_m : 0)) proches.push(a);
    }
    proches.sort((x, y) => x.d - y.d);
    const complets = new Set(proches.slice(0, P.squelettesMax));
    this.actifs = complets.size;
    this.gestes_ms = 0;
    this.avatars.forEach((a, i) => {
      if (a.d >= PNJ.fouleVisible_m) return;
      const actif = complets.has(a);
      for (const m of a.lods[0]) m.setEnabled(actif);
      for (const m of a.lods[1]) m.setEnabled(!actif);
      const marche = a.vitesse > 0.05;
      const court = a.vitesse > PNJ.course_ms * 0.85;
      const clip = marche ? (court ? 'course' : 'marche') : CLIP_DE[a.acte];
      const v = marche
        ? a.vitesse / ((court ? PNJ.clipCourse_ms : PNJ.clipMarche_ms) * a.h.echelle)
        : 0.85 * a.h.profil.tempo;
      if (actif) {
        this.jouer(a, clip, v, true);
        const g = a.clips.get(a.clip);
        if (g && !g.isPlaying) g.play(true);
      } else if (a.clip !== clip || a.fondu) {
        a.gestes?.rendre();
        this.jouer(a, clip, v, false);
        a.clips.get(clip)?.pause();
        this.gesticuler(a);
      } else {
        // Foule : la pose avance par paliers décalés, puis se fige au loin.
        const loin = a.moment?.couche ? GESTES.paliersLoin : 0;
        const pas = a.d < 60 ? 3 : a.d < 120 ? 8 : loin;
        const g = a.clips.get(clip);
        if (g && pas && (this.image + i) % pas === 0) {
          g.pause();
          const duree = (g.to - g.from) / PNJ.clipIps;
          const u = (((performance.now() / 1000) * v) / duree + a.h.phase) % 1;
          g.goToFrame(g.from + u * (g.to - g.from));
          this.gesticuler(a);
        }
      }
      a.actif = actif;
      if (actif) this.viser(a, dt, joueur, t);
    });
    const heure = (id: string): number => this.heure(id, t);
    this.objets.mettreAJour(t, camera, heure, (id) => {
      const a = this.parId.get(id);
      return a?.pivot.isEnabled() || a?.reaction?.depose
        ? { pivot: a.pivot, place: a.objet, depose: a.reaction?.depose }
        : null;
    });
    this.perches.mettreAJour(camera, heure, (id) => this.parId.get(id) ?? null);
    this.portier.suivre(t, heure);
    this.foyers.mettreAJour(camera, heure);
    for (const a of this.avatars) this.foyers.couvrir(a.h.id, a.pivot, a.moment?.couche ?? null);
  }

  /** Assis, ou penché sur ce qu'il prend : il ne tourne que la tête. */
  private occupe(a: Avatar): boolean {
    if (a.moment?.part?.fixe) return true;
    const c = a.moment?.couche;
    if (!c) return false;
    if (c.geste.siege || c.geste.assis) return true;
    return !!c.outil && Math.min(c.t, c.reste) < delaiPrise(c.geste) + GESTES.leve_s;
  }

  /** Pose les gestes de l'instant par-dessus l'animation de fond. */
  private gesticuler(a: Avatar): void {
    if (!a.gestes) return;
    const jour = a.moment?.couche ?? null;
    const t0 = performance.now();
    const m = a.moment;
    const tete = m?.part ? this.scenes.tete(m) : [0, 0];
    const [lacet, site] = a.actif ? a.regard : [0, 0];
    a.objet = a.gestes.poser(jour, a.reaction?.couche ?? (m && this.scenes.dessus(a.h, m)), {
      profil: a.h.profil,
      regard: [lacet + tete[0]!, site + tete[1]!],
    });
    this.gestes_ms += performance.now() - t0;
  }

  /** Angles du regard : vers le joueur s'il est près, sinon vagabondage lent. */
  private viser(a: Avatar, dt: number, joueur: JoueurVu | null, t: number): void {
    const pr = a.h.profil;
    const dort = !!a.moment?.couche?.geste.dort;
    let lacet = dort ? 0 : 0.25 * pr.amplitude * Math.sin(t * 0.37 + a.h.phase * 20);
    let site = dort ? 0 : pr.tete + (a.acte === 'regarder' ? 0.55 : 0);
    // D'abord ce qui le fait réagir, puis celui qui parle dans sa scène, enfin le joueur.
    const parle = a === this.enParole;
    const vu = parle ? undefined : a.reaction?.oeil;
    const qui = !parle && !vu && a.moment ? this.scenes.regarde(a.moment) : null;
    const autre = qui ? this.parId.get(qui) : undefined;
    const oeil =
      vu ??
      (autre
        ? add(autre.p, scale(autre.haut, 0.95 * autre.h.echelle))
        : joueur?.corps === a.corps && a.d < PNJ.regard_m
          ? joueur.oeil
          : null);
    if (oeil) {
      const v = sub(oeil, add(a.p, scale(a.haut, 1.02 * a.h.echelle)));
      const droite = cross(a.haut, a.avant);
      const l = Math.atan2(dot(v, droite), dot(v, a.avant));
      const envie = dort ? 0 : parle || vu || qui ? 1 : pr.curiosite;
      if (Math.abs(l) < 1.9) {
        const k = envie > 0.35 ? 1 : 0;
        const max = PNJ.regardMax_rad;
        lacet += (Math.max(-max, Math.min(max, l)) - lacet) * k;
        const s = Math.atan2(dot(v, a.haut), Math.hypot(dot(v, droite), dot(v, a.avant)));
        site += (Math.max(-0.5, Math.min(vu ? 0.95 : 0.6, s)) - site) * k;
      }
    }
    const k = Math.min(1, dt * 4);
    a.regard[0] += (lacet - a.regard[0]) * k;
    a.regard[1] += (site - a.regard[1]) * k;
    if (a.morph && a.morph.numTargets) {
      // Clignement : fermé 0,14 s, toutes les 3 à 6 s selon la personne.
      const periode = 3 + a.h.phase * 3;
      const u = (performance.now() / 1000 + a.h.phase * 10) % periode;
      a.morph.getTarget(0).influence = dort ? 1 : u < 0.14 ? Math.sin((u / 0.14) * Math.PI) : 0;
    }
  }

  /**
   * Un clip en fondu part de la pose courante, et n'écrit pas toujours l'os : sans ce retour à la
   * pose du clip, les retouches s'additionneraient d'image en image.
   */
  private rendrePoses(): void {
    for (const a of this.avatars) {
      if (a.actif) a.gestes?.rendre();
      for (const j of [a.tete, a.buste]) {
        if (!j?.retouche) continue;
        j.n.rotationQuaternion?.copyFrom(j.clip);
        j.retouche = false;
      }
    }
  }

  /** Après les clips : port de tête, regard, dos voûté (les plus proches seulement). */
  private animerActifs(): void {
    for (const a of this.avatars) {
      if (!a.actif) continue;
      const g = a.clips.get(a.clip);
      if (!g?.isPlaying) continue;
      if (a.gestes && (a.moment?.couche || a.reaction?.couche)) {
        this.gesticuler(a);
        continue;
      }
      a.objet = null;
      const tourner = (j: Articulation | undefined, lacet: number, site: number): void => {
        const q = j?.n.rotationQuaternion;
        if (!j || !q) return;
        const r = Quaternion.RotationAxis(j.y, lacet).multiply(Quaternion.RotationAxis(j.x, -site));
        j.clip.copyFrom(q);
        j.retouche = true;
        r.multiplyToRef(q, q);
      };
      tourner(a.tete, a.regard[0] * 0.75, a.regard[1] + a.h.profil.voute * 0.8);
      tourner(a.buste, a.regard[0] * 0.2, -a.h.profil.voute);
    }
  }

  /** Habitant à qui l'on peut parler depuis p (le plus proche, devant le joueur). */
  aPortee(corps: string, p: Vec3, regard: Vec3): Habitant | null {
    let m: Avatar | null = null;
    for (const a of this.avatars) {
      if (a.corps !== corps || a.moment?.couche?.geste.dort) continue;
      const v = sub(a.p, p);
      const d = length(v);
      if (d > PNJ.parler_m || (d > 0.8 && dot(v, regard) < d * 0.35)) continue;
      if (!m || d < length(sub(m.p, p))) m = a;
    }
    return m?.h ?? null;
  }

  parlerA(h: Habitant): void {
    this.enParole = this.avatars.find((a) => a.h === h) ?? null;
  }

  habitant(id: string): Habitant | undefined {
    return this.parId.get(id)?.h;
  }

  /** Pivot (pieds) d'un habitant : le ruban de parole s'y rattache. */
  noeud(h: Habitant): TransformNode | null {
    return this.avatars.find((a) => a.h === h)?.pivot ?? null;
  }

  finParole(): void {
    this.enParole = null;
  }

  /** Vitesse de marche (diagnostic). */
  static vitesse = vitesseMarche;

  dispose(): void {
    this.scene.onBeforeAnimationsObservable.remove(this.avantClips);
    this.scene.onAfterAnimationsObservable.remove(this.observateur);
    this.objets.dispose();
    this.perches.dispose();
    this.foyers.dispose();
    for (const a of this.avatars) a.pivot.dispose();
  }
}
