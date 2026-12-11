import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import palette from '../../content/palette-claie.json';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { VILLAGE } from '../../src/config/valeurs';
import type { Village } from '../../src/monde/village/village';
import { versCorps } from '../../src/monde/village/village';
import { distancePolyligne } from '../../src/monde/village/combe';
import { disposer, emprise, reglesClaie } from '../../src/monde/village/disposition';
import { catalogue, vec } from '../../src/monde/village/prefabs';
import { sourcesLanternes } from '../../src/rendu/lanternes';
import { distanceSource, gainDistance } from '../../src/audio/ambiances';
import { length, scale } from '../../src/physics/vec3';

const monde = new Monde(universe as unknown as Universe);
const v = monde.formes.village as Village;
const R = v.rayon;
const regles = reglesClaie();
const ex = regles.exclusions;

/** Terrain de disposition, reconstruit comme dans Village (pour rejouer avec une autre seed). */
const terrain = () => ({
  sol: v.sol,
  rayonCombe: VILLAGE.rayonCombe_m,
  riviere: (x: number, z: number) => v.combe.surRiviere(x, z),
  niveauEau: (u: number) => v.combe.niveauEau(u),
  chemins: v.chemins,
  degager: v.degager,
  composite: v.composite,
  point: (x: number, z: number, h: number) => scale(v.repere.dir(x, z), R + h),
});

describe('Claie : disposition des props (EVO-06 S3)', () => {
  it('est déterministe : même seed, même village ; autre seed, autre village', () => {
    const a = new Monde(universe as unknown as Universe).formes.village!.disposition;
    expect(a.map((p) => [p.prop, p.x, p.z, p.rot])).toEqual(
      v.disposition.map((p) => [p.prop, p.x, p.z, p.rot]),
    );
    const autre = disposer(terrain(), { ...regles, seed: regles.seed + 1 });
    const memes = autre.filter((p, i) => v.disposition[i]?.x === p.x).length;
    expect(memes).toBeLessThan(autre.length / 2);
  });

  it('aucun prop sur une allée ni un sentier', () => {
    for (const p of v.disposition) {
      const r = emprise(p.def);
      // Les lanternes d'allée sont au bord, décalées : jamais sur la chaussée.
      const marge = p.quartier === 'allees' ? ex.bordAllee_m : ex.sentier_m + r;
      for (const c of v.chemins)
        expect(distancePolyligne(c, p.x, p.z).d, `${p.id} ${p.prop}`).toBeGreaterThanOrEqual(
          marge - 1e-6,
        );
    }
  });

  it('aucun prop devant une porte ni au pied d’une rampe', () => {
    expect(v.degager.length).toBeGreaterThan(10);
    for (const p of v.disposition)
      for (const [x, z] of v.degager)
        expect(Math.hypot(p.x - x, p.z - z), `${p.id} ${p.prop}`).toBeGreaterThanOrEqual(
          ex.porte_m + emprise(p.def) - 1e-6,
        );
  });

  it('aucun prop ne flotte : la base est au plus bas de son emprise (ou sur l’eau)', () => {
    const surEau = new Set(regles.quartiers.flatMap((q) => q.surEau ?? []));
    for (const p of v.disposition) {
      if (surEau.has(p.prop)) {
        const u = v.combe.surRiviere(p.x, p.z).u;
        expect(p.base).toBeCloseTo(v.combe.niveauEau(u), 6);
        continue;
      }
      expect(p.base, p.id).toBeLessThanOrEqual(v.sol(p.x, p.z) + 1e-6);
      expect(v.sol(p.x, p.z) - p.base, p.id).toBeLessThanOrEqual(VILLAGE.enfouissementMax_m);
    }
  });

  it('au moins 70 types d’objets réellement placés (constructions, props, nature)', () => {
    const types = new Set([...v.poses, ...v.props].map((p) => p.def.id));
    expect(types.size).toBeGreaterThanOrEqual(70);
    // Toutes les familles du lot S3 sont représentées.
    const familles = new Set(v.props.map((p) => p.def.famille));
    expect([...familles].sort()).toEqual(['artisanat', 'nature', 'quotidien', 'recuperation']);
    // Chaque prop livré est placé au moins une fois.
    const livres = catalogue().prefabs.filter((p) => p.id.startsWith('claie_prop_'));
    const places = new Set(v.props.map((p) => p.def.id));
    expect(livres.filter((p) => !places.has(p.id)).map((p) => p.id)).toEqual([]);
  });

  it('chaque quartier est habité', () => {
    for (const q of regles.quartiers)
      expect(v.disposition.filter((p) => p.quartier === q.id).length, q.id).toBeGreaterThanOrEqual(
        3,
      );
  });

  it('palette respectée : les couleurs des props sont celles de Claie', () => {
    const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const pal = Object.values(palette.couleurs).map(hex);
    for (const p of catalogue().prefabs.filter((x) => x.id.startsWith('claie_prop_'))) {
      expect(p.couleurs?.length, p.id).toBeGreaterThan(0);
      for (const c of p.couleurs ?? []) {
        const k = hex(c);
        const ecart = Math.min(
          ...pal.map((q) => Math.max(...q.map((x, i) => Math.abs(x - k[i]!)))),
        );
        expect(ecart, `${p.id} ${c}`).toBeLessThanOrEqual(4);
      }
      for (const m of p.nomsMateriaux)
        expect(['claie_palette', ...Object.keys(palette.emissifs)], p.id).toContain(m);
    }
  });

  it('les lanternes sont nombreuses et bordent les allées', () => {
    const s = sourcesLanternes(v);
    expect(s.length).toBeGreaterThan(VILLAGE.lanternes.haut);
    expect(v.disposition.filter((p) => p.quartier === 'allees').length).toBeGreaterThan(10);
    // Une lanterne de mât est accrochée à 2 m environ au-dessus du sol.
    const l = v.props.find((p) => p.def.id === 'claie_prop_lanterne_mat')!;
    const a = versCorps(l, vec(l.def.ancres[0]!.t));
    expect(length(a) - R - v.sol(l.x, l.z)).toBeGreaterThan(1.5);
  });

  it('ambiances : la rivière s’entend près de l’eau et se tait au loin', () => {
    const riv = { type: 'riviere' as const, points: v.plan.riviere.points as [number, number][] };
    const [x, z] = v.plan.riviere.points[3]!;
    expect(gainDistance(distanceSource(riv, x, z))).toBeGreaterThan(0.9);
    expect(gainDistance(distanceSource(riv, 0, 110))).toBeLessThan(0.05);
  });
});

