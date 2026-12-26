import itins from '../../../content/itineraires.json';
import {
  BOURRE,
  CARENE,
  DIAPASON,
  ESCARBILLE,
  FRIMAS,
  GRAINE,
  JOUEUR,
  MAILLE,
  NACELLE,
} from '../../../src/config/valeurs';
import type { EtapePlan } from '../../../src/content/planDeJeu';
import { GAMME, type GesteCornet } from '../../../src/jeu/cornet';
import { Suiveur } from '../../../src/jeu/itineraires';
import { Portes } from '../../../src/jeu/portes';
import { SeuilGraine } from '../../../src/jeu/seuil';
import { VoyageFil, ecartAuPied } from '../../../src/jeu/voyageFil';
import type { Bati } from '../../../src/monde/batir/batis';
import type { Itineraire } from '../../../src/monde/chemins/itineraires';
import { PORTE } from '../../../src/monde/mondes/bourre/devidoir';
import { PALIERS } from '../../../src/monde/mondes/bourre/rouet';
import { PASSAGES, basCarene, surFace } from '../../../src/monde/mondes/carene';
import { ASCENSEUR_X } from '../../../src/monde/mondes/ouvragesFrimas';
import { place } from '../../../src/monde/mondes/ouvragesGraine';
import { dirLatLon } from '../../../src/monde/forme/repereCorps';
import {
  type Vec3,
  add,
  cross,
  dot,
  length,
  normalize,
  scale,
  sub,
  v3,
} from '../../../src/physics/vec3';
import { type CommandesJoueur, commandesJoueurNeutres } from '../../../src/physique/joueur';
import { ContexteRejeu, DT, heure } from './moteurRejeu';

const pol = (r: number, a: number, y: number): Vec3 => v3(r * Math.cos(a), y, r * Math.sin(a));
const plat = (v: Vec3, n: Vec3): Vec3 => sub(v, scale(n, dot(v, n)));
const RIEN: GesteCornet = { souffle: false, regard: 0, pousse: 0 };

/** Pilote le jetpack du vrai Joueur vers `but` à vitesse bornée `v`. */
function volerJetpack(
  ctx: ContexteRejeu,
  lieu: string,
  but: Vec3,
  fini: () => boolean,
  max_s: number,
  v = 4,
  exiger = true,
): void {
  const j = ctx.joueur;
  const fin = ctx.t + max_s;
  while (ctx.t < fin) {
    if (fini()) return;
    const d = sub(but, j.etat.p);
    const cible = scale(normalize(d), Math.min(v, length(d)));
    const g = j.gravite;
    const ev = j.etat.v;
    const a = v3(
      (cible.x - ev.x) * 2 - g.x,
      (cible.y - ev.y) * 2 - g.y,
      (cible.z - ev.z) * 2 - g.z,
    );
    const k = 1 / JOUEUR.jetpack;
    const [x, y, z] = [dot(a, j.droite()) * k, dot(a, j.haut) * k, dot(a, j.cap) * k];
    const n = Math.max(1, Math.hypot(x, y, z));
    ctx.pasJoueur(lieu, { ...commandesJoueurNeutres(), jetpack: v3(x / n, y / n, z / n) });
  }
  if (exiger && !fini())
    ctx.echouer(
      lieu,
      `jetpack n’a pas atteint la cible (reste ${length(sub(but, j.etat.p)).toFixed(1)} m)`,
    );
}

/** Exécute une étape `visite` sur son astre avec le vrai Joueur et la vraie pesanteur. */
export function executerVisite(
  ctx: ContexteRejeu,
  e: Extract<EtapePlan, { type: 'visite' }>,
): void {
  switch (e.corps) {
    case 'osier':
      visiterOsier(ctx);
      break;
    case 'escarbille':
      visiterEscarbille(ctx);
      break;
    case 'lisiere':
      visiterLisiere(ctx);
      break;
    case 'ourlet':
      visiterOurlet(ctx);
      break;
    case 'maille':
      visiterMaille(ctx);
      break;
    case 'diapason':
      visiterDiapason(ctx);
      break;
    case 'soufflet':
      visiterSoufflet(ctx);
      break;
    case 'reflux':
      visiterReflux(ctx);
      break;
    case 'fuseau':
      visiterFuseau(ctx);
      break;
    case 'devidoir':
      visiterDevidoir(ctx);
      break;
    case 'rouet':
      visiterRouet(ctx);
      break;
    case 'carene':
      visiterCarene(ctx);
      break;
    case 'derive':
      visiterDerive(ctx);
      break;
    case 'frimas':
      visiterFrimas(ctx);
      break;
    case 'gresil':
      visiterGresil(ctx);
      break;
    case 'balise':
      visiterBalise(ctx);
      break;
    case 'graine':
      visiterGraine(ctx, e.lieux.includes('gr4'));
      break;
    default:
      ctx.echouer(e.lieux[0]!, `corps non géré par le harnais : ${e.corps}`);
  }
  ctx.verifierSavoirsEtape(e);
}

/** Exécute une étape `fil` avec le vrai `VoyageFil`. */
export function executerFil(ctx: ContexteRejeu, e: Extract<EtapePlan, { type: 'fil' }>): void {
  const { monde } = ctx;
  if (e.attendre_s !== undefined && ctx.t < e.attendre_s) {
    ctx.attendre(`${e.de}→${e.vers}`, e.attendre_s, e.de === 'devidoir');
  }
  // Cas de la Carène : le fil ne passe devant ca14 qu'une fois par tour de 360 s (outre d'air sur place).
  if (e.de === 'carene') {
    const p14 = ctx.lieu('ca14').p;
    const finAttente = Math.min(1320, ctx.t + 380);
    while (ecartAuPied(monde, 'carene', p14, ctx.t) >= 16) {
      if (ctx.t > finAttente) ctx.echouer(e.vers, 'fil carene-derive jamais revenu devant ca14');
      ctx.pasJoueur(e.vers, commandesJoueurNeutres());
    }
  }
  const t0 = ctx.t;
  const vf = new VoyageFil();
  const dep = vf.demarrer(monde, e.de, t0);
  if (!dep.ok) ctx.echouer(e.vers, `fil ${e.de}→${e.vers} refusé (${dep.raison})`);
  let arrivee: { corps: string; pLocal: Vec3; hautLocal: Vec3 } | undefined;
  while (!arrivee) {
    const pas = vf.pas(monde, DT, ctx.t);
    ctx.t += DT;
    ctx.verifierTemps(e.vers);
    arrivee = pas.arrivee;
  }
  ctx.debarquer(arrivee.corps, arrivee.pLocal, arrivee.hautLocal);
  ctx.mesures.push({
    type: 'fil',
    label: `${e.de}→${e.vers}`,
    tDebut: t0,
    tFin: ctx.t,
    detail: `duree=${(ctx.t - t0).toFixed(1)} s`,
  });
}

