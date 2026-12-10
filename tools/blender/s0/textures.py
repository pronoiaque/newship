"""Textures des prototypes S0 (générées ou dérivées de Poly Haven bark_willow, CC0).
python3 textures.py <bark_willow_diff_1k.png> <bark_willow_nor_gl_1k.png> <dossier_tex>
Produit : vannier_peau_albedo/normal, vannier_oeil, claie_osier_tresse(+_normal),
saule_rameau, saule_ecorce(+_normal)."""
import sys, math, random
import numpy as np
from PIL import Image, ImageOps, ImageFilter, ImageDraw

DIFF, NOR, OUT = sys.argv[1:4]
OUT = OUT.rstrip('/') + '/'


def tile2(p, mode):
    im = Image.open(p).convert(mode).resize((512, 512), Image.LANCZOS)
    o = Image.new(mode, (1024, 1024))
    for x in (0, 512):
        for y in (0, 512):
            o.paste(im, (x, y))
    return o


# --- Vannier : écorce désaturée (la teinte vient de COLOR_0), normal map, iris ambré ---
d = tile2(DIFF, 'RGB')
g = np.asarray(ImageOps.grayscale(d)).astype(float) / 255
g = np.clip((g - g.mean()) * 1.1 + 0.72, 0, 1)
Image.fromarray((np.stack([g, g, g], -1) * 255).astype('uint8')).save(OUT + 'vannier_peau_albedo.png')
tile2(NOR, 'RGB').save(OUT + 'vannier_peau_normal.png')
N = 512
y, x = np.mgrid[0:N, 0:N] / N * 2 - 1
r = np.sqrt(x * x + y * y)
c0 = np.array([0.98, 0.72, 0.20]); c1 = np.array([0.62, 0.33, 0.06])
col = c0[None, None] * (1 - r[..., None] * 0.6) + c1[None, None] * (r[..., None] * 0.6)
col = col * (1 + (0.08 * np.sin(np.arctan2(y, x) * 28) * (r < 0.9))[..., None])
pup = (np.abs(x) / 0.42) ** 2.2 + (np.abs(y) / 0.13) ** 2.2 < 1      # pupille horizontale
col[pup] = [0.04, 0.03, 0.02]
col[(r > 0.88) & (r < 0.98)] *= 0.55
col[r >= 0.98] = [0.55, 0.30, 0.08]
Image.fromarray((np.clip(col, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2)).save(OUT + 'vannier_oeil.png')

# --- Claie : vannerie tuilable (8 brins par tuile) -------------------------------------
N = 1024; n = 8
y, x = np.mgrid[0:N, 0:N] / N
u = (x * n) % 1; v = (y * n) % 1
ix = np.floor(x * n).astype(int); iy = np.floor(y * n).astype(int)
dessus = ((ix + iy) % 2 == 0)
h = np.where(dessus, 0.6 + 0.4 * np.sin(np.pi * v) * np.sin(np.pi * u) ** 0.3,
             0.6 + 0.4 * np.sin(np.pi * u) * np.sin(np.pi * v) ** 0.3)
h *= (0.25 + 0.75 * np.minimum(1, 6 * np.minimum(v, 1 - v)))
fib = np.cumsum(np.random.default_rng(3).normal(0, 0.04, (N, N)), axis=1)
fib = (fib - fib.mean()) / fib.std() * 0.04
c1 = np.array([0xc9, 0xa6, 0x6b]) / 255; c2 = np.array([0x8a, 0x6a, 0x3f]) / 255; c3 = np.array([0xb8, 0xa1, 0x7a]) / 255
var = ((ix * 7 + iy * 3) % 5) / 4
base = c1 * (1 - var[..., None] * 0.5) + c3 * (var[..., None] * 0.5)
col = base * (0.55 + 0.45 * h[..., None] + fib[..., None])
col = col * (h[..., None] > 0.3) + c2 * 0.5 * (h[..., None] <= 0.3)
Image.fromarray((np.clip(col, 0, 1) * 255).astype('uint8')).save(OUT + 'claie_osier_tresse.png')
gy, gx = np.gradient(h * 6)
nrm = np.stack([-gx, gy, np.ones_like(h)], -1); nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
Image.fromarray(((nrm * 0.5 + 0.5) * 255).astype('uint8')).save(OUT + 'claie_osier_tresse_normal.png')

# --- Saule : rameau retombant (alpha) + écorce -----------------------------------------
random.seed(7); W, H = 512, 1024
im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); dr = ImageDraw.Draw(im)
verts = [(95, 127, 58), (122, 150, 70), (167, 184, 106), (140, 160, 80)]
for k in range(7):
    x0 = 30 + k * (W - 60) / 6 + random.uniform(-15, 15); sway = random.uniform(-25, 25)
    dr.line([(x0 + sway * math.sin(t / H * 2.2), t) for t in range(0, H, 8)], fill=(90, 90, 45, 255), width=3)
    for t in range(20, H - 10, 26):
        xx = x0 + sway * math.sin(t / H * 2.2)
        for sgn in (-1, 1):
            L = random.uniform(40, 70); a = math.radians(90 + sgn * random.uniform(12, 28))
            ex, ey = xx + math.cos(a) * L * sgn * 0.45, t + math.sin(a) * L
            c = random.choice(verts)
            nx, ny = -(ey - t), (ex - xx); nn = math.hypot(nx, ny) or 1; nx, ny = nx / nn * 6, ny / nn * 6
            mx, my = (xx + ex) / 2, (t + ey) / 2
            dr.polygon([(xx, t), (mx + nx, my + ny), (ex, ey), (mx - nx, my - ny)], fill=(*c, 255))
im.save(OUT + 'saule_rameau.png')
Image.open(DIFF).convert('RGB').save(OUT + 'saule_ecorce.png')
Image.open(NOR).convert('RGB').save(OUT + 'saule_ecorce_normal.png')
