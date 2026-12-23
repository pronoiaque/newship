import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MAQUETTE } from '../config/valeurs';
import { AXES, construireCerceau, dansCabine, rayonPerle, surMaquette } from '../modeles/maquette';
import { type Maillage, Modele, anneau } from '../modeles/maillage';
import type { Rails } from '../monde/rails';
import { type Vec3, add, cross, length, normalize, scale, sub, v3 } from '../physics/vec3';
import type { MatieresNasse } from './matieresNasse';

/** Gabarits de taille 1, déformés puis recopiés dans le tampon à chaque mise à jour. */
function gabarit(f: (m: Modele<'x'>) => void): Maillage {
  const m = new Modele<'x'>();
  f(m);
  return m.part('x');
}

/**
 * Carte de bord : la maquette du système, en fil et perles, dans son cerceau de laiton. Chaque
 * perle suit la vraie position de son monde ; une bague et un fil rouge désignent la cible depuis
 * l'aiguille rouge, qui est la Nasse. Deux dessins, et rien du tout loin de la cabine.
 */
export class MaquetteSysteme {
  private readonly mobile: Mesh;
  private readonly pos: Float32Array;
  private readonly nor: Float32Array;
  private readonly perle = gabarit((m) => m.bloc('x', v3(), v3(1, 1, 1), undefined, 1, 5));
  private readonly bague = gabarit((m) =>
    m.tube('x', anneau(v3(), v3(1), v3(0, 1), 20), 0.14, 5, true),
  );
  private readonly fil = gabarit((m) => m.tube('x', [v3(), v3(0, 0, 1)], 1, 4));
  private readonly aiguille = gabarit((m) =>
    m.tour(
      'x',
      v3(),
      v3(0, 0, 1),
      [
        [0.02, -0.5],
        [0.3, -0.42],
        [0.3, -0.1],
        [0.01, 1],
      ],
      8,
    ),
  );
  private readonly rayons: number[];
  private dernier = -Infinity;
  readonly meshes: Mesh[];

  constructor(
    scene: Scene,
    support: TransformNode,
    matieres: MatieresNasse,
    private readonly rails: Rails,
  ) {
    const orbites = rails.ids
      .filter((id) => rails.def(id).parents[0] === 'veilleuse')
      .map((id) => {
        // Orbite circulaire : le cercle entier ; sinon, le chemin parcouru pendant la boucle.
        const p0 = rails.position(id, 0);
        if (rails.def(id).rail.type === 'cercle') {
          const r = Math.hypot(p0.x, p0.z);
          return Array.from({ length: 49 }, (_, i) => {
            const a = (i / 48) * 2 * Math.PI;
            return v3(r * Math.cos(a), 0, r * Math.sin(a));
          });
        }
        return Array.from({ length: 61 }, (_, i) => rails.position(id, (i / 60) * rails.duree));
      })
      .filter((o) => o.some((p) => length(sub(p, o[0]!)) > 1500));
    const fixes = matieres.poser(construireCerceau(orbites), 'v-int-cerceau', support);

    this.rayons = rails.ids.map((id) =>
      id === 'veilleuse' ? 0.014 : rayonPerle(rails.def(id).rayon),
    );
    const couleurs: number[] = [];
    const indices: number[] = [];
    const ajouter = (g: Maillage, c: Color3): void => {
      const base = couleurs.length / 4;
      for (let i = 0; i < g.positions.length / 3; i++) couleurs.push(c.r, c.g, c.b, 1);
      for (const i of g.indices) indices.push(base + i);
    };
    for (const id of rails.ids)
      ajouter(
        this.perle,
        id === 'veilleuse'
          ? new Color3(2.2, 1.7, 1.05)
          : Color3.Lerp(
              Color3.FromHexString(rails.def(id).palette[0] ?? '#cccccc'),
              Color3.White(),
              0.06,
            ),
      );
    const rouge = Color3.FromHexString('#e0402a');
    ajouter(this.bague, rouge);
    ajouter(this.fil, rouge);
    ajouter(this.fil, rouge);
    ajouter(this.aiguille, rouge);
    this.pos = new Float32Array((couleurs.length / 4) * 3);
    this.nor = new Float32Array(this.pos.length);
    this.mobile = new Mesh('v-int-maquette', scene);
    const v = new VertexData();
    v.positions = this.pos;
    v.normals = this.nor;
    v.colors = couleurs;
    v.indices = indices;
    v.applyToMesh(this.mobile, true);
    const m = new StandardMaterial('mat-maquette', scene);
    m.specularColor = new Color3(0.12, 0.12, 0.12);
    // Les perles de verre retiennent un peu de lumière : la carte se lit aussi dans le noir.
    m.emissiveColor = new Color3(0.3, 0.3, 0.3);
    this.mobile.material = m;
    this.mobile.parent = support;
    this.mobile.isPickable = false;
    this.mobile.alwaysSelectAsActiveMesh = true;
    this.meshes = [...fixes, this.mobile];
  }

