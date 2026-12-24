/**
 * Mécanismes modelés dans Claude 3D Builds → un glb par machine et `content/mecanismes.json`.
 * Entrée : un dossier par machine, avec `<groupe>__<rrvvbb>.stl` (mètres, Y en haut, au repos) et
 * `mouvement.json`. Chaque groupe devient un nœud dont l'origine est son pivot ; les couleurs sont
 * dans COLOR_0 (valeurs d'écran, lues telles quelles par le jeu) ; ce qui brille est à part.
 *   npx tsx tools/objets/mecanismes.ts <dossier> [mecanismes|monuments]
 * Les monuments ont en plus des commandes et des collisions, recopiées dans leur JSON.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { type Groupe, NOMS_MECANISMES } from '../../src/monde/mecanismes';
import { lireStl } from './stl';

const [dossier, famille = 'mecanismes'] = process.argv.slice(2);
if (!dossier)
  throw new Error('Usage : npx tsx tools/objets/mecanismes.ts <dossier> [mecanismes|monuments]');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const TITRES: Record<string, string> = {
  diapason_geant: 'Le Grand Diapason',
  girouette: 'La Girouette solaire',
  cadran: 'Le Cadran à volets',
  entonnoir: 'L’Entonnoir de cendre',
  pendule: 'Le Pendule habité',
  orgue: 'L’Orgue des vents',
  compas: 'Le Compas-pont',
  toupie_phare: 'La Toupie-phare',
  chapelet: 'Le Chapelet de basalte',
  sas_gravite: 'Le Sas de pesanteur',
  balise_eclipse: 'La Balise d’éclipse',
};
/** Invites courtes : le ruban écrit petit ce qui est long. */
const GESTES: [RegExp, string][] = [
  [/^manivelle/, 'tourner la manivelle'],
  [/^volant|^vanne/, 'tourner le volant'],
  [/^largage/, 'tirer le levier'],
  [/^plateau/, 'peser sur le plateau'],
  [/^pedale/, 'appuyer'],
  [/^clapet/, 'tirer le clapet'],
  [/^pousser/, 'pousser la barre'],
  [/^cliquet/, 'basculer le cliquet'],
  [/^corde/, 'tirer la corde'],
  [/^roue/, 'marcher dans la roue'],
  [/^chariot/, 'pousser le chariot'],
  [/^frapper/, 'lâcher le maillet'],
  [/^aiguillage_gong/, 'déplacer le gong'],
  [/^aiguillage/, 'libérer une sphère'],
];
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const SORTIE = `content/${famille}.json`;
const tous = (existsSync(SORTIE) ? JSON.parse(readFileSync(SORTIE, 'utf8')) : {}) as Record<
  string,
  unknown
>;
mkdirSync(`public/assets/${famille}`, { recursive: true });

