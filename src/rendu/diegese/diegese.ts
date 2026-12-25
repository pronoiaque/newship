import type { Scene } from '@babylonjs/core/scene';
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Material } from '@babylonjs/core/Materials/material';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { DIEGESE } from '../../config/valeurs';
import type { MatiereObjet } from '../../modeles/portes';
import type { Vec3 } from '../../physics/vec3';
import type { InfosBracelet } from '../../ui/cadran';
import { CARTE_PX, type Carte } from '../../ui/carte';
import type { CornetJoue } from '../../jeu/seuil';
import { type Signal, dessinerCornet, lireSignaux } from '../../ui/cornet';
import type { Interface, Relais } from '../../ui/interface';
import { type Journal, heureNote } from '../../ui/journal';
import type { Legendes } from '../../ui/touches';
import type { VueNasse } from '../nasse';
import type { TexteLecon } from '../../ui/ardoiseEcole';
import { Ardoise } from './ardoise';
import type { Allure } from '../../jeu/corps';
import { Bracelet } from './bracelet';
import { BrasDroit } from './brasDroit';
import { Etiquettes, type Hamac } from './etiquettes';
import { type GenreObjet, ObjetTenu } from './objetTenu';
import { Ruban } from './ruban';
import { Contraintes } from './contraintes';
import { Sons } from './sons';
import { type InfosVol, Verriere } from './verriere';
import { type Climat, Visiere } from './visiere';

/** Mesures d'une image, données par le jeu. */
export interface EtatDiegese {
  /** Aux commandes ; `aBord` : à pied dans la Nasse ; `pose` : vaisseau posé. */
  pilote: boolean;
  aBord: boolean;
  pose: boolean;
  /** Vue de poursuite : rien n'est tenu en main. */
  dehors: boolean;
  /** Froid, chaleur, pression et plein soleil, de 0 à 1 : ils se lisent au bord de la visière. */
  climat: Climat;
  /** Ce que fait le corps : élan des bras, main tendue. */
  allure: Allure;
  bracelet: Omit<InfosBracelet, 'message' | 'boucle'>;
  boucle: number;
  vol: InfosVol;
  /** Voix du cornet d'écoute, ou null s'il est rangé. */
  signaux: readonly Signal[] | null;
  /** Le cornet que l'on joue (J-1) : geste, battement, lueur. */
  joue?: CornetJoue | null;
  joueur: Vec3;
  trajectoire: readonly Vec3[];
  connu: (id: string) => boolean;
  /** Habitant, objet à lire ou nacelle à portée : ce que fait la touche d'action. */
  invite: { nom: string; texte: string; noeud: TransformNode } | null;
  /** Leçon d'apprentissage en cours, ou null hors de l'école. */
  lecon: TexteLecon | null;
}

interface Pieces {
  nasse: VueNasse;
  ui: Interface;
  journal: Journal;
  carte: Carte;
  legendes: Legendes;
  graphe: () => { ctx: AudioContext; maitre: GainNode } | null;
  hamac: Hamac | null;
}

/**
 * Toutes les informations du jeu, portées par des objets (règle d'Olivier) : bracelet, carnet,
 * carte, cornet, ruban de parole, traits de la verrière, étiquettes tissées. Les objets tenus en
 * main suivent la caméra dans `mains`, dans un groupe de rendu à part pour ne pas traverser le
 * décor.
 */
export class Diegese implements Relais {
  /** Suit l'œil ; éclairé comme le corps proche (`lumiere.ts`, porteurs). */
  readonly mains: TransformNode;
  readonly bracelet: Bracelet;
  readonly brasDroit: BrasDroit;
  readonly objet: ObjetTenu;
  readonly ruban: Ruban;
  readonly verriere: Verriere;
  readonly etiquettes: Etiquettes;
  private readonly visiere: Visiere;
  private readonly contraintes: Contraintes;
  /** Leçon d'apprentissage, à la ceinture ; créée à la première leçon. */
  private ardoise: Ardoise | null = null;
  private readonly materiau: (m: MatiereObjet) => Material;
  readonly sons: Sons;
  /** Pivot de celui qui parle (posé par le jeu avant `sousTitrer`). */
  locuteur: TransformNode | null = null;
  /** Message passager : bracelet à pied, ardoise du pupitre à bord. */
  private passager = { texte: '', fin: 0 };
  private finApercu = 0;
  private debutEncre = 0;
  private alerte = 0;
  private pilote = false;
  private heure = 0;

