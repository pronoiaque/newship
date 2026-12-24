import { PILOTAGE } from '../config/valeurs';
import type { EtatPilote } from '../pilotage/etats';
import { type Quat, qConj, qRegard, qRot } from '../physics/quat';
import { type Vec3, add, length, sub, v3 } from '../physics/vec3';
import { Modele, anneau, courbe } from './maillage';
import { type Matiere, NASSE, pupitre } from './nasse';

/**
 * Le Quêteur : l'instrument du pilote d'appoint, sur un pied à gauche de l'axe, en pendant de la
 * carte de bord. Une aiguille sur cardans montre la cible, une griffe l'accroche, un arceau à deux
 * perles compare la vitesse permise et la sienne, un tambour à crans dit ce que fait le pilote.
 *
 * Tout est décrit dans le repère de l'instrument : x à droite, y en haut, −z vers l'œil.
 */
export const QUETEUR = {
  /** Centre de la bague, repère du vaisseau. */
  centre: v3(-0.4, 0.165, 1.87),
  bague: 0.062,
  arceau: 0.086,
  perle: 0.0095,
  tambour: { centre: v3(0, -0.142, 0), rayon: 0.06, longueur: 0.23 },
} as const;

const DEVANT = sub(QUETEUR.centre, NASSE.oeil);
/** Orientation de l'instrument : face à l'œil. */
export const POSE_QUETEUR: Quat = qRegard(DEVANT, v3(0, 1, 0));
/** Hauteur (rad) à laquelle l'œil voit la face du tambour. */
const REGARD = Math.atan2(-QUETEUR.tambour.centre.y, length(DEVANT));
/** Point du vaisseau → repère de l'instrument. */
const dansInstrument = (p: Vec3): Vec3 => qRot(qConj(POSE_QUETEUR), sub(p, QUETEUR.centre));

/** Faces du tambour, dans l'ordre d'un voyage. */
export const FACES: readonly (readonly [EtatPilote, string])[] = [
  ['MANUAL', 'À TOI'],
  ['CLEAR_TERRAIN', 'MONTE'],
  ['ALIGN', 'VISE'],
  ['MATCH_VELOCITY', 'CALE'],
  ['APPROACH', 'REJOINT'],
  ['COAST', 'FILE'],
  ['BRAKE', 'FREINE'],
  ['SETTLE', 'TIENT'],
  ['AVOID_LINE_OF_SIGHT', 'CONTOURNE'],
];

/** Rotation du tambour (autour de x) qui présente au pilote la face d'un état. */
export function angleTambour(etat: EtatPilote): number {
  const i = Math.max(
    0,
    FACES.findIndex(([e]) => e === etat),
  );
  return REGARD - 2 * Math.PI * (1 - (i + 0.5) / FACES.length);
}

/** Chemin le plus court d'un angle à l'autre. */
export const ecartAngle = (de: number, a: number): number => {
  const e = (a - de) % (2 * Math.PI);
  return e > Math.PI ? e - 2 * Math.PI : e < -Math.PI ? e + 2 * Math.PI : e;
};

/** Place d'une perle sur l'arceau : à gauche à l'arrêt, à droite à pleine vitesse. */
export function surArceau(vitesse: number): Vec3 {
  const f = Math.sqrt(Math.min(1, Math.max(0, vitesse / PILOTAGE.vitesseMax_ms)));
  const a = Math.PI * (1 - f);
  return v3(QUETEUR.arceau * Math.cos(a), QUETEUR.arceau * Math.sin(a));
}

/** Parties fixes : pied, joues et capot du tambour, bague, arceau et ses crans. */
export function construireQueteur(): Modele<Matiere> {
  const m = new Modele<Matiere>();
  const { bague, arceau, tambour: t } = QUETEUR;
  const demi = t.longueur / 2;
  const autour = (r: number, a: number, x: number): Vec3 =>
    add(t.centre, v3(x, r * Math.sin(a), -r * Math.cos(a)));
  for (const s of [-1, 1])
    m.tour(
      'laiton',
      add(t.centre, v3(s * (demi + 0.002))),
      v3(s),
      [
        [t.rayon * 1.12, -0.005],
        [t.rayon * 1.18, 0.002],
        [t.rayon * 1.1, 0.01],
        [0.016, 0.014],
        [0.001, 0.022],
      ],
      28,
    );
  // Capot : il cache les faces voisines, une seule se lit dans la fenêtre.
  const face = Math.PI / FACES.length;
  for (const s of [-1, 1]) {
    const bord = REGARD + s * face * 0.96;
    m.nappe(
      'cuivre',
      8,
      2,
      (u, v) => autour(t.rayon + 0.005, bord + s * u * 1.5, (v - 0.5) * t.longueur),
      { envers: s < 0 },
    );
    m.tube(
      'laiton',
      [autour(t.rayon + 0.005, bord, -demi), autour(t.rayon + 0.005, bord, demi)],
      0.0032,
      6,
    );
  }
  // Pied : une tige qui descend au pupitre, derrière les cadrans.
  const pied = dansInstrument(pupitre(0.95, 0.31));
  m.tube(
    'laiton',
    courbe([add(t.centre, v3(0, 0, t.rayon)), add(t.centre, v3(0, -0.09, 0.07)), pied], 6),
    0.009,
    8,
  );
  m.tube('laiton', [add(t.centre, v3(0, t.rayon, 0.012)), v3(0, -bague)], 0.007, 8);
  m.tube('laiton', anneau(v3(), v3(bague), v3(0, bague), 44), 0.0042, 8, true);
  m.tube(
    'fer',
    Array.from({ length: 33 }, (_, i) =>
      v3(arceau * Math.cos((i / 32) * Math.PI), arceau * Math.sin((i / 32) * Math.PI)),
    ),
    0.002,
    6,
  );
  for (const s of [-1, 1]) m.tube('laiton', [v3(s * bague), v3(s * (arceau + 0.004))], 0.0032, 6);
  return m;
}

/** Aiguille (pointe vers +z), son contrepoids empenné, et le cardan qui tourne avec elle. */
export function construireAiguille(): Modele<Matiere> {
  const m = new Modele<Matiere>();
  m.tour(
    'laiton',
    v3(),
    v3(0, 0, 1),
    [
      [0.00088, -0.042],
      [0.00455, -0.035],
      [0.00595, 0],
      [0.0021, 0.0385],
    ],
    10,
  );
  // L'empennage rouge : de face, on voit d'un coup d'œil si l'aiguille montre l'avant ou l'arrière.
  for (const k of [0, 1])
    m.bloc(
      'tissu_rouge',
      v3(0, 0, -0.03675),
      k ? v3(0.0085, 0.0014, 0.0085) : v3(0.0014, 0.0085, 0.0085),
      undefined,
      0.3,
      4,
    );
  m.tube('cuivre', anneau(v3(), v3(0.05075), v3(0, 0, 0.05075), 32), 0.00245, 6, true);
  return m;
}

/** Un doigt de la griffe : pivot à l'origine, dressé vers −z (l'œil) quand il est ouvert. */
export function construireDoigt(): Modele<Matiere> {
  const m = new Modele<Matiere>();
  m.tube(
    'cuivre',
    [v3(), v3(0, 0.00525, -0.01575), v3(0, 0.00175, -0.0315), v3(0, -0.00875, -0.04375)],
    (k) => 0.00595 * (1 - 0.65 * k),
    7,
  );
  m.bloc('laiton', v3(), v3(0.00962, 0.00613, 0.00613), undefined, 0.6, 5);
  return m;
}
