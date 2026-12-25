/**
 * Ouvrages de Reflux (EVO-10) : le Champ de débris, la Cité, le Pont et l'Horloge. Une ruine s'est
 * écroulée une fois ; ici chaque pierre refait sa chute à l'envers, à heure fixe, et se pose quand
 * ce qui la porte est déjà en place.
 */
import { REFLUX, TORRENT } from '../../config/valeurs';
import { type Quat, qAxeAngle, qConj, qMul, qRegard, qRot } from '../../physics/quat';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../../physics/vec3';
import { alea, hachage } from '../forme/bruit';
import { Creusements } from '../forme/creusements';
import type { Ecorce } from '../forme/formes';
import { type Piece, type Pose, Mobiles, chute, hisse } from '../mobiles';
import type { Rails } from '../rails';
import { type Archive, creuserArchive, rayonnages } from './archiveReflux';
import { dalleGravee, echafaudages } from './refluxChantiers';
import { type DemeuresReflux, batirDemeures } from './refluxDemeures';
import { type Pilier, ecartPilier, pilier } from './refluxPilier';
import { Traces } from './refluxTraces';
import { type Site, SolReflux } from './solReflux';
import { Chantier, Structures } from './structures';

const P = REFLUX.pont;
const TOUR = 2 * Math.PI;

/** Une place prise au sol d'un chantier. */
interface Place {
  x: number;
  z: number;
  r: number;
}

/** Bloc d'une tour, dans l'ordre où on le pose. */
interface Bloc {
  couche: number;
  demi: Vec3;
  a: Pose;
  /** Sens de sortie le long de z, et trajet à découvert avant de tomber (m). */
  cote: 1 | -1;
  sortie: number;
}

interface Tour {
  x: number;
  z: number;
  q: Quat;
  /** Côté, hauteur d'une couche, nombre de couches. */
  large: number;
  haut: number;
  couches: number;
  blocs: Bloc[];
}

/** Dalle-ascenseur : son départ, son arrivée et l'heure. */
export interface Dalle {
  piece: Piece;
  t0: number;
  t1: number;
  haut: number;
}

/** Une lampe et sa force. */
export interface Lampe {
  p: Vec3;
  force: number;
}

/** Lampes du fond de la gorge : écart au milieu du Pont (m). */
const FEUX_GORGE = [-7, 7];

export class OuvragesReflux {
  readonly mobiles: Mobiles;
  readonly fixes: Structures;
  readonly dalles: Dalle[] = [];
  /** Les pas déjà faits de re5, et le Pilier de re15. */
  readonly traces: Traces;
  readonly pilier: Pilier;
  /** Dalles du tablier du Pont. */
  readonly tablier: Piece[] = [];
  readonly ancres = new Map<string, Vec3>();
  private readonly pieces: Piece[] = [];
  private readonly prises = new Map<Site, Place[]>();
  /** re14, dans le plan du Pont. */
  private lieu14?: { x: number; z: number };

  constructor(
    private readonly R: number,
    readonly sol: SolReflux,
    /** Sol fini, empreintes comprises. */
    private readonly hauteur: (d: Vec3) => number,
    lieux: ReadonlyMap<string, Vec3>,
    /** Instants où le Pont est entier. */
    readonly entier: readonly [number, number],
    readonly archive: Archive,
    /** Direction de l'étoile quand elle explose. */
    private readonly soleil: Vec3,
    rails: Rails,
    /** Bibliothèque, maison, Tour et Chambre (EVO-17d). */
    readonly demeures: DemeuresReflux,
  ) {
    for (const s of [sol.cite, sol.pont, sol.cirque, sol.horloge]) {
      const libres: Place[] = [];
      for (const [id, r] of [
        ['re1', 4],
        ['re2', 3],
        ['re4', 6],
        ['re14', 3.6],
      ] as const) {
        // prettier-ignore
        const d = lieux.get(id);
        if (d && s.angle(normalize(d)) * R < 90) libres.push({ ...s.local(normalize(d)), r });
      }
      this.prises.set(s, libres);
    }
    this.lieu14 = sol.pont.local(normalize(lieux.get('re14')!));
    for (const [b, r] of [[demeures.biblio, 10], [demeures.maison, 7]] as const) this.prises.get(sol.cite)!.push({ ...sol.cite.local(normalize(b.pose.p)), r }); // prettier-ignore
    this.pieces.push(...demeures.pieces);
    this.champ();
    this.cite();
    this.pont();
    this.horloge();
    this.pieces.push(...echafaudages(sol.pont, hauteur, entier[1]), dalleGravee(sol.cirque, hauteur)); // prettier-ignore
    this.brulees();
    this.traces = new Traces(normalize(lieux.get('re5')!), R, hauteur);
    this.pilier = pilier(scale(lieux.get('re15')!, R), R, hauteur, rails);
    this.pieces.push(...this.pilier.pieces);
    this.mobiles = new Mobiles(this.pieces, R);
    this.fixes = new Structures(this.decors(), R);
    this.ancres.set('re2', sol.pont.pt(-40, 0));
    for (const [id, p] of demeures.ancres) this.ancres.set(id, p);
    // Les empreintes en dernier : les pierres ont été posées sur le sol plein.
    for (const x of this.pieces) {
      if (!x.trajets.length || x.site === 'repas' || ['bascule', 'porte', 'tombe'].includes(x.trajets[0]!.genre)) continue; // prettier-ignore
      sol.marquer({ p: x.depart.p, r: Math.max(x.demi.x, x.demi.z) * 1.05 + 0.4 });
    }
  }

