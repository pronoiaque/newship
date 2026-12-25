/**
 * L'Ombrelle (EVO-15, `docs/mondes/ombrelle.md`) : un pétale noir devant la Veilleuse, bordé d'un
 * liseré blanc, dont le cône d'ombre rétrécit de 55 à 14 m à mesure que l'étoile gonfle.
 *
 * Repère local :
 * - origine (0, 0, 0) : centre du plan du bord de la voile ;
 * - −Z : vers la Veilleuse ;
 * - +Z : axe du cône d'ombre (nacelle à z = +156 m) ;
 * - X, Y : plan de la voile.
 */
import { OMBRELLE } from '../../config/valeurs';
import { type Quat, qRegard } from '../../physics/quat';
import { type Vec3, length, v3 } from '../../physics/vec3';
import type { RGB, Volume } from '../forme/formes';
import { aireIntersectionCercles, eclairement, rayonOmbrePleine } from '../ombres';
import type { Rails } from '../rails';

const O = OMBRELLE;
const TAU = 2 * Math.PI;
const sat = (x: number): number => Math.min(1, Math.max(0, x));
const lisse = (x: number): number => {
  const c = sat(x);
  return c * c * (3 - 2 * c);
};

/** Disque occulteur de la voile, centré à l'origine, face à l'étoile (−Z). */
const VOILE_DISQUE = {
  type: 'disque' as const,
  centre: v3(0, 0, 0),
  normale: v3(0, 0, -1),
  rayon: O.voileRayon_m,
};

/** Oriente l'Ombrelle : sa voile (−Z) fait face à la Veilleuse, son axe +Z s'en éloigne. */
export function orientationOmbrelle(pos: Vec3): Quat {
  return qRegard(pos, v3(0, 1, 0));
}

/** Profondeur z (m) de la toile au rayon `r` (convexe vers l'étoile, bord exactement à z = 0). */
export function zVoile(r: number): number {
  const k = Math.min(1, r / O.voileRayon_m);
  return -O.voileFleche_m * (1 - k * k);
}

/**
 * **Une seule fonction** pour l'éclairement derrière la voile : fraction [0, 1] du disque solaire
 * visible depuis le point local `p` (étoile à `(0, 0, −dE)` de rayon `rE`).
 * Même formule exacte écrite en GLSL et WGSL dans `src/rendu/materiaux/ombrelle.ts`.
 */
export function eclairementOmbrelle(p: Vec3, rE: number, dE: number): number {
  const rhoP = Math.hypot(p.x, p.y);
  if (p.z <= zVoile(rhoP)) return 1;
  const etoile = v3(0, 0, -dE);
  const pEval = p.z > 0.05 ? p : v3(p.x, p.y, 0.05);
  const base = eclairement(pEval, etoile, rE, [VOILE_DISQUE]);
  // Déchirure (om9) : disque de 9 m percé dans le bord de la voile (strictement dans le rayon 120 m).
  const denom = pEval.z + dE;
  const qx = (pEval.x * dE) / denom;
  const qy = (pEval.y * dE) / denom;
  const rS = (rE * pEval.z) / denom;
  if (rS <= 1e-4) return base;
  const dTrou = Math.hypot(qx, qy - O.dechirureDist_m);
  const trou = aireIntersectionCercles(rS, O.dechirureRayon_m, dTrou) / (Math.PI * rS * rS);
  return sat(base + trou);
}

/** Dose de brûlure ajoutée (ou refroidie dans l'ombre) pendant `dt` s ; 1 : mort / surchauffe. */
export function pasSoleilOmbrelle(dt: number, ecl: number, dose: number): number {
  if (ecl <= O.seuilSoleil) return Math.max(0, dose - dt / O.apaisement_s);
  const k = sat((ecl - O.seuilSoleil) / (O.pleinSoleil - O.seuilSoleil));
  return Math.min(1, dose + (dt * (0.25 + 0.75 * k)) / O.mortel_s);
}

/** Cylindre aligné sur Z, centré en (cx, cy, cz), rayon r, demi-longueur hz (1-Lipschitz). */
const cylZ = (p: Vec3, cx: number, cy: number, cz: number, r: number, hz: number): number => {
  const dx = Math.hypot(p.x - cx, p.y - cy) - r;
  const dz = Math.abs(p.z - cz) - hz;
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
};

