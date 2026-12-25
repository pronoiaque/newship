/**
 * Bâtiments à visiter (EVO-17) : trois dessins vus du dehors (coque tressée, coque unie, portes), quatre
 * de plus quand on peut voir dedans. Tout est fusionné par bâtiment : une pièce de plus ne coûte aucun
 * dessin. Les formes et leur lumière peinte viennent de `src/modeles/batir.ts`.
 */
import type { Scene } from '@babylonjs/core/scene';
import type { PointLight } from '@babylonjs/core/Lights/pointLight';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { BATIR } from '../config/valeurs';
import {
  GROUPES,
  type Groupe,
  type MaillageBati,
  maillerParMorceaux,
  maillerPortes,
} from '../modeles/batir';
import { vannerie } from '../modeles/textures';
import type { MaillageCompact } from '../modeles/batirAtelier';
import type { Bati, Batis } from '../monde/batir/batis';
import type { AtelierTuiles } from './atelierTuiles';
import { type Vec3, dot, normalize, sub } from '../physics/vec3';

/** Lueur propre du dedans : de jour, et de nuit à la seule lampe. */
const JOUR = new Color3(0.66, 0.68, 0.7);
const NUIT = new Color3(0.52, 0.45, 0.36);
/** Chez les Tisserands, le fil éclaire froid. */
const NUIT_FIL = new Color3(0.6, 0.68, 0.72);

type Triangles = MaillageBati | MaillageCompact;

function appliquer(mesh: Mesh, m: Triangles): void {
  // Un bâtiment peut n'avoir aucune porte.
  if (!m.indices.length) return;
  const vd = new VertexData();
  vd.positions = m.positions;
  vd.normals = m.normales;
  vd.colors = m.couleurs;
  vd.uvs = m.uvs;
  vd.indices = m.indices;
  vd.applyToMesh(mesh, true);
}

class VueBati {
  private readonly groupes: [Groupe, Mesh][] = [];
  private readonly portes: Mesh;
  private readonly portesDedans: Mesh;
  private cle = '';

  constructor(
    scene: Scene,
    private readonly b: Bati,
    parent: TransformNode,
    matieres: Record<Groupe, StandardMaterial>,
    tout: Record<Groupe, Triangles>,
    nuancer?: (m: Mesh, b: Bati) => void,
  ) {
    const { p, q } = b.pose;
    const poser = (nom: string, mat: StandardMaterial): Mesh => {
      const m = new Mesh(nom, scene);
      m.position.set(p.x, p.y, p.z);
      m.rotationQuaternion = new Quaternion(q.x, q.y, q.z, q.w);
      m.material = mat;
      m.parent = parent;
      m.isPickable = false;
      nuancer?.(m, b);
      return m;
    };
    for (const g of GROUPES) {
      if (!tout[g].indices.length) continue;
      // « balises- » : une lampe ne porte pas d'ombre (lumiere.ts).
      const m = poser(`${g === 'lueur' ? 'balises-' : ''}bati-${b.id}-${g}`, matieres[g]);
      appliquer(m, tout[g]);
      this.groupes.push([g, m]);
    }
    this.portes = poser(`bati-${b.id}-portes`, matieres['coque-uni']);
    this.portesDedans = poser(`bati-${b.id}-portes-dedans`, matieres['dedans-uni']);
  }

  mettreAJour(cam: Vec3, t: number, pres: boolean): void {
    const dedans = pres && this.b.interieurVisible(cam, t);
    for (const [g, m] of this.groupes) m.setEnabled(pres && (g.startsWith('coque') || dedans));
    this.portes.setEnabled(pres);
    this.portesDedans.setEnabled(dedans);
    if (!pres) return;
    const cle = `${dedans}/${this.b.portes.map((x) => x.ouverture(t).toFixed(3)).join('/')}`;
    if (cle === this.cle) return;
    this.cle = cle;
    appliquer(this.portes, maillerPortes(this.b, t, true, !dedans));
    if (dedans) appliquer(this.portesDedans, maillerPortes(this.b, t, false));
  }
}

export class VueBatis {
  private readonly vues = new Map<Bati, VueBati>();
  private readonly chantiers = new Map<Bati, ReturnType<typeof maillerParMorceaux>>();
  /** Maisons confiées à l'atelier : null tant qu'il y travaille, `false` s'il a échoué. */
  private readonly commandes = new Map<Bati, Record<Groupe, Triangles> | null | false>();
  private readonly matieres: Record<Groupe, StandardMaterial>;