  /** Emprise des chantiers : ni plante, ni objet, ni monument. */
  occupe(p: Vec3): boolean {
    const d = normalize(p);
    const s = this.sol;
    if (this.demeures.occupe(p)) return true;
    if (ecartPilier(this.pilier, p) < 9 || length(sub(p, this.traces.centre)) < 12) return true;
    const a = (x: Site): number => x.angle(d) * this.R;
    if (a(s.cite) < 64 || a(s.cirque) < 60 || a(s.horloge) < 20 || s.dansGorge(d)) return true;
    if (a(s.pont) > 130) return false;
    const { x, z } = s.pont.local(d);
    return x < 40 && x > -110 && z > -10 && z < 66;
  }

  /** Le Pont porte-t-il d'un bout à l'autre ? */
  pontEntier(t: number): boolean {
    return this.tablier.every((x) => {
      const [pose, depart] = [x.trajets[0], x.trajets[1]];
      return !pose || (t >= pose.t1 && t <= depart!.t0);
    });
  }

  /**
   * Souvenir de la supernova, de 0 à 1 : il part de la face qu'elle frappera et gagne l'autre.
   * Même formule que `materiaux/reflux.ts`.
   */
  chaleur(d: Vec3, t: number): number {
    const r = REFLUX.rougeoiement;
    if (t <= r.debut_s) return 0;
    const loin = Math.acos(Math.max(-1, Math.min(1, dot(d, this.soleil)))) / Math.PI;
    return Math.min(1, Math.max(0, (t - r.debut_s - loin * r.front_s) / r.montee_s));
  }

  /** Sol fini, empreintes comprises. */
  altitude(d: Vec3): number {
    return this.hauteur(d);
  }

  /**
   * Où brillent les lampes, dehors (rues, Pont et torrent) ou dessous (galerie et Archive). Celles qui
   * se touchent n'en font qu'une, plus forte : le shader n'en lit que seize.
   */
  lampes(dessous: boolean): Lampe[] {
    const out: Lampe[] = [];
    for (const o of this.fixes.ouvrages) {
      if (!(dessous ? ['galerie', 'archive'] : ['cite', 'pont', 'torrent']).includes(o.nom)) continue; // prettier-ignore
      for (const s of o.segments) {
        if (s.matiere !== 'lueur') continue;
        const p = scale(add(s.a, s.b), 0.5);
        const voisine = dessous ? undefined : out.find((l) => length(sub(l.p, p)) < 2.5);
        if (voisine) voisine.force++;
        else out.push({ p, force: 1 });
      }
    }
    return out;
  }

  get versSoleil(): Vec3 {
    return this.soleil;
  }

  // ------------------------------------------------------------------ Pose des pierres

