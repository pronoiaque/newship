/**
 * Générateur déterministe des itinéraires d'Osier : `npx tsx tools/itineraires/generer.ts [ids]`.
 * Écrit `content/itineraires.json` (avec des identifiants : seuls ceux-là sont refaits).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Universe } from '../../src/content/schema';
import { rejouer } from '../../src/jeu/itineraires';
import { poserLieux } from '../../src/jeu/lieux';
import {
  type FichierItineraires,
  Generateur,
  type Itineraire,
  devant,
} from '../../src/monde/chemins/itineraires';
import { Monde } from '../../src/monde/monde';
import { placerSupports } from '../../src/monde/supports';

const lire = (f: string): string => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const sortie = new URL('../../content/itineraires.json', import.meta.url);
const univers = JSON.parse(lire('content/universe.json')) as Universe;
const monde = new Monde(univers);
const lieux = poserLieux(univers, monde);
const supports = placerSupports(lieux, (c) => monde.formes.get(c));
const forme = monde.formes.get('osier')!;
const village = monde.formes.village!;
const etapes = forme.creusements!.etapes;
const hamac = village.pointSol(0, 0);
const place = village.pointSol(2, -9);
const g = new Generateur(
  monde,
  'osier',
  (c, pts) => rejouer(monde, c, pts),
  (s) => console.log(s),
);

/** Passages empruntés avant d'arriver au lieu (sans mention : tout droit à pied). */
const VIA: Record<string, { passage?: string; envers?: boolean }[]> = {
  os1: [{ passage: 'ascenseur-0' }],
  os3: [{ passage: 'lezarde' }, { passage: 'puits' }],
  os7: [{ passage: 'lezarde' }],
  os8: [{ passage: 'chas' }],
};

const choix = process.argv.slice(2);
const ancien: Itineraire[] =
  choix.length && existsSync(sortie)
    ? (JSON.parse(readFileSync(sortie, 'utf8')) as FichierItineraires).itineraires
    : [];
const faits = new Map(ancien.map((i) => [i.id, i]));
const echecs: string[] = [];
const essayer = (id: string, f: () => Itineraire): void => {
  if (choix.length && !choix.includes(id)) return;
  const t0 = performance.now();
  try {
    const it = f();
    faits.set(id, it);
    const n = it.troncons.reduce((s, t) => s + t.pts.length, 0);
    console.log(
      `✓ ${id} ${it.longueur_m} m, ${n} points, ${((performance.now() - t0) / 1000).toFixed(1)} s`,
    );
  } catch (e) {
    echecs.push(id);
    console.error(`✗ ${id} : ${(e as Error).message}`);
  }
};

const osier = lieux.filter((l) => l.corps === 'osier');
for (const l of osier)
  essayer(l.id, () => {
    const s = supports.find((x) => x.lieu === l.id)!;
    return g.tracer(l.id, l.id, l.nom, l.id === 'os12' ? place : hamac, [
      ...(VIA[l.id] ?? []),
      { vers: devant(forme, s) },
    ]);
  });
essayer('ourdissoir', () =>
  g.tracer('ourdissoir', null, 'L’Ourdissoir', etapes['lezarde-nord']!, [
    { vers: etapes['ourdissoir-seuil']! },
    { vers: etapes['ourdissoir']! },
  ]),
);
essayer('echeveau', () =>
  g.tracer('echeveau', null, 'La cime de l’Écheveau', hamac, [{ passage: 'corniche' }]),
);

const ordre = [...osier.map((l) => l.id), 'ourdissoir', 'echeveau'];
const fichier: FichierItineraires = {
  version: 1,
  itineraires: ordre.map((id) => faits.get(id)).filter((i): i is Itineraire => i !== undefined),
};
writeFileSync(sortie, JSON.stringify(fichier) + '\n');
console.log(
  `${fichier.itineraires.length} itinéraires écrits${echecs.length ? `, échecs : ${echecs.join(', ')}` : ''}`,
);
if (echecs.length) process.exitCode = 1;