  private readonly scene: Scene;

  constructor(
    scene: Scene,
    private readonly camera: FreeCamera,
    private readonly p: Pieces,
  ) {
    this.mains = new TransformNode('v-mains', scene);
    this.mains.rotationQuaternion = Quaternion.Identity();
    const peau = new PBRMaterial('peau-joueur', scene);
    peau.albedoColor = Color3.FromHexString('#b07d57').toLinearSpace();
    peau.roughness = 0.8;
    peau.metallic = 0;
    const materiau = (m: MatiereObjet): Material => (m === 'peau' ? peau : p.nasse.matiere(m));
    this.materiau = materiau;
    this.etiquettes = new Etiquettes(scene, p.nasse.tableau, p.nasse.racine, p.legendes);
    if (p.hamac) this.etiquettes.planter(p.hamac, materiau);
    this.bracelet = new Bracelet(scene, this.mains, materiau, this.etiquettes.toile.mat);
    this.brasDroit = new BrasDroit(scene, this.mains, materiau);
    this.objet = new ObjetTenu(scene, this.mains, materiau);
    this.scene = scene;
    this.ruban = new Ruban(scene, this.mains, materiau);
    this.visiere = new Visiere(scene, this.mains);
    this.contraintes = new Contraintes(scene, this.mains);
    this.verriere = new Verriere(scene, p.nasse.tableau);
    this.sons = new Sons(p.graphe);
    p.ui.relais = this;
  }

  /** Message à montrer sur l'ardoise du pupitre, ou null. */
  get messageArdoise(): string | null {
    return performance.now() < this.passager.fin ? this.passager.texte : null;
  }

  /**
   * Une annonce trouve son objet : le savoir, les lieux neufs et les grands moments s'écrivent dans
   * le carnet, qui dépasse alors de la sacoche ; une réponse brève passe au bracelet, ou sur
   * l'ardoise quand on pilote.
   */
  annoncer(texte: string, classe: string): void {
    const c = classe.split(' ')[0] ?? '';
    const now = performance.now();
    const ecrit = c === 'savoir' || c === 'grande' || classe === 'lieu neuf' || c === 'rdv';
    if (ecrit) {
      this.p.journal.noter(texte, c, c === 'rdv' ? '' : heureNote(this.heure));
      this.debutEncre = now;
      if (c !== 'rdv') {
        this.finApercu = now + DIEGESE.apercu_s * 1000;
        this.sons.plume();
      }
    }
    if (c === 'rdv' || (ecrit && !this.pilote)) return;
    this.passager = { texte, fin: now + DIEGESE.coupOeil_s * 1000 };
    if (!c) {
      this.bracelet.montrer();
      this.sons.perle();
    }
  }

  /** « Nom : réplique » sur le ruban. */
  sousTitrer(texte: string, duree_ms: number): void {
    const [, nom, suite] = /^([^:]{1,40}) : ([\s\S]*)$/.exec(texte) ?? [null, '', texte];
    this.ruban.parler(
      nom ?? '',
      // Certains textes de savoir répètent déjà le nom de qui les dit.
      nom ? (suite ?? '').replaceAll(`${nom} : `, '') : texte,
      duree_ms / 1000,
      this.locuteur,
      this.p.ui.echelleTexte,
    );
    this.locuteur = null;
  }

  /** Nouveau réveil : tout est rangé. */
  ranger(): void {
    this.bracelet.tenu = false;
    this.ruban.taire();
    this.passager.fin = 0;
  }