  private tour(
    s: Site,
    x: number,
    z: number,
    large: number,
    haut: number,
    couches: number,
    fond: number,
    effile = 0.035,
  ): Tour {
    // prettier-ignore
    const q = s.aplomb(x, z);
    const pied = s.pt(x, z, fond);
    const blocs: Bloc[] = [];
    for (let j = 0; j < couches; j++) {
      const lz = large * (1 - effile * j);
      for (const cote of [-1, 1] as const) {
        const travers = j % 2 === 0;
        const jeu = 0.012;
        const demi = travers
          ? v3(large / 2 - jeu, haut / 2 - 0.004, lz / 4 - jeu)
          : v3(large / 4 - jeu, haut / 2 - 0.004, lz / 2 - jeu);
        const p = travers
          ? v3(0, (j + 0.5) * haut, (cote * lz) / 4)
          : v3((cote * large) / 4, (j + 0.5) * haut, 0);
        blocs.push({
          couche: j,
          demi,
          a: { p: add(pied, qRot(q, p)), q },
          cote,
          sortie: (travers ? lz / 2 : lz) + 0.15,
        });
      }
    }
    return { x, z, q, large, haut, couches, blocs };
  }

  /** Cherche une place au sol autour de (x, z), et y couche le bloc. */
  private coucher(
    s: Site,
    r: () => number,
    demi: Vec3,
    essai: () => { x: number; z: number },
  ): Pose {
    // prettier-ignore
    const prises = this.prises.get(s)!;
    // Sur son lit, ou couché sur un côté s'il est moins haut ainsi.
    const debout = demi.y > demi.z && r() < 0.6;
    const [h, large, long] = debout ? [demi.z, demi.x, demi.y] : [demi.y, demi.x, demi.z];
    const rayon = Math.hypot(large, long) * 0.92;
    let mieux = { x: 0, z: 0, manque: Infinity };
    for (let k = 0; k < 60 && mieux.manque > 0; k++) {
      const e = essai();
      const manque = Math.max(0, ...prises.map((p) => p.r + rayon - Math.hypot(e.x - p.x, e.z - p.z))); // prettier-ignore
      if (manque < mieux.manque) mieux = { ...e, manque };
    }
    const { x, z } = mieux;
    prises.push({ x, z, r: rayon });
    const d = s.dir(x, z);
    let q = qMul(s.aplomb(x, z), qAxeAngle(v3(0, 1, 0), (r() - 0.5) * 2.4));
    q = qMul(q, qAxeAngle(v3(1, 0, 0.6 * (r() - 0.5)), (r() - 0.5) * 0.22 + (debout ? Math.PI / 2 : 0))); // prettier-ignore
    return { p: scale(d, this.R + this.hauteur(d) + h - 0.3), q };
  }

  /** Une pierre de tour, qui part du sol pour être en place à `t1` (absente : elle n'est jamais tombée). */
  private pierre(
    s: Site,
    site: string,
    t: Tour,
    b: Bloc,
    r: () => number,
    t1: number | null,
  ): Piece {
    // prettier-ignore
    const n = normalize(b.a.p);
    const piece: Piece = { site, matiere: 'craie', demi: b.demi, depart: b.a, trajets: [] };
    if (t1 !== null) {
      const l = s.local(n);
      const vol = Math.sqrt((2 * Math.max(1, b.couche * t.haut)) / REFLUX.chute_ms2);
      piece.depart = this.coucher(s, r, b.demi, () => ({
        x: l.x + (r() - 0.5) * 7,
        z: l.z + b.cote * (b.sortie + 0.8 + (0.4 + 3 * r()) * vol),
      }));
      const glisse = scale(qRot(t.q, v3(0, 0, 1)), b.cote * b.sortie);
      piece.trajets.push(chute(piece.depart, b.a, n, t1, glisse));
    }
    this.pieces.push(piece);
    return piece;
  }

  // ------------------------------------------------------------------ re1, le Champ de débris

  /** Quatre ruines sur le fond du cirque ; toutes les 40 s, trois pierres les rejoignent. */
  private champ(): void {
    const s = this.sol.cirque;
    const C = REFLUX.cirque;
    const r = alea(hachage('reflux-champ'));
    const tours = [0, 1, 2, 3].map((k) => {
      const a = ((k + 0.5) / 4) * TOUR;
      return this.tour(s, 27 * Math.cos(a), 27 * Math.sin(a), 3.4, 1.75, 14, -0.3, 0.02);
    });
    for (const t of tours) this.prises.get(s)!.push({ x: t.x, z: t.z, r: 2.6 });
    const files = tours.map((t) => [...t.blocs]);
    tours.forEach((t, k) => {
      for (const b of files[k]!.splice(0, 4)) this.pierre(s, 'champ', t, b, r, null);
    });
    for (let v = 0; v < C.volees; v++)
      for (let k = 0; k < 3; k++) {
        const i = (v + k) % 4;
        const b = files[i]!.shift();
        if (b) this.pierre(s, 'champ', tours[i]!, b, r, C.premiere_s + v * C.volee_s + k * 0.7 + 3); // prettier-ignore
      }
  }

