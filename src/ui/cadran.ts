import { DIEGESE, JOUEUR } from '../config/valeurs';
import { type Ctx, TEINTES, ajuster, distance, ecrire, mmss, police } from './dessin';

/** Repère porté par la couronne du bracelet : le vaisseau, un lieu. */
export interface Repere {
  nom: string;
  azimut_deg: number;
  /** 1 au-dessus, −1 au-dessous, 0 à niveau. */
  niveau: -1 | 0 | 1;
  distance: number;
  genre: 'vaisseau' | 'visite' | 'epingle';
  /** Couleur de la perle (épingles teintes). */
  couleur?: string;
}

export interface Globe {
  lat: number;
  lon: number;
  /** Lieux déjà visités : un lieu inconnu ne se signale jamais (Q-ART-08). */
  lieux: readonly { lat: number; lon: number }[];
}

/** Ce que le jeu mesure. */
export interface InfosBracelet {
  cap_deg: number;
  reperes: readonly Repere[];
  /** Secondes restantes d'oxygène et de jetpack. */
  o2_s: number;
  jetpack_s: number;
  gravite: number;
  air: string;
  corps: string;
  t: number;
  avertissement: boolean;
  boucle: number | null;
  globe: Globe | null;
  /** Message passager, à la place du repère visé. */
  message: string | null;
}

/** Ce que le bracelet affiche. */
export interface LectureBracelet {
  /** Perles allumées sur `DIEGESE.perlesJauge`, avec la fraction de la dernière. */
  o2: number;
  jetpack: number;
  alerte: 0 | 1 | 2;
  corps: string;
  heure: string;
  gravite: string;
  air: string;
  boucle: string;
  bas: string;
}

const ecart = (a: number, b: number): number => ((a - b + 540) % 360) - 180;

export function lireBracelet(i: InfosBracelet): LectureBracelet {
  const n = DIEGESE.perlesJauge;
  const part = (v: number, max: number): number => Math.max(0, Math.min(1, v / max)) * n;
  let vise: Repere | null = null;
  for (const r of i.reperes)
    if (
      Math.abs(ecart(r.azimut_deg, i.cap_deg)) < DIEGESE.viseeBoussole_deg &&
      (!vise || r.distance < vise.distance)
    )
      vise = r;
  const fleche = vise ? ['▼ ', '', '▲ '][vise.niveau + 1]! : '';
  return {
    o2: part(i.o2_s, JOUEUR.o2_s),
    jetpack: part(i.jetpack_s, JOUEUR.jetpack_s),
    alerte: i.o2_s < DIEGESE.o2Critique_s ? 2 : i.o2_s < DIEGESE.o2Bas_s ? 1 : 0,
    corps: i.corps,
    heure: mmss(i.t),
    gravite: `${i.gravite.toFixed(1).replace('.', ',')} m/s²`,
    air: i.air,
    boucle: i.boucle === null ? '' : `Boucle ${i.boucle + 1}`,
    bas:
      i.message ??
      (vise ? `${fleche}${vise.nom}\u00a0· ${distance(vise.distance).replace(' ', '\u00a0')}` : ''),
  };
}

/** Position du globe arrondie : le dessin n'est refait que tous les 2°. */
const cran = (x: number): number => Math.round(x / 2) * 2;

/** Clé de redessin : même clé, même image. */
export function cleBracelet(l: LectureBracelet, g: Globe | null, echelle: number): string {
  const globe = g ? `${cran(g.lat)},${cran(g.lon)},${g.lieux.length}` : '';
  return [l.corps, l.heure, l.gravite, l.air, l.boucle, l.bas, l.alerte, globe, echelle].join('|');
}