/** Boîte exacte centrée en (cx, cy, cz) de demi-côtés (hx, hy, hz). */
const boite = (p: Vec3, cx: number, cy: number, cz: number, hx: number, hy: number, hz: number): number => {
  const dx = Math.abs(p.x - cx) - hx;
  const dy = Math.abs(p.y - cy) - hy;
  const dz = Math.abs(p.z - cz) - hz;
  return Math.min(Math.max(dx, dy, dz), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0));
}; // prettier-ignore

/** Segment de capsule entre a et b de rayon r. */
function capsule(p: Vec3, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number): number {
  const pax = p.x - ax;
  const pay = p.y - ay;
  const paz = p.z - az;
  const bax = bx - ax;
  const bay = by - ay;
  const baz = bz - az;
  const h = sat((pax * bax + pay * bay + paz * baz) / Math.max(1e-6, bax * bax + bay * bay + baz * baz));
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - r;
} // prettier-ignore

/** Points de la rampe courbe reliant la nacelle principale (z = 156) à la galerie haute (z = 148). */
const RAMPE_PTS: readonly Vec3[] = Array.from({ length: 10 }, (_, i) => {
  const u = i / 9;
  const a = 0.08 + u * 2.02;
  const r = 16.5;
  return v3(
    r * Math.cos(a),
    r * Math.sin(a),
    O.nacelle_m + (O.etageHaut_m - O.nacelle_m) * u + 1.0,
  );
});

/** Points de la rampe reliant la nacelle principale (z = 156) à la chambre basse (z = 164). */
const RAMPE_BAS_PTS: readonly Vec3[] = Array.from({ length: 7 }, (_, i) => {
  const u = i / 6;
  return v3(-13.5 + u * 3.0, -4.0 - u * 6.5, O.nacelle_m + (O.etageBas_m - O.nacelle_m) * u + 1.0);
});

/** Ancres des 14 lieux de l'Ombrelle. */
function construireAncres(): Map<string, Vec3> {
  const m = new Map<string, Vec3>();
  // Face noire de la voile, tout en haut du mât.
  m.set('om1', v3(0, -10, 2.5));
  // Quai d'ombre (r = 44 m) : sort de l'ombre à 18:00.
  m.set('om2', v3(O.quai_m, 0, O.nacelle_m));
  // Ateliers / salles sur le pont principal.
  m.set('om3', v3(20, 18, O.nacelle_m));
  m.set('om4', v3(-20, 18, O.nacelle_m));
  // Hublot d'observation du Canal de matière, galerie haute (z = 148).
  m.set('om5', v3(0, -15.5, O.etageHaut_m));
  m.set('om6', v3(-19, -19, O.nacelle_m));
  m.set('om7', v3(19, -19, O.nacelle_m));
  m.set('om8', v3(0, 14.5, O.etageHaut_m));
  // Voile déchirée : passerelle juste sous la déchirure de 9 m, à l'abri derrière la toile.
  m.set('om9', v3(0, 102, 2.0));
  m.set('om10', v3(14, -6, O.etageHaut_m));
  // Ateliers sud et nord : touchés vers 20:00 (28 m).
  m.set('om11', v3(0, -28, O.nacelle_m));
  m.set('om12', v3(0, 28, O.nacelle_m));
  // Salle basse sous om14.
  m.set('om13', v3(0, 5, O.etageBas_m));
  // Mesure finale (om14) : salle ronde centrale de 8 m, seule à l'ombre jusqu'à 21:59.
  m.set('om14', v3(0, 3.6, O.nacelle_m));
  return m;
}