  // ------------------------------------------------------------------ re4, la Cité

  /** Vingt-quatre tours à des stades différents. La plus haute reçoit sa dernière pierre à 21:59. */
  private cite(): void {
    const s = this.sol.cite;
    const r = alea(hachage('reflux-cite'));
    const tours: Tour[] = [];
    for (let i = 0; i < REFLUX.cite.tours; i++) {
      const [c, l] = [i % 6, Math.floor(i / 6)];
      const x = (c - 2.5) * 17 + (r() - 0.5) * 1.6;
      const z = (l - 1.5) * 24 + (r() - 0.5) * 3;
      // Plus hautes vers le milieu.
      const milieu = 1 - Math.hypot(x, z) / 58;
      const couches = Math.max(5, Math.min(11, Math.round(4.6 + 5.5 * milieu + 3 * r())));
      tours.push(this.tour(s, x, z, 4.6 + 0.7 * r(), 2.6, couches, -0.35));
    }
    const prises = this.prises.get(s)!;
    for (const t of tours)
      for (const k of [-1, 0, 1]) prises.push({ x: t.x + k * 4.6, z: t.z, r: 3.1 });
    const reine = tours.reduce((a, b) => (b.couches > a.couches ? b : a));
    const heures = new Map<Tour, number[]>();
    for (const t of tours) {
      const n = t.blocs.length;
      const deja = Math.max(4, Math.floor(n * (0.2 + 0.35 * r())));
      const debut = 25 + 90 * r();
      const fin = t === reine ? 1319 : 640 + 650 * r();
      const h = t.blocs.map((_, k) => (k < deja ? 0 : debut + ((fin - debut) * (k - deja + 1)) / (n - deja))); // prettier-ignore
      heures.set(t, h);
      t.blocs.forEach((b, k) => this.pierre(s, 'cite', t, b, r, k < deja ? null : h[k]!));
    }
    // Dalles-ascenseurs : elles deviennent des balcons, à l'est et à l'ouest des tours.
    const voulues = tours
      .flatMap((t) =>
        ([1, -1] as const).slice(0, t.couches > 8 ? 2 : t.couches > 5 ? 1 : 0).map((cote, k) => {
          const couche = Math.min(t.couches - 1, 2 + Math.floor(r() * 3) + 2 * k);
          return { t, cote, couche, tot: heures.get(t)![couche * 2 - 1]! };
        }),
      )
      .sort((a, b) => a.tot - b.tot);
    let heure = 50;
    for (const { t, cote, couche, tot } of voulues) {
      heure = Math.max(heure + 38, tot + 4);
      const demi = v3(2.2, 0.21, 2.2);
      const bas = add(s.pt(t.x, t.z), qRot(t.q, v3(cote * (t.large / 2 + 2.22), 0.03 - demi.y, 0)));
      const n = qRot(t.q, v3(0, 1, 0));
      const h = couche * t.haut - 0.35;
      const [de, a] = [
        { p: bas, q: t.q },
        { p: add(bas, scale(n, h - 0.03)), q: t.q },
      ];
      const j = hisse(de, a, heure);
      const piece: Piece = { site: 'cite', matiere: 'dalle', demi, depart: de, trajets: [j] };
      this.pieces.push(piece);
      this.dalles.push({ piece, t0: j.t0, t1: j.t1, haut: h });
    }
  }

  // ------------------------------------------------------------------ re2, le Pont

