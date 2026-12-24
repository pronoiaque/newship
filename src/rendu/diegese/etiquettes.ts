import type { Scene } from '@babylonjs/core/scene';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Material } from '@babylonjs/core/Materials/material';
import { NASSE, pointCoque, pupitre } from '../../modeles/nasse';
import { type MatiereObjet, PANCARTE, construirePancarte } from '../../modeles/portes';
import { type Vec3, add, cross, dot, normalize, scale, sub, v3 } from '../../physics/vec3';
import { qRegard } from '../../physics/quat';
import {
  ATLAS_PX,
  type NomEtiquette,
  PANCARTES,
  caseEtiquette,
  casePancarte,
  dessinerAtlas,
} from '../../ui/etiquettes';
import type { Legendes } from '../../ui/touches';
import { type Pose, Toile, batir, coudre } from './support';

/** Étiquette couchée sur le pupitre (position le long de l'arc v, profondeur u). */
function surPupitre(nom: NomEtiquette, u: number, v: number, l = 0.176): Pose {
  const p = pupitre(u, v);
  const droite = normalize(sub(pupitre(u, v + 0.01), p));
  let haut = normalize(sub(pupitre(u + 0.05, v), p));
  // Un peu relevée vers l'œil.
  haut = normalize(add(haut, v3(0, 0.55, 0)));
  haut = normalize(sub(haut, scale(droite, dot(haut, droite))));
  const n = cross(haut, droite);
  const signe = dot(n, sub(NASSE.oeil, p)) > 0 ? 1 : -1;
  return { c: caseEtiquette(nom), p: add(p, scale(n, signe * 0.022)), droite, haut, l, h: l / 4 };
}

const PUPITRE: readonly [NomEtiquette, number, number][] = [
  ['poussee', 0.52, 0.15],
  ['verticale', 0.35, 0.15],
  ['boost', 0.18, 0.15],
  ['cap', 0.52, 0.85],
  ['roulis', 0.35, 0.85],
  ['frein', 0.18, 0.85],
  // Aux bouts du pupitre : on tourne la tête pour les lire.
  ['cornet', 0.45, 0.02],
  ['repere', 0.45, 0.98],
  ['assistance', 0.25, 0.98],
];

/** Étiquette sur la lèvre de laiton, sous l'ardoise. */
function surLevre(nom: NomEtiquette, v: number): Pose {
  const p = pupitre(0, v);
  const droite = normalize(sub(pupitre(0, v + 0.01), p));
  const fond = cross(droite, v3(0, 1));
  const haut = normalize(add(v3(0, 1), scale(fond, 0.75)));
  const vers = normalize(sub(NASSE.oeil, p));
  return {
    c: caseEtiquette(nom),
    p: add(p, scale(vers, 0.045)),
    droite,
    haut,
    l: 0.168,
    h: 0.042,
  };
}

/** Repère de ce que le joueur voit au réveil : lieu, direction du vaisseau, corps. */
export interface Hamac {
  racine: TransformNode;
  /** Pied de chaque pancarte (repère du corps), et point qu'elles regardent. */
  pieds: readonly Vec3[];
  regard: Vec3;
}

/**
 * Étiquettes tissées cousues dans la Nasse (commandes, siège, porte) et pancartes du Hamac. Un seul
 * atlas pour toutes, refait seulement quand une touche ou la taille du texte change.
 */
export class Etiquettes {
  readonly toile: Toile;
  private readonly pose: Mesh;
  private readonly vol: Mesh;
  private readonly siege: Mesh;
  private image = 0;

  constructor(
    private readonly scene: Scene,
    dedans: TransformNode,
    coqueNasse: TransformNode,
    private readonly legendes: Legendes,
  ) {
    this.toile = new Toile(scene, 'etiquettes', ATLAS_PX, ATLAS_PX);
    const mat = this.toile.mat;
    coudre(
      scene,
      'etiq-pupitre',
      PUPITRE.map(([n, u, v]) => surPupitre(n, u, v)),
      dedans,
      mat,
    );
    // Posé, la lèvre dit comment partir ; en vol, elle dit les gestes du Quêteur.
    this.pose = coudre(
      scene,
      'etiq-pose',
      [
        surLevre('carte', 0.333),
        surLevre('selever', 0.444),
        surLevre('decoller', 0.556),
        surLevre('carnet', 0.667),
      ],
      dedans,
      mat,
    );
    this.vol = coudre(
      scene,
      'etiq-vol',
      [
        surLevre('carte', 0.222),
        surLevre('autre', 0.333),
        surLevre('griffe', 0.444),
        surLevre('rejoindre', 0.556),
        surLevre('caler', 0.667),
        surLevre('carnet', 0.778),
      ],
      dedans,
      mat,
    );
    // Dos du siège, lu en venant de la porte.
    this.siege = coudre(
      scene,
      'etiq-siege',
      [
        {
          c: caseEtiquette('asseoir'),
          p: v3(0, NASSE.plancher + 0.83, 0.405),
          droite: v3(1),
          haut: normalize(v3(0, 1, -0.2)),
          l: 0.34,
          h: 0.085,
        },
      ],
      dedans,
      mat,
    );
    // Près de la porte, dehors, entre deux cerceaux, à hauteur d'yeux d'un Vannier.
    const plaque = (nom: NomEtiquette, y: number, z: number, l: number): Pose => {
      const p = pointCoque(y, z, 1, -0.06);
      return { c: caseEtiquette(nom), p, droite: v3(0, 0, 1), haut: v3(0, 1), l, h: l / 4 };
    };
    coudre(
      scene,
      'etiq-porte',
      [plaque('monter', 0.02, 0.88, 0.7), plaque('siege', -0.2, 0.88, 0.7)],
      coqueNasse,
      mat,
    );
  }

  /** Plante les pancartes près du Hamac. */
  planter(h: Hamac, materiau: (m: MatiereObjet) => Material): void {
    h.pieds.forEach((pied, i) => {
      const haut = normalize(pied);
      const v = sub(pied, h.regard);
      const avant = normalize(sub(v, scale(haut, dot(v, haut))));
      const n = new TransformNode(`v-pancarte-${i}`, this.scene);
      n.parent = h.racine;
      n.position.set(pied.x, pied.y, pied.z);
      const q = qRegard(avant, haut);
      n.rotationQuaternion = new Quaternion(q.x, q.y, q.z, q.w);
      batir(this.scene, construirePancarte(), 'pancarte', n, materiau);
      if (i >= PANCARTES.length) return;
      coudre(
        this.scene,
        'pancarte-toile',
        [
          {
            c: casePancarte(i),
            p: v3(0, PANCARTE.y, 0.008),
            droite: v3(1),
            haut: v3(0, 1),
            l: PANCARTE.l,
            h: PANCARTE.h,
          },
        ],
        n,
        this.toile.mat,
      );
    });
  }

  mettreAJour(e: { pose: boolean; assis: boolean; echelle: number }): void {
    this.pose.setEnabled(e.pose && e.assis);
    this.vol.setEnabled(!e.pose && e.assis);
    this.siege.setEnabled(!e.assis);
    // La signature se lit quatre fois par seconde environ.
    if (this.image++ % 15) return;
    this.toile.peindre(`${this.legendes.signature}|${e.echelle}`, (ctx) =>
      dessinerAtlas(ctx, this.legendes, e.echelle),
    );
  }
}
