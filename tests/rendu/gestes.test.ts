import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { expect, it } from 'vitest';
import { distance, v3 } from '../../src/physics/vec3';
import { GESTES_ECRITS } from '../../src/pnj/gestes/catalogue';
import { OUTILS } from '../../src/pnj/gestes/outils';
import { type Couche, paume } from '../../src/pnj/gestes/pose';
import { OS_GESTE, Pose, compose, miroir } from '../../src/pnj/gestes/squelette';
import { PoseurDeGestes } from '../../src/rendu/gestes';
import { ossature } from '../pnj/ossature';

it('les os reçoivent le geste, l’objet tenu ne se lâche pas pour une réaction, puis tout est rendu', async () => {
  const s = await ossature('jonc');
  const scene = new Scene(new NullEngine());
  const noeuds = new Map<string, TransformNode>();
  OS_GESTE.forEach((nom, i) => {
    const { p, q } = miroir(s.repos[i]!);
    const n = new TransformNode(nom, scene);
    n.position.set(p.x, p.y, p.z);
    n.rotationQuaternion = new Quaternion(q.x, q.y, q.z, q.w);
    if (i) n.parent = noeuds.get(OS_GESTE[s.parent[i]!]!)!;
    noeuds.set(nom, n);
  });
  const etat = () =>
    [...noeuds.values()].map((n) => [...n.position.asArray(), ...n.rotationQuaternion!.asArray()]);
  const repos = etat();
  const poseur = PoseurDeGestes.pour(noeuds)!;
  const porte: Couche = { geste: GESTES_ECRITS.porter!, t: 9, reste: 50, outil: OUTILS.panier };
  const reaction: Couche = {
    geste: {
      id: 'salut', duree: 1, boucle: false, fondu: 0.2, corps: 'bras',
      cles: [{ t: 0, mains: { d: { p: [0.3, 1.1, 0.1], doigts: [0, 1, 0], paume: [0, 0, 1] } } }],
    },
    t: 1,
    reste: 1,
  }; // prettier-ignore
  const r = { profil: { tempo: 1, amplitude: 1, voute: 0.1 }, regard: [0.2, 0.1] } as const;
  const lire = (): Pose => {
    const pose = new Pose(s);
    OS_GESTE.forEach((nom, i) => {
      const [p, q] = [noeuds.get(nom)!.position, noeuds.get(nom)!.rotationQuaternion!];
      pose.l[i] = miroir({ p: v3(p.x, p.y, p.z), q: { x: q.x, y: q.y, z: q.z, w: q.w } });
    });
    pose.calculer(true);
    return pose;
  };
  for (const reagit of [null, reaction]) {
    const objet = poseur.poser(porte, reagit, r)!;
    const pose = lire();
    for (const c of ['g', 'd'] as const) {
      const prise = v3(...OUTILS.panier!.prises[c]!.p);
      const { p } = compose(objet, { p: prise, q: { x: 0, y: 0, z: 0, w: 1 } });
      expect(distance(p, paume(pose, c))).toBeLessThan(0.03);
    }
    poseur.rendre();
    etat().forEach((l, i) => l.forEach((x, k) => expect(x).toBeCloseTo(repos[i]![k]!, 12)));
  }
  // Les mains libres, la même réaction lève bien la main droite.
  poseur.poser(null, reaction, r);
  expect(paume(lire(), 'd').y).toBeGreaterThan(1);
});