  private pont(): void {
    const s = this.sol.pont;
    const r = alea(hachage('reflux-pont'));
    const [debut, fin] = this.entier;
    const fond = -REFLUX.gorge.profond_m;
    const couches = 11;
    const hc = (REFLUX.gorge.profond_m - P.epais_m) / couches;
    /** Pièces à démonter, de la première posée à la dernière. */
    const ordre: Piece[] = [];

    const piles = [-1, 1].map((k) => this.tour(s, k * P.piles_m, 0, 4.8, hc, couches, fond, 0));
    for (const t of piles) this.prises.get(s)!.push({ x: t.x, z: 0, r: 3.6 });
    // Deux lampes au fond de la gorge éclairent les piles et l'arche par-dessous.
    for (const z of FEUX_GORGE) this.prises.get(s)!.push({ x: 0, z, r: 1.2 });
    const deja = 4;
    const n = piles[0]!.blocs.length - deja;
    for (let k = 0; k < piles[0]!.blocs.length; k++)
      piles.forEach((t, i) => {
        const t1 = P.piles_s + ((k - deja + 1 + i * 0.5) / (n + 1)) * (P.arches_s - P.piles_s);
        const x = this.pierre(s, 'pont', t, t.blocs[k]!, r, k < deja ? null : t1);
        if (k >= deja) ordre.push(x);
      });

    // Trois arches : des voussoirs, des naissances vers la clé.
    const bord = REFLUX.gorge.large_m / 2;
    const arches = [
      this.arche(s, -P.piles_m + 2.4, P.piles_m - 2.4, 9, 0.05),
      this.arche(s, -bord + 3.2, -P.piles_m - 2.4, 7, 0.0),
      this.arche(s, P.piles_m + 2.4, bord - 5.2, 7, 0.0),
    ];
    const voussoirs = arches
      .flatMap((l, k) =>
        l.map((v, i) => ({
          ...v,
          rang: Math.min(i, l.length - 1 - i) / l.length,
          cle: k === 0 && Math.abs(i - 4) < 3,
        })),
      ) // prettier-ignore
      .sort((a, b) => Number(a.cle) - Number(b.cle) || a.rang - b.rang);
    voussoirs.forEach((v, k) => {
      // Le haut de l'arche centrale se referme en dernier : sans lui, on ne passe pas.
      const t1 = v.cle
        ? debut - 6 * (voussoirs.length - k) + 2
        : P.arches_s + ((k + 1) / voussoirs.length) * (P.tablier_s - P.arches_s);
      ordre.push(this.descendue(s, v.a, v.demi, r, t1, v3(), 1));
    });

    // Le tablier, des deux bords vers le milieu ; le premier et le dernier rang tiennent au roc.
    const demi = v3(P.rang_m / 2 - 0.01, P.epais_m / 2, 1.25);
    const rangs = Array.from({ length: P.rangs }, (_, i) => i).sort((a, b) => Math.min(a, P.rangs - 1 - a) - Math.min(b, P.rangs - 1 - b)); // prettier-ignore
    const mobiles = 2 * (P.rangs - 2);
    let k = 0;
    for (const i of rangs)
      for (const cote of [-1, 1] as const) {
        const x = P.depart_m + (i + 0.5) * P.rang_m;
        const q = s.aplomb(x, 0);
        const a = { p: add(s.pt(x, 0, 0.03 - demi.y), qRot(q, v3(0, 0, cote * 1.26))), q };
        if (i === 0 || i === P.rangs - 1) {
          const fixe: Piece = { site: 'pont', matiere: 'craie', demi, depart: a, trajets: [] };
          this.pieces.push(fixe);
          this.tablier.push(fixe);
          continue;
        }
        k++;
        const t1 = P.tablier_s + ((debut - P.tablier_s) * k) / mobiles;
        const glisse = scale(qRot(q, v3(0, 0, 1)), cote * 3.9);
        const dalle = this.descendue(s, a, demi, r, t1, glisse, cote);
        ordre.push(dalle);
        this.tablier.push(dalle);
      }

    // Démontage : les blocs repartent, dans l'ordre inverse, vers la carrière.
    const partants = ordre.reverse();
    partants.forEach((x, i) => {
      const [c, l] = [i % 12, Math.floor(i / 12)];
      const [cx, cz] = [-48 - c * 5.3, 14 + l * 5.6];
      const d = s.dir(cx, cz);
      const de = x.trajets[0]!.a;
      const a = { p: scale(d, this.R + this.hauteur(d) + x.demi.y - 0.1), q: s.aplomb(cx, cz) };
      const t0 = fin + (P.demonte_s * i) / partants.length;
      x.trajets.push({ genre: 'porte', t0, t1: t0 + P.trajet_s, de, a, haut: normalize(add(de.p, a.p)), leve_m: 4 }); // prettier-ignore
    });
  }