  constructor(
    private readonly scene: Scene,
    private readonly batis: Batis,
    private readonly racine: TransformNode,
    /** Appelé pour chaque dessin créé : l'astre y règle sa clarté de nuit (Reflux). */
    private readonly nuancer?: (m: Mesh, b: Bati) => void,
    /** Atelier, et corps dont `forme.batis` contient ces bâtiments ; sans lui, on maille ici. */
    private readonly atelier?: { file: AtelierTuiles; corps: string } | null,
  ) {
    const px = vannerie();
    const tex = (d: Uint8Array): RawTexture => {
      const x = RawTexture.CreateRGBATexture(d, px.taille, px.taille, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE); // prettier-ignore
      x.wrapU = x.wrapV = Texture.WRAP_ADDRESSMODE;
      x.anisotropicFilteringLevel = 8;
      return x;
    };
    const [couleur, relief] = [tex(px.couleur), tex(px.normale)];
    couleur.level = 1.45;
    const mat = (g: Groupe): StandardMaterial => {
      const m = new StandardMaterial(`mat-bati-${g}`, scene);
      m.specularColor = Color3.Black();
      if (g.endsWith('tresse')) {
        m.diffuseTexture = couleur;
        m.bumpTexture = relief;
      }
      if (g === 'lueur') {
        m.disableLighting = true;
        m.emissiveColor = Color3.White();
      }
      return m;
    };
    this.matieres = Object.fromEntries(GROUPES.map((g) => [g, mat(g)])) as Record<Groupe, StandardMaterial>; // prettier-ignore
  }

  /** `cam` : l'œil dans le repère du corps. */
  mettreAJour(cam: Vec3, t: number): void {
    // Un seul chantier par image, le plus proche d'abord.
    const prochain = this.batis.tous.filter((b) => !this.vues.has(b)).sort((a, b) => a.loin(cam) - b.loin(cam))[0]; // prettier-ignore
    for (const b of this.batis.tous) {
      const pres = b.loin(cam) < BATIR.vue_m;
      let vue = this.vues.get(b);
      if (!vue) {
        if (!pres || b !== prochain) continue;
        const tout = this.commander(b) ?? this.preparer(b, b.loin(cam) < BATIR.interieur_m);
        if (tout === null || tout === 'attente') continue;
        vue = new VueBati(this.scene, b, this.racine, this.matieres, tout, this.nuancer);
        this.vues.set(b, vue);
      }
      vue.mettreAJour(cam, t, pres);
      if (b.loin(cam) < BATIR.interieur_m) this.eclairer(b);
    }
  }

  /** Demande la maison à l'atelier ; null s'il n'y en a pas, ou s'il n'a pas su la faire. */
  private commander(b: Bati): Record<Groupe, Triangles> | 'attente' | null {
    if (!this.atelier) return null;
    const c = this.commandes.get(b);
    if (c === undefined) {
      this.commandes.set(b, null);
      void this.atelier.file.demanderBati(this.atelier.corps, b.id).then((r) => {
        this.commandes.set(b, r ? r.groupes : false);
      });
    }
    if (c === false) return null;
    if (c) this.commandes.delete(b);
    return c ?? 'attente';
  }

  /** Maille le bâtiment quelques millisecondes par image ; d'un coup si l'on est déjà devant. */
  private preparer(b: Bati, vite: boolean): Record<Groupe, MaillageBati> | null {
    let g = this.chantiers.get(b);
    if (!g) this.chantiers.set(b, (g = maillerParMorceaux(b)));
    const t0 = performance.now();
    do {
      const x = g.next();
      if (x.done) {
        this.chantiers.delete(b);
        return x.value;
      }
    } while (vite || performance.now() - t0 < BATIR.maillage_ms);
    return null;
  }

  /** La clarté des pièces suit le soleil au-dessus de l'horizon de la maison. */
  private eclairer(b: Bati): void {
    const soleil = this.scene.getLightByName('veilleuse-lumiere') as PointLight | null;
    if (!soleil) return;
    const c = this.racine.getAbsolutePosition();
    const w = Quaternion.Inverse(this.racine.rotationQuaternion ?? Quaternion.Identity());
    const d = soleil.position.subtract(c).applyRotationQuaternion(w);
    const h = dot(normalize(sub(d, b.pose.p)), normalize(b.pose.p));
    const k = Math.min(1, Math.max(0, (h + 0.08) / 0.25));
    const nuit = b.c.plan.famille === 'tisserand' ? NUIT_FIL : NUIT;
    for (const g of ['dedans-tresse', 'dedans-uni'] as const)
      Color3.LerpToRef(nuit, JOUR, k, this.matieres[g].emissiveColor);
  }
}