/** 16 lanternes chaudes pour `PluginLampes` (exactement `LAMPES_MAX`). */
const LAMPES_OMBRELLE: readonly Vec3[] = [
  v3(0, 0, 151.0), // om14, lampe minuscule dans l'ombre
  v3(9.6, 0, 153.2),
  v3(-9.6, 0, 153.2),
  v3(0, 9.6, 153.2),
  v3(0, -9.6, 153.2),
  v3(20, 20, 153.2),
  v3(-20, 20, 153.2),
  v3(-20, -20, 153.2),
  v3(20, -20, 153.2),
  v3(O.quai_m, 7.6, 154.2),
  v3(O.quai_m, -7.6, 154.2),
  v3(0, -15.5, 146.2), // om5
  v3(0, 3.6, 48),
  v3(0, 3.6, 96),
  v3(0, -9, 3.5), // om1
  v3(0, 102, 3.5), // om9
];

export class Ombrelle {
  readonly ancres: ReadonlyMap<string, Vec3> = construireAncres();
  readonly lampes: readonly Vec3[] = LAMPES_OMBRELLE;
  /** Distance (m) de la station au centre de la Veilleuse. */
  readonly dE: number;

  constructor(private readonly rails: Rails) {
    this.dE = length(rails.position('ombrelle', 0));
  }

  /** Rayon (m) de la Veilleuse à l'instant `t`. */
  rayonEtoile(t: number): number {
    return this.rails.rayon('veilleuse', t);
  }

  /** Rayon analytique (m) du cône d'ombre pleine à la distance `z` derrière la voile. */
  rayonOmbre(t: number, z = O.nacelle_m): number {
    return rayonOmbrePleine(O.voileRayon_m, this.rayonEtoile(t), this.dE, z);
  }

  /** **Source unique** : fraction [0, 1] du disque solaire visible au point local `p`. */
  eclairement(p: Vec3, t: number): number {
    return eclairementOmbrelle(p, this.rayonEtoile(t), this.dE);
  }

  /** Zone de semis décoratif (la nacelle seule : la face brûlée de la voile reste nue). */
  readonly centreDecor: Vec3 = v3(0, 0, O.nacelle_m);
  readonly rayonDecor: number = 60;

  /**
   * Zone de la station (voile arrière, mât, nacelle, bras et rai de om9) où la morsure thermique
   * s'applique : on ne brûle pas encore en approche spatiale loin devant la voile.
   */
  expose(p: Vec3): boolean {
    return p.z >= -2 && p.z <= O.etageBas_m + 18 && Math.hypot(p.x, p.y) <= O.voileRayon_m + 8;
  }

  /** Clarté ambiante ressentie à la position locale `p` (pour la lumière du jour à l'œil). */
  clarte(p: Vec3, t: number): number {
    return this.eclairement(p, t);
  }