// ---------------------------------------------------------------- Osier (os1, os2)
function visiterOsier(ctx: ContexteRejeu): void {
  const suivreItineraire = (id: string, max_s = 120): void => {
    const it = itins.itineraires.find((x) => x.id === id) as unknown as Itineraire | undefined;
    if (!it) ctx.echouer(id, `itinéraire absent de content/itineraires.json`);
    const s = new Suiveur(it);
    ctx.debarquer('osier', add(s.depart, scale(normalize(s.depart), 0.05)));
    const fin = ctx.t + max_s;
    const aEuTransport = it.troncons.some((tr) => tr.transport === true);
    while (s.etat === 'en-route') {
      if (ctx.t > fin) ctx.echouer(id, `itinéraire trop long`);
      ctx.pasJoueur(id, s.commandes(ctx.joueur, DT));
    }
    if (s.etat !== 'arrive') ctx.echouer(id, `Suiveur bloqué (${s.avancement.join('/')})`);
    // Compte la vraie durée de la nacelle de la Hune.
    if (aEuTransport) ctx.attendre(id, ctx.t + NACELLE.trajet_s);
  };
  suivreItineraire('os1');
  ctx.validerLieu('os1');
  // Retour au Hamac par la nacelle (9 s) et le court sentier de descente.
  ctx.attendre('os12', ctx.t + NACELLE.trajet_s + 5);
  suivreItineraire('os2');
  ctx.validerLieu('os2');
}

// ---------------------------------------------------------------- Escarbille (es1, es2)
function visiterEscarbille(ctx: ContexteRejeu): void {
  const f = ctx.monde.formes.get('escarbille')!;
  const source = f.jets!.sources[0]!;
  const n = normalize(source);
  const es2 = ctx.lieu('es2').p;
  ctx.debarquer('escarbille', add(source, scale(n, 0.3)));
  ctx.validerLieu('es1');
  // Prochaine éruption toutes les 180 s (durée 8 s).
  const k = Math.ceil(ctx.t / 180);
  const tJet = k * 180;
  ctx.attendre('es2', tJet - 1, true);
  ctx.debarquer('escarbille', add(source, scale(n, 0.3)));
  let vu = false;
  const fin = tJet + 40;
  while (ctx.t < fin) {
    const c = commandesJoueurNeutres();
    const h = dot(sub(ctx.joueur.etat.p, source), n);
    if (h > ESCARBILLE.aiguille_m + 1 || vu) {
      vu = true;
      const h2 = normalize(ctx.joueur.etat.p);
      const v = sub(es2, ctx.joueur.etat.p);
      const plan = plat(v, h2);
      const vp = plat(ctx.joueur.etat.v, h2);
      const err = sub(scale(plan, 0.45), vp);
      if (length(plan) > 0.3) ctx.joueur.cap = normalize(plan);
      const vv = dot(ctx.joueur.etat.v, h2);
      c.jetpack = {
        x: 0,
        y: vv < -5 ? 0.9 : 0,
        z: Math.max(-1, Math.min(1, dot(err, ctx.joueur.cap))),
      };
    }
    ctx.pasJoueur('es2', c);
    if (ctx.joueur.auSol && h > 50) break;
  }
  ctx.validerLieu('es2');
}

// ---------------------------------------------------------------- Lisière (li1, li2, li3)
function visiterLisiere(ctx: ContexteRejeu): void {
  const f = ctx.monde.formes.get('lisiere')!;
  const dir = (id: string): Vec3 => {
    const p = ctx.monde.univers.lieux.find((l) => l.id === id)!.position!;
    return dirLatLon(p.lat, p.lon);
  };
  const marcherContournant = (lieu: string, versDir: Vec3, arret: number, max_s: number): void => {
    const but = scale(versDir, f.rayon + f.sec!.hauteur!(versDir, 0));
    const fin = ctx.t + max_s;
    let contourne = 0;
    let ref = length(sub(but, ctx.joueur.etat.p));
    let pasDepuis = 0;
    while (ctx.t < fin) {
      if (length(sub(but, ctx.joueur.etat.p)) < arret) return;
      if (++pasDepuis % 120 === 119) {
        const d = length(sub(but, ctx.joueur.etat.p));
        if (contourne > 0) contourne--;
        else if (ref - d < 1) contourne = 2;
        ref = d;
      }
      const h = normalize(ctx.joueur.etat.p);
      const c = normalize(plat(sub(but, ctx.joueur.etat.p), h));
      const cote = cross(h, c);
      ctx.joueur.cap = contourne > 0 ? normalize(add(scale(c, 0.2), cote)) : c;
      ctx.pasJoueur(lieu, {
        ...commandesJoueurNeutres(),
        deplacement: { x: 0, y: 1 },
        courir: true,
      });
    }
    ctx.echouer(
      lieu,
      `non atteint en ${max_s} s (reste ${length(sub(but, ctx.joueur.etat.p)).toFixed(1)} m)`,
    );
  };
  const d1 = dir('li1');
  ctx.debarquer('lisiere', scale(d1, f.rayon + f.hauteur!(d1, ctx.t) + 0.2));
  ctx.validerLieu('li1');
  // Attend la fonte à l'abri dans la Nasse si l'on arrive tôt : la dalle li2 est dégagée à ~658 s.
  if (ctx.t < 640) ctx.attendre('li2', 640, true);
  marcherContournant('li2', dir('li2'), 6, 200);
  if (f.sdf(ctx.lieu('li2').p, ctx.t) < -0.5) {
    ctx.echouer('li2', `encore sous la glace (sdf=${f.sdf(ctx.lieu('li2').p, ctx.t).toFixed(2)})`);
  }
  ctx.validerLieu('li2', [480, 1320]);
  marcherContournant('li3', dir('li3'), 4, 300);
  ctx.validerLieu('li3');
}

// ---------------------------------------------------------------- Ourlet (ou1, ou2, ou3)
function visiterOurlet(ctx: ContexteRejeu): void {
  const f = ctx.monde.formes.get('ourlet')!;
  const o = f.ouvragesOurlet!;
  const ou2 = o.puits[1]!;
  const bordSûr = ou2.point(ou2.depart, 38, ou2.bouche + 0.3);
  const pOu1 = ctx.lieu('ou1').p;
  ctx.debarquer('ourlet', add(pOu1, scale(normalize(pOu1), 0.3)));
  ctx.validerLieu('ou1');
  ctx.sauterEnNasse('ourlet', pOu1, bordSûr, 'ou1→ou2');
  // Attend la chute de midi (720 s) et les rubans (729 s) hors de portée du lest.
  ctx.attendre('ou2', Math.max(ctx.t, 735), true);
  ctx.debarquer('ourlet', bordSûr);
  ctx.suivre('ou2', o.etapes.rampe, { max_s: 80, rayon: 1.2 });
  const alt = length(ctx.joueur.etat.p) - f.rayon;
  if (alt > ou2.fond + 4)
    ctx.echouer('ou2', `le puits ne s’est pas ouvert (alt ${alt.toFixed(1)} m)`);
  ctx.validerLieu('ou2', [720, 1320]);
  ctx.suivre('ou3', [...o.etapes.galerie, ctx.lieu('ou3').p], { max_s: 200, rayon: 1.5 });
  ctx.validerLieu('ou3');
}