/** Émail du cadran, dans un carré de côté 512 dont l'origine est en (x0, 0). */
export function dessinerCadran(
  ctx: Ctx,
  l: LectureBracelet,
  g: Globe | null,
  echelle: number,
  avertissement: boolean,
): void {
  ctx.fillStyle = '#f0e4c6';
  ctx.fillRect(0, 0, 512, 512);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  ctx.fillStyle = TEINTES.encre;
  const ligne = (t: string, x: number, y: number, px: number, large: number, style = ''): void => {
    const a = ajuster(ctx, t, px * echelle, large, px * 1.7, style);
    ctx.fillText(a.lignes[0] ?? '', x, y);
  };
  ligne(l.boucle ? `${l.corps} · ${l.boucle}` : l.corps, 256, 82, 40, 270, 'italic');
  if (g) dessinerGlobe(ctx, g, 146, 212, 92);
  ctx.fillStyle = avertissement ? TEINTES.rouge : TEINTES.encre;
  ligne(l.heure, 366, 186, 76, 215, 'bold');
  ctx.fillStyle = TEINTES.encre;
  ligne(l.gravite, 366, 240, 40, 215);
  ctx.fillStyle = l.air === 'Air respirable' ? '#2c5a32' : TEINTES.rouge;
  ligne(l.air, 366, 290, 36, 210, 'italic');
  ctx.strokeStyle = '#a98a55';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(56, 326);
  ctx.lineTo(456, 326);
  ctx.stroke();
  ctx.fillStyle = l.alerte ? TEINTES.rouge : TEINTES.encre;
  const bas = l.alerte ? `L’air manque${l.bas ? ` · ${l.bas}` : ''}` : l.bas;
  const a = ajuster(ctx, bas || '—', 42 * echelle, 330, 116);
  ctx.font = police(a.px);
  ecrire(ctx, a.lignes, 256, 372, a.px);
}

function dessinerGlobe(ctx: Ctx, g: Globe, cx: number, cy: number, R: number): void {
  const RAD = Math.PI / 180;
  const l0 = cran(g.lat) * RAD;
  const lon0 = cran(g.lon);
  // Projection orthographique centrée sur le joueur.
  const proj = (lat: number, lon: number): { x: number; y: number; vis: boolean } => {
    const la = lat * RAD;
    const lo = (lon - lon0) * RAD;
    return {
      x: cx + R * Math.cos(la) * Math.sin(lo),
      y: cy - R * (Math.cos(l0) * Math.sin(la) - Math.sin(l0) * Math.cos(la) * Math.cos(lo)),
      vis: Math.sin(l0) * Math.sin(la) + Math.cos(l0) * Math.cos(la) * Math.cos(lo) > 0,
    };
  };
  ctx.fillStyle = '#d9c594';
  ctx.strokeStyle = TEINTES.encrePale;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(122,97,68,0.55)';
  const courbe = (f: (k: number) => [number, number]): void => {
    ctx.beginPath();
    let leve = true;
    for (let k = 0; k <= 36; k++) {
      const p = proj(...f(k / 36));
      if (p.vis && !leve) ctx.lineTo(p.x, p.y);
      else if (p.vis) ctx.moveTo(p.x, p.y);
      leve = !p.vis;
    }
    ctx.stroke();
  };
  for (let lat = -60; lat <= 60; lat += 30) courbe((k) => [lat, k * 360 - 180]);
  for (let lon = 0; lon < 360; lon += 45) courbe((k) => [k * 180 - 90, lon]);
  for (const l of g.lieux) {
    const p = proj(l.lat, l.lon);
    if (!p.vis) continue;
    ctx.fillStyle = TEINTES.bleu;
    ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
  }
  ctx.fillStyle = TEINTES.rouge;
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, Math.PI * 2);
  ctx.fill();
}

/** Couronne graduée de la boussole (posée une fois) : carré de côté 512, nord en haut. */
export function dessinerCouronne(ctx: Ctx, x0: number): void {
  ctx.fillStyle = '#5b3a1f';
  ctx.fillRect(x0, 0, 512, 512);
  ctx.save();
  ctx.translate(x0 + 256, 256);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const noms = ['N', 'E', 'S', 'O'];
  for (let k = 0; k < 24; k++) {
    if (k % 6 === 0) {
      ctx.fillStyle = k ? '#ffe9bf' : '#ff9a5c';
      ctx.font = `bold 46px system-ui, "DejaVu Sans", sans-serif`;
      ctx.fillText(noms[k / 6]!, 0, -224);
    } else {
      ctx.fillStyle = '#d9b36a';
      ctx.fillRect(-2.5, k % 3 ? -238 : -246, 5, k % 3 ? 24 : 40);
    }
    ctx.rotate(Math.PI / 12);
  }
  ctx.restore();
}