  /** Nacelle à trois niveaux, bras, Quai d'ombre, mât et passerelles (maillés par blocs). */
  nacelleEtMat(p: Vec3): number {
    const r = Math.hypot(p.x, p.y);
    // Garde-fou rapide loin de la station.
    if (p.z > 176 && r > 68) return Math.hypot(r - 58, p.z - 166) - 4;

    const Z = O.nacelle_m;
    // Pont principal (face de marche à z = 156, dalle de 2 m d'épaisseur).
    let d = cylZ(p, 0, 0, Z + 1.0, O.ateliersMax_m, 1.0);
    // Quatre bras radiaux jusqu'à 55 m (sortent de l'ombre après 17:00).
    d = Math.min(d, boite(p, 0, 0, Z + 1.0, O.bras_m, 5.2, 1.0));
    d = Math.min(d, boite(p, 0, 0, Z + 1.0, 5.2, O.bras_m, 1.0));
    // Quai d'ombre (om2) : plateau rond de 10 m centré à x = 44 m.
    d = Math.min(d, cylZ(p, O.quai_m, 0, Z + 1.0, O.quaiRayon_m, 1.0));

    // Salle ronde centrale om14 : rayon intérieur 8 m, mur épais 1,8 m, plafond à z = 148,5.
    const murExt = cylZ(p, 0, 0, 152.5, O.salleRayon_m + 1.8, 3.6);
    const salleVide = cylZ(p, 0, 0, 152.8, O.salleRayon_m, 3.2);
    // Quatre larges portes ouvertes selon ±X et ±Y.
    const porteX = boite(p, 0, 0, 153.6, O.salleRayon_m + 3.0, 2.3, 2.4);
    const porteY = boite(p, 0, 0, 153.6, 2.3, O.salleRayon_m + 3.0, 2.4);
    const salle = Math.max(murExt, -Math.min(salleVide, porteX, porteY));
    d = Math.min(d, salle);

    // Toit de om14 + terrasse haute (z = 148, épaisseur 1,8 m).
    const roof = cylZ(p, 0, 0, O.etageHaut_m + 0.9, 10.6, 0.9);
    const galerie = Math.max(
      cylZ(p, 0, 0, O.etageHaut_m + 0.9, 19.2, 0.9),
      -cylZ(p, 0, 0, O.etageHaut_m + 0.9, 11.4, 2.5),
    );
    // Balcon du hublot (om5) vers −Y.
    const balcon = boite(p, 0, -16.5, O.etageHaut_m + 0.9, 4.8, 3.4, 0.9);
    d = Math.min(d, roof, galerie, balcon);

    // Piliers de la couronne d'ateliers (ouverts pour voir la ligne de feu balayer les planchers).
    if (r > 18 && r < 36 && p.z > 149 && p.z < 157) {
      for (const a of [0.785, 2.356, 3.927, 5.498]) {
        const cx = 27.5 * Math.cos(a);
        const cy = 27.5 * Math.sin(a);
        for (const dr of [-4.0, 4.0]) {
          for (const dt of [-3.5, 3.5]) {
            const px = cx + dr * Math.cos(a) - dt * Math.sin(a);
            const py = cy + dr * Math.sin(a) + dt * Math.cos(a);
            d = Math.min(d, cylZ(p, px, py, 153.4, 1.0, 2.8));
          }
        }
        // Linteau léger de toile/bois au-dessus de chaque atelier.
        const lx = p.x * Math.cos(-a) - p.y * Math.sin(-a) - 27.5;
        const ly = p.x * Math.sin(-a) + p.y * Math.cos(-a);
        d = Math.min(d, boite(v3(lx, ly, p.z), 0, 0, 150.6, 5.2, 4.8, 0.8));
      }
    }

    // Niveau bas : chambre lanterne sous om14 (z = 164).
    const basSol = cylZ(p, 0, 0, O.etageBas_m + 0.9, 11.2, 0.9);
    const basPiliers = Math.min(
      cylZ(p, 9.2, 0, 161.0, 1.1, 3.2),
      cylZ(p, -9.2, 0, 161.0, 1.1, 3.2),
      cylZ(p, 0, 9.2, 161.0, 1.1, 3.2),
      cylZ(p, 0, -9.2, 161.0, 1.1, 3.2),
    );
    d = Math.min(d, basSol, basPiliers);

    // Rampes d'accès (haut et bas).
    if (p.z > 145 && p.z < 168 && r < 22) {
      for (let i = 0; i < RAMPE_PTS.length - 1; i++) {
        const a = RAMPE_PTS[i]!;
        const b = RAMPE_PTS[i + 1]!;
        d = Math.min(d, capsule(p, a.x, a.y, a.z, b.x, b.y, b.z, 1.7));
      }
      for (let i = 0; i < RAMPE_BAS_PTS.length - 1; i++) {
        const a = RAMPE_BAS_PTS[i]!;
        const b = RAMPE_BAS_PTS[i + 1]!;
        d = Math.min(d, capsule(p, a.x, a.y, a.z, b.x, b.y, b.z, 1.6));
      }
    }

    // Mât central jusqu'au moyeu de la voile, avec colliers de cordage.
    d = Math.min(
      d,
      capsule(p, 0, 0, -O.voileFleche_m + 1, 0, 0, O.etageHaut_m + 1.5, O.matRayon_m),
    );
    if (r < 6 && p.z > 10 && p.z < 146) {
      const k = Math.round(p.z / 24);
      if (k >= 1 && k <= 6) d = Math.min(d, cylZ(p, 0, 0, k * 24, 4.1, 0.9));
    }

    // Plateforme de lecture derrière le moyeu (om1) et près de la déchirure (om9).
    d = Math.min(d, cylZ(p, 0, -10, 3.2, 4.2, 0.9));
    d = Math.min(d, cylZ(p, 0, 102, 2.8, 3.8, 0.9));
    return d * 0.92;
  }

