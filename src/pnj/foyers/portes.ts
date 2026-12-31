/**
 * Les portes que les habitants ouvrent et referment (EVO-18e). Leurs heures se déduisent des trajets :
 * une porte reste une fonction de l'heure tant que le joueur n'y touche pas. Qui rentre en retard (on lui
 * a parlé) ou trouve la porte refermée par le joueur la rouvre lui-même.
 */
import { FOYERS } from '../../config/valeurs';
import type { Batis } from '../../monde/batir/batis';
import type { Porte } from '../../monde/batir/portes';
import type { OrdrePorte } from '../../monde/batir/types';

export interface Passage {
  habitant: string;
  /** « maison/porte ». */
  porte: string;
  /** Quand il l'ouvre, quand il est dans l'embrasure, quand il la referme (s). */
  de: number;
  seuil: number;
  a: number;
}

/** Ordres d'une porte : elle reste ouverte tant que quelqu'un la passe ou arrive. */
export function horaires(passages: readonly Passage[], duree: number): OrdrePorte[] {
  const l = [...passages].sort((x, y) => x.de - y.de);
  const out: OrdrePorte[] = [];
  let fin = -Infinity;
  for (const p of l) {
    // Le suivant arrive avant qu'elle ait fini de se fermer : on la lui tient.
    if (p.de > fin + 2 * duree) {
      if (fin > -Infinity) out.push({ t: fin, ouvrir: false });
      out.push({ t: p.de, ouvrir: true });
    }
    fin = Math.max(fin, p.a);
  }
  if (fin > -Infinity) out.push({ t: fin, ouvrir: false });
  return out;
}

const porteDe = (batis: Batis, nom: string): Porte => {
  const [maison, porte] = nom.split('/') as [string, string];
  return batis.bati(maison)!.porte(porte);
};

/** Le portier de Claie : pose les heures une fois, puis rouvre à qui n'est pas à l'heure. */
export class Portier {
  private readonly portes: ReadonlyMap<string, { porte: Porte; passages: readonly Passage[] }>;
  /** Portes rouvertes par un retardataire, à refermer derrière lui. */
  private readonly rouvertes = new Map<string, string>();

  constructor(batis: Batis, passages: readonly Passage[]) {
    const m = new Map<string, Passage[]>();
    for (const p of passages) m.set(p.porte, [...(m.get(p.porte) ?? []), p]);
    this.portes = new Map([...m].map(([nom, l]) => [nom, { porte: porteDe(batis, nom), passages: l }])); // prettier-ignore
    for (const { porte, passages: l } of this.portes.values())
      porte.horaires = [...(porte.c.def.horaires ?? []), ...horaires(l, porte.duree)];
  }

  /** À chaque image : `heure` = l'heure que vit cet habitant, en retard s'il a été retenu. */
  suivre(t: number, heure: (habitant: string) => number): void {
    for (const [nom, { porte, passages }] of this.portes) {
      const passant = passages.find((p) => {
        const h = heure(p.habitant);
        return h >= p.de && h < p.a;
      });
      if (passant && !porte.veutOuvrir(t)) {
        porte.ordonner(t, true);
        this.rouvertes.set(nom, passant.habitant);
      } else if (!passant && this.rouvertes.has(nom)) {
        if (porte.veutOuvrir(t)) porte.ordonner(t, false);
        this.rouvertes.delete(nom);
      }
    }
  }

  reinitialiser(): void {
    this.rouvertes.clear();
  }
}

/** Heures d'un passage, d'après la distance du seuil et la vitesse. */
export const passage = (
  habitant: string,
  porte: string,
  depart: number,
  s: number,
  vitesse: number,
): Passage => {
  const seuil = depart + s / vitesse;
  // Le battant doit avoir fini de s'ouvrir quand on arrive, même en courant.
  const de = seuil - Math.max(FOYERS.ouvre_m / vitesse, 1);
  return { habitant, porte, de, seuil, a: seuil + FOYERS.ferme_m / vitesse };
};
