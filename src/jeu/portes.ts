/** Les portes sous la main du joueur (EVO-17) : on regarde la porte, elle dit ce qu'elle propose, F. */
import type { Monde } from '../monde/monde';
import type { Batis } from '../monde/batir/batis';
import type { Joueur } from '../physique/joueur';
import { JOUEUR } from '../config/valeurs';
import type { Vec3 } from '../physics/vec3';

export class Portes {
  constructor(private readonly monde: Monde) {}

  private sur(corps: string): Batis | undefined {
    return this.monde.formes.get(corps)?.batis;
  }

  /** Porte à portée : son nom, le geste, et où accrocher l'étiquette. */
  offre(j: Joueur, t: number): { nom: string; texte: string; p: Vec3 } | null {
    const x = this.sur(j.etat.corps)?.porteEnMain(j.oeil(), j.regard(), t);
    if (!x) return null;
    return { nom: x.b.c.plan.nom, texte: x.porte.veutOuvrir(t) ? 'fermer' : 'ouvrir', p: x.p };
  }

  /** Ouvre ou ferme la porte regardée ; rend où tendre la main, ou null. */
  agir(j: Joueur, t: number): Vec3 | null {
    const x = this.sur(j.etat.corps)?.porteEnMain(j.oeil(), j.regard(), t);
    x?.porte.manier(t);
    return x?.p ?? null;
  }

  /** À chaque pas : une porte ne se referme sur personne. */
  garder(j: Joueur, t: number): void {
    this.monde.formes.get(j.etat.corps)?.reflux?.demeures.approcher(j.etat.p, t);
    this.sur(j.etat.corps)?.garder(j.etat.p, JOUEUR.rayonCapsule, JOUEUR.hauteur, t);
  }

  /** Nouvelle boucle : chaque porte est comme au premier réveil. */
  reinitialiser(): void {
    for (const f of this.monde.formes.tous()) f.batis?.reinitialiser();
  }
}