  /** Pierre tombée dans la gorge depuis `a` : elle y attend son heure. */
  private descendue(
    s: Site,
    a: Pose,
    demi: Vec3,
    r: () => number,
    t1: number,
    glisse: Vec3,
    cote: number,
  ): Piece {
    // prettier-ignore
    const l = s.local(normalize(a.p));
    const depart = this.coucher(s, r, demi, () => ({
      x: Math.max(-19, Math.min(19, l.x * 0.85 + (r() - 0.5) * 6)),
      z: l.z + (length(glisse) ? cote * (4.5 + 6 * r()) : (r() - 0.5) * 9),
    }));
    const piece: Piece = {
      site: 'pont',
      matiere: 'craie',
      demi,
      depart,
      trajets: [chute(depart, a, normalize(a.p), t1, glisse)],
    };
    this.pieces.push(piece);
    return piece;
  }

  /** Voussoirs d'une arche entre `x0` et `x1`, la clé juste sous le tablier. */
  private arche(
    s: Site,
    x0: number,
    x1: number,
    n: number,
    jeu: number,
  ): { a: Pose; demi: Vec3 }[] {
    const e = 0.45;
    const ouverture = Math.PI / 3;
    const xm = (x0 + x1) / 2;
    // Les bouts touchent leur appui par le haut ; plus bas, la verticale des piles se resserre.
    const portee = (x1 - x0) / 2 - jeu;
    const rayon = portee / Math.sin(ouverture) - e;
    const pas = (2 * ouverture) / n;
    const demi = v3((rayon - e) * Math.tan(pas / 2) - 0.006, e, 2.2);
    const q = s.aplomb(xm, 0);
    const cle = s.pt(xm, 0, 0.03 - P.epais_m - e - 0.14);
    return Array.from({ length: n }, (_, i) => {
      const a = -ouverture + (i + 0.5) * pas;
      const p = v3(rayon * Math.sin(a), rayon * (Math.cos(a) - 1), 0);
      return {
        a: { p: add(cle, qRot(q, p)), q: qMul(q, qAxeAngle(v3(0, 0, 1), -a)) },
        demi,
      };
    });
  }

  /** re14 : au pied du Pont, des blocs noircis, à demi enfouis. Le feu de la fin est déjà dessus. */
  private brulees(): void {
    const s = this.sol.pont;
    const r = alea(hachage('reflux-brulees'));
    const l = this.lieu14;
    if (!l) return;
    for (let k = 0; k < 6; k++) {
      const a = 0.5 + (k / 6) * TOUR;
      const [x, z] = [l.x + (2.9 + 0.7 * r()) * Math.cos(a), l.z + (2.9 + 0.7 * r()) * Math.sin(a)];
      const demi = v3(0.35 + 0.35 * r(), 0.22 + 0.25 * r(), 0.3 + 0.3 * r());
      const q = qMul(s.aplomb(x, z), qMul(qAxeAngle(v3(0, 1, 0), 6 * r()), qAxeAngle(v3(1, 0, 0), 0.5 * r() - 0.25))); // prettier-ignore
      const d = s.dir(x, z);
      const p = scale(d, this.R + this.hauteur(d) + demi.y * 0.35);
      this.pieces.push({ site: 'pont', matiere: 'sombre', demi, depart: { p, q }, trajets: [] });
    }
  }

  // ------------------------------------------------------------------ re6, l'Horloge

  /**
   * Cadran couché : l'aiguille recule d'un tour par minute, et à chaque tour une stèle se relève.
   * Les stèles encore couchées sont les minutes qui restent.
   */
  private horloge(): void {
    const s = this.sol.horloge;
    const n = s.n;
    const q0 = s.aplomb(0, 0);
    const sur = (r: number, a: number, h: number): Vec3 => add(s.pt(0, 0), qRot(q0, v3(r * Math.sin(a), h, r * Math.cos(a)))); // prettier-ignore
    const rayon = REFLUX.horloge.rayon_m;
    for (let k = 0; k < 22; k++) {
      const a = -((k + 1) / 23) * TOUR;
      const p = s.local(normalize(sur(rayon, a, 0)));
      const pied0 = s.pt(p.x, p.z, 0.02);
      const haut = normalize(pied0);
      const dehors = normalize(sub(sur(rayon + 1, a, 0), sur(rayon, a, 0)));
      const q = qRegard(dehors, haut);
      const demi = v3(0.55, 1.4, 0.24);
      const debout = { p: add(pied0, scale(haut, demi.y)), q };
      const pied = add(pied0, scale(dehors, demi.z));
      const r = qAxeAngle(cross(haut, dehors), Math.PI / 2);
      const couche = { q: qMul(r, q), p: add(pied, qRot(r, sub(debout.p, pied))) };
      const t1 = 60 * (k + 1);
      this.pieces.push({
        site: 'horloge',
        matiere: 'craie',
        demi,
        depart: couche,
        trajets: [{ genre: 'bascule', t0: t1 - 3, t1, de: couche, a: debout, pied }],
      });
    }
    // Le repère : l'aiguille y passe à chaque minute juste.
    this.pieces.push({ site: 'horloge', matiere: 'sombre', demi: v3(0.8, 1.9, 0.4), depart: { p: sur(rayon + 0.4, 0, 1.6), q: q0 }, trajets: [] }); // prettier-ignore
    this.pieces.push({
      site: 'horloge',
      matiere: 'sombre',
      demi: v3(0.1, 0.08, 6.3),
      depart: { p: sur(7.3, 0, 0.42), q: q0 },
      trajets: [],
      tourne: { centre: s.pt(0, 0), axe: n, hz: -1 / 60 },
    });
  }