  mettreAJour(dt: number, e: EtatDiegese): void {
    const { ui, journal, carte, legendes } = this.p;
    const now = performance.now();
    const echelle = ui.echelleTexte;
    this.pilote = e.pilote;
    this.heure = e.bracelet.t;
    this.mains.position.copyFrom(this.camera.position);
    this.mains.rotationQuaternion!.copyFrom(this.camera.rotationQuaternion!);

    // --- Objet tenu : carnet, carte, cornet, ou le carnet qui dépasse de la sacoche ---
    let voulu: GenreObjet | null = null;
    if (!e.dehors || journal.enChoix) {
      if (journal.visible) voulu = 'carnet';
      else if (carte.visible) voulu = 'carte';
      else if (e.signaux) voulu = 'cornet';
      else if (now < this.finApercu && !e.pilote) voulu = 'apercu';
    }
    if (journal.visible) this.finApercu = 0;
    // Par crans : l'encre ne redessine la page que quelques fois.
    const encre = Math.min(
      1,
      Math.ceil(((now - this.debutEncre) / (DIEGESE.encre_s * 1000)) * 20) / 20,
    );
    let dessin: Parameters<ObjetTenu['mettreAJour']>[2] = null;
    if (voulu === 'carnet' || voulu === 'apercu') {
      const apercu = voulu === 'apercu';
      dessin = {
        cle: `${journal.cle(echelle)}|${encre}`,
        f: (ctx) => journal.dessiner(ctx, echelle, encre, apercu),
      };
    } else if (voulu === 'carte')
      dessin = {
        cle: carte.cle(e.bracelet.t, echelle),
        f: (ctx) =>
          carte.dessiner(
            ctx,
            e.bracelet.t,
            e.joueur,
            e.trajectoire,
            e.connu,
            echelle,
            legendes.touches('zoom'),
          ),
      };
    else if (voulu === 'cornet') {
      const s = lireSignaux(e.signaux ?? []);
      dessin = {
        cle: `${JSON.stringify(s)}|${echelle}`,
        f: (ctx) => dessinerCornet(ctx, s, echelle, CARTE_PX.l, CARTE_PX.h),
      };
    }
    this.objet.mettreAJour(dt, voulu, dessin, e.joue);

    // --- Bracelet, buée, alerte d'air ---
    const deuxMains = this.objet.enMain === 'carnet' || this.objet.enMain === 'carte';
    this.bracelet.mettreAJour(
      dt,
      {
        ...e.bracelet,
        boucle: ui.montrerCompteur ? e.boucle : null,
        message: now < this.passager.fin ? this.passager.texte : null,
      },
      {
        visible: !e.pilote,
        baisse: deuxMains,
        neuf: journal.neuf,
        echelle,
        elan: e.allure.elanGauche,
      },
    );
    // Un objet en main occupe la droite.
    this.brasDroit.mettreAJour(!e.pilote && !e.dehors && !this.objet.enMain, e.allure);
    const alerte = e.pilote ? 0 : (this.bracelet.lecture?.alerte ?? 0);
    if (alerte > this.alerte) this.bracelet.montrer();
    this.alerte = alerte;
    this.sons.alerteAir(alerte as 0 | 1 | 2, now);
    const manque = alerte ? 1 - e.bracelet.o2_s / DIEGESE.o2Bas_s : 0;
    this.visiere.mettreAJour(dt, alerte ? 0.3 + 0.7 * manque : 0, e.climat);
    if (this.contraintes.mettreAJour(e.climat.pression)) this.sons.verre(e.climat.pression);

    // --- Paroles ---
    const i = e.invite;
    this.ruban.inviter(i && !deuxMains ? { ...i, touches: legendes.touches('interagir') } : null);
    const v = Math.tan(this.camera.fov / 2);
    const engine = this.camera.getEngine();
    const champ = { v, h: v * engine.getAspectRatio(this.camera) };
    this.ruban.mettreAJour(dt, champ, echelle);
    if (e.lecon) this.ardoise ??= new Ardoise(this.scene, this.mains, this.materiau);
    this.ardoise?.mettreAJour(dt, deuxMains || e.dehors ? null : e.lecon, champ, echelle);

    // --- Vaisseau ---
    this.verriere.mettreAJour((e.pilote && !e.dehors) || e.aBord, e.vol, echelle);
    this.sons.alerteVol(e.pilote && e.vol.approche, now);
    this.etiquettes.mettreAJour({ pose: e.pose, assis: e.pilote, echelle });
  }
}
