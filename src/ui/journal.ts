import type { Universe } from '../content/schema';
import { Peigne, estNoeudInverse, peutLireARebours } from '../jeu/peigne';
import type { Savoir } from '../jeu/savoir';
import type { TexteRecit, VoixRecit } from '../recits/recits';
import {
  type Ctx,
  TEINTES,
  ajuster,
  couper,
  ecrire,
  largeurTouche,
  mmss,
  police,
  toucheBrodee,
} from './dessin';
import type { Geste, Legendes } from './touches';

export const CARNET_PX = { l: 1024, h: 768 } as const;
const PAGE = { l: 430, g: 42, d: 552, haut: 78, bas: 716 } as const;

export interface Note {
  texte: string;
  classe: string;
  /** Heure de la boucle, vide pour un souvenir d'une autre partie. */
  heure: string;
}

interface Choix {
  titre: string;
  texte: string;
  options: readonly { id: string; nom: string }[];
  suite: (id: string) => void;
}

/** Le récit d'un lieu, prêt à lire. `fragment` vide : il manque un savoir, on n'a que l'indice. */
export interface Lecture extends TexteRecit {
  lieu: string;
  corps: string;
  nom: string;
  titre: string;
  voix: VoixRecit;
  indice: string;
}

/** Sous le nom de l'objet : de quelle main vient le texte. */
const MAINS: Record<VoixRecit, string> = {
  vannier: 'de la main d’un Vannier',
  tisserand: 'noué par les Tisserands, lu au Peigne',
  vime: 'de la main de Vime',
  carnet: 'ce que j’en comprends',
};

