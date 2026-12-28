import type { Scene } from '@babylonjs/core/scene';
import contenu from '../../content/souvenances.json';
import type { Monde } from '../monde/monde';
import type { Lecteur } from '../monde/souvenances/place';
import { Souvenances } from '../monde/souvenances/souvenances';
import type { FichierSouvenances } from '../monde/souvenances/types';
import type { Support } from '../monde/supports';
import type { Vec3 } from '../physics/vec3';
import type { Joueur } from '../physique/joueur';
import { versLocal } from '../physique/repere';
import type { VueSysteme } from '../rendu/scene';
import { VueSouvenances } from '../rendu/souvenances';

/** Les Souvenances branchées sur le jeu : le joueur d'un côté, l'écran de l'autre. */
export class SouvenancesAuJeu {
  readonly etat: Souvenances;
  private readonly vue: VueSouvenances;

  constructor(
    scene: Scene,
    private readonly monde: Monde,
    supports: readonly Support[],
    vue: VueSysteme,
  ) {
    const fichier = contenu as unknown as FichierSouvenances;
    this.etat = new Souvenances({ forme: (c) => monde.formes.get(c), supports }, fichier);
    this.vue = new VueSouvenances(scene, (c) => vue.corps.get(c)?.racine);
  }

  reinitialiser(): void {
    this.etat.reinitialiser();
  }

  lire(lieu: string, j: Joueur, t: number): void {
    this.etat.lire(lieu, lecteur(j), t);
  }

  /** `oeil` : la caméra, dans le monde. */
  mettreAJour(dt: number, t: number, oeil: Vec3, j: Joueur | null, enLecture: boolean): void {
    this.etat.pas(dt, t, j && lecteur(j), enLecture);
    this.vue.mettreAJour(this.etat.visibles, (c) => versLocal(this.monde, c, oeil, t));
  }
}

const lecteur = (j: Joueur): Lecteur => ({ corps: j.etat.corps, p: j.etat.p, oeil: j.oeil(), regard: j.regard() }); // prettier-ignore
