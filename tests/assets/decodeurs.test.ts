import { existsSync, mkdtempSync, rmSync, symlinkSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { assurerDecodeurs } from '../../tools/assets/copier-decodeurs';
import { DECODEURS_REQUIS, verifierDecodeurs } from '../../src/rendu/assets/chargeur';

const RACINE_PROJET = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function fauxReponse(status: number, contentType = 'application/javascript'): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (k: string) => (k.toLowerCase() === 'content-type' ? contentType : null) },
  } as unknown as Response;
}

describe('assurerDecodeurs', () => {
  it('copie une fois, ne réécrit pas si à jour, puis recopie si un fichier manque', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'newship-decodeurs-'));
    try {
      symlinkSync(join(RACINE_PROJET, 'node_modules'), join(tmp, 'node_modules'), 'dir');

      const r1 = assurerDecodeurs(tmp);
      expect(r1.copie).toBe(true);
      expect(r1.fichiers).toBeGreaterThanOrEqual(2);
      expect(existsSync(join(tmp, 'public', 'decodeurs', 'meshopt_decoder.js'))).toBe(true);
      expect(existsSync(join(tmp, 'public', 'decodeurs', 'ktx2', 'babylon.ktx2Decoder.js'))).toBe(
        true,
      );

      const r2 = assurerDecodeurs(tmp);
      expect(r2.copie).toBe(false);
      expect(r2.fichiers).toBe(r1.fichiers);

      unlinkSync(join(tmp, 'public', 'decodeurs', 'meshopt_decoder.js'));
      const r3 = assurerDecodeurs(tmp);
      expect(r3.copie).toBe(true);
      expect(existsSync(join(tmp, 'public', 'decodeurs', 'meshopt_decoder.js'))).toBe(true);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('verifierDecodeurs', () => {
  const base = './';
  const origine = 'http://localhost:5173/';

  it('retourne vide quand les fichiers sont servis en JavaScript', async () => {
    const manquants = await verifierDecodeurs(
      base,
      async () => fauxReponse(200, 'application/javascript'),
      origine,
    );
    expect(manquants).toEqual([]);
  });

  it('signale les 404', async () => {
    const manquants = await verifierDecodeurs(
      base,
      async () => fauxReponse(404, 'text/plain'),
      origine,
    );
    expect(manquants).toEqual([...DECODEURS_REQUIS]);
  });

  it('signale un fallback SPA HTML (200 text/html)', async () => {
    const manquants = await verifierDecodeurs(
      base,
      async () => fauxReponse(200, 'text/html; charset=utf-8'),
      origine,
    );
    expect(manquants).toEqual([...DECODEURS_REQUIS]);
  });

  it('signale les rejets réseau et gère un 405 en repliant sur GET', async () => {
    const appels: string[] = [];
    const manquants = await verifierDecodeurs(
      base,
      async (url, init) => {
        appels.push(`${init?.method}:${url}`);
        if (String(url).includes('meshopt')) throw new Error('réseau');
        return init?.method === 'HEAD' ? fauxReponse(405) : fauxReponse(200);
      },
      origine,
    );
    expect(manquants).toEqual(['decodeurs/meshopt_decoder.js']);
    expect(appels.some((a) => a.startsWith('GET:') && a.includes('ktx2'))).toBe(true);
  });
});
