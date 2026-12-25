/**
 * Contrôle d'un plan (EVO-17) : les fautes que l'on ne voit qu'une fois coincé dans la maison. Rend la
 * liste des défauts, en français ; vide si tout va bien. À appeler dans le test de chaque bâtiment.
 */
import { JOUEUR } from '../../config/valeurs';
import { fabriquer } from '../../modeles/objets';
import { qIdentite } from '../../physics/quat';
import { type Vec3, add, length, scale, sub, v3 } from '../../physics/vec3';
import { Bati } from './batis';
import { bouger, pieceEn } from './compiler';
import { sdPoly, sdPrim, surPlaque } from './prims';
import type { Plan } from './types';

const R = JOUEUR.rayonCapsule;

/** Place pour un corps debout, pieds en `p` : sa plus petite marge (m), négative s'il touche. */
export function marge(b: Bati, p: Vec3, portes = false, t = 0): number {
  const s = (h: number): number => b.sdfPlan(add(p, v3(0, h)), t, portes) - R;
  // Un peu au-dessus du sol : une pente de 30° monte sous le bord du pied.
  return Math.min(s(R + 0.07), s(JOUEUR.hauteur / 2), s(JOUEUR.hauteur - R));
}

export function verifier(plan: Plan): string[] {
  const out: string[] = [];
  const b = new Bati(plan, { p: v3(), q: qIdentite() });
  const vannier = plan.famille === 'vannier';
  for (const e of plan.elements) {
    if (e.genre === 'mur' || e.genre === 'murCourbe')
      for (const o of e.ouvertures ?? []) {
        // Hors du mur, on verrait un cadre sans trou.
        const long = e.genre === 'mur' ? Math.hypot(e.a[0] - e.de[0], e.a[1] - e.de[1]) : (Math.abs(e.a1 - e.a0) * Math.PI * e.r) / 180; // prettier-ignore
        const u = e.genre === 'murCourbe' && o.a !== undefined ? ((o.a - e.a0) * Math.PI * e.r) / 180 : (o.u ?? 0); // prettier-ignore
        if (u < o.l / 2 - 0.01 || u > long - o.l / 2 + 0.01) out.push(`${o.nom} : l’ouverture sort du mur`); // prettier-ignore
        if (!o.porte && (o.bas > 0.45 || o.croisillons)) continue;
        if (o.l < 2 * R + 0.25) out.push(`${o.nom} : ${o.l} m de large, trop étroit pour passer`);
        if (vannier && o.porte && o.h < 1.5) out.push(`${o.nom} : une porte de Vannier fait au moins 1,5 m`); // prettier-ignore
        if (o.bas > 0.45) out.push(`${o.nom} : seuil de ${o.bas} m, 0,45 m au plus`);
        if (e.genre === 'mur' && o.a !== undefined) out.push(`${o.nom} : « a » ne vaut que sur un mur courbe`); // prettier-ignore
      }
    if (e.genre === 'escalier' && vannier && (e.marche_m ?? 0.1) > 0.45) out.push(`${e.nom} : marches trop hautes pour un Vannier`); // prettier-ignore
    if (e.genre === 'escalier') {
      const long = e.forme === 'droit' ? e.longueur : (Math.abs(e.a1 - e.a0) * Math.PI * (e.r0 + e.r1)) / 360; // prettier-ignore
      const pente = (Math.atan2(e.y1 - e.y0, long) * 180) / Math.PI;
      if ((e.marche_m ?? 0.1) <= 0.11 && pente > JOUEUR.penteMarche_deg - 2) out.push(`${e.nom} : ${pente.toFixed(0)}° de pente, on y glisse au-delà de ${JOUEUR.penteMarche_deg}°`); // prettier-ignore
    }
    if (e.genre === 'objet') {
      const l = [...fabriquer(e.recette).m.parts.values()].flatMap((m) => m.positions);
      const haut = Math.max(...l.map(Math.abs)) * (e.echelle ?? 1);
      if (haut > 0.6) out.push(`${e.nom} : ${haut.toFixed(2)} m, trop gros pour un objet que l'on traverse`); // prettier-ignore
    }
  }
  // Un battant ouvert ne rentre ni dans un meuble, ni dans une autre ouverture.
  for (const p of b.portes) {
    const o = p.c.ouvert;
    if (!o) continue;
    const { battant } = p.c;
    const us = battant.contour.map((x) => x[0]);
    const vs = battant.contour.map((x) => x[1]);
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
    let pire = 0;
    let quoi = '';
    for (let i = 0; i <= 8; i++)
      for (let j = 1; j <= 8; j++) {
        const [u, v] = [u0 + ((u1 - u0) * i) / 8, v0 + ((v1 - v0) * j) / 8 - 0.03];
        if (sdPoly(battant.contour, u, v) > -0.01) continue;
        const q = bouger(o, 1, surPlaque(battant.repere, u, v, 0));
        b.c.prims.forEach((x) => {
          const s = sdPrim(x, q);
          if (s < pire) [pire, quoi] = [s, x.nom];
        });
      }
    if (pire < -0.02) out.push(`${p.nom} : ouverte, elle entre de ${(-pire * 100).toFixed(0)} cm dans « ${quoi} »`); // prettier-ignore
  }
  // On marche partout où le plan le dit, portes ouvertes.
  const noeuds = new Map(b.c.noeuds.map((n) => [n.id, v3(...n.p)]));
  for (const l of b.c.passages) {
    const [p, q] = [noeuds.get(l.de), noeuds.get(l.vers)];
    if (!p || !q) {
      out.push(`passage ${l.de} → ${l.vers} : nœud inconnu`);
      continue;
    }
    if (l.saut) continue;
    const n = Math.max(1, Math.ceil(length(sub(q, p)) / 0.1));
    let pire = Infinity;
    let ou = p;
    for (let i = 0; i <= n; i++) {
      const w = add(p, scale(sub(q, p), i / n));
      const m = marge(b, w);
      if (m < pire) [pire, ou] = [m, w];
    }
    if (pire < -0.03) out.push(`passage ${l.de} → ${l.vers} : bouché en (${ou.x.toFixed(2)}, ${ou.y.toFixed(2)}, ${ou.z.toFixed(2)}), il manque ${(-pire * 100).toFixed(0)} cm`); // prettier-ignore
  }
  // Chaque pièce et chaque place se rejoignent.
  const depart = b.c.noeuds[0];
  if (!depart) return [...out, 'aucun nœud'];
  for (const n of b.c.noeuds) if (!b.chemin(depart.id, n.id)) out.push(`nœud ${n.id} : isolé`);
  for (const p of b.c.places) if (!b.chemin(depart.id, p.id)) out.push(`place ${p.id} : inaccessible`); // prettier-ignore
  for (const p of plan.pieces)
    if (!b.c.noeuds.some((n) => pieceEn(plan, v3(n.p[0], n.p[1] + 0.3, n.p[2])) === p.id))
      out.push(`pièce ${p.id} : aucun nœud`);
  return out;
}