  /** Recopie un gabarit déformé (origine et trois axes) à partir du sommet `base`. */
  private ecrire(g: Maillage, base: number, o: Vec3, a: Vec3, b: Vec3, c: Vec3): number {
    const { positions: P, normales: N } = g;
    for (let i = 0; i < P.length; i += 3) {
      const k = base * 3 + i;
      const [x, y, z] = [P[i]!, P[i + 1]!, P[i + 2]!];
      this.pos[k] = o.x + a.x * x + b.x * y + c.x * z;
      this.pos[k + 1] = o.y + a.y * x + b.y * y + c.y * z;
      this.pos[k + 2] = o.z + a.z * x + b.z * y + c.z * z;
      const [u, v, w] = [N[i]!, N[i + 1]!, N[i + 2]!];
      this.nor[k] = a.x * u + b.x * v + c.x * w;
      this.nor[k + 1] = a.y * u + b.y * v + c.y * w;
      this.nor[k + 2] = a.z * u + b.z * v + c.z * w;
    }
    return base + P.length / 3;
  }

  /**
   * `maintenant` en s (horloge murale) ; `vaisseau` et `avant` dans le repère du système. Le calcul
   * se fait à `MAQUETTE.cadence_hz`, et seulement quand on est dans la cabine.
   */
  mettreAJour(
    maintenant: number,
    visible: boolean,
    t: number,
    vaisseau: Vec3,
    avant: Vec3,
    cible: string | null,
  ): void {
    for (const m of this.meshes) if (m.isEnabled(false) !== visible) m.setEnabled(visible);
    if (!visible || maintenant - this.dernier < 1 / MAQUETTE.cadence_hz) return;
    this.dernier = maintenant;
    const { droite, haut, normale } = AXES;
    const boule = (g: Maillage, base: number, o: Vec3, r: number): number =>
      this.ecrire(g, base, o, scale(droite, r), scale(haut, r), scale(normale, r));
    let k = 0;
    this.rails.ids.forEach((id, i) => {
      const r = this.rails.visible(id, t) ? this.rayons[i]! : 0;
      k = boule(this.perle, k, dansCabine(surMaquette(this.rails.position(id, t))), r);
    });
    // La Nasse : une aiguille rouge piquée au-dessus de la carte, pointée comme son nez.
    const pied = surMaquette(vaisseau);
    const nez = dansCabine(add(pied, v3(0, 0, 0.02)));
    const cap = Math.hypot(avant.x, avant.z) > 0.05 ? v3(avant.x, avant.z) : v3(0, 1);
    const d = normalize(add(scale(droite, cap.x), scale(haut, cap.y)));
    const lien = (g: number, a: Vec3, b: Vec3, r: number): number => {
      const c = sub(b, a);
      const x = scale(normalize(cross(Math.abs(c.y) > 0.9 * length(c) ? v3(1) : v3(0, 1), c)), r);
      return this.ecrire(this.fil, g, a, x, cross(normalize(c), x), c);
    };
    const ic = cible ? this.rails.ids.indexOf(cible) : -1;
    const pc = ic >= 0 ? dansCabine(surMaquette(this.rails.position(cible!, t))) : nez;
    k = boule(this.bague, k, pc, ic >= 0 ? this.rayons[ic]! * 1.35 + 0.0035 : 0);
    k = lien(k, nez, ic >= 0 ? pc : add(nez, scale(d, 1e-4)), 0.0014);
    k = lien(k, dansCabine(pied), nez, 0.0014);
    const T = 0.021;
    const x = scale(cross(normale, d), T);
    this.ecrire(this.aiguille, k, nez, x, scale(normale, T), scale(d, T));
    this.mobile.updateVerticesData(VertexBuffer.PositionKind, this.pos);
    this.mobile.updateVerticesData(VertexBuffer.NormalKind, this.nor);
  }
}