describe('Claie : les rampes des maisons se montent (retour d’Olivier après S3)', () => {
  it('le joueur monte la rampe jusqu’à la terrasse sans tomber', async () => {
    const { Joueur, commandesJoueurNeutres } = await import('../../src/physique/joueur');
    const { sub, normalize, add, dot } = await import('../../src/physics/vec3');
    const maison = v.poses.find((p) => p.def.id.startsWith('claie_maison_panier'))!;
    const pied = maison.def.cols.find((c) => c.nom === 'COL_cyl_pied_rampe')!;
    const porte = maison.def.ancres.find((a) => a.nom.startsWith('ANC_porte'))!;
    const P = versCorps(maison, vec(pied.t));
    const cible = versCorps(maison, vec(porte.t));
    const haut = normalize(P);
    const depart = add(P, scale(haut, 0.4));
    const j = new Joueur(monde, 'osier', depart);
    const d = sub(cible, depart);
    j.cap = normalize(sub(d, scale(haut, dot(d, haut))));
    const c = { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } };
    let t = 100;
    let hMax = 0;
    for (let i = 0; i < 60 * 8; i++) {
      j.pas(1 / 60, (t += 1 / 60), c);
      const r = length(j.etat.p);
      const l = v.repere.local(normalize(j.etat.p));
      hMax = Math.max(hMax, r - R - v.sol(l.x, l.z));
    }
    // La terrasse est à 3,15 m au-dessus du pied des pilotis.
    expect(hMax).toBeGreaterThan(2.8);
  }, 60_000);
});