  // ------------------------------------------------------------------ Ce qui ne bouge pas

  private decors(): ReturnType<Chantier['finir']>[] {
    const { cite, pont, horloge } = this.sol;
    const out: Chantier[] = [];
    const lampe = (c: Chantier, x: number, z: number, h: number): void => {
      c.fil(c.pt(x, z, -0.5), c.pt(x, z, h), 0.13, 'mat', 0.08);
      c.fil(c.pt(x, z, h + 0.15), c.pt(x, z, h + 0.55), 0.26, 'lueur', 0.16);
    };
    // Sur Reflux, il fait presque toujours nuit côté Cité : des lampes jalonnent les rues.
    const rues = new Chantier('cite', cite.n, this.R, this.hauteur);
    for (const [x, z] of [[-4, -3], [4, 3], [-26, 1], [26, -1], [-9, 50], [9, -50], [-34, 25], [34, -25]] as const) lampe(rues, x, z, 3.4); // prettier-ignore
    out.push(rues);

    const tete = new Chantier('pont', pont.n, this.R, this.hauteur);
    const borne = (x: number, z: number, h: number): void => {
      const bas = pont.pt(x, z, -0.6);
      const n = normalize(bas);
      tete.fil(bas, add(bas, scale(n, h)), 0.5, 'craie', 0.3);
      tete.fil(add(bas, scale(n, h + 0.4)), add(bas, scale(n, h + 0.9)), 0.3, 'lueur', 0.2);
    };
    for (const z of FEUX_GORGE) {
      const b = -REFLUX.gorge.profond_m;
      tete.fil(pont.pt(0, z, b - 0.5), pont.pt(0, z, b + 1.6), 0.4, 'craie', 0.25);
      tete.fil(pont.pt(0, z, b + 1.9), pont.pt(0, z, b + 2.4), 0.36, 'lueur', 0.2);
    }
    borne(-36, -3.6, 5);
    borne(-36, 3.6, 5);
    // La porte de l'Archive : deux jambages et un linteau, visibles de l'autre rive.
    const [x, h] = [REFLUX.gorge.large_m / 2 - 5.4, 3.5];
    for (const z of [-2.7, 2.7]) tete.fil(pont.pt(x, z, -1), pont.pt(x, z, h), 0.34, 'craie');
    tete.fil(pont.pt(x, -2.9, h), pont.pt(x, 2.9, h), 0.34, 'craie');
    for (const z of [-1.2, 0, 1.2]) tete.fil(pont.pt(x - 0.42, z, h), pont.pt(x - 0.42, z + 0.01, h + 0.02), 0.2, 'lueur'); // prettier-ignore
    out.push(tete);

    // Au pied de la nappe et au bord du bassin, deux lampes ; des pierres dressées autour de l'eau.
    const { torrent } = this.sol;
    const eau = new Chantier('torrent', torrent.site.pt(TORRENT.levre_x_m, TORRENT.z_m), this.R, this.hauteur); // prettier-ignore
    const surSol = (px: number, pz: number, dh: number): Vec3 => {
      const d = pont.dir(px, pz);
      return scale(d, this.R + this.hauteur(d) + dh);
    };
    for (const [px, pz, h] of [
      [torrent.pied - 7, TORRENT.z_m + 6.5, 2.6],
      [TORRENT.levre_x_m + 1.4, TORRENT.z_m - 5, 1.5],
      [TORRENT.bassin_x_m + 5.5, TORRENT.z_m + 4.5, 2.6],
    ] as const) {
      eau.fil(surSol(px, pz, -0.5), surSol(px, pz, h), 0.3, 'craie', 0.18);
      eau.fil(surSol(px, pz, h + 0.3), surSol(px, pz, h + 0.7), 0.28, 'lueur', 0.16);
    }
    for (let k = 0; k < 14; k++) {
      const a = Math.PI + ((k - 6.5) / 14) * TOUR;
      const r = TORRENT.bassin_m - 0.5;
      const [px, pz] = [TORRENT.bassin_x_m + r * Math.cos(a), TORRENT.z_m + r * Math.sin(a)];
      if (Math.cos(a) < -0.9) continue;
      eau.fil(surSol(px, pz, -0.4), surSol(px, pz, 1.1 + 0.5 * Math.sin(k * 2.7)), 0.34, 'craie', 0.24); // prettier-ignore
    }
    out.push(eau);

    // Le fût et sa vasque : le sable y remonte (`rendu/reflux.ts`).
    const c = new Chantier('horloge', horloge.n, this.R, this.hauteur);
    c.fil(horloge.pt(0, 0, -0.5), horloge.pt(0, 0, 4.4), 0.5, 'craie', 0.42);
    for (let k = 0; k <= 6; k++)
      c.cercle(horloge.pt(0, 0, 4.2 + 0.06 * k * k), horloge.n, 0.4 + 0.4 * k, 0.24, 18, 'craie');
    c.cercle(horloge.pt(0, 0, 0.02), horloge.n, REFLUX.horloge.rayon_m - 1, 0.12, 60, 'mat');
    out.push(c);

    // Galerie de l'Archive : une lueur à chaque détour.
    const g = new Chantier('galerie', this.archive.galerie[2]!, this.R, this.hauteur);
    this.archive.galerie.forEach((p, i) => {
      if (i < 1 || i % 2 === 0 || i > this.archive.galerie.length - 2) return;
      const n = normalize(p);
      g.fil(add(p, scale(n, 2.3)), add(p, scale(n, 3.4)), 0.05, 'mat');
      g.fil(add(p, scale(n, 2.1)), add(p, scale(n, 2.25)), 0.16, 'lueur');
    });
    out.push(g);
    out.push(rayonnages(this.archive, this.R, this.hauteur));
    return out.map((x) => x.finir());
  }
}

