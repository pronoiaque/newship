import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { fileURLToPath } from 'node:url';
import { qSlerp } from '../../src/physics/quat';
import { type Local, OS_GESTE, Pose, Squelette, miroir } from '../../src/pnj/gestes/squelette';

const chemin = (f: string): string =>
  fileURLToPath(new URL(`../../public/assets/personnages/${f}.glb`, import.meta.url));
const lire = async (f: string) => {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  return io.read(chemin(f));
};
const vec = (a: number[]) => ({ x: a[0]!, y: a[1]!, z: a[2]! });
const quat = (a: number[]) => ({ x: a[0]!, y: a[1]!, z: a[2]!, w: a[3]! });

/** Ossature lue dans le vrai modèle d'un habitant. */
export async function ossature(modele: string): Promise<Squelette> {
  const d = await lire(`habitants/${modele}`);
  const noeuds = new Map(d.getRoot().listNodes().map((n) => [n.getName(), n])); // prettier-ignore
  return new Squelette((os) => {
    const n = noeuds.get(os)!;
    const parent = n.getParentNode()?.getName() ?? null;
    return {
      parent: os === 'root' ? null : parent,
      local: { p: vec(n.getTranslation()), q: quat(n.getRotation()) },
    };
  });
}

/** Animations de fond : écrit la pose du clip `nom` à l'instant t (s). */
export async function clips(): Promise<(pose: Pose, nom: string, t: number) => void> {
  const d = await lire('vannier/vannier_anims');
  type Piste = { i: number; quoi: string; t: Float32Array; v: number[][] };
  const pistes = new Map<string, Piste[]>();
  for (const a of d.getRoot().listAnimations())
    pistes.set(
      a.getName(),
      a.listChannels().flatMap((c) => {
        const i = OS_GESTE.indexOf(c.getTargetNode()!.getName());
        const s = c.getSampler()!;
        const out = s.getOutput()!;
        if (i < 0 || c.getTargetPath() === 'scale') return [];
        return [
          {
            i,
            quoi: c.getTargetPath()!,
            t: new Float32Array(s.getInput()!.getArray()!),
            v: Array.from({ length: out.getCount() }, (_, k) => out.getElement(k, [])),
          },
        ];
      }),
    );
  return (pose, nom, t) => {
    const locaux: Local[] = pose.s.repos.map(miroir);
    for (const p of pistes.get(nom)!) {
      const fin = p.t[p.t.length - 1]!;
      const u = fin > 0 ? t % fin : 0;
      let k = 0;
      while (k + 2 < p.t.length && p.t[k + 1]! <= u) k++;
      const [a, b] = [p.v[k]!, p.v[Math.min(k + 1, p.v.length - 1)]!];
      const e = p.t.length > 1 ? (u - p.t[k]!) / (p.t[k + 1]! - p.t[k]!) : 0;
      if (p.quoi === 'rotation') locaux[p.i]!.q = qSlerp(quat(a), quat(b), Math.max(0, e));
      else locaux[p.i]!.p = vec(a.map((x, j) => x + (b[j]! - x) * Math.max(0, e)));
    }
    locaux.forEach((l, i) => (pose.l[i] = miroir(l)));
    pose.calculer();
  };
}
