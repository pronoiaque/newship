import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DIEGESE } from '../../config/valeurs';
import { Modele, anneau } from '../../modeles/maillage';
import { NASSE } from '../../modeles/nasse';
import { QUETEUR } from '../../modeles/queteur';
import { distanceCoque } from '../../physique/coqueNasse';
import { type Vec3, add, length, normalize, scale, sub, v3 } from '../../physics/vec3';
import { qRegard } from '../../physics/quat';
import { type Ctx, ajuster, distance } from '../../ui/dessin';
import type { Prise } from '../../pilotage/etats';
import { Toile, batir } from './support';

/** Bord droit du tambour du Quêteur, vu de l'œil (rad). */
const QUETEUR_DROITE =
  (QUETEUR.centre.x + QUETEUR.tambour.longueur / 2 + 0.03) / (QUETEUR.centre.z - NASSE.oeil.z);

/** Pente (tangente) sous laquelle les cadrans cachent la vitre. */
const PENTE_BASSE = -0.035;

/** Le point se voit-il dans la vitre : dans son cône, un peu en dedans, au-dessus des cadrans ? */
function dansLaVitre(p: Vec3): boolean {
  if (p.y - NASSE.oeil.y < PENTE_BASSE * (p.z - NASSE.oeil.z)) return false;
  const d = normalize(
    v3(p.x / NASSE.demiLargeur, p.y / NASSE.demiHauteur, p.z / NASSE.demiLongueur),
  );
  const { angle, site } = NASSE.verriere;
  return Math.sin(site) * d.y + Math.cos(site) * d.z > Math.cos(angle * 0.93);
}

/** Où une direction (repère du vaisseau) vue du siège traverse la verrière. */
function surLaCoque(dir: Vec3): Vec3 {
  let lo = 0;
  let hi = 4;
  for (let k = 0; k < 18; k++) {
    const m = (lo + hi) / 2;
    if (distanceCoque(add(NASSE.oeil, scale(dir, m))) < -DIEGESE.verriereRetrait_m) lo = m;
    else hi = m;
  }
  return add(NASSE.oeil, scale(dir, lo));
}

/**
 * Trace d'une direction sur la vitre. Hors de la vitre, la trace glisse jusqu'au bord le plus
 * proche et `bord` est vrai.
 */
export function surVerriere(dir: Vec3): { p: Vec3; bord: boolean } {
  const d = normalize(dir);
  const p = surLaCoque(d);
  if (dansLaVitre(p)) return { p, bord: false };
  // Plein arrière : on passe par le haut.
  const axe = v3(0, 0.1, 1);
  let lo = 0;
  let hi = 1;
  const lateral = Math.hypot(d.x, d.y) < 1e-3 ? v3(0, 1, d.z) : d;
  // Tout droit vers le bord, dans le plan de l'axe et de la direction.
  const t = normalize(v3(lateral.x, lateral.y, 0));
  let q = surLaCoque(normalize(axe));
  for (let k = 0; k < 14; k++) {
    const m = (lo + hi) / 2;
    const a = (m * Math.PI) / 2;
    const e = add(scale(normalize(axe), Math.cos(a)), scale(t, Math.sin(a)));
    const s = surLaCoque(normalize(e));
    if (dansLaVitre(s)) {
      lo = m;
      q = s;
    } else hi = m;
  }
  return { p: q, bord: true };
}

export interface InfosVol {
  /** Direction de la vitesse par rapport à la cible (repère du vaisseau), ou null à l'arrêt. */
  vitesse: Vec3 | null;
  cible: {
    nom: string;
    dir: Vec3;
    distance: number;
    eta_s: number | null;
    /** Accrochée par le Quêteur ? Cachée par quel astre ? */
    prise?: Prise;
    cachee_par?: string | null;
  } | null;
  /** Astre que le pilote d'appoint contourne : direction, repère du vaisseau. */
  obstacle?: Vec3 | null;
  approche: boolean;
  essence: boolean;
}

/** Texte de la plaque de cible : ne change que quand la lecture change. */
export function lireCible(c: NonNullable<InfosVol['cible']>, bord: boolean): [string, string] {
  const eta = c.eta_s !== null && c.eta_s < 3600 ? ` · ${Math.round(c.eta_s)} s` : '';
  const ou = c.cachee_par ? ` · derrière ${c.cachee_par}` : bord ? ' · hors vue' : '';
  return [c.nom, `${distance(c.distance)}${eta}${ou}`];
}

const PLAQUE = { l: 512, h: 128 } as const;

