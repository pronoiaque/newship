import { hachage } from '../monde/forme/bruit';
import { OUTILS } from '../pnj/gestes/outils';
import { Etabli } from './objets/kit';

/** Fabrique un objet que tiennent les habitants : toujours le même pour le même nom. */
export function fabriquerOutil(nom: string): Etabli {
  const o = OUTILS[nom];
  if (!o) throw new Error(`outil inconnu : ${nom}`);
  const e = new Etabli(hachage(nom));
  o.faire(e);
  return e;
}
