/** Textures calculées : vannerie (couleur + relief), sans fichier image. */
export interface Pixels {
  taille: number;
  couleur: Uint8Array;
  normale: Uint8Array;
}

/** Tressage 1 brin dessus / 1 brin dessous : 4 montants × 8 rangs par tuile, raccord parfait. */
export function vannerie(taille = 512, rangs = 8, montants = 4): Pixels {
  const n = taille;
  const h = new Float32Array(n * n);
  const teinte = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const v = (y / n) * rangs;
      const u = (x / n) * montants;
      const r = Math.floor(v);
      const fv = v - r - 0.5;
      const fu = u - Math.floor(u) - 0.5;
      const onde = Math.cos((u - 0.5) * Math.PI + r * Math.PI) * 0.5;
      const brin = Math.sqrt(Math.max(0, 1 - (fv / 0.47) ** 2)) * 0.8 + onde * 0.75;
      const mont = Math.sqrt(Math.max(0, 1 - (fu / 0.2) ** 2)) * 0.75;
      const i = y * n + x;
      h[i] = Math.max(brin * (Math.abs(fv) < 0.47 ? 1 : 0), mont, -0.4);
      const fibre =
        Math.sin(fv * 34 + Math.sin(((x / n) * 2 + r * 0.37) * 2 * Math.PI) * 1.3) * 0.05;
      teinte[i] =
        0.9 + (((r * 73) % rangs) / rangs - 0.5) * 0.22 + fibre - (mont > brin ? 0.16 : 0);
    }
  const couleur = new Uint8Array(n * n * 4);
  const normale = new Uint8Array(n * n * 4);
  const H = (x: number, y: number): number => h[((y + n) % n) * n + ((x + n) % n)]!;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const creux = Math.min(1, 0.35 + 0.5 * Math.max(0, h[i]! + 0.35));
      const t = Math.min(1, teinte[i]! * creux);
      couleur.set([255 * t, 252 * t, 245 * t, 255], i * 4);
      const dx = (H(x - 1, y) - H(x + 1, y)) * n * 0.012;
      const dy = (H(x, y - 1) - H(x, y + 1)) * n * 0.012;
      const l = Math.hypot(dx, dy, 1);
      normale.set(
        [127.5 + (127.5 * dx) / l, 127.5 + (127.5 * dy) / l, 127.5 + 127.5 / l, 255],
        i * 4,
      );
    }
  return { taille: n, couleur, normale };
}