function dessinerPlaque(ctx: Ctx, [nom, bas]: [string, string], echelle: number): void {
  ctx.clearRect(0, 0, PLAQUE.l, PLAQUE.h);
  ctx.fillStyle = 'rgba(18,12,7,0.93)';
  ctx.fillRect(0, 6, PLAQUE.l, PLAQUE.h - 12);
  ctx.fillStyle = '#d2a04a';
  ctx.fillRect(0, 6, 5, PLAQUE.h - 12);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd79a';
  let a = ajuster(ctx, nom, 46 * echelle, PLAQUE.l - 40, 60, 'bold');
  ctx.fillText(a.lignes[0] ?? '', 22, 40);
  ctx.fillStyle = '#fff3dc';
  a = ajuster(ctx, bas, 42 * echelle, PLAQUE.l - 40, 56);
  ctx.fillText(a.lignes[0] ?? '', 22, 90);
}

type Trait = 'trait' | 'ombre';
/** Trait clair cerné de sombre : lisible sur le ciel comme sur la nuit. Rayon 1, face vers −z. */
function cerner(m: Modele<Trait>, pts: Vec3[], ferme: boolean): void {
  m.tube('trait', pts, 0.075, 6, ferme);
  m.tube(
    'ombre',
    pts.map((p) => add(p, v3(0, 0, 0.12))),
    0.15,
    6,
    ferme,
  );
}

/**
 * Les traits de la verrière : repère gravé dans l'axe, cercle ailé pour la vitesse, losange et
 * plaque pour la cible. Ils sont posés sur la vitre, là où le regard du pilote la traverse, donc
 * ancrés au vaisseau.
 */
export class Verriere {
  readonly toile: Toile;
  private readonly racine: TransformNode;
  private readonly axe: TransformNode;
  private readonly vitesse: TransformNode;
  private readonly cible: TransformNode;
  private readonly plaque: TransformNode;
  /** Second losange, dedans : la griffe est refermée. */
  private readonly agrafe: TransformNode;
  private readonly retro: TransformNode;
  private readonly obstacle: TransformNode;
  private readonly matCible: StandardMaterial;
  private readonly matAxe: StandardMaterial;
  private dernier = 0;
  private cote = 1;
  /** Dernière lecture (tests, sonde). */
  lecture: [string, string] | null = null;

  constructor(
    private readonly scene: Scene,
    support: TransformNode,
  ) {
    this.racine = new TransformNode('v-verriere', scene);
    this.racine.parent = support;
    const lumineux = (nom: string, c: string): StandardMaterial => {
      const m = new StandardMaterial(`mat-viseur-${nom}`, scene);
      m.disableLighting = true;
      m.emissiveColor = Color3.FromHexString(c);
      return m;
    };
    const ombre = lumineux('ombre', '#0c0805');
    this.matAxe = lumineux('axe', '#f0dcae');
    const trait = (nom: string, mat: StandardMaterial, f: (m: Modele<Trait>) => void) => {
      const n = new TransformNode(`v-viseur-${nom}`, scene);
      n.parent = this.racine;
      n.rotationQuaternion = Quaternion.Identity();
      const m = new Modele<Trait>();
      f(m);
      batir(scene, m, `viseur-${nom}`, n, (k) => (k === 'trait' ? mat : ombre));
      return n;
    };
    const cercle = (r: number): Vec3[] => anneau(v3(), v3(r), v3(0, r), 28);
    this.axe = trait('axe', this.matAxe, (m) => {
      cerner(m, cercle(0.62), true);
      for (const [x, y] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const)
        cerner(m, [v3(x * 0.62, y * 0.62), v3(x * 1.05, y * 1.05)], false);
    });
    this.vitesse = trait('vitesse', lumineux('vitesse', '#7fe0ff'), (m) => {
      cerner(m, cercle(0.7), true);
      cerner(m, [v3(0.7), v3(1.7)], false);
      cerner(m, [v3(-0.7), v3(-1.7)], false);
      cerner(m, [v3(0, 0.7), v3(0, 1.4)], false);
    });
    this.retro = trait('retro', lumineux('retro', '#5f9fb8'), (m) => {
      cerner(m, cercle(0.7), true);
      cerner(m, [v3(-0.5, -0.5), v3(0.5, 0.5)], false);
      cerner(m, [v3(-0.5, 0.5), v3(0.5, -0.5)], false);
    });
    this.obstacle = trait('obstacle', lumineux('obstacle', '#ff5a36'), (m) => {
      for (const y of [-0.55, 0.15]) cerner(m, [v3(-0.9, y), v3(0, y + 0.75), v3(0.9, y)], false);
    });
    this.matCible = lumineux('cible', '#ffb84d');
    const coins = [v3(0, 1), v3(1), v3(0, -1), v3(-1)];
    this.agrafe = trait('agrafe', this.matCible, (m) => {
      coins.forEach((a, i) => {
        const [b, c] = [coins[(i + 1) % 4]!, coins[(i + 3) % 4]!];
        const vers = (x: Vec3): Vec3 => scale(add(scale(a, 0.68), scale(x, 0.32)), 0.72);
        cerner(m, [vers(c), scale(a, 0.72), vers(b)], false);
      });
    });
    this.cible = trait('cible', this.matCible, (m) => {
      const c = [v3(0, 1.25), v3(1.25), v3(0, -1.25), v3(-1.25)];
      const pts = c.flatMap((a, i) =>
        [0, 0.25, 0.5, 0.75].map((k) => add(scale(a, 1 - k), scale(c[(i + 1) % 4]!, k))),
      );
      cerner(m, pts, true);
    });
    this.toile = new Toile(scene, 'plaque-cible', PLAQUE.l, PLAQUE.h, true);
    this.plaque = new TransformNode('v-plaque-cible', scene);
    this.plaque.parent = this.racine;
    this.plaque.rotationQuaternion = Quaternion.Identity();
    const p = CreatePlane('v-int-plaque-cible', { width: 1, height: PLAQUE.h / PLAQUE.l }, scene);
    p.material = this.toile.mat;
    p.parent = this.plaque;
    p.isPickable = false;
  }

