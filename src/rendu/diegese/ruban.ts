import type { Scene } from '@babylonjs/core/scene';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import type { Material } from '@babylonjs/core/Materials/material';
import { DIEGESE } from '../../config/valeurs';
import { Modele } from '../../modeles/maillage';
import type { MatiereObjet, Surface } from '../../modeles/portes';
import { v3 } from '../../physics/vec3';
import { qRegard } from '../../physics/quat';
import { RUBAN_PX, type TexteRuban, dessinerRuban, dureePage, paginer } from '../../ui/ruban';
import { GROUPE_MAINS, Toile, batir, glisser } from './support';

const H = RUBAN_PX.h / RUBAN_PX.l;

/** Tangentes de l'angle de vue vertical et horizontal, pour garder le ruban dans le champ. */
export interface Champ {
  v: number;
  h: number;
}

/**
 * Centre du ruban (repère de l'œil, à 1 m de profondeur) pour une tête vue en `tete` : au-dessus
 * d'elle, ou à côté (`cote` = ±1) quand la place manque en haut, pour ne pas cacher le visage.
 */
export function placerRuban(
  tete: { x: number; y: number; z: number } | null,
  champ: Champ,
  largeur: number,
): { x: number; y: number; cote: -1 | 0 | 1 } {
  // Marge de côté : baguettes et ondulation, qui viennent vers l'œil.
  const [ml, mh] = [champ.h - largeur / 2 - 0.12, champ.v - (largeur * H) / 2 - 0.05];
  const borner = (x: number, m: number): number => Math.max(-m, Math.min(m, x));
  if (!tete) return { x: 0, y: borner(-0.38, mh), cote: 0 };
  // Derrière soi, le ruban reste au bord, du côté de celui qui parle.
  if (tete.z < 0.15)
    return { x: borner(Math.sign(tete.x || 1) * 9, ml), y: borner(0.1, mh), cote: 0 };
  const [x, y] = [tete.x / tete.z, tete.y / tete.z];
  const haut = y + (largeur * H) / 2 + 0.05;
  if (haut <= mh) return { x: borner(x, ml), y: borner(haut, mh), cote: 0 };
  const cote = x > 0.12 ? -1 : 1;
  return { x: borner(x + cote * (largeur / 2 + 0.2), ml), y: borner(y, mh), cote };
}

/**
 * Ruban de parole : une bande de toile tendue près de celui qui parle, reliée à lui par un fil. Il
 * garde la même taille apparente et ne quitte pas le champ de vision. Sans parole, il porte
 * l'invite (« Raphia, F, parler »).
 */
export class Ruban {
  readonly toile: Toile;
  private readonly racine: TransformNode;
  private readonly fil: Mesh;
  private pages: string[] = [];
  private nom = '';
  private finPage = 0;
  private minimum = 0;
  private noeud: TransformNode | null = null;
  private invite: { nom: string; texte: string; touches: string[]; noeud: TransformNode } | null =
    null;
  private deploye = 0;
  private largeur = 1;
  private readonly pos = new Vector3(0, 0, 1);

  constructor(
    scene: Scene,
    private readonly parent: TransformNode,
    materiau: (m: MatiereObjet) => Material,
  ) {
    this.racine = new TransformNode('v-ruban', scene);
    this.racine.parent = parent;
    this.racine.rotationQuaternion = Quaternion.Identity();
    this.toile = new Toile(scene, 'ruban', RUBAN_PX.l, RUBAN_PX.h);
    const f = new Modele<Surface>();
    f.nappe(
      'dessin',
      40,
      3,
      (u, v) =>
        v3(
          u - 0.5,
          (v - 0.5) * H + 0.012 * Math.sin(u * 6.3),
          0.018 * Math.sin(u * 9 + v * 0.8) + 0.06 * (u * 2 - 1) ** 2,
        ),
      { envers: true, uv: (u, v) => [u, v] },
    );
    batir(scene, f, 'ruban', this.racine, () => this.toile.mat, GROUPE_MAINS);
    const b = new Modele<MatiereObjet>();
    for (const c of [-1, 1])
      b.tube(
        'osier_fonce',
        [v3(c * 0.502, -H * 0.58, 0.06), v3(c * 0.502, H * 0.58, 0.06)],
        0.009,
        8,
      );
    batir(scene, b, 'ruban-baton', this.racine, materiau, GROUPE_MAINS);
    this.fil = CreateCylinder('v-int-fil', { height: 1, diameter: 1, tessellation: 5 }, scene);
    this.fil.material = materiau('tissu_rouge');
    this.fil.parent = parent;
    this.fil.isPickable = false;
    this.fil.renderingGroupId = GROUPE_MAINS;
    this.fil.rotationQuaternion = Quaternion.Identity();
    this.racine.setEnabled(false);
    this.fil.setEnabled(false);
  }

