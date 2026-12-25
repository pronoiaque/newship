import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LecteurVoix } from '../../src/audio/lecteurVoix';
import { cleReplique } from '../../src/audio/repliques';
import { UniverseSchema } from '../../src/content/schema';
import { repondre } from '../../src/pnj/dialogue';
import { donneesPnj, peupler } from '../../src/pnj/habitants';
import {
  CastingSchema,
  LexiqueSchema,
  ecartsLicence,
  empreinte,
  filtres,
  lireWav,
  prononcer,
} from '../../tools/voix/casting';
import { lireFichiers } from '../../tools/recits/lire';
import { listerRecits, listerRepliques } from '../../tools/voix/repliques';

const json = (f: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'));
const u = UniverseSchema.parse(json('content/universe.json'));
const casting = CastingSchema.parse(json('content/voices/casting.json'));
const repliques = listerRepliques(u, donneesPnj());
const cles = new Set(repliques.map((r) => r.cle));

describe('inventaire des répliques', () => {
  it('toute voix est au casting, et le lexique est valide', () => {
    expect([...new Set(repliques.map((r) => r.voix))].filter((v) => !casting.voix[v])).toEqual([]);
    LexiqueSchema.parse(json('content/voices/lexique.json'));
  });

  it('tout ce qu’un habitant peut répondre est dans l’inventaire', () => {
    const texte = (id: string): string => u.connaissances.find((c) => c.id === id)?.texte ?? id;
    const manquent = new Set<string>();
    for (const h of peupler(() => 30)) {
      const donne = u.personnages.find((p) => p.id === h.id)?.donne ?? [];
      for (const t of [100, 1300])
        for (const peut of [true, false])
          for (let n = 0; n < 16; n++)
            // Savoirs acquis un à un, puis tous connus.
            for (const sus of [donne.slice(0, n), donne]) {
              const r = repondre(h, donne, (id) => sus.includes(id), texte, peut, n, t);
              if (!cles.has(cleReplique(h.voix, r.texte))) manquent.add(`${h.voix} : ${r.texte}`);
            }
    }
    expect([...manquent]).toEqual([]);
  });

  it('le journal peut lire chaque lieu et chaque savoir', () => {
    for (const t of [...u.lieux.map((l) => l.nom), ...u.connaissances.map((c) => c.texte)])
      expect(cles.has(cleReplique('journal', t))).toBe(true);
  });
});

describe('voix enregistrées et voix à venir', () => {
  const index = (json('public/voix/index.json') as { repliques: Record<string, unknown> })
    .repliques;
  const aVenir = listerRecits(lireFichiers());

  it('le socle est enregistré en entier : une voix qui manque est un oubli', () => {
    expect(repliques.filter((r) => !(r.cle in index)).map((r) => r.texte)).toEqual([]);
  });

  it('tout enregistrement appartient à l’inventaire', () => {
    const connues = new Set([...repliques, ...aVenir].map((r) => r.cle));
    expect(Object.keys(index).filter((c) => !connues.has(c))).toEqual([]);
  });

  it('les récits à enregistrer ont une voix au casting, sauf Vime, encore sans voix', () => {
    const sans = new Set(aVenir.map((r) => r.voix).filter((v) => !casting.voix[v]));
    expect([...sans].filter((v) => v !== 'vime')).toEqual([]);
  });

  it('aucun récit ne contient un mot que Piper épellerait', () => {
    const suspects = aVenir
      .flatMap((r) => r.texte.match(/[\p{L}]{2,}/gu) ?? [])
      .filter((m) => !/[aeiouyàâäéèêëîïôöùûüœæ]/i.test(m));
    expect(suspects).toEqual([]);
  });
});

describe('réglages des voix', () => {
  const v = { modele: 'm', locuteur: null, debit: 1, hauteur: 1, filtre: null };

  it('le lexique ne touche que des mots entiers', () => {
    expect(prononcer('Vime, vimes, Évime. L’Osier !', { Vime: 'Vimm', Osier: 'ozié' })).toBe(
      'Vimm, vimes, Évime. L’ozié !',
    );
  });

  it('heures, unités et points de suspension en toutes lettres', () => {
    const dit = (t: string): string => prononcer(t, {});
    expect(dit('Le Puits de 12:00, puis 06:30.')).toBe('Le Puits de 12 heures, puis 6 heures 30.');
    expect(dit('À 00:00, rien.')).toBe('À zéro heure, rien.');
    expect(dit('Toutes les 90 s, 2 min d’expiration, 1 s')).toBe(
      'Toutes les 90 secondes, 2 minutes d’expiration, 1 seconde',
    );
    expect(dit('Un fragment : « …transmettre… ».')).toBe('Un fragment : « transmettre ».');
    expect(dit('Le musée… Je sais… un peu…')).toBe('Le musée. Je sais, un peu.');
  });

  it('aucune réplique ne garde un mot que Piper épellerait (« Mm » lu « millimètre »)', () => {
    const lexique = LexiqueSchema.parse(json('content/voices/lexique.json'));
    const suspects = repliques.flatMap((r) =>
      (prononcer(r.texte, lexique).match(/[\p{L}\p{N}]+/gu) ?? []).filter(
        (m) =>
          m.length > 1 && !/^\d+$/.test(m) && !/[aeiouyàâäéèêëîïôöùûüœæ]/i.test(m.normalize('NFC')),
      ),
    );
    expect(suspects).toEqual([]);
  });

  it('l’empreinte suit les réglages et la prononciation', () => {
    const e = empreinte(v, 'a', 16);
    expect(empreinte({ ...v }, 'a', 16)).toBe(e);
    expect(empreinte({ ...v, debit: 1.1 }, 'a', 16)).not.toBe(e);
    expect(empreinte(v, 'b', 16)).not.toBe(e);
  });

  it('une licence inconnue ou hors liste bloque la publication', () => {
    const c = (licence: string | null) => ({
      modeles: { m: { auteur: 'A', url: 'https://exemple.fr', licence } },
      voix: { x: v },
    });
    expect(ecartsLicence(c(null), ['m'])).toHaveLength(1);
    expect(ecartsLicence(c('CC-BY-NC-4.0'), ['m'])).toHaveLength(1);
    expect(ecartsLicence(c('CC0-1.0'), ['m', 'm'])).toEqual([]);
  });

  it('la hauteur change sans changer la durée', () => {
    expect(filtres(v, 22050)).toBe('anull');
    expect(filtres({ ...v, hauteur: 1.25 }, 22050)).toBe(
      'asetrate=27563,aresample=22050,atempo=0.80000',
    );
  });

  it('lit la durée d’un WAV, refuse un WAV vide', () => {
    const wav = (octets: number): Buffer => {
      const b = Buffer.alloc(44 + octets);
      b.write('RIFF', 0, 'latin1');
      b.write('WAVEfmt ', 8, 'latin1');
      b.writeUInt32LE(16, 16);
      b.writeUInt32LE(22050, 24);
      b.writeUInt32LE(44100, 28);
      b.write('data', 36, 'latin1');
      b.writeUInt32LE(octets, 40);
      return b;
    };
    expect(lireWav(wav(88200))).toEqual({ duree: 2, hz: 22050 });
    expect(() => lireWav(wav(0))).toThrow();
  });
});

describe('lecteur', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Contexte factice : chaque source finit quand le test le décide. */
  const monter = async (decode = true) => {
    const lancees: { stop: () => void; onended?: () => void; arretee: boolean }[] = [];
    const ctx = {
      createBufferSource: () => {
        const s = {
          arretee: false,
          connect: () => undefined,
          start: () => undefined,
          stop: () => void (s.arretee = true),
        };
        lancees.push(s);
        return s;
      },
      decodeAudioData: () => (decode ? Promise.resolve({}) : Promise.reject(new Error('codec'))),
    } as unknown as AudioContext;
    vi.stubGlobal('fetch', (url: string) =>
      Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            version: 1,
            repliques: {
              [cleReplique('x', 'un')]: [2, ''],
              [cleReplique('x', 'deux')]: [3, ''],
            },
          }),
        arrayBuffer: () => Promise.resolve(url),
      }),
    );
    const l = new LecteurVoix('/voix/');
    await l.charger();
    const secours = vi.fn();
    const jouer = (t: string[]) => l.jouer(ctx, {} as AudioNode, 'x', t, secours);
    return { l, jouer, secours, lancees };
  };
  const souffler = () => new Promise((r) => setTimeout(r, 5));

  it('refuse un texte non enregistré, additionne les durées sinon', async () => {
    const { l, jouer } = await monter();
    expect(jouer(['un', 'trois'])).toBe(false);
    expect(l.duree('x', ['un', 'deux'])).toBe(5);
    expect(l.duree('y', ['un'])).toBe(0);
  });

  it('dit les textes à la suite ; une nouvelle réplique coupe la précédente', async () => {
    const { jouer, lancees } = await monter();
    expect(jouer(['un', 'deux'])).toBe(true);
    await souffler();
    expect(lancees).toHaveLength(1);
    lancees[0]!.onended!();
    await souffler();
    expect(lancees).toHaveLength(2);
    jouer(['un']);
    expect(lancees[1]!.arretee).toBe(true);
    lancees[1]!.onended!();
    await souffler();
    expect(lancees).toHaveLength(3);
  });

  it('fichier illisible : le babil prend le relais', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { jouer, secours, lancees } = await monter(false);
    jouer(['un', 'deux']);
    await souffler();
    expect(secours).toHaveBeenCalledOnce();
    expect(lancees).toHaveLength(0);
  });
});