/** La ponctuation haute ne passe pas seule à la ligne. */
const insecables = (t: string): string =>
  t.replace(/ ([?!:;»–—])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

const GESTES: readonly [string, Geste][] = [
  ['Marcher', 'deplacer'],
  ['Regarder', 'regarder'],
  ['Sauter, jet', 'sauter'],
  ['Courir', 'courir'],
  ['Parler, s’asseoir', 'interagir'],
  ['Bracelet', 'bracelet'],
  ['Carte', 'carte'],
  ['Carnet', 'journal'],
  ['Cornet d’écoute', 'cornet'],
  ['Lampe', 'lampe'],
  ['Noter un repère', 'enregistreur'],
  ['Peigne', 'peigne'],
  ['En vol : poussée', 'poussee'],
  ['En vol : haut, bas', 'verticale'],
  ['En vol : cap', 'piloter'],
  ['En vol : roulis', 'roulis'],
  ['En vol : plein gaz', 'boost'],
  ['En vol : stabiliser', 'frein'],
  ['En vol : pose aidée', 'assistance'],
  ['Quêteur : accrocher', 'verrou'],
  ['Quêteur : rejoindre', 'rejoindre'],
  ['Quêteur : caler', 'caler'],
  ['Joystick : mode suivant', 'modeManche'],
  ['Pause, réglages', 'menu'],
];

/**
 * Le carnet du joueur (touche J), un objet tenu en main : dernières notes et gestes, toile des
 * lieux (un nœud par lieu visité ou pressenti, un fil quand l'un éclaire l'autre), puis une double
 * page par arc. Les lieux inconnus restent « ? » : le carnet dit où chercher, pas quoi.
 */
export class Journal {
  visible = false;
  /** Du neuf que le joueur n'a pas encore lu. */
  neuf = false;
  /** Change à chaque note : relance l'encre. */
  numero = 0;
  readonly notes: Note[] = [];
  private page = 0;
  private rang = 0;
  private choix: Choix | null = null;
  private lecture: Lecture | null = null;
  private apresLecture: (() => void) | null = null;
  /** Le carnet était déjà ouvert : refermer la lecture y ramène. */
  private lectureInterne = false;
  readonly peigne = new Peigne();

  constructor(
    private readonly u: Universe,
    private readonly savoir: Savoir,
    private readonly legendes: Pick<Legendes, 'touches' | 'signature'>,
    private readonly lire: (textes: string[]) => void,
    /** Récit d'un lieu déjà visité, relu depuis sa ligne du carnet. */
    private readonly recit: (lieu: string) => Lecture | null = () => null,
  ) {
    // Ce que les boucles passées ont laissé.
    for (const e of savoir
      .journal()
      .filter((x) => !x.id.startsWith('K-'))
      .slice(-8))
      this.notes.push({ texte: savoir.texte(e.id), classe: 'savoir', heure: '' });
  }

  basculer(): boolean {
    if (this.choix) {
      // Fermer le carnet, c'est ne pas choisir.
      const o = this.choix.options[this.choix.options.length - 1]!;
      this.repondre(o.id);
      return this.visible;
    }
    if (this.lecture && this.visible) {
      this.lectureInterne = false;
      this.refermer();
      return this.visible;
    }
    this.visible = !this.visible;
    // Une lecture mise de côté (en vol) attend à l'ouverture.
    if (this.visible && this.lecture) {
      this.neuf = false;
      return true;
    }
    if (this.visible) {
      if (this.neuf) this.page = 0;
      this.neuf = false;
    }
    return this.visible;
  }

  /** Une note de plus : la page s'écrit. */
  noter(texte: string, classe: string, heure: string): void {
    if (this.notes[this.notes.length - 1]?.texte === texte) return;
    this.notes.push({ texte, classe, heure });
    if (this.notes.length > 60) this.notes.shift();
    this.numero++;
    if (!this.visible) this.neuf = true;
  }

  get enChoix(): boolean {
    return this.choix !== null;
  }

  /** Une page qui attend une réponse ; la dernière option vaut « refermer ». */
  proposer(
    titre: string,
    texte: string,
    options: readonly { id: string; nom: string }[],
    suite: (id: string) => void,
  ): void {
    this.choix = { titre, texte, options, suite };
    this.rang = 0;
    this.visible = true;
  }

  private repondre(id: string): void {
    const c = this.choix;
    this.choix = null;
    this.rang = 0;
    this.visible = false;
    c?.suite(id);
  }

  /** Valide l'option choisie ; referme une lecture, ou ouvre celle du lieu choisi (« interagir »). */
  valider(): void {
    const o = this.choix?.options[this.rang];
    if (o) return this.repondre(o.id);
    if (this.choix) return;
    if (this.lecture) return this.refermer();
    const l = this.lieuxDeLaPage()[this.rang];
    const r = l && this.savoir.aVisite(l.id) ? this.recit(l.id) : null;
    if (r) {
      this.ouvrir(r);
      this.lectureInterne = true;
    }
  }

  /**
   * Ouvre la double page d'un lieu : à gauche ce qu'on voit, à droite ce que porte l'objet.
   * `montrer` faux : la page attend que le joueur ouvre son carnet. `suite` : une fois refermée.
   */
  ouvrir(l: Lecture, montrer = true, suite: (() => void) | null = null): void {
    this.lecture = l;
    this.apresLecture = suite;
    this.lectureInterne = false;
    this.peigne.reinitialiser();
    if (montrer) this.visible = true;
    else this.neuf = true;
  }

  get enLecture(): boolean {
    return this.lecture !== null && this.visible;
  }

  private refermer(): void {
    const suite = this.apresLecture;
    this.lecture = null;
    this.apresLecture = null;
    this.visible = this.lectureInterne;
    this.lectureInterne = false;
    suite?.();
  }

  /** Passe le Peigne dans l'autre sens (J-3) ; sans effet tant que le savoir manque. */
  retourner(): boolean {
    if (!this.enLecture || !this.reversible(this.lecture!)) return false;
    return this.peigne.basculer(this.saitRebours());
  }

  private readonly saitRebours = (): boolean => peutLireARebours((id) => this.savoir.connait(id));

  /** Seuls les nœuds tisserands de Reflux sont tissés à l'envers. */
  private noueALEnvers(l: Lecture): boolean {
    return l.voix === 'tisserand' && l.fragment !== '' && estNoeudInverse(l.corps);
  }

  private reversible(l: Lecture): boolean {
    return this.noueALEnvers(l) && this.saitRebours();
  }

  /** Tourne les pages (dx) ou change de ligne (dy). */
  naviguer(dx: number, dy: number): void {
    if (this.choix) {
      const n = this.choix.options.length;
      this.rang = (this.rang + dy + n) % n;
      return;
    }
    if (this.lecture) return;
    if (dx) {
      const n = this.pages().length;
      this.page = Math.max(0, Math.min(n - 1, this.page + dx));
      this.rang = 0;
    }
    const l = this.lieuxDeLaPage();
    if (dy && l.length) this.rang = (this.rang + dy + l.length) % l.length;
    const s = l[this.rang];
    if (s && (dx || dy)) this.lire([this.nomDe(s), ...this.textesDe(s)]);
  }

  /** Même clé, même image. */
  cle(echelle: number): string {
    return [
      this.page,
      this.rang,
      this.numero,
      this.choix ? this.choix.titre + this.choix.texte : '',
      this.lecture ? this.lecture.lieu + this.peigne.sens + this.lecture.fragment : '',
      this.savoir.connus().length,
      this.savoir.boucles,
      echelle,
      this.legendes.signature,
    ].join('|');
  }

  private connu(l: Universe['lieux'][number]): boolean {
    return this.savoir.aVisite(l.id) || l.requis.some((r) => this.savoir.connait(r));
  }

  private pages(): string[] {
    const arcs = this.u.arcs.filter((a) =>
      this.u.lieux.some((l) => l.arc === a.id && this.connu(l)),
    );
    return ['notes', 'toile', ...arcs.map((a) => a.id)];
  }

  private lieuxDeLaPage(): Universe['lieux'] {
    const id = this.pages()[this.page];
    return this.u.lieux.filter((l) => l.arc === id && this.connu(l));
  }

  private nomDe(l: Universe['lieux'][number]): string {
    return this.savoir.aVisite(l.id) ? l.nom : 'Lieu pressenti';
  }

  private textesDe(l: Universe['lieux'][number]): string[] {
    return l.revele.filter((x) => this.savoir.connait(x)).map((x) => this.savoir.texte(x));
  }

  /**
   * Dessine la double page. `encre` ∈ [0, 1] : part écrite de la dernière note. `apercu` : le
   * carnet dépasse seulement de la sacoche, la dernière note est écrite en grand.
   */
  dessiner(ctx: Ctx, echelle: number, encre = 1, apercu = false): void {
    const { l: W, h: H } = CARNET_PX;
    ctx.fillStyle = TEINTES.papier;
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'alphabetic';
    // Réglure et pliure.
    ctx.strokeStyle = 'rgba(120,96,60,0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let y = 106; y < H - 40; y += 34) {
      ctx.moveTo(24, y);
      ctx.lineTo(W - 24, y);
    }
    ctx.stroke();
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = `rgba(70,46,22,${0.05 + k * 0.035})`;
      ctx.fillRect(W / 2 - 26 + k * 5, 0, 52 - k * 10, H);
    }
    if (this.choix) return this.dessinerChoix(ctx, this.choix, echelle);
    if (apercu) return this.dessinerApercu(ctx, echelle, encre);
    if (this.lecture) return this.dessinerLecture(ctx, this.lecture, echelle);
    const p = this.pages();
    const id = p[this.page] ?? 'notes';
    if (id === 'notes') {
      this.dessinerNotes(ctx, echelle, encre);
      this.dessinerGestes(ctx, echelle);
    } else if (id === 'toile') this.dessinerToile(ctx, echelle);
    else this.dessinerArc(ctx, id, echelle);
    // Pied de page : folio et touches pour tourner.
    ctx.fillStyle = TEINTES.encrePale;
    ctx.font = police(22, 'italic');
    ctx.textAlign = 'center';
    ctx.fillText(`${this.page + 1} / ${p.length}`, 256, 748);
    this.legende(ctx, 'tourner', 'pages', 1000, 742);
    const lieux = this.lieuxDeLaPage();
    if (lieux.length > 1) this.legende(ctx, 'choisir', 'lignes', 760, 742);
    const l = lieux[this.rang];
    if (l && this.savoir.aVisite(l.id) && this.recit(l.id))
      this.legende(ctx, 'relire', 'interagir', 470, 742);
  }

  private dessinerLecture(ctx: Ctx, l: Lecture, echelle: number): void {
    const px = 30 * echelle;
    const haut = PAGE.bas - PAGE.haut;
    this.titre(ctx, l.nom, PAGE.g, 34);
    ctx.fillStyle = TEINTES.encre;
    let f = ajuster(ctx, insecables(l.description), px, PAGE.l, haut);
    ecrire(ctx, f.lignes, PAGE.g, PAGE.haut + 20 + f.px, f.px);

    if (!l.fragment) {
      ctx.fillStyle = TEINTES.encrePale;
      f = ajuster(ctx, insecables(`« ${l.indice} »`), px, PAGE.l, haut * 0.6, 'italic');
      const y = ecrire(ctx, f.lignes, PAGE.d, PAGE.haut + 20 + f.px, f.px);
      ctx.fillStyle = TEINTES.ambre;
      f = ajuster(ctx, 'Il manque quelque chose pour comprendre.', px, PAGE.l, haut * 0.3);
      ecrire(ctx, f.lignes, PAGE.d, y + 16 + f.px, f.px);
    } else {
      const inverse = this.noueALEnvers(l);
      const lu = inverse
        ? this.peigne.lire(l.fragment, l.corps, this.saitRebours())
        : { texte: l.fragment, lisible: true };
      this.titre(ctx, l.titre, PAGE.d, 34);
      ctx.fillStyle = lu.lisible ? TEINTES.encrePale : TEINTES.ambre;
      const main = !inverse
        ? MAINS[l.voix]
        : lu.lisible
          ? 'noué à l’envers, lu à rebours'
          : 'le Peigne accroche : rien ne se suit';
      f = ajuster(ctx, main, 22 * echelle, PAGE.l, 34, 'italic');
      ctx.fillText(f.lignes[0] ?? '', PAGE.d, PAGE.haut + 18);
      ctx.fillStyle = l.voix === 'tisserand' ? TEINTES.bleu : TEINTES.encre;
      const style = l.voix === 'vime' ? 'italic' : '';
      // Illisible, le texte garde ses espaces ordinaires : on voit un fil, pas une phrase.
      const texte = lu.lisible ? insecables(lu.texte) : lu.texte;
      f = ajuster(ctx, texte, px, PAGE.l, haut - 50, style);
      ecrire(ctx, f.lignes, PAGE.d, PAGE.haut + 48 + f.px, f.px);
    }
    if (this.reversible(l)) this.legende(ctx, 'retourner le Peigne', 'peigne', 760, 742);
    this.legende(ctx, 'refermer', 'interagir', 1000, 742);
  }

  /** « touches + mot », aligné à droite. */
  private legende(ctx: Ctx, mot: string, g: Geste, droite: number, y: number): void {
    ctx.textAlign = 'right';
    ctx.fillStyle = TEINTES.encrePale;
    ctx.font = police(22, 'italic');
    ctx.fillText(mot, droite, y + 7);
    let x = droite - ctx.measureText(mot).width - 10;
    for (const t of [...this.legendes.touches(g)].reverse()) {
      x -= largeurTouche(ctx, t, 28);
      toucheBrodee(ctx, t, x, y, 28);
      x -= 5;
    }
  }

  private titre(ctx: Ctx, t: string, x: number, px = 36): void {
    ctx.textAlign = 'left';
    ctx.fillStyle = TEINTES.rouge;
    const a = ajuster(ctx, t, px, PAGE.l, 52, 'bold');
    ctx.fillText(a.lignes[0] ?? '', x, 62);
  }

  private dessinerNotes(ctx: Ctx, echelle: number, encre: number): void {
    this.titre(ctx, `Notes · boucle ${this.savoir.boucles + 1}`, PAGE.g);
    ctx.textAlign = 'left';
    const px = 25 * echelle;
    let y: number = PAGE.haut + px;
    if (!this.notes.length) {
      ctx.font = police(px, 'italic');
      ctx.fillStyle = TEINTES.encrePale;
      ecrire(
        ctx,
        couper(ctx, 'Pages blanches. Ce qui s’écrit ici survivra à la boucle.', PAGE.l),
        PAGE.g,
        y,
        px,
      );
      return;
    }
    // La plus récente en haut.
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const n = this.notes[i]!;
      ctx.font = police(px, n.classe === 'lieu' ? 'bold' : '');
      const l = couper(ctx, `${n.heure ? `${n.heure} — ` : ''}${n.texte}`, PAGE.l);
      if (y + (l.length - 1) * px * 1.25 > PAGE.bas) break;
      ctx.fillStyle = n.classe === 'savoir' ? TEINTES.bleu : TEINTES.encre;
      if (i === this.notes.length - 1 && encre < 1) encrer(ctx, l, PAGE.g, y, px, encre);
      else ecrire(ctx, l, PAGE.g, y, px);
      y += l.length * px * 1.25 + px * 0.5;
    }
  }

  private dessinerApercu(ctx: Ctx, echelle: number, encre: number): void {
    const n = this.notes[this.notes.length - 1];
    if (!n) return;
    ctx.textAlign = 'left';
    ctx.fillStyle = n.classe === 'savoir' ? TEINTES.bleu : TEINTES.encre;
    const style = n.classe === 'lieu' ? 'bold' : '';
    const a = ajuster(ctx, n.texte, 52 * echelle, PAGE.l, 380, style);
    ctx.font = police(a.px, style);
    encrer(ctx, a.lignes, PAGE.g, 40 + a.px, a.px, encre);
  }

  private dessinerGestes(ctx: Ctx, echelle: number): void {
    this.titre(ctx, 'Gestes', PAGE.d);
    const pas = (PAGE.bas - PAGE.haut) / GESTES.length;
    const px = Math.min(pas * 0.82, 23 * echelle);
    GESTES.forEach(([nom, g], i) => {
      const y = PAGE.haut + pas * (i + 0.5);
      let x = PAGE.d + PAGE.l;
      for (const t of [...this.legendes.touches(g)].reverse()) {
        x -= largeurTouche(ctx, t, pas * 0.86);
        toucheBrodee(ctx, t, x, y, pas * 0.86);
        x -= 4;
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = TEINTES.encre;
      const a = ajuster(ctx, nom, px, x - PAGE.d - 8, pas);
      ctx.fillText(a.lignes[0] ?? '', PAGE.d, y + px * 0.34);
    });
  }

  private dessinerArc(ctx: Ctx, arc: string, echelle: number): void {
    const a = this.u.arcs.find((x) => x.id === arc)!;
    const p = this.savoir.progression().find((x) => x.arc === arc);
    this.titre(ctx, `${a.nom}${p ? ` · ${p.connu}/${p.total}` : ''}`, PAGE.g);
    const lieux = this.lieuxDeLaPage();
    const pas = 34 * echelle;
    const n = Math.floor((PAGE.bas - PAGE.haut) / pas);
    const debut = Math.max(0, Math.min(this.rang - Math.floor(n / 2), lieux.length - n));
    lieux.slice(debut, debut + n).forEach((l, k) => {
      const y = PAGE.haut + pas * (k + 0.6);
      const choisi = debut + k === this.rang;
      if (choisi) {
        ctx.fillStyle = 'rgba(163,51,28,0.13)';
        ctx.fillRect(PAGE.g - 12, y - pas * 0.5, PAGE.l + 20, pas);
      }
      ctx.fillStyle = this.teinte(l);
      ctx.beginPath();
      ctx.arc(PAGE.g + 8, y, l.critique ? 9 : 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = this.savoir.aVisite(l.id) ? TEINTES.encre : TEINTES.encrePale;
      const f = ajuster(
        ctx,
        this.nomDe(l),
        25 * echelle,
        PAGE.l - 40,
        pas * 1.2,
        choisi ? 'bold' : '',
      );
      ctx.fillText(f.lignes[0] ?? '', PAGE.g + 30, y + f.px * 0.33);
    });
    const l = lieux[this.rang];
    if (!l) return;
    this.titre(ctx, this.nomDe(l), PAGE.d, 34);
    ctx.fillStyle = TEINTES.encrePale;
    let f = ajuster(ctx, l.indice, 25 * echelle, PAGE.l, 150, 'italic');
    let y = ecrire(ctx, f.lignes, PAGE.d, PAGE.haut + f.px, f.px) + 10;
    const textes = this.textesDe(l);
    const manque = this.savoir.aVisite(l.id) && textes.length < l.revele.length;
    if (manque) textes.push('Il manque encore quelque chose pour comprendre.');
    const place = (PAGE.bas - 60 - y) / Math.max(1, textes.length);
    textes.forEach((t, i) => {
      ctx.fillStyle = manque && i === textes.length - 1 ? TEINTES.ambre : TEINTES.bleu;
      f = ajuster(ctx, t, 26 * echelle, PAGE.l, place);
      y = ecrire(ctx, f.lignes, PAGE.d, y + f.px, f.px) + 4;
    });
    const liens = this.liens(l);
    if (liens.length) {
      ctx.fillStyle = TEINTES.encrePale;
      f = ajuster(
        ctx,
        `Relié à : ${liens.join(', ')}`,
        22 * echelle,
        PAGE.l,
        PAGE.bas - y + 20,
        'italic',
      );
      ecrire(ctx, f.lignes, PAGE.d, y + f.px, f.px);
    }
  }

  private teinte(l: Universe['lieux'][number]): string {
    if (!this.savoir.aVisite(l.id)) return '#b9a57c';
    return l.revele.every((x) => this.savoir.connait(x)) ? '#2f7f9e' : '#c98a22';
  }

  /** Lieux connus qui éclairent celui-ci, ou qu'il éclaire. */
  private liens(l: Universe['lieux'][number]): string[] {
    const autres = this.u.lieux.filter(
      (o) =>
        o.id !== l.id &&
        this.savoir.aVisite(o.id) &&
        (o.revele.some((r) => l.requis.includes(r) && this.savoir.connait(r)) ||
          l.revele.some((r) => o.requis.includes(r) && this.savoir.connait(r)) ||
          l.requis.includes(`K-${o.id}`)),
    );
    return autres.map((o) => o.nom).slice(0, 5);
  }

  /** Vue d'ensemble : une colonne par arc, les fils entre les lieux. */
  private dessinerToile(ctx: Ctx, echelle: number): void {
    const { l: W, h: H } = CARNET_PX;
    const arcs = this.u.arcs;
    // Autant de colonnes que d'arcs, réparties sur les deux pages : rien dans la pliure.
    const gauche = Math.ceil(arcs.length / 2);
    const col = (W / 2 - 50) / gauche;
    const pos = new Map<string, { x: number; y: number }>();
    const revelePar = new Map<string, string>();
    for (const l of this.u.lieux) for (const r of l.revele) revelePar.set(r, l.id);
    const prog = this.savoir.progression();
    arcs.forEach((a, i) => {
      const lieux = this.u.lieux.filter((l) => l.arc === a.id);
      const x = (i < gauche ? 20 : W / 2 + 30) + col * ((i < gauche ? i : i - gauche) + 0.5);
      ctx.textAlign = 'center';
      ctx.fillStyle = TEINTES.rouge;
      // En-têtes étagés sur deux rangs.
      const f = ajuster(ctx, a.nom, 21 * echelle, col * 1.8, 30, 'bold');
      ctx.fillText(f.lignes[0] ?? '', x, i % 2 ? 82 : 40);
      ctx.fillStyle = TEINTES.encrePale;
      ctx.font = police(17 * Math.min(1.3, echelle));
      const p = prog[i];
      if (p) ctx.fillText(`${p.connu}/${p.total}`, x, i % 2 ? 102 : 60);
      const pas = (H - 190) / Math.max(1, lieux.length);
      lieux.forEach((l, j) =>
        pos.set(l.id, { x: x + ((j % 2) - 0.5) * col * 0.35, y: 124 + j * pas }),
      );
    });
    ctx.lineWidth = 2;
    for (const l of this.u.lieux) {
      const b = pos.get(l.id)!;
      for (const r of l.requis) {
        const src = revelePar.get(r) ?? (r.startsWith('K-') ? r.slice(2) : null);
        const a = src ? pos.get(src) : undefined;
        if (!a) continue;
        const connu = this.savoir.connait(r);
        if (!connu && !this.savoir.aVisite(l.id)) continue;
        ctx.strokeStyle = connu ? 'rgba(35,86,110,0.5)' : 'rgba(168,106,18,0.3)';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    let n = 0;
    for (const l of this.u.lieux) {
      if (!this.connu(l)) continue;
      n++;
      const p = pos.get(l.id)!;
      ctx.fillStyle = this.teinte(l);
      ctx.beginPath();
      ctx.arc(p.x, p.y, l.critique ? 9 : 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = TEINTES.encrePale;
    ctx.font = police(24 * echelle, 'italic');
    if (!n) ctx.fillText('La toile est vide.', W / 4, H / 2);
    else {
      ctx.font = police(19, 'italic');
      ctx.fillText('bleu : compris · ambre : il manque un fil', W / 4, 722);
    }
  }

  private dessinerChoix(ctx: Ctx, c: Choix, echelle: number): void {
    this.titre(ctx, c.titre, PAGE.g, 34);
    ctx.fillStyle = TEINTES.encre;
    const f = ajuster(ctx, c.texte, 34 * echelle, PAGE.l, 560);
    ecrire(ctx, f.lignes, PAGE.g, PAGE.haut + 20 + f.px, f.px);
    const pas = Math.min(110, 560 / c.options.length);
    c.options.forEach((o, i) => {
      const y = PAGE.haut + 40 + pas * (i + 0.5);
      if (i === this.rang) {
        ctx.fillStyle = 'rgba(163,51,28,0.18)';
        ctx.fillRect(PAGE.d - 10, y - pas * 0.42, PAGE.l + 20, pas * 0.84);
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = i === this.rang ? TEINTES.rouge : TEINTES.encre;
      const a = ajuster(ctx, o.nom, 40 * echelle, PAGE.l - 20, pas, i === this.rang ? 'bold' : '');
      ctx.fillText(a.lignes[0] ?? '', PAGE.d + 8, y + a.px * 0.33);
    });
    if (c.options.length > 1) this.legende(ctx, 'choisir', 'lignes', 760, 742);
    this.legende(ctx, 'écrire', 'interagir', 1000, 742);
  }
}

/** Écrit la part `encre` du texte, à la plume. */
function encrer(
  ctx: Ctx,
  lignes: readonly string[],
  x: number,
  y: number,
  px: number,
  encre: number,
): void {
  let reste = Math.ceil(encre * lignes.reduce((s, l) => s + l.length, 0));
  for (const l of lignes) {
    if (reste <= 0) return;
    ctx.fillText(l.slice(0, reste), x, y);
    reste -= l.length;
    y += px * 1.25;
  }
}

/** Note horodatée. */
export const heureNote = (t: number): string => mmss(t);