  /** Quelqu'un parle ; `noeud` = son pivot (pieds), ou null si on ne le voit pas. */
  parler(
    nom: string,
    texte: string,
    duree_s: number,
    noeud: TransformNode | null,
    echelle: number,
  ): void {
    this.nom = nom;
    this.pages = paginer(this.toile.tex.getContext() as CanvasRenderingContext2D, texte, echelle);
    this.minimum = duree_s / this.pages.length;
    this.noeud = noeud;
    this.finPage = performance.now() + dureePage(this.pages[0]!, this.minimum) * 1000;
  }

  taire(): void {
    this.pages = [];
  }

  /** Invite près d'un habitant à portée (ou rien). */
  inviter(i: { nom: string; texte: string; touches: string[]; noeud: TransformNode } | null): void {
    this.invite = i;
  }

  /** Ce que le ruban porte en ce moment. */
  get contenu(): TexteRuban | null {
    if (this.pages.length) return { nom: this.nom, texte: this.pages[0]! };
    return this.invite;
  }

  mettreAJour(dt: number, champ: Champ, echelle: number): void {
    const now = performance.now();
    if (this.pages.length && now > this.finPage) {
      this.pages.shift();
      if (this.pages.length) this.finPage = now + dureePage(this.pages[0]!, this.minimum) * 1000;
    }
    const c = this.contenu;
    this.deploye = glisser(this.deploye, c ? 1 : 0, dt, DIEGESE.geste_s);
    const actif = this.deploye > 0;
    this.racine.setEnabled(actif);
    if (!actif) {
      this.fil.setEnabled(false);
      return;
    }
    const neuf = c !== null && this.deploye < 0.2;
    if (c) {
      this.largeur = c.touches ? DIEGESE.inviteLargeur : DIEGESE.rubanLargeur;
      this.toile.peindre(`${c.nom}|${c.texte}|${c.touches?.join() ?? ''}|${echelle}`, (ctx) =>
        dessinerRuban(ctx, c, echelle),
      );
    }
    const noeud = this.pages.length ? this.noeud : (this.invite?.noeud ?? this.noeud);
    let tete: Vector3 | null = null;
    if (noeud && !noeud.isDisposed()) {
      noeud.computeWorldMatrix(true);
      const monde = Vector3.TransformCoordinates(new Vector3(0, 1.22, 0), noeud.getWorldMatrix());
      tete = monde.applyRotationQuaternion(Quaternion.Inverse(this.parent.rotationQuaternion!));
    }
    const d = tete ? Math.max(0.6, Math.min(1.6, tete.length() * 0.7)) : 0.9;
    const v = placerRuban(tete, champ, this.largeur);
    const cible = new Vector3(v.x * d, v.y * d, d);
    if (neuf) this.pos.copyFrom(cible);
    else Vector3.LerpToRef(this.pos, cible, Math.min(1, dt * 7), this.pos);
    this.racine.position.copyFrom(this.pos);
    const q = qRegard(v3(this.pos.x * 0.5, this.pos.y * 0.5, this.pos.z), v3(0, 1, 0));
    this.racine.rotationQuaternion!.set(q.x, q.y, q.z, q.w);
    const e = d * this.largeur;
    this.racine.scaling.set(e * (0.05 + 0.95 * this.deploye), e, e);
    // Le fil descend vers la tête, s'il y en a une devant.
    this.fil.setEnabled(!!tete && tete.z > 0.2 && this.deploye > 0.9);
    if (!tete) return;
    const a = this.pos.add(
      v.cote ? new Vector3((-v.cote * e) / 2, 0, 0) : new Vector3(0, (-H / 2) * e, 0),
    );
    const f = tete.scale(d / Math.max(tete.z, 0.2)).subtract(a);
    const L = Math.max(0.001, f.length());
    this.fil.position.copyFrom(a.add(f.scale(0.5)));
    this.fil.scaling.set(0.004 * d, L, 0.004 * d);
    Quaternion.FromUnitVectorsToRef(
      Vector3.UpReadOnly,
      f.scale(1 / L),
      this.fil.rotationQuaternion!,
    );
  }
}
