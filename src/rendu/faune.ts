import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VILLAGE } from '../config/valeurs';
import type { Village } from '../monde/village/village';
import { alea } from '../monde/forme/bruit';
import { type Vec3, add, cross, length, normalize, scale, sub } from '../physics/vec3';

/**
 * Faune légère de Claie (EVO-06 S3) : six espèces sans comportement (décor vivant), chacune
 * **un maillage procédural en thin instances**, animé sur le processeur (quelques centaines de
 * matrices par image). Pas de shader maison : rien à maintenir en GLSL et en WGSL.
 *
 * - oiseaux-navettes : vol en huit au-dessus de la combe (clin d'œil à la Navette) ;
 * - insectes-lanternes : essaims lumineux autour des ruches et des lanternes, vifs la nuit ;
 * - papillons de pollen : dans les jardins et sur la Place, le jour ;
 * - poissons-rubans : sous la surface de la rivière, qui ondulent vers l'aval ;
 * - rongeurs-pelotes : petits bonds d'un point à l'autre ;
 * - escargots de résine : coquilles ambrées qui rampent très lentement.
 */
interface Espece {
  nom: string;
  mesh: Mesh;
  n: number;
  buf: Float32Array;
  /** Pose de l'instance i au temps t : position (corps), avant, échelle (0 = cachée). */
  pose(i: number, t: number, nuit: number): { p: Vec3; avant: Vec3; s: number; battement?: number };
}

const couleur = (scene: Scene, nom: string, hex: string, emissif = false): StandardMaterial => {
  const m = new StandardMaterial(`faune-${nom}`, scene);
  m.diffuseColor = Color3.FromHexString(hex);
  m.specularColor = Color3.Black();
  if (emissif) {
    m.emissiveColor = Color3.FromHexString(hex);
    m.disableLighting = true;
  }
  return m;
};

export class Faune {
  private readonly especes: Espece[] = [];
  private t = 0;
  private image = 0;
  private readonly centre: Vec3;

