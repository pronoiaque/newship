/**
 * La glace qui entoure la tour habitée de Lisière (EVO-17c). Le sol n'est qu'une surface : par les
 * fenêtres des étages enfouis on verrait le ciel. Cette chemise y met la glace, claire en haut, bleue
 * et sombre au fond. Elle suit la fonte : le jour entre dans la tour étage par étage.
 */
import type { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { BATIR, LISIERE_CITE } from '../config/valeurs';
import type { CiteLisiere } from '../monde/mondes/lisiereCite';
import { qAxeAngle } from '../physics/quat';
import { type Vec3, v3 } from '../physics/vec3';
import { VueBatis } from './batir';

export class VueCite {
  private readonly chemise: Mesh;
  /** L'anneau de l'Observatoire, et ce qui le fait tourner. */
  private readonly axe: TransformNode;
  private readonly anneau: VueBatis;

  constructor(
    scene: Scene,
    private readonly cite: CiteLisiere,
    parent: TransformNode,
  ) {
    const m = new StandardMaterial('mat-chemise-glace', scene);
    m.specularColor = Color3.Black();
    m.disableLighting = true;
    m.emissiveColor = Color3.White();
    m.backFaceCulling = false;
    this.chemise = new Mesh('balises-chemise-glace', scene);
    chemise(LISIERE_CITE.chemise_m).applyToMesh(this.chemise);
    const { q } = cite.tour.pose;
    this.chemise.rotationQuaternion = new Quaternion(q.x, q.y, q.z, q.w);
    this.chemise.material = m;
    this.chemise.parent = parent;
    this.chemise.isPickable = false;
    this.axe = new TransformNode('axe-observatoire', scene);
    this.axe.parent = parent;
    this.anneau = new VueBatis(scene, cite.observatoire.anneau, this.axe);
  }

  /** `cam` : l'œil dans le repère du corps. */
  mettreAJour(cam: Vec3, t: number): void {
    const { observatoire } = this.cite;
    const q = qAxeAngle(observatoire.n, -observatoire.angle(t));
    (this.axe.rotationQuaternion ??= new Quaternion()).set(q.x, q.y, q.z, q.w);
    this.anneau.mettreAJour(observatoire.versAnneau(cam, t), t);
    const g = this.cite.glace(t);
    const vu = g > 0.05 && this.cite.tour.loin(cam) < BATIR.interieur_m;
    this.chemise.setEnabled(vu);
    if (!vu) return;
    // Son bord descend avec la glace ; ce qui passe sous la rue est derrière la roche.
    const p = this.cite.tour.versCorps(v3(0, g - 0.1));
    this.chemise.position.set(p.x, p.y, p.z);
  }
}

/** Un tube ouvert, de son bord (0) vers le bas ; la clarté se perd avec la profondeur. */
function chemise(r: number): VertexData {
  const [n, m, haut] = [48, 14, 25];
  const vd = new VertexData();
  const [positions, couleurs, indices]: [number[], number[], number[]] = [[], [], []];
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 2 * Math.PI;
      const y = (j / m) * haut;
      positions.push(r * Math.cos(a), -y, r * Math.sin(a));
      const jour = Math.exp(-y / 7);
      // Des veines plus claires, comme dans un vieux glacier.
      const veine = 0.06 * Math.sin(a * 9 + y * 0.8) * Math.sin(a * 4 - y * 1.7);
      couleurs.push(0.1 + 0.5 * jour + veine, 0.2 + 0.55 * jour + veine, 0.32 + 0.5 * jour + veine, 1); // prettier-ignore
      if (i < n && j < m) {
        const k = j * (n + 1) + i;
        indices.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
      }
    }
  vd.positions = positions;
  vd.colors = couleurs;
  vd.indices = indices;
  return vd;
}
