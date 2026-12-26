import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { Interface } from '../../src/ui/interface';

/**
 * Règle d'Olivier : aucune information en surimpression. Le HTML n'est permis que pour le menu, le
 * débogage, le banc, les commandes tactiles, et la vue du joueur (paupières, éclair, sous-titres
 * demandés). Le test de fumée contrôle la même chose dans le navigateur.
 */
const racine = new URL('../../', import.meta.url);
const lire = (f: string): string => readFileSync(new URL(f, racine), 'utf8');

const PERMIS = [
  'src/main.ts', // message d'échec du moteur
  'src/ui/interface.ts',
  'src/ui/menu.ts',
  'src/ui/menuJoystick.ts',
  'src/ui/menuClavier.ts',
  'src/ui/menuTactile.ts',
  'src/ui/debugOverlay.ts',
  'src/entrees/tactile.ts',
  'src/outils/banc.ts',
];

function fichiers(d: string): string[] {
  return readdirSync(new URL(d, racine), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? fichiers(`${d}${e.name}/`) : e.name.endsWith('.ts') ? [`${d}${e.name}`] : [],
  );
}

describe('rien n’est écrit à l’écran', () => {
  it('seuls les fichiers permis créent du HTML', () => {
    const html =
      /document\s*\.\s*(createElement|write)|\.(innerHTML|innerText|textContent|insertAdjacent\w+)\b|\.append(Child)?\(/;
    const fautifs = fichiers('src/').filter((f) => !PERMIS.includes(f) && html.test(lire(f)));
    expect(fautifs).toEqual([]);
  });

  it('la page ne contient aucun texte, hors du message d’échec caché', () => {
    const corps = /<body>([\s\S]*)<\/body>/.exec(lire('index.html'))![1]!;
    expect(corps).toMatch(/<div id="erreur" hidden><\/div>/);
    expect(corps.replace(/<[^>]+>/g, '').trim()).toBe('');
  });

  describe('interface', () => {
    class Faux {
      className = '';
      hidden = false;
      textContent = '';
      offsetWidth = 0;
      enfants: Faux[] = [];
      style = { setProperty: () => undefined };
      classList = { add: () => undefined, remove: () => undefined, toggle: () => undefined };
      appendChild(e: Faux): void {
        this.enfants.push(e);
      }
    }
    const g = globalThis as { document?: unknown };
    afterEach(() => delete g.document);
    const creer = (): { ui: Interface; sous: Faux; racine: Faux } => {
      g.document = { createElement: () => new Faux(), documentElement: new Faux() };
      const parent = new Faux();
      const ui = new Interface(parent as unknown as HTMLElement);
      const r = parent.enfants[0]!;
      return { ui, racine: r, sous: r.enfants.find((e) => e.className === 'ns-soustitre')! };
    };

    it('ne crée que paupières, éclair et sous-titres cachés', () => {
      const { racine: r, sous } = creer();
      expect(r.enfants.map((e) => e.className).sort()).toEqual([
        'ns-flash',
        'ns-paupiere bas',
        'ns-paupiere haut',
        'ns-soustitre',
      ]);
      expect(sous.hidden).toBe(true);
    });

    it('sous-titres à l’écran : désactivés par défaut, affichés sur demande', () => {
      const { ui, sous } = creer();
      const relais: string[] = [];
      ui.relais = {
        annoncer: (t) => relais.push(t),
        sousTitrer: (t) => relais.push(t),
      };
      ui.sousTitrer('Raphia : Bonjour.');
      ui.annoncer('La Hune', 'lieu neuf');
      expect(relais).toEqual(['Raphia : Bonjour.', 'La Hune']);
      expect(sous.hidden).toBe(true);
      expect(sous.textContent).toBe('');
      ui.sousTitresEcran = true;
      ui.sousTitrer('Raphia : Bonjour.');
      expect(sous.hidden).toBe(false);
      expect(sous.textContent).toBe('Raphia : Bonjour.');
      ui.sousTitresEcran = false;
      ui.mettreAJour();
      expect(sous.hidden).toBe(true);
    });
  });
});
