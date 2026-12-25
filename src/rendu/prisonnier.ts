import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { DIAPASON } from '../config/valeurs';
import type { Prisonnier } from '../monde/mondes/prisonnier';
import { type Vec3, scale, sub } from '../physics/vec3';
import { tubes } from './structures';

const N = 40;

/** Anneaux concentriques cousus entre eux : (rayon, hauteur, couleur RGBA). */
function coupe(p: Prisonnier, c: Vec3, anneaux: [number, number, number[]][]): VertexData {
  const [pos, col, idx, nor]: number[][] = [[], [], [], []];
  for (const [r, y, k] of anneaux)
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * 2 * Math.PI;
      const v = sub(p.pt(r * Math.cos(a), y, r * Math.sin(a)), c);
      pos!.push(v.x, v.y, v.z);
      col!.push(...k);
    }
  for (let j = 0; j + 1 < anneaux.length; j++)
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i;
      idx!.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1);
    }
  VertexData.ComputeNormals(pos!, idx!, nor!);
  const v = new VertexData();
  v.positions = pos!;
  v.normals = nor!;
  v.colors = col!;
  v.indices = idx!;
  return v;
}

/** Le pan de quartz clair, la chambre qu'il éclaire et le Prisonnier. Tout reste immobile. */
export function dessinerPrisonnier(scene: Scene, p: Prisonnier, parent: TransformNode): void {
  const { pan_m: R, fond_m: H } = DIAPASON.prisonnier;
  const c = scale(p.n, p.R + p.h);
  const poser = (nom: string, v: VertexData, m: StandardMaterial): Mesh => {
    const x = new Mesh(nom, scene);
    v.applyToMesh(x);
    x.material = m;
    x.position.set(c.x, c.y, c.z);
    x.parent = parent;
    x.isPickable = false;
    return x;
  };
  const mat = (nom: string): StandardMaterial => {
    const m = new StandardMaterial(nom, scene);
    m.specularColor = Color3.Black();
    m.backFaceCulling = false;
    return m;
  };
  // La chambre : le cristal s'assombrit avec la profondeur, et luit sous le corps.
  const creux = mat('mat-prisonnier-creux');
  creux.disableLighting = true;
  creux.emissiveColor = Color3.White();
  poser(
    'balises-prisonnier-creux',
    coupe(p, c, [
      [R - 0.82, 0.01, [0.5, 0.52, 0.78, 1]],
      [R - 0.85, -0.8, [0.34, 0.37, 0.66, 1]],
      [R - 0.95, -2, [0.2, 0.23, 0.48, 1]],
      [R - 1, -H - 0.2, [0.14, 0.17, 0.4, 1]],
      [1.3, -H - 0.6, [0.24, 0.3, 0.58, 1]],
      [0, -H - 0.7, [0.4, 0.48, 0.8, 1]],
    ]),
    creux,
  );
  const corps = mat('mat-prisonnier');
  corps.disableLighting = true;
  corps.emissiveColor = Color3.White();
  const segs = p.corps();
  // Le corps a pris la teinte du cristal ; la lumière vient d'en haut, à travers le pan.
  const chair = corps.clone('mat-prisonnier-corps');
  chair.disableLighting = false;
  chair.emissiveColor = new Color3(0.36, 0.42, 0.66);
  chair.diffuseColor = new Color3(0.34, 0.38, 0.52);
  poser('balises-prisonnier', tubes(segs.filter((s) => s.matiere !== 'lueur'), c), chair); // prettier-ignore
  const or = corps.clone('mat-prisonnier-fil');
  or.emissiveColor = new Color3(1, 0.78, 0.45);
  poser('balises-prisonnier-fil', tubes(segs.filter((s) => s.matiere === 'lueur'), c), or); // prettier-ignore
  const blanc = corps.clone('mat-prisonnier-felures');
  blanc.emissiveColor = new Color3(0.86, 0.86, 1);
  poser('balises-prisonnier-felures', tubes(p.felures(), c), blanc);
  corps.dispose();
  // Le pan : clair au milieu, givré au bord, où il recouvre la coupe du sol.
  const verre = mat('mat-prisonnier-pan');
  verre.specularColor = new Color3(0.5, 0.5, 0.6);
  verre.specularPower = 90;
  verre.emissiveColor = new Color3(0.3, 0.32, 0.44);
  const pan = poser(
    'balises-prisonnier-pan',
    coupe(p, c, [
      [0, 0.03, [0.7, 0.74, 0.95, 0.14]],
      [R - 1.5, 0.03, [0.7, 0.74, 0.95, 0.2]],
      [R - 1, 0.03, [0.75, 0.76, 0.95, 0.5]],
      [R - 0.8, 0.03, [0.72, 0.72, 0.9, 1]],
      [R + 0.5, 0.03, [0.6, 0.58, 0.8, 1]],
      [R + 0.7, -0.15, [0.5, 0.48, 0.7, 1]],
    ]),
    verre,
  );
  pan.hasVertexAlpha = true;
}