/** Pose sur l'écorce de Reflux son sol, l'Archive creusée et les ruines qui remontent. */
export function batirReflux(
  e: Ecorce,
  mecanique: Record<string, unknown>,
  lieux: ReadonlyMap<string, Vec3>,
  rails: Rails,
): void {
  const sol = new SolReflux(e.rayon, (d) => e.hauteurAvantModelage(d), lieux);
  e.solReflux = sol;
  e.modeleur = (d, h) => sol.modeler(d, h);
  let archive!: Archive;
  const c = new Creusements(
    e.rayon,
    (d) => e.hauteurSansCreusements(d, 0),
    (ctx) => (archive = creuserArchive(ctx, sol, lieux.get('re3')!)).plan,
  );
  e.creusements = c;
  const p = mecanique.pont_entier_s;
  const entier: [number, number] = Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [900, 1140];
  const fin = rails.duree;
  const vers = sub(rails.position('veilleuse', fin), rails.position(e.id, fin));
  const soleil = normalize(qRot(qConj(rails.rotation(e.id, fin)), vers));
  const demeures = batirDemeures(e, sol, lieux);
  const o = new OuvragesReflux(e.rayon, sol, (d) => e.hauteur(d, 0), lieux, entier, archive, soleil, rails, demeures); // prettier-ignore
  e.reflux = o;
  e.mobiles = o.mobiles;
  e.structures = o.fixes;
  e.ancres = o.ancres;
  // Le même sol sans rien qui bouge : on y pose les objets à lire et le décor.
  e.ajouter((q) => o.fixes.sdf(q), e.rayon + o.mobiles.altitudeMax + 2);
  e.sec = Object.create(e) as Ecorce;
  Object.defineProperty(e.sec, 'extraSdf', { value: (q: Vec3) => o.fixes.sdf(q) });
  e.ajouter((q, t) => Math.min(o.fixes.sdf(q), o.mobiles.sdf(q, t)), e.rayonEnglobant);
  e.exclureVegetation = (q) => o.occupe(q) || o.fixes.sdf(q) < 1.5 || c.sansVegetation(q);
}