// ---------------------------------------------------------------- Maille (ma2, ma1)
function visiterMaille(ctx: ContexteRejeu): void {
  const f = ctx.monde.formes.get('maille')!;
  const m = f.maille!;
  const fen = m.sas.fenetres.find(([a]) => a >= ctx.t - 1);
  if (!fen) ctx.echouer('ma2', `plus de fenêtre d’éclipse après ${heure(ctx.t)}`);
  const [a] = fen;
  ctx.attendre('ma2', a - 3, true);
  ctx.debarquer('maille', m.point(3, 1, 109));
  ctx.attendre('ma2', a + 10);
  if (length(ctx.joueur.etat.p) > MAILLE.palier_m + 3) {
    ctx.echouer(
      'ma2',
      `sas encore fermé à ${heure(ctx.t)} (r=${length(ctx.joueur.etat.p).toFixed(1)} m)`,
    );
  }
  let ma2Valide = false;
  for (const pt of m.descente) {
    ctx.suivre('ma1', [pt], { courir: false, max_s: 12, rayon: 1.2 });
    if (!ma2Valide && length(sub(ctx.joueur.etat.p, ctx.lieu('ma2').p)) < 12) {
      ctx.validerLieu('ma2');
      ma2Valide = true;
    }
  }
  if (!ma2Valide) ctx.echouer('ma2', 'jamais croisé sur la passerelle');
  ctx.validerLieu('ma1');
}