  constructor(
    scene: Scene,
    racine: TransformNode,
    private readonly village: Village,
  ) {
    const v = village;
    this.centre = v.pointSol(0, 0);
    const rnd = alea(0x5fa0e);
    const F = VILLAGE.faune;
    const props = (noms: string[]) =>
      v.props.filter((p) => noms.some((n) => p.def.id === `claie_prop_${n}`));
    const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)]!;
    // La hauteur du sol (relief bruité + combe) coûte cher : jamais par individu et par image.
    // Chaque individu garde celle de son foyer (ou de quelques points précalculés).
    const point = (x: number, z: number, h: number) => scale(v.repere.dir(x, z), v.rayon + h);

    // --- Oiseaux-navettes : lemniscates au-dessus de la combe.
    {
      const corps = CreateSphere('o', { diameter: 0.3, segments: 4 }, scene);
      corps.scaling.set(0.6, 0.5, 1.4);
      corps.bakeCurrentTransformIntoVertices();
      const ailes = CreateBox('a', { width: 1.1, height: 0.02, depth: 0.22 }, scene);
      const mesh = Mesh.MergeMeshes([corps, ailes], true)!;
      mesh.material = couleur(scene, 'oiseau', '#ece4cf');
      const prm = Array.from({ length: F.oiseaux }, () => ({
        cx: (rnd() - 0.5) * 120,
        cz: (rnd() - 0.5) * 120,
        a: 14 + rnd() * 14,
        h: 16 + rnd() * 20,
        w: (0.18 + rnd() * 0.12) * (rnd() < 0.5 ? -1 : 1),
        ph: rnd() * 6.28,
        sol: 0,
      }));
      for (const o of prm) o.sol = v.sol(o.cx, o.cz);
      this.ajouter('oiseaux', mesh, F.oiseaux, racine, (i, t) => {
        const o = prm[i]!;
        const u = o.ph + o.w * t;
        const x = o.cx + o.a * Math.sin(u);
        const z = o.cz + o.a * Math.sin(u) * Math.cos(u);
        const dx = o.a * Math.cos(u);
        const dz = o.a * Math.cos(2 * u);
        const b = v.repere.base(x, z);
        const avant = normalize(
          add(scale(b.e1, dx * Math.sign(o.w)), scale(b.e2, dz * Math.sign(o.w))),
        );
        const alt = o.h + Math.sin(t * 0.7 + o.ph) * 1.5;
        return {
          p: point(x, z, o.sol + alt),
          avant,
          s: 1,
          battement: 0.6 + 0.4 * Math.abs(Math.sin(t * 6 + o.ph)),
        };
      });
    }

    // --- Insectes-lanternes : essaims autour des ruches et des lanternes.
    {
      const mesh = CreateSphere('il', { diameter: 0.08, segments: 2 }, scene);
      mesh.material = couleur(scene, 'insecte', '#c8f59a', true);
      const foyers = props(['ruche', 'cage_insectes', 'lanterne_sol', 'mousse_coussin']);
      const prm = Array.from({ length: F.insectes }, () => {
        const f = foyers.length ? pick(foyers) : null;
        return {
          x: f ? f.x : 0,
          z: f ? f.z : 0,
          r: 0.6 + rnd() * 1.8,
          h: 0.4 + rnd() * 2,
          w: 0.6 + rnd() * 1.2,
          ph: rnd() * 6.28,
          sol: f ? length(f.origine) - v.rayon : v.sol(0, 0),
        };
      });
      this.ajouter('insectes', mesh, F.insectes, racine, (i, t, nuit) => {
        const o = prm[i]!;
        const u = o.ph + o.w * t;
        const x = o.x + o.r * Math.cos(u) + 0.3 * Math.sin(u * 2.3);
        const z = o.z + o.r * Math.sin(u * 0.8);
        const p = point(x, z, o.sol + o.h + 0.4 * Math.sin(u * 1.7));
        return { p, avant: v.repere.base(x, z).e1, s: 0.5 + 0.9 * nuit };
      });
    }

    // --- Papillons de pollen : deux ailes qui battent (échelle en x), le jour.
    {
      const mesh = CreateBox('pp', { width: 0.22, height: 0.005, depth: 0.12 }, scene);
      mesh.material = couleur(scene, 'papillon', '#d8b43a');
      const foyers = props([
        'bac_semis',
        'mousse_coussin',
        'fougere',
        'champignon_ombrelle',
        'banc',
      ]);
      const prm = Array.from({ length: F.papillons }, () => {
        const f = foyers.length ? pick(foyers) : null;
        return {
          x: f ? f.x : 0,
          z: f ? f.z : 0,
          r: 1 + rnd() * 3,
          w: 0.3 + rnd() * 0.5,
          ph: rnd() * 6.28,
          sol: f ? length(f.origine) - v.rayon : v.sol(0, 0),
        };
      });
      this.ajouter('papillons', mesh, F.papillons, racine, (i, t, nuit) => {
        const o = prm[i]!;
        const u = o.ph + o.w * t;
        const x = o.x + o.r * Math.sin(u) * Math.cos(u * 0.37);
        const z = o.z + o.r * Math.cos(u * 1.3);
        const b = v.repere.base(x, z);
        const p = point(x, z, o.sol + 0.6 + 0.5 * Math.abs(Math.sin(u * 2.1)));
        const avant = normalize(add(scale(b.e1, Math.cos(u)), scale(b.e2, -Math.sin(u * 1.3))));
        return {
          p,
          avant,
          s: 1 - nuit,
          battement: 0.15 + 0.85 * Math.abs(Math.sin(t * 14 + o.ph)),
        };
      });
    }

    // --- Poissons-rubans : dans le lit, sous la surface.
    {
      const mesh = CreateBox('pr', { width: 0.05, height: 0.1, depth: 0.6 }, scene);
      mesh.material = couleur(scene, 'poisson', '#6fb8b0');
      const L = v.combe.longueurRiviere;
      const prm = Array.from({ length: F.poissons }, () => ({
        u0: rnd() * L,
        lat: (rnd() - 0.5) * 4,
        w: 0.3 + rnd() * 0.5,
        ph: rnd() * 6.28,
      }));
      this.ajouter('poissons', mesh, F.poissons, racine, (i, t) => {
        const o = prm[i]!;
        const u = (((o.u0 + o.w * t) % L) + L) % L;
        const [ax, az] = v.combe.pointRiviere(u);
        const [bx, bz] = v.combe.pointRiviere(Math.min(L, u + 0.5));
        const tx = bx - ax;
        const tz = bz - az;
        const l = Math.hypot(tx, tz) || 1;
        const lat = o.lat * 0.8 + 0.3 * Math.sin(t * 0.8 + o.ph);
        const x = ax - (tz / l) * lat;
        const z = az + (tx / l) * lat;
        const b = v.repere.base(x, z);
        const ondule = 0.35 * Math.sin(t * 5 + o.ph);
        const avant = normalize(
          add(scale(b.e1, tx / l + (-tz / l) * ondule), scale(b.e2, tz / l + (tx / l) * ondule)),
        );
        const p = scale(b.n, v.rayon + v.combe.niveauEau(u) - 0.25);
        return { p, avant, s: 1 };
      });
    }

    // --- Rongeurs-pelotes : bonds entre points proches d'un foyer.
    {
      const mesh = CreateSphere('rp', { diameter: 0.3, segments: 4 }, scene);
      mesh.material = couleur(scene, 'rongeur', '#b89a6a');
      const foyers = props(['tas_gerbes', 'panier_grand', 'souche', 'gerbe_osier', 'bac_semis']);
      const prm = Array.from({ length: F.rongeurs }, () => {
        const f = foyers.length ? pick(foyers) : null;
        return { x: f ? f.x : 0, z: f ? f.z : 0, ph: rnd() * 100, k: -1, h0: 0, h1: 0 };
      });
      this.ajouter('rongeurs', mesh, F.rongeurs, racine, (i, t) => {
        const o = prm[i]!;
        // Un bond de 0,6 s toutes les 2 s, vers un point pseudo-aléatoire du foyer.
        const k = Math.floor((t + o.ph) / 2);
        const f = (t + o.ph) / 2 - k;
        const pt = (j: number) => {
          const a = Math.sin(j * 12.9898 + i * 78.233) * 43758.5453;
          const r = a - Math.floor(a);
          return [o.x + 2.5 * Math.cos(r * 6.28), o.z + 2.5 * Math.sin(r * 6.28)] as const;
        };
        const [x0, z0] = pt(k);
        const [x1, z1] = pt(k + 1);
        if (o.k !== k) {
          o.h0 = o.k === k - 1 ? o.h1 : v.sol(x0, z0);
          o.h1 = v.sol(x1, z1);
          o.k = k;
        }
        const s = Math.min(1, f / 0.3);
        const x = x0 + (x1 - x0) * s;
        const z = z0 + (z1 - z0) * s;
        const b = v.repere.base(x, z);
        const avant = normalize(add(scale(b.e1, x1 - x0 + 1e-3), scale(b.e2, z1 - z0)));
        const h = o.h0 + (o.h1 - o.h0) * s;
        return {
          p: point(x, z, h + 0.13 + 0.35 * Math.sin(Math.PI * Math.min(1, s))),
          avant,
          s: 1,
        };
      });
    }

    // --- Escargots de résine : quelques centimètres par seconde.
    {
      const coquille = CreateSphere('ec', { diameter: 0.14, segments: 4, slice: 0.55 }, scene);
      const pied = CreateBox('ep', { width: 0.05, height: 0.03, depth: 0.2 }, scene);
      pied.position.y = -0.01;
      pied.bakeCurrentTransformIntoVertices();
      const mesh = Mesh.MergeMeshes([coquille, pied], true)!;
      mesh.material = couleur(scene, 'escargot', '#d9a032');
      const foyers = props(['mousse_coussin', 'lichen_rocher', 'roseaux', 'fougere', 'souche']);
      const prm = Array.from({ length: F.escargots }, () => {
        const f = foyers.length ? pick(foyers) : null;
        const x = f ? f.x + 1 : 0;
        const z = f ? f.z : 0;
        const anneau = Array.from({ length: 17 }, (_, k) =>
          v.sol(
            x + 1.2 * Math.cos((k / 16) * 2 * Math.PI),
            z + 1.2 * Math.sin((k / 16) * 2 * Math.PI),
          ),
        );
        return { x, z, w: 0.01 + rnd() * 0.01, ph: rnd() * 6.28, anneau };
      });
      this.ajouter('escargots', mesh, F.escargots, racine, (i, t) => {
        const o = prm[i]!;
        const u = o.ph + o.w * t;
        const x = o.x + 1.2 * Math.cos(u);
        const z = o.z + 1.2 * Math.sin(u);
        const b = v.repere.base(x, z);
        const avant = normalize(add(scale(b.e1, -Math.sin(u)), scale(b.e2, Math.cos(u))));
        const a = ((((u / (2 * Math.PI)) % 1) + 1) % 1) * 16;
        const k = Math.floor(a);
        const h = o.anneau[k]! + (o.anneau[k + 1]! - o.anneau[k]!) * (a - k);
        return { p: point(x, z, h + 0.04), avant, s: 1 };
      });
    }
  }

  private ajouter(
    nom: string,
    mesh: Mesh,
    n: number,
    racine: TransformNode,
    pose: Espece['pose'],
  ): void {
    mesh.name = `imp-faune-${nom}`;
    mesh.parent = racine;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    const buf = new Float32Array(16 * n);
    mesh.thinInstanceSetBuffer('matrix', buf, 16, false);
    this.especes.push({ nom, mesh, n, buf, pose });
  }

  /** `cam` : caméra dans le repère du corps ; `nuit` ∈ [0, 1]. */
  mettreAJour(dt: number, cam: Vec3, nuit: number, actif: boolean): void {
    const centre = this.centre;
    const proche =
      actif && length(sub(cam, centre)) < VILLAGE.rayonCombe_m + VILLAGE.fauneVisible_m;
    for (const e of this.especes) e.mesh.setEnabled(proche);
    if (!proche) return;
    this.t += dt;
    // Une espèce sur deux à chaque image (30 Hz par espèce) : moitié moins de calcul et de
    // déchets pour le ramasse-miettes, sans différence visible pour d'aussi petites bêtes.
    this.image++;
    for (const [k, e] of this.especes.entries()) {
      if ((k + this.image) % 2) continue;
      for (let i = 0; i < e.n; i++) {
        const { p, avant, s, battement } = e.pose(i, this.t, nuit);
        const up = normalize(p);
        const z = normalize(
          sub(avant, scale(up, avant.x * up.x + avant.y * up.y + avant.z * up.z)),
        );
        const x = cross(up, z);
        const sx = s * (battement ?? 1);
        const o = i * 16;
        const b = e.buf;
        b[o] = x.x * sx;
        b[o + 1] = x.y * sx;
        b[o + 2] = x.z * sx;
        b[o + 3] = 0;
        b[o + 4] = up.x * s;
        b[o + 5] = up.y * s;
        b[o + 6] = up.z * s;
        b[o + 7] = 0;
        b[o + 8] = z.x * s;
        b[o + 9] = z.y * s;
        b[o + 10] = z.z * s;
        b[o + 11] = 0;
        b[o + 12] = p.x;
        b[o + 13] = p.y;
        b[o + 14] = p.z;
        b[o + 15] = 1;
      }
      e.mesh.thinInstanceBufferUpdated('matrix');
    }
  }

  /** Nombre d'espèces et d'individus (tests, diagnostics). */
  get effectifs(): Record<string, number> {
    return Object.fromEntries(this.especes.map((e) => [e.nom, e.n]));
  }

  dispose(): void {
    for (const e of this.especes) e.mesh.dispose();
  }
}
