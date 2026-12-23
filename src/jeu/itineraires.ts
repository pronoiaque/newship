import { type Itineraire, versVec } from '../monde/chemins/itineraires';
import type { Monde } from '../monde/monde';
import { type CommandesJoueur, Joueur, commandesJoueurNeutres } from '../physique/joueur';
import { PHYSIQUE } from '../config/valeurs';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../physics/vec3';

/**
 * Suit un itinéraire avec le vrai scaphandre : rend à chaque pas les commandes qu'un joueur
 * donnerait (regard vers le prochain point, touche avancer). Aucune triche : ni saut, ni jetpack,
 * ni position imposée, sauf la nacelle d'un ascenseur, prise à son pied comme avec F.
 */
export class Suiveur {
  private readonly suite: { p: Vec3; transport: boolean }[] = [];
  private i = 0;
  private bloque = 0;
  private meilleur = Infinity;
  /** Écart maximal constaté entre le scaphandre et le tracé (m). */
  ecartMax = 0;
  etat: 'en-route' | 'arrive' | 'bloque' = 'en-route';

  constructor(
    it: Itineraire,
    /** Temps sans approcher du point visé avant de se déclarer bloqué (s). */
    private readonly patience = 4,
  ) {
    for (const t of it.troncons)
      t.pts.forEach((p, k) =>
        this.suite.push({ p: versVec(p), transport: t.transport === true && k > 0 }),
      );
  }

  get depart(): Vec3 {
    return this.suite[0]!.p;
  }

  /** Point visé, null à l'arrivée. */
  get cible(): Vec3 | null {
    return this.suite[this.i]?.p ?? null;
  }

  /** Points franchis et total (diagnostic). */
  get avancement(): [number, number] {
    return [this.i, this.suite.length];
  }

  commandes(j: Joueur, dt: number): CommandesJoueur {
    const c = commandesJoueurNeutres();
    if (this.etat !== 'en-route') return c;
    const plat = (v: Vec3): Vec3 => sub(v, scale(j.haut, dot(v, j.haut)));
    for (;;) {
      const s = this.suite[this.i];
      if (!s) {
        this.etat = 'arrive';
        return c;
      }
      if (s.transport) {
        j.poserSur(j.etat.corps, s.p);
        this.suivant();
        continue;
      }
      const v = sub(s.p, j.etat.p);
      const d = length(plat(v));
      if (d < 0.5 && Math.abs(dot(v, j.haut)) < 1.5) {
        this.suivant();
        continue;
      }
      if (d < this.meilleur - 0.05) {
        this.meilleur = d;
        this.bloque = 0;
      } else if ((this.bloque += dt) > this.patience) {
        this.etat = 'bloque';
        return c;
      }
      this.mesurer(j);
      const vers = normalize(plat(v));
      const angle = Math.atan2(dot(vers, j.droite()), dot(vers, j.cap));
      c.lacet = Math.max(-6 * dt, Math.min(6 * dt, angle));
      if (Math.abs(angle) < 0.6) c.deplacement.y = 1;
      return c;
    }
  }

  private suivant(): void {
    this.i++;
    this.meilleur = Infinity;
    this.bloque = 0;
  }

  private mesurer(j: Joueur): void {
    const a = this.suite[Math.max(0, this.i - 1)]!.p;
    const b = this.suite[this.i]!.p;
    const ab = sub(b, a);
    const l2 = dot(ab, ab);
    if (l2 < 1e-6) return;
    const t = Math.max(0, Math.min(1, dot(sub(j.etat.p, a), ab) / l2));
    this.ecartMax = Math.max(
      this.ecartMax,
      length(sub(j.etat.p, { x: a.x + ab.x * t, y: a.y + ab.y * t, z: a.z + ab.z * t })),
    );
  }
}

/**
 * Rejoue un tracé à 60 Hz, plus sévèrement que les tests : une hésitation d'une seconde suffit à
 * refuser le passage, pour ne garder que des tracés francs. Rend le point où le scaphandre bute, ou null s'il
 * arrive au bout.
 */
export function rejouer(monde: Monde, corps: string, pts: readonly Vec3[]): Vec3 | null {
  const s = new Suiveur(
    {
      id: '',
      corps,
      lieu: null,
      nom: '',
      longueur_m: 0,
      troncons: [{ type: 'sentier', nom: '', pts: pts.map((p) => [p.x, p.y, p.z]) }],
    },
    1,
  );
  const j = new Joueur(monde, corps, add(s.depart, scale(normalize(s.depart), 0.05)));
  const h = 1 / PHYSIQUE.hz;
  for (let t = 100; s.etat === 'en-route';) {
    j.pas(h, (t += h), s.commandes(j, h));
    if (j.mort || j.blessure > 0) return j.etat.p;
  }
  return s.etat === 'arrive' ? null : scale(add(j.etat.p, s.cible ?? j.etat.p), 0.5);
}