for (const nom of famille === 'monuments' ? Object.keys(TITRES) : NOMS_MECANISMES) {
  const d = join(dossier, nom);
  if (!existsSync(join(d, 'mouvement.json'))) continue;
  const mv = JSON.parse(readFileSync(join(d, 'mouvement.json'), 'utf8')) as {
    periode_s: number;
    hauteur_m: number;
    rayon_m: number;
    lueurs?: string[];
    commandes?: unknown[];
    collisions?: unknown[];
    collisions_par_etat?: unknown[];
    nacelle?: unknown;
    groupes: Groupe[];
  };
  const lueurs = new Set((mv.lueurs ?? []).map((c) => c.replace('#', '').toLowerCase()));
  const doc = new Document();
  const buffer = doc.createBuffer();
  const mats = { mat: doc.createMaterial('mat'), lueur: doc.createMaterial('lueur') };
  const scene = doc.createScene(nom);
  const groupes = [...mv.groupes];
  if (!groupes.some((g) => g.nom === 'socle'))
    groupes.unshift({ nom: 'socle', parent: null, type: 'glisse', origine: [0, 0, 0], axe: [0, 1, 0], cles: [[0, 0], [1, 0]] }); // prettier-ignore
  const noeuds = new Map(groupes.map((g) => [g.nom, doc.createNode(g.nom)]));
  const fichiers = readdirSync(d).filter((f) => f.endsWith('.stl'));
  let triangles = 0;
  for (const g of groupes) {
    if (g.type === 'etire' && g.axe.filter((x) => Math.abs(x) > 1e-6).length !== 1)
      throw new Error(`${nom}/${g.nom} : étirement hors des axes X, Y, Z`);
    const [u0, u1] = [g.cles[0]![0], g.cles.at(-1)![0]];
    if (u0 !== 0 || u1 !== 1) throw new Error(`${nom}/${g.nom} : clés de 0 à 1 attendues`);
    const n = noeuds.get(g.nom)!;
    const pere = g.parent ? groupes.find((x) => x.nom === g.parent) : null;
    if (g.parent && !pere) throw new Error(`${nom}/${g.nom} : parent ${g.parent} inconnu`);
    n.setTranslation(g.origine.map((x, i) => x - (pere?.origine[i] ?? 0)) as [number, number, number]); // prettier-ignore
    if (pere) noeuds.get(pere.nom)!.addChild(n);
    else scene.addChild(n);
    const mesh = doc.createMesh(g.nom);
    for (const genre of ['mat', 'lueur'] as const) {
      const P: number[] = [];
      const N: number[] = [];
      const C: number[] = [];
      const I: number[] = [];
      for (const f of fichiers) {
        const [, groupe, couleur] = /^(.+)__([0-9a-fA-F]{6})\.stl$/.exec(f) ?? [];
        if (groupe !== g.nom || lueurs.has(couleur!.toLowerCase()) !== (genre === 'lueur'))
          continue;
        const m = lireStl(join(d, f));
        const base = P.length / 3;
        m.positions.forEach((x, i) => P.push(x - g.origine[i % 3]!));
        N.push(...m.normales);
        for (const i of m.indices) I.push(base + i);
        const c = [0, 2, 4].map((k) => parseInt(couleur!.slice(k, k + 2), 16) / 255);
        for (let i = 0; i < m.positions.length; i += 3) C.push(c[0]!, c[1]!, c[2]!, 1);
      }
      if (!I.length) continue;
      triangles += I.length / 3;
      const acc = (t: 'VEC3' | 'VEC4', a: number[]): ReturnType<typeof doc.createAccessor> =>
        doc.createAccessor().setType(t).setArray(new Float32Array(a)).setBuffer(buffer);
      mesh.addPrimitive(
        doc
          .createPrimitive()
          .setMaterial(mats[genre])
          .setAttribute('POSITION', acc('VEC3', P))
          .setAttribute('NORMAL', acc('VEC3', N))
          .setAttribute('COLOR_0', acc('VEC4', C))
          .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(I)).setBuffer(buffer)), // prettier-ignore
      );
    }
    // Maillage dans son propre nœud : la quantification déplace le nœud qui le porte, pas le pivot.
    if (mesh.listPrimitives().length) n.addChild(doc.createNode(`${g.nom}-forme`).setMesh(mesh));
    else mesh.dispose();
  }
  for (const f of fichiers)
    if (!noeuds.has(f.split('__')[0]!)) throw new Error(`${nom} : ${f} sans groupe`);
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`public/assets/${famille}/${nom}.glb`, doc);
  const { periode_s, hauteur_m, rayon_m, commandes, collisions, collisions_par_etat, nacelle } = mv;
  for (const c of (commandes ?? []) as { nom: string; geste: string }[])
    c.geste = GESTES.find(([re]) => re.test(c.nom))?.[1] ?? c.geste;
  const plus = commandes && { titre: TITRES[nom], commandes, collisions, collisions_par_etat, nacelle }; // prettier-ignore
  tous[nom] = { periode_s, hauteur_m, rayon_m, ...plus, groupes: groupes.filter((g) => g.nom !== 'socle') }; // prettier-ignore
  console.log(`${nom} : ${groupes.length} groupes, ${triangles} triangles`);
}
writeFileSync(SORTIE, JSON.stringify(tous) + '\n');