  /** Toile et nervures de la voile (exactement la courbe `zVoile(r)` dessinée par `VueOmbrelle`). */
  voileEtNervures(p: Vec3): number {
    const r = Math.hypot(p.x, p.y);
    const z0 = zVoile(r);
    const dz = p.z - z0;
    const rad = r - O.voileRayon_m;
    let s =
      rad <= 0 ? Math.abs(dz) - O.toileEpais_m * 0.5 : Math.hypot(rad, dz) - O.toileEpais_m * 0.5;
    // Déchirure circulaire de 9 m (om9).
    const dTrou = Math.hypot(p.x, p.y - O.dechirureDist_m) - O.dechirureRayon_m;
    s = Math.max(s, -dTrou);
    // Seize nervures rayonnantes décalées d'un demi-pas : la déchirure (om9) s'ouvre entre deux.
    if (Math.abs(dz) < 4 && r <= O.voileRayon_m + 2) {
      const pas = TAU / O.nervures;
      const a = Math.atan2(p.y, p.x) - pas / 2;
      const da = ((((a + pas / 2) % pas) + pas) % pas) - pas / 2;
      const perp = r * Math.abs(Math.sin(da));
      const nervure = Math.hypot(perp, dz - 0.65) - 0.7;
      s = Math.min(s, nervure);
    }
    return s * 0.96;
  }

  sdf(p: Vec3): number {
    return Math.min(this.nacelleEtMat(p), this.voileEtNervures(p));
  }

  /**
   * Pesanteur locale (repère Ombrelle) :
   * - sur la nacelle : +4,5 m/s² vers +Z (≈ 3,5 m/s² net après l'attraction solaire) ;
   * - près du mât et de la voile : compense l'attraction solaire pour approcher om1 et om9.
   */
  gravite(p: Vec3): Vec3 {
    const r = Math.hypot(p.x, p.y);
    const wNacelle =
      (1 - lisse((r - 58) / 14)) * lisse((p.z - 138) / 6) * (1 - lisse((p.z - 168) / 10));
    const wVoile =
      (1 - lisse((r - 122) / 18)) * lisse((p.z + 18) / 8) * (1 - lisse((p.z - 144) / 8));
    const compense = 1.025;
    const g = compense * Math.max(wNacelle, wVoile) + (O.graviteNacelle_ms2 - compense) * wNacelle;
    return v3(0, 0, g);
  }

  couleur(p: Vec3): RGB {
    const r = Math.hypot(p.x, p.y);
    // Cercle gravé sous le pendule dans om14.
    if (p.z > 155.3 && r < 4.5 && Math.abs(r - 3.6) < 0.25) return [0.76, 0.56, 0.28];
    // Bordure du Quai d'ombre (om2).
    const dQuai = Math.hypot(p.x - O.quai_m, p.y);
    if (p.z > 155.3 && dQuai > 8.6 && dQuai < 9.8) return [0.78, 0.52, 0.22];
    // Ardoise et bois tisserand sombre.
    if (p.z < 146) return [0.22, 0.2, 0.24];
    if (Math.abs(p.z - O.nacelle_m) < 0.9 || Math.abs(p.z - O.etageHaut_m) < 0.9)
      return [0.28, 0.25, 0.29];
    return [0.36, 0.31, 0.27];
  }
}

/** Donne à un volume nu la voile, la nacelle par blocs, la pesanteur et les lieux de l'Ombrelle. */
export function habillerOmbrelle(v: Volume, om: Ombrelle): Volume {
  v.couleur = (p) => om.couleur(p);
  v.graviteLocale = (p) => om.gravite(p);
  v.blocs = {
    cellules: 32,
    pas_m: 1.0,
    epaisseur_m: 1.4,
    tolerance: 2.2,
    champ: (p) => om.nacelleEtMat(p),
  };
  v.ombrelle = om;
  v.ancres = om.ancres;
  v.exclureVegetation = (p) =>
    p.z < O.etageHaut_m - 2 ||
    Math.hypot(p.x, p.y) < O.salleRayon_m + 2.5 ||
    Math.hypot(p.x - O.quai_m, p.y) < O.quaiRayon_m + 1;
  return v;
}
