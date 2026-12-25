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
import { PNJ } from '../config/valeurs';
import type { PreReglages } from '../config/preReglages';
import type { Monde } from '../monde/monde';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';
import { qRegard } from '../physics/quat';
import { type Acte, type Habitant, peupler, vitesseMarche } from '../pnj/habitants';
import { Reseau, versPoint } from '../pnj/reseau';
import { Routines } from '../pnj/routine';
import { chargerAsset } from './assets/chargeur';
import { type PisteClip, clePiste, memes, posesTenues } from './pistes';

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
  /** Temps de retard pris en conversation (s). */
  retard: number;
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
  readonly routines: Routines;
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
    this.habitants = peupler((a, b) => this.reseau.trajet(a, b).longueur);
    this.routines = new Routines(this.reseau, village, this.habitants);
    const m = new StandardMaterial('habitants', scene);
    m.specularColor = new Color3(0.06, 0.055, 0.05);
    m.specularPower = 24;
    // Couleurs en RGBA dans les glb : sans ceci, Babylon les croit transparentes et ne trie plus en
    // profondeur (l'intérieur des vêtements passe devant les visages).
    m.transparencyMode = Material.MATERIAL_OPAQUE;
    // Le sens des faces est celui que le chargeur glTF a posé sur chaque maillage.
    m.sideOrientation = null;
    this.materiau = m;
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
            if (racine) this.avatars.push(this.incarner(h, c, racine, lieu));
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
      retard: 0,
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

  /** Place tout le monde pour l'image ; `t` = horloge de la boucle. */
  mettreAJour(
    dt: number,
    t: number,
    joueur: JoueurVu | null,
    camera: { corps: string; p: Vec3 },
  ): void {
    this.image++;
    if (t < this.tPrec) for (const a of this.avatars) a.retard = 0;
    this.tPrec = t;
    const village = this.monde.formes.village!;
    const P = this.preReglages.valeurs;
    if (this.enParole && joueur && length(sub(this.enParole.p, joueur.p)) > PNJ.finParler_m)
      this.enParole = null;
    const proches: Avatar[] = [];
    for (const a of this.avatars) {
      const cause = a === this.enParole;
      if (cause) a.retard += dt;
      else a.retard = Math.max(0, a.retard - dt * PNJ.rattrapage);
      if (!a.h.fixe) {
        const e = this.routines.a(a.h, Math.max(0, t - a.retard));
        a.p = versPoint(village, e.p);
        a.haut = village.repere.dir(e.p[0], e.p[1]);
        const l = Math.hypot(e.dir[0], e.dir[1]) || 1;
        const q = village.repere.dir(e.p[0] + e.dir[0] / l, e.p[1] + e.dir[1] / l);
        const cap = normalize(sub(sub(q, a.haut), scale(a.haut, dot(sub(q, a.haut), a.haut))));
        const k = this.image < 3 ? 1 : Math.min(1, dt * 6);
        const m = add(scale(a.avant, 1 - k), scale(cap, k));
        const plan = sub(m, scale(a.haut, dot(m, a.haut)));
        a.avant = length(plan) > 0.05 ? normalize(plan) : cap;
        a.acte = e.acte;
        a.vitesse = cause ? 0 : e.vitesse * (a.retard > 0 ? 1 + PNJ.rattrapage : 1);
      } else {
        a.acte = a.h.routine[0]![2];
        a.vitesse = 0;
      }
      if (cause && joueur) {
        // En conversation, on se tourne vers le joueur.
        const v = sub(joueur.p, a.p);
        const f = sub(v, scale(a.haut, dot(v, a.haut)));
        if (length(f) > 0.1) {
          const m = add(a.avant, scale(normalize(f), Math.min(1, dt * 5)));
          a.avant = normalize(sub(m, scale(a.haut, dot(m, a.haut))));
        }
        a.acte = 'parole';
      }
      a.d = camera.corps === a.corps ? length(sub(a.p, camera.p)) : Infinity;
      const visible = a.d < PNJ.fouleVisible_m;
      a.pivot.setEnabled(visible);
      if (!visible) {
        a.actif = false;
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
        this.jouer(a, clip, v, false);
        a.clips.get(clip)?.pause();
      } else {
        // Foule : la pose avance par paliers décalés, puis se fige au loin.
        const pas = a.d < 60 ? 3 : a.d < 120 ? 8 : 0;
        const g = a.clips.get(clip);
        if (g && pas && (this.image + i) % pas === 0) {
          g.pause();
          const duree = (g.to - g.from) / PNJ.clipIps;
          const u = (((performance.now() / 1000) * v) / duree + a.h.phase) % 1;
          g.goToFrame(g.from + u * (g.to - g.from));
        }
      }
      a.actif = actif;
      if (actif) this.viser(a, dt, joueur, t);
    });
  }

  /** Angles du regard : vers le joueur s'il est près, sinon vagabondage lent. */
  private viser(a: Avatar, dt: number, joueur: JoueurVu | null, t: number): void {
    const pr = a.h.profil;
    let lacet = 0.25 * pr.amplitude * Math.sin(t * 0.37 + a.h.phase * 20);
    let site = pr.tete + (a.acte === 'regarder' ? 0.55 : 0);
    if (joueur && joueur.corps === a.corps && a.d < PNJ.regard_m) {
      const v = sub(joueur.oeil, add(a.p, scale(a.haut, 1.02 * a.h.echelle)));
      const droite = cross(a.haut, a.avant);
      const l = Math.atan2(dot(v, droite), dot(v, a.avant));
      const envie = a === this.enParole ? 1 : pr.curiosite;
      if (Math.abs(l) < 1.9) {
        const k = envie > 0.35 ? 1 : 0;
        const max = PNJ.regardMax_rad;
        lacet += (Math.max(-max, Math.min(max, l)) - lacet) * k;
        const s = Math.atan2(dot(v, a.haut), Math.hypot(dot(v, droite), dot(v, a.avant)));
        site += (Math.max(-0.5, Math.min(0.6, s)) - site) * k;
      }
    }
    const k = Math.min(1, dt * 4);
    a.regard[0] += (lacet - a.regard[0]) * k;
    a.regard[1] += (site - a.regard[1]) * k;
    if (a.morph && a.morph.numTargets) {
      // Clignement : fermé 0,14 s, toutes les 3 à 6 s selon la personne.
      const periode = 3 + a.h.phase * 3;
      const u = (performance.now() / 1000 + a.h.phase * 10) % periode;
      a.morph.getTarget(0).influence = u < 0.14 ? Math.sin((u / 0.14) * Math.PI) : 0;
    }
  }

  /**
   * Un clip en fondu part de la pose courante, et n'écrit pas toujours l'os : sans ce retour à la
   * pose du clip, les retouches s'additionneraient d'image en image.
   */
  private rendrePoses(): void {
    for (const a of this.avatars)
      for (const j of [a.tete, a.buste]) {
        if (!j?.retouche) continue;
        j.n.rotationQuaternion?.copyFrom(j.clip);
        j.retouche = false;
      }
  }

  /** Après les clips : port de tête, regard, dos voûté (les plus proches seulement). */
  private animerActifs(): void {
    for (const a of this.avatars) {
      if (!a.actif) continue;
      const g = a.clips.get(a.clip);
      if (!g?.isPlaying) continue;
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
      if (a.corps !== corps) continue;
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
    for (const a of this.avatars) a.pivot.dispose();
  }
}