// ---------------------------------------------------------------- Diapason (di1, di6, di7, di2, di3)
function visiterDiapason(ctx: ContexteRejeu): void {
  const f = ctx.monde.formes.get('diapason')!;
  const g = f.gouffre!;
  const croute = f.croute!;
  const sur = (x: number, z = 0, h = 0.6): Vec3 => scale(g.dir(x, z), 400 + g.h0 + h);
  const abscisse = (p: Vec3): number => {
    const [a, b] = [g.dir(0, 0), g.dir(1, 0)];
    return (dot(p, normalize(sub(b, a))) * 400) / dot(p, a);
  };
  ctx.debarquer('diapason', add(ctx.lieu('di1').p, scale(normalize(ctx.lieu('di1').p), 0.3)));
  ctx.validerLieu('di1');

  // Pont de prismes (di6) solide pendant la figure 1 : t % 270 ∈ [90, 102].
  const quai = sur(-27);
  ctx.sauterEnNasse('diapason', ctx.lieu('di1').p, quai, 'di1→di6');
  ctx.debarquer('diapason', quai);
  ctx.validerLieu('di6');
  const kPont = Math.ceil((ctx.t - 90) / 270);
  const tPont = Math.max(90, 90 + kPont * 270);
  ctx.attendre('di7', tPont - 0.5, true);
  ctx.debarquer('diapason', quai);
  ctx.attendre('di7', tPont + 0.2);
  const finPont = tPont + 13;
  while (ctx.t < finPont && abscisse(ctx.joueur.etat.p) < 25) {
    const v = sub(sur(34), ctx.joueur.etat.p);
    ctx.joueur.cap = normalize(plat(v, ctx.joueur.haut));
    ctx.pasJoueur('di7', {
      ...commandesJoueurNeutres(),
      deplacement: { x: 0, y: 1 },
      courir: true,
    });
  }
  if (abscisse(ctx.joueur.etat.p) < 24) ctx.echouer('di7', 'Pont de prismes non traversé à temps');

  // Salle des diapasons (di7).
  const pDi7 = ctx.lieu('di7').p;
  ctx.sauterEnNasse('diapason', ctx.joueur.etat.p, pDi7, 'rive-di6→di7');
  ctx.debarquer('diapason', add(pDi7, scale(normalize(pDi7), 0.3)));
  ctx.validerLieu('di7');

  // Faille du Chant (di2) → Cœur résonant (di3).
  const di2Dir = dirLatLon(
    ctx.monde.univers.lieux.find((l) => l.id === 'di2')!.position!.lat,
    ctx.monde.univers.lieux.find((l) => l.id === 'di2')!.position!.lon,
  );
  const pDi2 = scale(di2Dir, 400 + f.hauteur!(di2Dir, 0) + 0.1);
  ctx.sauterEnNasse('diapason', pDi7, pDi2, 'di7→di2');
  ctx.debarquer('diapason', pDi2);
  ctx.validerLieu('di2');
  // La Faille du Chant (di2) s'ouvre pendant la figure 0 : t % 270 ∈ [0, 12] (0, 270, 540, 810, 1080 s).
  const tChant = Math.ceil(ctx.t / 270) * 270;
  ctx.attendre('di3', tChant - 0.5, true);
  ctx.debarquer('diapason', pDi2);
  ctx.attendre('di3', tChant + 13.5);
  if (!croute.dansCavite(ctx.joueur.etat.p))
    ctx.echouer('di3', 'croûte non traversée pendant le Chant');

  const seg = croute.racines!.ouvrages[0]!.segments.slice(0, 26);
  const n = normalize(seg[0]!.a);
  const cote = normalize(plat(seg[3]!.b, n));
  const pied = croute.poserDedans(normalize(add(n, scale(cote, 9 / 400))), 0);
  ctx.suivre('di3', [pied], { courir: false, max_s: 150, rayon: 2, sautSiBloque: true });
  let vise = 2;
  const finCoeur = ctx.t + 120;
  while (length(ctx.joueur.etat.p) >= DIAPASON.coeur_m + 1) {
    if (ctx.t > finCoeur) ctx.echouer('di3', 'montée de la Racine vers le Cœur trop lente');
    while (vise < 25 && length(sub(ctx.joueur.etat.p, seg[vise]!.b)) < 5) vise++;
    const but = vise < 25 ? seg[vise]!.b : v3();
    const d = plat(sub(but, ctx.joueur.etat.p), ctx.joueur.haut);
    if (length(d) > 0.1) ctx.joueur.cap = normalize(d);
    ctx.pasJoueur('di3', { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
  }
  ctx.suivre('di3', [ctx.lieu('di3').p], {
    courir: false,
    max_s: 60,
    rayon: 2,
    sautSiBloque: true,
  });
  ctx.validerLieu('di3');
}

// ---------------------------------------------------------------- Soufflet (so1, so5, so6, so3)
function visiterSoufflet(ctx: ContexteRejeu): void {
  const f = ctx.monde.formes.get('soufflet')!;
  const R = f.rayon;
  const so1 = ctx.lieu('so1').p;
  const so3 = ctx.lieu('so3').p;
  const so5 = ctx.lieu('so5').p;
  const so6 = ctx.lieu('so6').p;
  const sommet = (p: Vec3): Vec3 => scale(normalize(p), R + f.hauteur!(normalize(p), 0));

  ctx.debarquer('soufflet', add(so1, scale(normalize(so1), 0.2)));
  ctx.validerLieu('so1');
  ctx.sauterEnNasse('soufflet', so1, so5, 'so1→so5');
  ctx.debarquer('soufflet', add(so5, scale(normalize(so5), 0.2)));
  ctx.validerLieu('so5');

  // Traverse la plaine de so5 à so6 au galop dès le début du prochain cycle de 240 s.
  const k1 = Math.max(0, Math.ceil((ctx.t - 17) / 240));
  const tDep = 240 * k1 + 17;
  ctx.attendre('so6', tDep, true);
  ctx.debarquer('soufflet', add(so5, scale(normalize(so5), 0.2)));
  ctx.suivre('so6', [sommet(so6)], { max_s: 200, rayon: 5 });
  ctx.validerLieu('so6');

  // Retour à so1 en Nasse puis descente dans le Canyon jusqu'à so3 dans une fenêtre d'expiration.
  ctx.sauterEnNasse('soufflet', so6, so1, 'so6→so1');
  const voie = f
    .creusements!.tranchees.filter((t) => t.nom === 'souffles-voie')
    .flatMap((t) => t.def.axe.map(([x, y, z]) => scale(t.repere.dir(x, z), R + y)))
    .reverse();
  const p = voie[2]!;
  const lat = normalize(cross(normalize(p), sub(p, voie[3]!)));
  const [a, b] = [8, -8].map((e) => add(p, scale(lat, e))) as [Vec3, Vec3];
  const entree = f.hauteur!(normalize(a), 0) > f.hauteur!(normalize(b), 0) ? a : b;
  const k2 = Math.max(0, Math.ceil((ctx.t - 36) / 240));
  ctx.attendre('so3', 240 * k2 + 36, true);
  ctx.debarquer('soufflet', add(so1, scale(normalize(so1), 0.2)));
  ctx.suivre('so3', [entree, ...voie.slice(2), so3], { max_s: 100, rayon: 1.2 });
  ctx.validerLieu('so3');
  ctx.suivre('so1', [...voie.slice(2).reverse(), entree, so1], { max_s: 100, rayon: 2 });
}

// ---------------------------------------------------------------- Reflux (re1, re4, re6, re2, re3)
function visiterReflux(ctx: ContexteRejeu): void {
  const f = ctx.monde.formes.get('reflux')!;
  const o = f.reflux!;
  const { pont, cite } = o.sol;
  const surPont = (x: number, z = 0): Vec3 => pont.pt(x, z, 0.1);
  const poserPropre = (p: Vec3): void => {
    ctx.debarquer('reflux', add(p, scale(normalize(p), 0.3)));
  };
  poserPropre(ctx.lieu('re1').p);
  ctx.validerLieu('re1');
  ctx.sauterEnNasse('reflux', ctx.lieu('re1').p, ctx.lieu('re4').p, 're1→re4');
  poserPropre(ctx.lieu('re4').p);
  ctx.validerLieu('re4');
  ctx.sauterEnNasse('reflux', ctx.lieu('re4').p, ctx.lieu('re6').p, 're4→re6');
  poserPropre(ctx.lieu('re6').p);
  ctx.validerLieu('re6');

  // Retour en Nasse à la Cité, attente de 15:00 (Pont entier), traversée vers re2 puis re3.
  const departCite = cite.pt(-2, 6, 0.2);
  ctx.sauterEnNasse('reflux', ctx.lieu('re6').p, departCite, 're6→cite');
  ctx.attendre('re2', Math.max(ctx.t, 900), true);
  ctx.debarquer('reflux', departCite);
  const l = cite.local(normalize(surPont(-46, -16)));
  const rue = l.x > 0 ? 58 : -58;
  ctx.suivre(
    're2',
    [cite.pt(rue * 0.5, 0), cite.pt(rue, 0), surPont(-46, -16), ctx.lieu('re2').p],
    {
      max_s: 120,
      rayon: 2.0,
    },
  );
  ctx.validerLieu('re2', [900, 1140]);
  ctx.suivre('re3', [surPont(-38), surPont(27), ...o.archive.galerie.slice(1)], {
    max_s: 180,
    rayon: 1.5,
  });
  ctx.validerLieu('re3', [900, 1140]);
}

// ---------------------------------------------------------------- Fuseau (fu1, fu4, fu5)
function visiterFuseau(ctx: ContexteRejeu): void {
  const f = ctx.monde.formes.get('fuseau')!;
  const allerSurface = (
    lieu: string,
    butFn: () => Vec3,
    fini: () => boolean,
    max_s: number,
    allure = 1,
  ): void => {
    const fin = ctx.t + max_s;
    while (ctx.t < fin) {
      if (fini()) return;
      const d = plat(sub(butFn(), ctx.joueur.etat.p), ctx.joueur.haut);
      const l = length(d);
      if (l > 0.05) ctx.joueur.cap = scale(d, 1 / l);
      ctx.pasJoueur(lieu, {
        ...commandesJoueurNeutres(),
        deplacement: { x: 0, y: allure * Math.min(1, l) },
      });
    }
    if (!fini()) ctx.echouer(lieu, 'non atteint dans le délai imparti');
  };
  const descendreVersPointe = (id: 'fu1' | 'fu4', s: 1 | -1): void => {
    const but = f.ancres!.get(id)!;
    ctx.debarquer('fuseau', pol(47.1, 0.36, 0));
    ctx.attendre(id, ctx.t + 3);
    volerJetpack(
      ctx,
      id,
      pol(49, Math.PI / 6, 0),
      () => length(sub(ctx.joueur.etat.p, pol(49, Math.PI / 6, 0))) < 1,
      20,
    );
    volerJetpack(ctx, id, pol(33, Math.PI / 6, 0), () => length(ctx.joueur.etat.p) < 34, 20);
    volerJetpack(ctx, id, pol(8, 0.5, s * 6), () => ctx.joueur.etat.p.y * s > 5, 20, 5);
    allerSurface(
      id,
      () => v3(0, ctx.joueur.etat.p.y, 0),
      () => ctx.joueur.auSol && length(sub(ctx.joueur.etat.p, but)) < 12,
      40,
    );
    ctx.validerLieu(id);
  };
  descendreVersPointe('fu1', 1);
  // Retour en Nasse par l'extérieur vers l'autre pointe (puis descente depuis la baie).
  ctx.sauterEnNasse('fuseau', ctx.lieu('fu1').p, pol(47.1, 0.36, 0), 'fu1→baie');
  descendreVersPointe('fu4', -1);

  // Carte des fils (fu5) debout sur son anneau.
  const fu5 = f.ancres!.get('fu5')!;
  ctx.sauterEnNasse('fuseau', ctx.lieu('fu4').p, pol(20, 1.24, -4), 'fu4→fu5-approche');
  ctx.debarquer('fuseau', pol(20, 1.24, -4));
  volerJetpack(
    ctx,
    'fu5',
    v3(fu5.x, fu5.y + 2, fu5.z),
    () => ctx.joueur.etat.p.y < fu5.y + 2.5,
    30,
    6,
    false,
  );
  volerJetpack(ctx, 'fu5', v3(fu5.x, fu5.y + 0.3, fu5.z), () => ctx.joueur.auSol, 12, 2.5, false);
  ctx.attendre('fu5', ctx.t + 3);
  ctx.validerLieu('fu5');
}

// ---------------------------------------------------------------- Dévidoir (dv1, dv2, dv4)
function visiterDevidoir(ctx: ContexteRejeu): void {
  const f = ctx.monde.formes.get('devidoir')!;
  const D = BOURRE.devidoir;
  const aller = (
    lieu: string,
    vers: () => Vec3,
    fini: () => boolean,
    max_s: number,
    allure = 1,
  ): void => {
    const fin = ctx.t + max_s;
    while (ctx.t < fin) {
      if (fini()) return;
      const d = plat(sub(vers(), ctx.joueur.etat.p), ctx.joueur.haut);
      const l = length(d);
      if (l > 0.05) ctx.joueur.cap = scale(d, 1 / l);
      ctx.pasJoueur(lieu, {
        ...commandesJoueurNeutres(),
        deplacement: { x: 0, y: allure * Math.min(1, l) },
      });
    }
    if (!fini()) ctx.echouer(lieu, 'non atteint sur Dévidoir');
  };
  ctx.debarquer('devidoir', scale(f.ancres!.get('dv1')!, 1.004));
  ctx.attendre('dv1', ctx.t + 2);
  ctx.validerLieu('dv1');

  // La porte du Mécanisme est libre à 563 s (~09:23).
  ctx.attendre('dv2', Math.max(ctx.t, 566), true);
  ctx.debarquer('devidoir', pol(D.rayon_m + 0.1, PORTE.a, -7.2));
  const surLaPorte = pol(D.rayon_m, PORTE.a, PORTE.y);
  aller(
    'dv2',
    () => surLaPorte,
    () => Math.hypot(ctx.joueur.etat.p.x, ctx.joueur.etat.p.z) < 36,
    20,
    0.6,
  );
  const finSol = ctx.t + 20;
  while (!ctx.joueur.auSol && ctx.t < finSol) ctx.pasJoueur('dv2', commandesJoueurNeutres());
  const dv2 = f.ancres!.get('dv2')!;
  aller(
    'dv2',
    () => dv2,
    () => length(sub(ctx.joueur.etat.p, dv2)) < 3,
    20,
  );
  ctx.validerLieu('dv2', [560, 1320]);

  // Passage du mur puis tour du noyau vers la Salle des poulies (dv4).
  const seuil = (y: number): Vec3 => pol(D.noyau_m, (62 * Math.PI) / 180, y);
  aller(
    'dv4',
    () => seuil(1.5),
    () => length(sub(seuil(1.5), ctx.joueur.etat.p)) < 0.6,
    40,
  );
  aller(
    'dv4',
    () => seuil(7),
    () => ctx.joueur.etat.p.y > 6,
    20,
  );
  for (const a of [100, 140, 180, 214]) {
    aller(
      'dv4',
      () => pol(D.noyau_m, (a * Math.PI) / 180, 7),
      () =>
        Math.abs(
          Math.atan2(ctx.joueur.etat.p.z, ctx.joueur.etat.p.x) -
            (((a + 180) % 360) - 180) * (Math.PI / 180),
        ) < 0.06,
      20,
    );
  }
  ctx.validerLieu('dv4', [560, 1320]);
}

// ---------------------------------------------------------------- Rouet (ro1, ro2, ro3)
function visiterRouet(ctx: ContexteRejeu): void {
  const f = ctx.monde.formes.get('rouet')!;
  const O = BOURRE.rouet;
  const aller = (
    lieu: string,
    vers: () => Vec3,
    fini: () => boolean,
    max_s: number,
    allure = 1,
  ): void => {
    const fin = ctx.t + max_s;
    while (ctx.t < fin) {
      if (fini()) return;
      const d = plat(sub(vers(), ctx.joueur.etat.p), ctx.joueur.haut);
      const l = length(d);
      if (l > 0.05) ctx.joueur.cap = scale(d, 1 / l);
      ctx.pasJoueur(lieu, {
        ...commandesJoueurNeutres(),
        deplacement: { x: 0, y: allure * Math.min(1, l) },
      });
    }
    if (!fini()) ctx.echouer(lieu, 'non atteint sur Rouet');
  };
  const ro1 = ctx.lieu('ro1').p;
  // Si l'on arrive par le fil sur la jante, on court autour de la jante jusqu'à ro1.
  const dep = pol(O.jante_m + 0.05, -0.09, 0);
  if (length(sub(ctx.joueur.etat.p, ro1)) > 20) {
    ctx.sauterEnNasse('rouet', ctx.joueur.etat.p, dep, 'jante→ro1');
  }
  ctx.debarquer('rouet', dep);
  ctx.attendre('ro1', ctx.t + 0.5);
  ctx.validerLieu('ro1');

  // Trappe puis sept paliers en quinconce.
  aller(
    'ro2',
    () => pol(O.jante_m, 0, 0),
    () => ctx.joueur.etat.p.x < O.jante_m - 2,
    10,
    0.6,
  );
  PALIERS.forEach((x, i) => {
    const finP = ctx.t + 8;
    while (!ctx.joueur.auSol && ctx.t < finP) ctx.pasJoueur('ro2', commandesJoueurNeutres());
    const y = i % 2 ? -1 : 1;
    aller(
      'ro2',
      () => v3(ctx.joueur.etat.p.x, y * 1.75, 0),
      () => ctx.joueur.etat.p.x < x - 1.6,
      10,
      0.7,
    );
  });
  const finS = ctx.t + 8;
  while (!ctx.joueur.auSol && ctx.t < finS) ctx.pasJoueur('ro2', commandesJoueurNeutres());

  // Sas aligné toutes les 60 s (t % 60 ≈ 30).
  aller(
    'ro2',
    () => v3(23, 0, 0),
    () => length(ctx.joueur.etat.p) < 19,
    75,
  );
  const finM = ctx.t + 10;
  while (!ctx.joueur.auSol && ctx.t < finM) ctx.pasJoueur('ro2', commandesJoueurNeutres());
  const ro2 = f.ancres!.get('ro2')!;
  aller(
    'ro2',
    () => ro2,
    () => length(sub(ctx.joueur.etat.p, ro2)) < 3.6,
    30,
  );
  ctx.validerLieu('ro2');
  const ro3 = f.ancres!.get('ro3')!;
  aller(
    'ro3',
    () => ro3,
    () => length(sub(ctx.joueur.etat.p, ro3)) < 3.6,
    30,
  );
  ctx.validerLieu('ro3');
}

// ---------------------------------------------------------------- Carène (ca1, ca14)
function visiterCarene(ctx: ContexteRejeu): void {
  const f = ctx.monde.formes.get('carene')!;
  const TOUR = f.epave!.tour_s;
  const aller = (but: Vec3, fin: number, pres = 1.2): void => {
    let bloque = 0;
    while (ctx.t < fin) {
      const d = plat(sub(but, ctx.joueur.etat.p), ctx.joueur.haut);
      if (length(d) < pres) return;
      const c = commandesJoueurNeutres();
      ctx.joueur.cap = normalize(d);
      c.deplacement.y = 1;
      c.sauter = bloque > 0.4 && ctx.joueur.auSol;
      const avant = ctx.joueur.etat.p;
      ctx.pasJoueur('ca14', c);
      bloque =
        length(sub(ctx.joueur.etat.p, avant)) < 0.02 ? bloque + DT : Math.max(0, bloque - DT / 2);
    }
  };
  ctx.debarquer('carene', ctx.lieu('ca1').p, v3(0, 0, -1));
  ctx.attendre('ca1', ctx.t + 3);
  ctx.validerLieu('ca1');
  const fin = Math.min(1320, ctx.t + 2.5 * TOUR);
  aller(v3(0, 0, CARENE.poupe_m + 6), fin);
  PASSAGES.slice(0, 3).forEach((face, s) => {
    const z = CARENE.poupe_m + (s + 1) * CARENE.section_m;
    // Prochaine ouverture de la cloison `s` dans le roulis de 360 s.
    const base = face * 90;
    const k = Math.max(0, Math.ceil((ctx.t + 20 - base) / TOUR));
    const heureOuv = base + k * TOUR;
    const devant = (): Vec3 => {
      const b = scale(basCarene(ctx.t, TOUR), 4);
      return v3(b.x, b.y, z - 5);
    };
    while (ctx.t < heureOuv - 22) {
      const avant = ctx.t;
      aller(devant(), Math.min(fin, ctx.t + 1), 0.6);
      if (ctx.t === avant) ctx.pasJoueur('ca14', commandesJoueurNeutres());
    }
    ctx.attendre('ca14', heureOuv - 20);
    aller(surFace(face, 4, 0, z - 4), fin, 0.6);
    aller(surFace(face, 4, 0, z + 4), fin, 0.6);
    if (ctx.joueur.etat.p.z <= z + 2)
      ctx.echouer('ca14', `cloison ${s} non franchie à ${heure(ctx.t)}`);
  });
  aller(v3(-4, 0, 0), fin);
  for (let i = 0; i < 8; i++) aller(v3(-4, -6 - 12 * i, (i + 1) % 2 ? -2.4 : 2.4), fin);
  aller(ctx.lieu('ca14').p, fin);
  ctx.validerLieu('ca14');
}

// ---------------------------------------------------------------- Dérive (de1, de2, de5, de7)
function visiterDerive(ctx: ContexteRejeu): void {
  const f = ctx.monde.formes.get('derive')!;
  const o = f.derive!;
  // Attendre d'être bien posé au sol après l'arrivée par le fil, puis contourner l'éclat jusqu'à de1.
  ctx.attendre('de1', ctx.t + 2);
  const pDe1 = ctx.lieu('de1').p;
  let rep = ctx.joueur.etat.p;
  let contour = 0;
  let pasIdx = 0;
  const finDe1 = ctx.t + 45;
  while (ctx.t < finDe1) {
    const d = plat(sub(pDe1, ctx.joueur.etat.p), ctx.joueur.haut);
    if (length(d) < 2) break;
    const u0 = normalize(d);
    if (++pasIdx % 60 === 59) {
      if (length(sub(ctx.joueur.etat.p, rep)) < 0.8) contour = 3;
      else if (contour > 0) contour--;
      rep = ctx.joueur.etat.p;
    }
    const cote = normalize(cross(ctx.joueur.haut, u0));
    ctx.joueur.cap = contour > 0 ? normalize(add(scale(u0, 0.2), cote)) : u0;
    ctx.pasJoueur('de1', {
      ...commandesJoueurNeutres(),
      deplacement: { x: 0, y: 1 },
      courir: true,
    });
  }
  ctx.validerLieu('de1');
  for (const id of ['de2', 'de5', 'de7']) {
    const but = normalize(ctx.lieu(id).p);
    const fin = o.chemin.findIndex((c) => dot(c, but) > 1 - 1e-6);
    const ici = normalize(ctx.joueur.etat.p);
    let k = 0;
    o.chemin.forEach((c, i) => {
      if (dot(c, ici) > dot(o.chemin[k]!, ici)) k = i;
    });
    for (k = Math.min(k + 1, fin); k <= fin; k++) {
      const jalon =
        k === fin ? ctx.lieu(id).p : ctx.monde.formes.poser('derive', o.chemin[k]!, ctx.t);
      ctx.suivre(id, [jalon], { courir: false, max_s: 20, rayon: k === fin ? 2.0 : 1.0 });
    }
    ctx.validerLieu(id);
  }
}

// ---------------------------------------------------------------- Frimas (fr1, fr3, fr4, fr5, fr6)
function visiterFrimas(ctx: ContexteRejeu): void {
  const f = ctx.monde.formes.get('frimas')!;
  const b = f.banquise!;
  const o = b.ouvrages;
  const R = f.rayon;
  const poserFrimas = (p: Vec3): void => {
    const d = normalize(p);
    ctx.debarquer('frimas', scale(d, R + b.hauteur(d, ctx.t) + 0.05));
    ctx.joueur.auSol = true;
  };
  poserFrimas(ctx.lieu('fr1').p);
  ctx.validerLieu('fr1');

  const c3 = o.cale('fr3');
  ctx.sauterEnNasse('frimas', ctx.lieu('fr1').p, c3.pt(40, 0, 0), 'fr1→fr3');
  poserFrimas(c3.pt(40, 0, 0));
  ctx.suivre('fr3', [ctx.lieu('fr3').p], { max_s: 40, rayon: 1.5 });
  ctx.validerLieu('fr3', [0, 1080]);

  const c4 = o.cale('fr4');
  const pied = c4.pt(ASCENSEUR_X, 0, 0);
  ctx.sauterEnNasse('frimas', ctx.lieu('fr3').p, pied, 'fr3→fr4');
  const lon = b.aurores.longitude(normalize(pied));
  const p0 = ((lon * FRIMAS.tour_s) / (2 * Math.PI)) % 240;
  const k = Math.max(0, Math.ceil((ctx.t + 5 - p0) / 240));
  const passage = p0 + 240 * k;
  ctx.attendre('fr4', passage - 5, true);
  poserFrimas(pied);
  ctx.attendre('fr4', passage + 25);
  ctx.suivre('fr4', [ctx.lieu('fr4').p], { max_s: 60, rayon: 1.5 });
  ctx.validerLieu('fr4');
  ctx.suivre('fr5', [ctx.lieu('fr5').p], { max_s: 40, rayon: 1.5 });
  ctx.validerLieu('fr5');
  // Repasser par fr4 pour rester sur le plancher de la Station avant fr6.
  ctx.suivre('fr6', [ctx.lieu('fr4').p, ctx.lieu('fr6').p], { max_s: 60, rayon: 1.5 });
  ctx.validerLieu('fr6');
}

// ---------------------------------------------------------------- Grésil (gs3, gs4, gs5)
function visiterGresil(ctx: ContexteRejeu): void {
  const f = ctx.monde.formes.get('gresil')!;
  const poser = (id: string): void => {
    const p = ctx.lieu(id).p;
    const d = normalize(p);
    ctx.debarquer(
      'gresil',
      f.hauteur ? scale(d, f.rayon + f.hauteur(d, ctx.t) + 0.2) : add(p, scale(d, 0.2)),
    );
  };
  poser('gs3');
  ctx.validerLieu('gs3');
  ctx.sauterEnNasse('gresil', ctx.lieu('gs3').p, ctx.lieu('gs4').p, 'gs3→gs4');
  poser('gs4');
  ctx.validerLieu('gs4');
  ctx.sauterEnNasse('gresil', ctx.lieu('gs4').p, ctx.lieu('gs5').p, 'gs4→gs5');
  poser('gs5');
  ctx.validerLieu('gs5');
}

// ---------------------------------------------------------------- Balise (ba1..ba5)
function visiterBalise(ctx: ContexteRejeu): void {
  const batis = ctx.monde.formes.get('balise')!.batis!;
  const emission = batis.bati('balise-emission')!;
  const veille = batis.bati('balise-veille')!;
  const portes = new Portes(ctx.monde);

  const volApesanteur = (
    id: string,
    but: Vec3,
    max_s = 90,
    tol = 2.5,
    vMax = 3.0,
    arret = false,
  ): void => {
    const fin = ctx.t + max_s;
    const j = ctx.joueur;
    const zoneFrein = tol < 1 ? 0.9 : 3.5;
    while (
      ctx.t < fin &&
      (length(sub(j.etat.p, but)) > tol || (arret && length(j.etat.v) > 0.15))
    ) {
      const d = sub(but, j.etat.p);
      const dist = length(d);
      const u = dist > 1e-4 ? scale(d, 1 / dist) : v3(0, 0, 1);
      const vAlong = dot(j.etat.v, u);
      const vLat = sub(j.etat.v, scale(u, vAlong));
      // Glisse économe en apesanteur : petite impulsion de croisière, puis freinage si demandé.
      const vVoulue =
        !arret && dist > tol
          ? vMax
          : dist <= tol
            ? 0
            : dist > zoneFrein
              ? vMax
              : Math.max(0.4, (dist / zoneFrein) * vMax);
      const dv = sub(scale(u, vVoulue), j.etat.v);
      const need =
        dist <= tol
          ? length(dv) > 0.12
          : vAlong < vVoulue * 0.7 ||
            length(vLat) > (tol < 1 ? 0.3 : 0.4) ||
            (arret && dist <= zoneFrein && length(dv) > 0.35);
      const c = commandesJoueurNeutres();
      if (need && length(dv) > 0.12 && j.jetpack > 0.05) {
        const f = scale(dv, Math.min(1, length(dv) / 2) / length(dv));
        c.jetpack = v3(dot(f, j.droite()), dot(f, j.haut), dot(f, j.cap));
      }
      ctx.pasJoueur(id, c);
      portes.garder(j, ctx.t);
    }
    if (length(sub(j.etat.p, but)) > Math.max(tol + 1.5, 4)) {
      ctx.echouer(
        id,
        `non atteint en apesanteur (reste ${length(sub(j.etat.p, but)).toFixed(1)} m)`,
      );
    }
  };

  const ouvrirIris = (id: string, b: Bati, nomPorte: string): void => {
    const j = ctx.joueur;
    const porte = b.porte(nomPorte);
    const cible = b.versCorps(add(porte.c.c, v3(0, Math.min(0.9, porte.c.h / 2))));
    const d = sub(cible, j.oeil());
    const pPlat = plat(d, j.haut);
    if (length(pPlat) > 1e-4) j.cap = normalize(pPlat);
    j.site = Math.atan2(dot(d, j.haut), length(pPlat));
    if (!porte.veutOuvrir(ctx.t) && !portes.agir(j, ctx.t)) {
      ctx.echouer(id, `porte « ${nomPorte} » hors de portée pour F`);
    }
    j.site = 0;
    const fin = ctx.t + porte.duree + 0.5;
    while (ctx.t < fin && porte.ouverture(ctx.t) < 0.99) {
      ctx.pasJoueur(id, commandesJoueurNeutres());
      portes.garder(j, ctx.t);
    }
  };

  const noeudDe = (b: Bati, id: string): Vec3 => {
    const n = b.c.noeuds.find((x) => x.id === id)!;
    return b.versCorps(add(v3(...n.p), v3(0, 0.4)));
  };

  const ba1 = ctx.lieu('ba1').p;
  ctx.debarquer('balise', add(ba1, scale(normalize(ba1), 1.5)), v3(0, 1, 0));
  ctx.validerLieu('ba1');
  ctx.joueur.etat.p = v3(0, 0, -90);
  ctx.joueur.haut = v3(0, 1, 0);
  ctx.joueur.cap = v3(0, 0, 1);
  // Traverse la tour creuse dans l'axe jusqu'à l'entrée de la Salle d'émission (ba2),
  // ouvre les deux portes iris, lit le support et ressort vers le vide.
  volApesanteur('ba2', v3(0, 0, -44), 60, 2.5, 3.0);
  volApesanteur('ba2', emission.versCorps(v3(-6.4, 0.45, 0)), 40, 0.2, 2.5, true);
  ouvrirIris('ba2', emission, 'entree');
  for (const id of ['centre', 'cote-ba2', 'devant-ba2']) {
    volApesanteur('ba2', noeudDe(emission, id), 25, 0.45, 1.8);
  }
  ctx.validerLieu('ba2');
  for (const id of ['couloir-g', 'fond']) {
    volApesanteur('ba2', noeudDe(emission, id), 25, 0.45, 1.8);
  }
  volApesanteur('ba2', emission.versCorps(v3(4.9, 0.45, 0)), 25, 0.2, 1.8, true);
  ouvrirIris('ba2', emission, 'sortie-vide');
  volApesanteur('ba2', noeudDe(emission, 'dehors-vide'), 25, 0.5, 2.2);
  // Poursuit dans la tour jusqu'à ba3 puis ba4.
  volApesanteur('ba3', v3(0, 0, -61), 40, 2.5, 3.0);
  volApesanteur('ba3', v3(0, 0, ctx.lieu('ba3').p.z), 80, 2.5, 3.0);
  volApesanteur('ba3', ctx.lieu('ba3').p, 40, 2.5, 2.8);
  ctx.validerLieu('ba3');
  volApesanteur('ba4', v3(0, 0, ctx.lieu('ba3').p.z), 40, 2.5, 3.0);
  volApesanteur('ba4', v3(0, 0, -100), 90, 4, 3.0);
  volApesanteur('ba4', ctx.lieu('ba4').p, 40, 3, 3.0);
  ctx.validerLieu('ba4');
  // Rejoint l'anneau extérieur et la Chambre de veille (ba5), ouvre l'iris, lit ba5 et ressort.
  volApesanteur('ba5', v3(0, 50, -95), 60, 5, 3.0);
  volApesanteur('ba5', v3(20, 97, -30), 60, 4, 3.0);
  volApesanteur('ba5', veille.versCorps(v3(0, 0.45, 4.6)), 40, 0.2, 2.5, true);
  ouvrirIris('ba5', veille, 'entree');
  for (const id of ['centre', 'devant-ba5']) {
    volApesanteur('ba5', noeudDe(veille, id), 25, 0.45, 1.8);
  }
  ctx.validerLieu('ba5');
  for (const id of ['centre', 'dehors']) {
    volApesanteur('ba5', noeudDe(veille, id), 25, 0.5, 2.0);
  }
  // Vérifie également l'alignement réel de la Balise à 20:30 (1230 s).
  ctx.attendre('ba5', Math.max(ctx.t, 1230), true);
  if (ctx.monde.formes.get('balise')!.emetteur!.emission(1234) < 0.99) {
    ctx.echouer('ba5', 'la Balise n’émet pas après 20:30');
  }
}

// ---------------------------------------------------------------- Graine (gr1, gr2[, gr4])
function visiterGraine(ctx: ContexteRejeu, avecFilAuDela: boolean): void {
  const o = ctx.monde.formes.get('graine')!.graine!;
  o.reinitialiser();
  const seuil = new SeuilGraine(o);
  const PAROI = GRAINE.paroi_m;
  const image = (g: Partial<GesteCornet>, but: Vec3 | null = null): void => {
    const r = seuil.pas(
      DT,
      ctx.t,
      { ...RIEN, ...g },
      seuil.entend('graine', ctx.joueur.etat.p, ctx.t),
    );
    if (r.ouvre) o.leverVoile(ctx.t);
    for (let k = 0; k < 2; k++) {
      const c: CommandesJoueur = commandesJoueurNeutres();
      if (but && !seuil.cornet.auxLevres) {
        const d = plat(sub(but, ctx.joueur.etat.p), ctx.joueur.haut);
        if (length(d) > 0.05) ctx.joueur.cap = normalize(d);
        c.deplacement.y = 1;
      }
      ctx.pasJoueur('gr1', c, DT / 2);
    }
  };
  const pendant = (s: number, g: Partial<GesteCornet>): void => {
    for (let i = 0; i < s / DT; i++) image(g);
  };
  const note = (degre: number, s: number): void => {
    const but = GAMME.findIndex((x) => x.degre === degre);
    if (!seuil.cornet.auxLevres) image({ souffle: true });
    for (let i = 0; i < 12 && Math.abs(seuil.cornet.h - but) > 0.05; i++) {
      pendant(0.05, { pousse: Math.sign(but - seuil.cornet.h) });
      pendant(0.15, {});
    }
    pendant(s, { souffle: true });
    pendant(0.15, {});
  };

  // Pose juste au-dessus de l'iris ouvert (périastre 1140..1290 s).
  ctx.debarquer('graine', place(PAROI + 1.5, 9 / PAROI, 0));
  const devantVoile = place(PAROI, 5.5 / PAROI, Math.PI);
  const finApproche = ctx.t + 16;
  while (ctx.t < finApproche) {
    const d = plat(sub(devantVoile, ctx.joueur.etat.p), ctx.joueur.haut);
    if (length(d) < 0.7) break;
    image({}, devantVoile);
  }
  pendant(1.5, {});
  // Joue les trois accords réels au cornet devant le voile.
  note(1, 2.3);
  for (const d of [1, 2, 5, 6, 5, 1]) note(d, 0.45);
  pendant(2.7, {});
  for (const s of [0.9, 0.35, 0.9, 0.35]) note(3, s);
  if (!o.voileLeve)
    ctx.echouer('gr1', 'le voile du Seuil ne s’est pas levé après les trois accords');
  pendant(GRAINE.voile.leve_s, {});
  ctx.suivre('gr1', [ctx.lieu('gr1').p], { courir: false, max_s: 20, rayon: 1.5 });
  ctx.validerLieu('gr1', [1140, 1290]);

  // Passerelle 0 → balcon → Métier (gr2).
  const ch0 = o.chemins[0]!;
  const recul = normalize(sub(ch0[0]!, ch0[1]!));
  const abord = scale(normalize(add(ch0[0]!, scale(recul, 2))), PAROI);
  ctx.suivre('gr2', [abord, ...ch0.slice(1), ctx.lieu('gr2').p], {
    courir: true,
    max_s: 60,
    rayon: 1.5,
  });
  ctx.validerLieu('gr2', [1140, 1290]);

  if (avecFilAuDela) {
    const ch2 = o.chemins[2]!;
    const bFin = ch2.at(-1)!;
    const ang = (p: Vec3): number => Math.atan2(p.z, p.x);
    for (let k = 1; k <= 8; k++) {
      const a0 = ang(ctx.joueur.etat.p);
      let da = ang(bFin) - a0;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      const a = a0 + da * (k / 8);
      ctx.suivre(
        'gr4',
        [v3(GRAINE.metier.balcon_m * Math.cos(a), 0, GRAINE.metier.balcon_m * Math.sin(a))],
        {
          courir: true,
          max_s: 12,
          rayon: 1.2,
        },
      );
    }
    ctx.suivre('gr4', [...ch2].reverse().slice(1), { courir: true, max_s: 60, rayon: 1.2 });
    ctx.suivre('gr4', [ctx.lieu('gr4').p], { courir: true, max_s: 45, rayon: 1.5 });
    ctx.validerLieu('gr4', [1140, 1290]);
  }
}