  /** Pose un nœud sur la vitre, tourné vers l'œil, à taille apparente constante. */
  private poser(n: TransformNode, p: Vec3, taille_rad: number): void {
    const v = sub(p, NASSE.oeil);
    const d = length(v);
    const q = qRegard(scale(v, 1 / d), v3(0, 1, 0));
    n.position.set(p.x, p.y, p.z);
    n.rotationQuaternion!.set(q.x, q.y, q.z, q.w);
    n.scaling.setAll(taille_rad * d);
  }

  mettreAJour(actif: boolean, i: InfosVol, echelle: number): void {
    this.racine.setEnabled(actif);
    if (!actif) return;
    const R = DIEGESE.viseur_rad;
    this.poser(this.axe, surVerriere(v3(0, 0, 1)).p, R);
    // Trop vite : le repère d'axe rougit et bat.
    const bat = i.approche ? 0.5 + 0.5 * Math.sin(performance.now() * 0.012) : 0;
    this.matAxe.emissiveColor.set(
      i.approche ? 1 : 0.94,
      i.approche ? 0.16 + 0.3 * bat : 0.86,
      i.approche ? 0.06 : 0.68,
    );
    const v = i.vitesse ? surVerriere(i.vitesse) : null;
    this.vitesse.setEnabled(!!v && !v.bord);
    if (v) this.poser(this.vitesse, v.p, R);
    // À l'opposé de la vitesse : c'est là qu'il faut pousser pour freiner.
    const r = i.vitesse ? surVerriere(scale(i.vitesse, -1)) : null;
    this.retro.setEnabled(!!r && !r.bord);
    if (r) this.poser(this.retro, r.p, R * 0.8);
    const o = i.obstacle ? surVerriere(i.obstacle) : null;
    this.obstacle.setEnabled(!!o);
    if (o) this.poser(this.obstacle, o.p, R * (o.bord ? 0.7 : 1));
    const prise = i.cible?.prise;
    const ferme = prise === 'ferme' || prise === 'fantome';
    this.agrafe.setEnabled(!!i.cible && ferme);
    if (prise === 'fantome') this.matCible.emissiveColor.set(0.42, 0.52, 0.68);
    else
      this.matCible.emissiveColor
        .set(1, 0.72, 0.3)
        .scaleToRef(ferme ? 1 : 0.7, this.matCible.emissiveColor);
    this.cible.setEnabled(!!i.cible);
    this.plaque.setEnabled(!!i.cible);
    if (!i.cible) return;
    const c = surVerriere(i.cible.dir);
    this.poser(this.cible, c.p, R * (c.bord ? 0.65 : 1));
    this.poser(this.agrafe, c.p, R * (c.bord ? 0.65 : 1));
    const vers = normalize(sub(c.p, NASSE.oeil));
    // Du côté opposé au repère d'axe, pour ne pas le couvrir ; vers lui au bord de la vitre.
    if (Math.abs(vers.x) > 0.04) this.cote = Math.sign(vers.x) * (Math.abs(vers.x) > 0.45 ? -1 : 1);
    const cote = this.cote;
    const droite = normalize(v3(vers.z, 0, -vers.x));
    let decale = add(vers, scale(droite, cote * (DIEGESE.plaque_rad / 2 + R * 2)));
    // Le Quêteur tient la gauche : la plaque passe à sa droite au lieu de se cacher derrière.
    const gauche = decale.x - DIEGESE.plaque_rad / 2;
    if (gauche < QUETEUR_DROITE && decale.x > -0.75 && decale.y < 0.36)
      decale = add(decale, v3(QUETEUR_DROITE - gauche));
    const site = v3(decale.x, Math.max(0.02, decale.y), decale.z);
    this.poser(this.plaque, surLaCoque(normalize(site)), DIEGESE.plaque_rad);
    const now = performance.now();
    if (now - this.dernier < 250 && this.lecture) return;
    this.dernier = now;
    const l = lireCible(i.cible, c.bord);
    this.lecture = l;
    this.toile.peindre(`${l.join('|')}|${echelle}`, (ctx) => dessinerPlaque(ctx, l, echelle));
  }
}
