/** Un visiteur pour les demeures de Reflux : le vrai joueur, les vraies portes. */
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { Portes } from '../../src/jeu/portes';
import type { Bati } from '../../src/monde/batir/batis';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

export const monde = new Monde(universe as unknown as Universe);
export const reflux = monde.formes.get('reflux')!;
export const ruines = reflux.reflux!;
export const demeures = ruines.demeures;
export const portes = new Portes(monde);
export const DT = 1 / 60;

export class Visiteur {
  readonly j: Joueur;
  constructor(
    readonly b: Bati,
    p: Vec3,
    public t: number,
  ) {
    this.j = new Joueur(monde, 'reflux', v3(0, 410));
    this.j.poserSur('reflux', b.versCorps(add(p, v3(0, 0.03))));
  }

  /** Pieds dans le repère du plan. */
  get ici(): Vec3 {
    return this.b.versPlan(this.j.etat.p);
  }

  pas(c = commandesJoueurNeutres()): void {
    this.j.pas(DT, this.t, c);
    portes.garder(this.j, this.t);
    this.t += DT;
  }

  attendre(s: number): void {
    for (const fin = this.t + s; this.t < fin;) this.pas();
  }

  /** Marche vers un point ; saute quand il bute sur plus haut que lui. Vrai s'il arrive. */
  vers(but: Vec3, duree = 6, jeu = 0.35): boolean {
    const w = this.b.versCorps(but);
    let bute = 0;
    /** Coincé trop longtemps : un pas en arrière, puis il saute avec son élan. */
    let elan = 0;
    for (const fin = this.t + duree; this.t < fin;) {
      const v = sub(w, this.j.etat.p);
      const monte = dot(v, this.j.haut);
      const plat = sub(v, scale(this.j.haut, monte));
      const loin = length(plat);
      if (loin < 0.2 && Math.abs(monte) < jeu && this.j.auSol) return true;
      if (loin > 0.02) this.j.cap = normalize(plat);
      const c = commandesJoueurNeutres();
      c.deplacement.y = Math.min(1, loin * 2.5);
      const avant = this.ici;
      // La touche reste enfoncée tant qu'il bute, comme dans le jeu.
      c.sauter = monte > 0.15 - 2 * (jeu - 0.35) && bute > 4;
      if (elan > 0) {
        if (elan-- > 14) c.deplacement.y = -0.8;
        else c.sauter = true;
      }
      this.pas(c);
      const fait = Math.hypot(this.ici.x - avant.x, this.ici.z - avant.z);
      bute = fait < Math.abs(c.deplacement.y) * 5 * DT * 0.35 ? bute + 1 : 0;
      if (bute > 30 && !elan) [bute, elan] = [0, 24];
      if (this.j.mort) return false;
    }
    return false;
  }

  /** Regarde la porte et appuie sur F, par le même chemin que le jeu. */
  ouvrir(nom: string): void {
    const p = this.b.porte(nom);
    if (p.veutOuvrir(this.t)) return;
    const d = sub(this.b.versCorps(add(p.c.c, v3(0, 0.9))), this.j.oeil());
    this.j.cap = normalize(sub(d, scale(this.j.haut, dot(d, this.j.haut))));
    if (!portes.agir(this.j, this.t)) throw new Error(`${nom} hors de portée, en ${JSON.stringify(this.ici)}`); // prettier-ignore
    this.attendre(p.duree + 0.1);
  }

  /** Suit le chemin du bâtiment, en ouvrant les portes devant lui. Rend le point manqué, ou null. */
  suivre(de: string, a: string, duree = 6): string | null {
    const c = this.b.chemin(de, a);
    if (!c) return `aucun chemin de ${de} à ${a}`;
    for (const p of c.points) {
      const porte = this.b.portes.find((x) => c.portes.includes(x.nom) && length(sub(v3(p.x, 0, p.z), v3(x.c.c.x, 0, x.c.c.z))) < 0.7 && Math.abs(p.y - x.c.c.y) < 0.5); // prettier-ignore
      // Les nœuds d'un escalier à hautes marches sont à mi-hauteur, pas sur la marche.
      if (!this.vers(p, duree, 0.6)) return `${de} → ${a} : ${JSON.stringify(p)} manqué, resté en ${JSON.stringify(this.ici)} à ${this.t.toFixed(1)}`; // prettier-ignore
      if (porte) this.ouvrir(porte.nom);
    }
    return null;
  }
}
