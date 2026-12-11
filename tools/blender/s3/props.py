"""Props du lot S3 (Claie, la vie) : artisanat vannier, récupération tisserande, vie quotidienne,
nature. Un glb par prop, deux matériaux au plus : `claie_palette` (blanc × couleurs de sommet
COLOR_0, tirées de content/palette-claie.json) et un émissif (`claie_mousse` ou `claie_fil`).
blender -b --python props.py -- <sortie_glb> <captures|-> [noms…]
Repère Blender : Z en haut, pivot au sol."""
import bpy, bmesh, sys, math, os, json, random
from mathutils import Vector, Matrix, Euler
a = sys.argv[sys.argv.index('--') + 1:]
OUT, SH = a[0], a[1]
VOULUS = set(a[2:])
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, '..', 's2'))
import s2kit as K  # noqa: E402
from s2kit import kit  # noqa: E402

PAL = json.load(open(os.path.join(ICI, '..', '..', '..', 'content', 'palette-claie.json')))
C = {k: v for k, v in PAL['couleurs'].items()}
_m = {}


def mat(nom):
    if nom not in _m:
        if nom == 'palette':
            _m[nom] = kit.mat_couleur('claie_palette', '#ffffff', rough=0.85, vcol=True)
        elif nom == 'mousse':
            _m[nom] = kit.mat_couleur('claie_mousse', PAL['emissifs']['claie_mousse'], rough=0.6, emission=True)
        else:
            _m[nom] = kit.mat_couleur('claie_fil', PAL['emissifs']['claie_fil'], rough=0.4, emission=True)
    return _m[nom]


def hexrgb(h):
    return [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]


class Prop:
    """Accumulateur de pièces colorées, de collisions et d'ancrages."""

    def __init__(s, nom):
        s.nom, s.pieces, s.cols, s.ancres = nom, [], [], []

    def _peindre(s, o, coul):
        me = o.data
        at = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
        if coul in ('mousse', 'fil'):
            rgb = [1, 1, 1]
            me.materials.append(mat(coul))
        else:
            rgb = hexrgb(C[coul])
            me.materials.append(mat('palette'))
        for d in at.data:
            d.color_srgb = (*rgb, 1)
        s.pieces.append(o)
        return o

    # -- primitives (toutes posées dans le repère du prop) --
    def boite(s, coul, dims, centre, rot=(0, 0, 0)):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=dims, verts=bm.verts)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(), matrix=Euler(rot).to_matrix())
        bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(centre))
        return s._peindre(kit._obj('b', bm), coul)

    def cyl(s, coul, r, h, base=(0, 0, 0), seg=10, r2=None, rot=(0, 0, 0), caps=True):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=caps, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
        bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((0, 0, h / 2)))
        bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(), matrix=Euler(rot).to_matrix())
        bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(base))
        return s._peindre(kit._obj('c', bm), coul)

    def boule(s, coul, r, centre, ech=(1, 1, 1), sub=2):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        bmesh.ops.scale(bm, vec=ech, verts=bm.verts)
        bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(centre))
        return s._peindre(kit._obj('s', bm), coul)

    def tore(s, coul, R, r, centre, seg=16, segr=6, rot=(0, 0, 0)):
        bm = bmesh.new()
        rows = []
        for i in range(seg):
            u = 2 * math.pi * i / seg
            rows.append([bm.verts.new(((R + r * math.cos(v)) * math.cos(u), (R + r * math.cos(v)) * math.sin(u), r * math.sin(v)))
                         for v in [2 * math.pi * j / segr for j in range(segr)]])
        for i in range(seg):
            for j in range(segr):
                bm.faces.new((rows[i][j], rows[(i + 1) % seg][j], rows[(i + 1) % seg][(j + 1) % segr], rows[i][(j + 1) % segr]))
        bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(), matrix=Euler(rot).to_matrix())
        bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(centre))
        return s._peindre(kit._obj('t', bm), coul)

    def baton(s, coul, a, b, r, seg=6):
        return s._peindre(K.baton('bt', a, b, r, seg), coul)

    def corde(s, coul, a, b, fleche=0.1, n=6, r=0.015):
        a, b = Vector(a), Vector(b)
        pts = [a.lerp(b, i / n) - Vector((0, 0, fleche * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]
        for i in range(n):
            s.baton(coul, pts[i], pts[i + 1], r, 4)

    def panier(s, coul, r, h, base=(0, 0, 0), r2=None, seg=12, rangs=4, alt='osier_fonce'):
        """Panier : tronc de cône ouvert + anneaux de tressage alternés + fond."""
        r2 = r * 1.15 if r2 is None else r2
        s.cyl(coul, r, h, base, seg, r2, caps=False)
        bx, by, bz = base
        s.cyl(alt, r, 0.02, (bx, by, bz), seg)
        for k in range(1, rangs + 1):
            t = k / (rangs + 1)
            s.tore(alt if k % 2 else coul, r + (r2 - r) * t + 0.006, 0.012, (bx, by, bz + h * t), seg, 4)
        s.tore(alt, r2, 0.02, (bx, by, bz + h), seg, 4)

    def col(s, demi, centre, rotz=0.0):
        s.cols.append(('box', demi, centre, rotz))

    def colcyl(s, r, h, base=(0, 0, 0)):
        s.cols.append(('cyl', r, h, base))

    def ancre(s, nom, pos):
        s.ancres.append((nom, pos))


# ============================================================ ARTISANAT (20)
def panier_petit(p):
    p.panier('osier_clair', 0.18, 0.22)


def panier_grand(p):
    p.panier('osier_fonce', 0.38, 0.5, alt='osier_clair', seg=14, rangs=5)
    p.col((0.42, 0.42, 0.25), (0, 0, 0.25))


def hotte(p):
    p.panier('osier_clair', 0.2, 0.7, r2=0.28, rangs=6)
    for sx in (-1, 1):
        p.baton('corde', (sx * 0.12, 0.26, 0.65), (sx * 0.12, 0.3, 0.2), 0.02)


def gerbe_osier(p):
    for i in range(14):
        an = i * 2.4
        rr = 0.05 + 0.02 * (i % 3)
        p.baton('osier_clair' if i % 3 else 'osier_fonce', (math.cos(an) * rr, math.sin(an) * rr, 0),
                (math.cos(an) * rr * 2.2, math.sin(an) * rr * 2.2, 1.6 + 0.1 * (i % 4)), 0.012, 4)
    p.tore('corde', 0.1, 0.02, (0, 0, 0.6), 10, 4)


def tas_gerbes(p):
    for k in range(5):
        y = -0.4 + k * 0.2
        z = 0.12 + (0.2 if k in (1, 2, 3) and k % 2 else 0) + (0.18 if k == 2 else 0)
        p.cyl('osier_clair' if k % 2 else 'osier_fonce', 0.12, 1.5, (-0.75, y, z), 8, rot=(0, math.pi / 2, 0))
        p.tore('corde', 0.125, 0.015, (0, y, z), 8, 4, rot=(0, math.pi / 2, 0))
    p.col((0.75, 0.5, 0.3), (0, 0, 0.3))


def corde_lovee(p):
    for k in range(5):
        p.tore('corde', 0.22 - 0.025 * k, 0.025, (0, 0, 0.025 + 0.045 * k), 14, 5)


def metier_tresser(p):
    for sx in (-0.5, 0.5):
        p.boite('bois', (0.08, 0.08, 1.2), (sx, 0, 0.6))
        p.boite('bois', (0.08, 0.6, 0.08), (sx, 0, 0.04))
    p.boite('bois_clair', (1.1, 0.08, 0.08), (0, 0, 1.15))
    p.boite('bois_clair', (1.1, 0.08, 0.08), (0, 0, 0.35))
    for i in range(9):
        x = -0.4 + i * 0.1
        p.baton('osier_clair', (x, 0, 0.35), (x, 0, 1.15), 0.008, 4)
    for j in range(4):
        p.boite('osier_fonce', (0.86, 0.02, 0.04), (0, 0.01, 0.45 + j * 0.08))
    p.col((0.56, 0.32, 0.6), (0, 0, 0.6))


def nasse(p):
    p.cyl('osier_fonce', 0.25, 0.9, (0, -0.45, 0.25), 10, 0.08, rot=(-math.pi / 2, 0, 0), caps=False)
    for k in range(4):
        p.tore('osier_clair', 0.25 - k * 0.045, 0.012, (0, -0.45 + k * 0.22, 0.25), 10, 4, rot=(math.pi / 2, 0, 0))
    p.cyl('osier_clair', 0.18, 0.25, (0, -0.45, 0.25), 10, 0.05, rot=(-math.pi / 2, 0, 0), caps=False)


def filet_seche(p):
    for sx in (-0.9, 0.9):
        p.baton('bois', (sx, 0, 0), (sx, 0, 1.8), 0.04)
    p.baton('bois', (-0.95, 0, 1.75), (0.95, 0, 1.75), 0.035)
    for i in range(8):
        x = -0.8 + i * 0.23
        p.corde('corde', (x, 0, 1.75), (x + 0.05, 0.05, 0.4), 0.0, 3, 0.006)
    for j in range(5):
        p.corde('corde', (-0.85, 0.02, 0.6 + j * 0.24), (0.85, 0.02, 0.6 + j * 0.24), 0.08, 6, 0.006)
    p.boule('lichen', 0.05, (0.3, 0.05, 0.9))
    p.boule('lichen', 0.05, (-0.4, 0.05, 1.3))


def rouleau_toile(p):
    p.cyl('toile_ciree', 0.16, 1.1, (-0.55, 0, 0.16), 10, rot=(0, math.pi / 2, 0))
    p.cyl('toile_ocre', 0.12, 1.0, (-0.5, 0.32, 0.12), 10, rot=(0, math.pi / 2, 0))
    for x in (-0.3, 0.3):
        p.tore('corde', 0.165, 0.015, (x, 0, 0.16), 10, 4, rot=(0, math.pi / 2, 0))


def pot_resine(p):
    p.cyl('argile', 0.12, 0.3, seg=10, r2=0.09)
    p.tore('argile', 0.1, 0.02, (0, 0, 0.3), 10, 4)
    p.cyl('resine', 0.09, 0.02, (0, 0, 0.27), 10)
    p.baton('resine', (0.08, 0, 0.3), (0.12, 0, 0.12), 0.012, 4)


def chaudron(p):
    p.boule('suie', 0.3, (0, 0, 0.32), ech=(1, 1, 0.8))
    p.cyl('teinture_indigo', 0.26, 0.02, (0, 0, 0.5), 12)
    p.tore('suie', 0.27, 0.025, (0, 0, 0.52), 14, 4)
    for i in range(3):
        an = i * 2.094
        p.baton('suie', (math.cos(an) * 0.22, math.sin(an) * 0.22, 0.15), (math.cos(an) * 0.3, math.sin(an) * 0.3, 0), 0.025)
    p.colcyl(0.32, 0.55)


def cuve_teinture(p):
    p.cyl('bois', 0.5, 0.7, seg=14, r2=0.55, caps=False)
    p.cyl('bois', 0.5, 0.04, seg=14)
    p.cyl('teinture_rouge', 0.52, 0.02, (0, 0, 0.6), 14)
    for z in (0.15, 0.55):
        p.tore('cuivre', 0.51 + z * 0.07, 0.02, (0, 0, z), 14, 4)
    p.baton('bois_clair', (0.1, 0, 0.5), (0.4, 0.2, 1.3), 0.025)
    p.colcyl(0.56, 0.7)


def etabli(p):
    p.boite('bois_clair', (1.6, 0.6, 0.08), (0, 0, 0.82))
    for sx in (-0.7, 0.7):
        for sy in (-0.24, 0.24):
            p.boite('bois', (0.08, 0.08, 0.8), (sx, sy, 0.4))
    p.boite('bois', (1.5, 0.5, 0.04), (0, 0, 0.2))
    p.boite('cuivre', (0.4, 0.3, 0.02), (0.4, 0, 0.87))
    p.cyl('osier_clair', 0.1, 0.12, (-0.5, 0.1, 0.86), 8)
    p.boite('bois', (0.25, 0.05, 0.05), (-0.1, -0.1, 0.885), (0, 0, 0.3))
    p.col((0.8, 0.3, 0.43), (0, 0, 0.43))


def ratelier_outils(p):
    for sx in (-0.5, 0.5):
        p.boite('bois', (0.07, 0.07, 1.4), (sx, 0, 0.7))
    p.boite('bois_clair', (1.1, 0.05, 0.08), (0, 0, 1.2))
    for i, (h, c) in enumerate([(0.5, 'cuivre'), (0.6, 'bois'), (0.45, 'cuivre'), (0.55, 'bois_clair'), (0.4, 'cuivre')]):
        x = -0.36 + i * 0.18
        p.baton('bois', (x, 0.03, 1.18), (x, 0.03, 1.18 - h), 0.015, 4)
        p.boite(c, (0.08 if i % 2 else 0.04, 0.02, 0.1), (x, 0.03, 1.18 - h))


def maillet_billot(p):
    p.cyl('bois', 0.28, 0.5, seg=12)
    p.cyl('bois_clair', 0.27, 0.01, (0, 0, 0.5), 12)
    p.baton('bois_clair', (0.05, 0, 0.5), (0.25, 0.25, 0.9), 0.02)
    p.cyl('bois', 0.07, 0.22, (0.15, 0.04, 0.75), 8, rot=(0.6, -0.6, 0))
    p.colcyl(0.28, 0.5)


def carillon(p):
    p.baton('bois', (0, 0, 0), (0, 0, 2.1), 0.035)
    p.baton('bois', (0, 0, 2.05), (0.5, 0, 2.05), 0.025)
    p.tore('osier_clair', 0.18, 0.015, (0.4, 0, 2.0), 12, 4)
    for i in range(6):
        an = i * 1.047
        x, y = 0.4 + math.cos(an) * 0.18, math.sin(an) * 0.18
        p.baton('corde', (x, y, 2.0), (x, y, 1.7 - 0.05 * (i % 3)), 0.004, 3)
        p.boule('ivoire', 0.04, (x, y, 1.66 - 0.05 * (i % 3)), ech=(1, 0.5, 1.4), sub=1)


def mobile(p):
    p.baton('bois', (0, 0, 0), (0, 0, 2.4), 0.03)
    p.baton('bois', (0, 0, 2.35), (0.4, 0, 2.4), 0.02)
    p.baton('osier_clair', (0.1, 0, 2.1), (0.7, 0, 2.1), 0.01, 4)
    p.corde('corde', (0.4, 0, 2.4), (0.4, 0, 2.1), 0, 2, 0.004)
    for x, z, c in ((0.12, 1.85, 'cuivre'), (0.68, 1.9, 'ivoire'), (0.4, 1.75, 'teinture_jaune')):
        p.corde('corde', (x, 0, 2.1), (x, 0, z + 0.06), 0, 2, 0.004)
        p.boule(c, 0.06, (x, 0, z), ech=(1, 0.3, 1), sub=1)


def banderole(p):
    p.baton('bois', (-1.5, 0, 0), (-1.5, 0, 2.6), 0.04)
    p.baton('bois', (1.5, 0, 0), (1.5, 0, 2.6), 0.04)
    p.corde('corde', (-1.5, 0, 2.5), (1.5, 0, 2.5), 0.3, 8, 0.01)
    cols = ['teinture_rouge', 'teinture_jaune', 'teinture_indigo', 'toile_ecrue', 'toile_ciree']
    for i in range(7):
        t = (i + 1) / 8
        x = -1.5 + 3 * t
        z = 2.5 - 0.3 * 4 * t * (1 - t) - 0.02
        p.boite(cols[i % 5], (0.18, 0.01, 0.3), (x, 0, z - 0.15), (0, 0, 0))
        p.boule('corde', 0.025, (x, 0, z), sub=1)


def sechoir_gerbes(p):
    for sx in (-1.1, 1.1):
        p.baton('bois', (sx, -0.4, 0), (sx, 0, 2.1), 0.05)
        p.baton('bois', (sx, 0.4, 0), (sx, 0, 2.1), 0.05)
    p.baton('bois_clair', (-1.2, 0, 2.05), (1.2, 0, 2.05), 0.04)
    for i in range(6):
        x = -0.85 + i * 0.34
        p.corde('corde', (x, 0, 2.05), (x, 0, 1.8), 0, 2, 0.006)
        p.cyl('feuille_claire' if i % 2 else 'osier_clair', 0.06, 0.7, (x, 0, 1.1), 6, 0.1)
    p.col((1.15, 0.45, 1.05), (0, 0, 1.05))


# ================================================ RÉCUPÉRATION TISSERANDE (10)
def plaque_cuivre(p):
    p.boite('cuivre', (0.9, 0.04, 0.6), (0, 0, 0.32), (0.2, 0, 0.1))
    for i in range(5):
        p.boule('cuivre_vert', 0.05, (-0.3 + i * 0.15, 0.02, 0.3 + 0.08 * (i % 2)), ech=(1, 0.3, 1), sub=1)
    p.boite('bois', (0.1, 0.4, 0.1), (0, 0.12, 0.05))


def fil_sous_verre(p):
    p.cyl('bois', 0.2, 0.1, seg=12)
    for i in range(8):
        an = i * math.pi / 4
        p.baton('ivoire', (0.16 * math.cos(an), 0.16 * math.sin(an), 0.1), (0.1 * math.cos(an), 0.1 * math.sin(an), 0.6), 0.01, 3)
    p.boule('ivoire', 0.12, (0, 0, 0.6), ech=(1, 1, 0.5), sub=1)
    for k in range(3):
        an = k * 2.1
        p.baton('fil', (0.04 * math.cos(an), 0.04 * math.sin(an), 0.12), (0.06 * math.cos(an + 1), 0.06 * math.sin(an + 1), 0.52), 0.006, 4)


def linteau_arche(p):
    n = 10
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        x0, x1 = -1.0 + 2 * t0, -1.0 + 2 * t1
        z0, z1 = 2.2 - 1.8 * (x0 ** 2), 2.2 - 1.8 * (x1 ** 2)
        p.baton('ivoire', (x0, 0, z0 + 0.4), (x1, 0, z1 + 0.4), 0.07, 6)
    for sx in (-1.05, 1.05):
        p.boite('bois', (0.18, 0.18, 0.8), (sx, 0, 0.4))
    p.baton('fil', (-0.6, 0.05, 2.0), (0.6, 0.05, 2.0), 0.008, 4)
    p.col((0.15, 0.15, 0.4), (-1.05, 0, 0.4))
    p.col((0.15, 0.15, 0.4), (1.05, 0, 0.4))


def treillis_hex(p):
    """Panneau de clôture : treillis hexagonal tisserand réemployé."""
    for sx in (-1.0, 1.0):
        p.baton('bois', (sx, 0, 0), (sx, 0, 1.0), 0.04)
    r = 0.14
    for j in range(3):
        for i in range(6):
            cx = -0.72 + i * r * 1.75 + (r * 0.87 if j % 2 else 0)
            cz = 0.25 + j * r * 1.5
            if abs(cx) > 0.9: continue
            p.tore('ivoire', r * 0.85, 0.012, (cx, 0, cz), 6, 3, rot=(math.pi / 2, 0, 0))
    p.col((1.0, 0.06, 0.5), (0, 0, 0.5))


def cloture_treillis(p):
    for k in range(3):
        x0 = -3 + k * 2
        p.baton('bois', (x0, 0, 0), (x0, 0, 1.0), 0.045)
        p.baton('ivoire', (x0, 0, 0.8), (x0 + 2, 0, 0.8), 0.025)
        p.baton('ivoire', (x0, 0, 0.35), (x0 + 2, 0, 0.35), 0.025)
        for t in (0.33, 0.66):
            p.baton('cuivre_vert', (x0 + 2 * t, 0, 0.35), (x0 + 2 * t + 0.25, 0, 0.8), 0.012, 4)
    p.baton('bois', (3, 0, 0), (3, 0, 1.0), 0.045)
    p.col((3.0, 0.06, 0.5), (0, 0, 0.5))


def eclat_arche(p):
    for i in range(6):
        t = i / 6
        p.baton('ivoire', (-0.8 + 1.6 * t, 0, 0.1 + 0.6 * math.sin(t * 2.4)), (-0.8 + 1.6 * (t + 1 / 6), 0, 0.1 + 0.6 * math.sin((t + 1 / 6) * 2.4)), 0.09, 6)
    p.boule('lichen', 0.12, (0.2, 0.05, 0.62), ech=(1.4, 1, 0.4), sub=1)
    p.baton('fil', (-0.5, 0.08, 0.35), (0.3, 0.08, 0.66), 0.008, 4)
    p.col((0.85, 0.15, 0.35), (0, 0, 0.35))


def engrenage(p):
    p.tore('cuivre', 0.5, 0.06, (0, 0, 0.55), 18, 5, rot=(math.pi / 2, 0, 0.3))
    for i in range(12):
        an = i * math.pi / 6
        p.boite('cuivre', (0.1, 0.08, 0.12), (0.6 * math.cos(an), 0, 0.55 + 0.6 * math.sin(an)), (0, -an, 0))
    p.cyl('cuivre_vert', 0.1, 0.1, (0, -0.05, 0.55), 8, rot=(-math.pi / 2, 0, 0))
    for an in (0, 2.09, 4.19):
        p.baton('cuivre', (0, 0, 0.55), (0.48 * math.cos(an), 0, 0.55 + 0.48 * math.sin(an)), 0.03)
    p.col((0.68, 0.1, 0.6), (0, 0, 0.6))


def tole_toit(p):
    """Appentis : tôle tisserande cintrée sur deux poteaux."""
    for sx in (-1.0, 1.0):
        p.baton('bois', (sx, 0.8, 0), (sx, 0.8, 1.7), 0.05)
    for i in range(6):
        t = i / 6
        y0, y1 = -0.9 + 1.9 * t, -0.9 + 1.9 * (t + 1 / 6)
        p.boite('cuivre_vert' if i % 2 else 'cuivre', (2.2, 0.34, 0.02), (0, (y0 + y1) / 2, 0.4 + 1.3 * math.sin(t * 1.6 + 0.1)), (math.atan2(1.3 * (math.sin((t + 1 / 6) * 1.6 + 0.1) - math.sin(t * 1.6 + 0.1)), y1 - y0), 0, 0))
    p.col((0.06, 0.06, 0.85), (-1.0, 0.8, 0.85))
    p.col((0.06, 0.06, 0.85), (1.0, 0.8, 0.85))


def coffre_cuivre(p):
    p.boite('bois', (0.8, 0.5, 0.45), (0, 0, 0.225))
    p.cyl('bois', 0.25, 0.8, (-0.4, 0, 0.45), 10, rot=(0, math.pi / 2, 0))
    for x in (-0.3, 0.3):
        p.boite('cuivre', (0.06, 0.52, 0.47), (x, 0, 0.24))
    p.boite('cuivre_vert', (0.1, 0.02, 0.1), (0, -0.26, 0.4))
    p.col((0.42, 0.27, 0.35), (0, 0, 0.35))


def tuyaux_cuivre(p):
    for k, (y, z) in enumerate([(-0.15, 0.08), (0, 0.08), (0.15, 0.08), (-0.075, 0.21), (0.075, 0.21)]):
        p.cyl('cuivre' if k % 2 else 'cuivre_vert', 0.07, 1.6 - 0.2 * (k % 2), (-0.8, y, z), 8, rot=(0, math.pi / 2, 0), caps=False)
    p.tore('corde', 0.21, 0.02, (0.3, 0, 0.15), 10, 4, rot=(0, math.pi / 2, 0))


# ===================================================== VIE QUOTIDIENNE (16)
def linge(p):
    for sx in (-1.4, 1.4):
        p.baton('bois', (sx, 0, 0), (sx, 0, 1.6), 0.035)
    p.corde('corde', (-1.4, 0, 1.55), (1.4, 0, 1.55), 0.12, 8, 0.006)
    cols = ['toile_ecrue', 'teinture_indigo', 'toile_ocre', 'teinture_rouge', 'toile_ecrue']
    for i in range(5):
        t = (i + 0.7) / 5.6
        x = -1.4 + 2.8 * t
        z = 1.55 - 0.12 * 4 * t * (1 - t)
        h = 0.35 + 0.15 * (i % 2)
        p.boite(cols[i], (0.34, 0.01, h), (x, 0, z - h / 2))


def banc(p):
    p.boite('osier_clair', (1.4, 0.38, 0.06), (0, 0, 0.42))
    for k in range(4):
        p.boite('osier_fonce', (1.4, 0.02, 0.02), (0, -0.15 + k * 0.1, 0.455))
    for sx in (-0.6, 0.6):
        for sy in (-0.14, 0.14):
            p.cyl('bois', 0.035, 0.4, (sx, sy, 0), 6)
    p.col((0.72, 0.2, 0.23), (0, 0, 0.23))


def table(p):
    p.cyl('bois_clair', 0.6, 0.06, (0, 0, 0.66), 14)
    p.tore('osier_fonce', 0.6, 0.025, (0, 0, 0.69), 14, 4)
    p.cyl('bois', 0.08, 0.66, seg=8)
    p.cyl('bois', 0.35, 0.04, seg=8)
    p.colcyl(0.6, 0.72)


def natte(p):
    p.boite('osier_clair', (1.0, 1.6, 0.04), (0, 0, 0.02))
    for k in range(8):
        p.boite('osier_fonce', (1.0, 0.05, 0.005), (0, -0.7 + k * 0.2, 0.042))
    p.cyl('toile_ecrue', 0.12, 0.8, (-0.4, 0.62, 0.12), 8, rot=(0, math.pi / 2, 0))
    p.boite('toile_ciree', (0.95, 0.7, 0.03), (0, -0.35, 0.055), (0.02, 0, 0))


def lanterne_mat(p):
    p.baton('bois', (0, 0, 0), (0, 0, 2.3), 0.04)
    p.baton('bois', (0, 0, 2.25), (0.35, 0, 2.3), 0.025)
    p.baton('corde', (0.33, 0, 2.29), (0.33, 0, 2.15), 0.006, 3)
    p.boule('mousse', 0.11, (0.33, 0, 2.0), sub=1)
    for z in (1.9, 2.1):
        p.tore('osier_fonce', 0.13, 0.012, (0.33, 0, z), 8, 3)
    for i in range(3):
        an = i * 2.09
        p.baton('osier_fonce', (0.33 + 0.13 * math.cos(an), 0.13 * math.sin(an), 1.9), (0.33 + 0.13 * math.cos(an), 0.13 * math.sin(an), 2.1), 0.008, 3)
    p.ancre('ANC_lanterne_1', (0.33, 0, 2.0))


def lanterne_sol(p):
    p.panier('osier_fonce', 0.14, 0.32, r2=0.1, rangs=3)
    p.boule('mousse', 0.1, (0, 0, 0.17), sub=1)
    p.baton('osier_clair', (-0.1, 0, 0.32), (0, 0, 0.45), 0.01, 3)
    p.baton('osier_clair', (0.1, 0, 0.32), (0, 0, 0.45), 0.01, 3)
    p.ancre('ANC_lanterne_1', (0, 0, 0.25))


def rechaud(p):
    p.cyl('argile', 0.25, 0.35, seg=10, r2=0.2)
    p.cyl('suie', 0.19, 0.02, (0, 0, 0.34), 10)
    p.cyl('cuivre', 0.15, 0.16, (0, 0, 0.36), 10, 0.13)
    p.baton('cuivre', (0.15, 0, 0.48), (0.25, 0, 0.5), 0.012, 4)
    for i in range(4):
        an = i * 1.57
        p.boite('pierre', (0.14, 0.1, 0.08), (0.3 * math.cos(an), 0.3 * math.sin(an), 0.04), (0, 0, an))


def vaisselle(p):
    p.cyl('bois_clair', 0.4, 0.04, (0, 0, 0), 10)
    for k, (x, y) in enumerate([(-0.15, -0.1), (0.15, -0.05), (0, 0.18)]):
        p.cyl('bois', 0.09, 0.07 + 0.02 * k, (x, y, 0.04), 10, 0.12, caps=False)
        p.cyl('bois', 0.09, 0.005, (x, y, 0.04), 10)
    p.baton('bois_clair', (0.2, 0.15, 0.05), (0.35, 0.25, 0.05), 0.012, 4)


def toupies(p):
    for k, (x, y, c) in enumerate([(0, 0, 'teinture_rouge'), (0.25, 0.1, 'teinture_jaune'), (-0.2, 0.18, 'osier_clair')]):
        p.cyl(c, 0.008, 0.06, (x, y, 0), 6, 0.07)
        p.cyl('osier_fonce', 0.07, 0.03, (x, y, 0.06), 10, 0.02)
        p.baton('bois', (x, y, 0.09), (x, y, 0.13), 0.008, 4)


def cerf_volant(p):
    p.baton('bois', (0, 0, 0), (0, 0, 1.6), 0.025)
    p.corde('corde', (0, 0, 1.6), (0.6, 0.2, 1.1), 0.05, 4, 0.004)
    v = [(0, 0, 0.45), (0.3, 0, 0), (0, 0, -0.35), (-0.3, 0, 0)]
    bm = bmesh.new()
    vs = [bm.verts.new(Vector(c) + Vector((0.8, 0.2, 1.4))) for c in v]
    bm.faces.new(vs)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.01)
    p._peindre(kit._obj('cv', bm), 'teinture_jaune')
    p.baton('osier_fonce', (0.8, 0.2, 1.85), (0.8, 0.2, 1.05), 0.008, 3)
    p.baton('osier_fonce', (0.5, 0.2, 1.4), (1.1, 0.2, 1.4), 0.008, 3)
    p.corde('teinture_rouge', (0.8, 0.2, 1.05), (0.8, 0.2, 0.6), 0, 4, 0.01)


def cage_insectes(p):
    p.cyl('bois', 0.16, 0.04, seg=8)
    for i in range(8):
        an = i * math.pi / 4
        p.baton('osier_clair', (0.15 * math.cos(an), 0.15 * math.sin(an), 0.04), (0.1 * math.cos(an), 0.1 * math.sin(an), 0.42), 0.007, 3)
    p.cyl('bois', 0.11, 0.03, (0, 0, 0.42), 8)
    p.tore('corde', 0.04, 0.008, (0, 0, 0.48), 8, 3, rot=(math.pi / 2, 0, 0))
    for k in range(3):
        p.boule('mousse', 0.025, (0.05 * math.cos(k * 2), 0.05 * math.sin(k * 2), 0.15 + 0.08 * k), sub=1)
    p.ancre('ANC_lanterne_1', (0, 0, 0.22))


def ruche(p):
    p.boite('bois', (0.6, 0.6, 0.06), (0, 0, 0.36))
    for sx in (-0.25, 0.25):
        for sy in (-0.25, 0.25):
            p.cyl('bois', 0.03, 0.34, (sx, sy, 0), 6)
    for k in range(5):
        r = 0.3 - k * 0.05
        p.tore('osier_clair' if k % 2 else 'osier_fonce', r, 0.05, (0, 0, 0.42 + k * 0.09), 12, 5)
    p.boule('osier_fonce', 0.08, (0, 0, 0.84), sub=1)
    p.boite('suie', (0.08, 0.04, 0.05), (0, -0.3, 0.45))
    p.col((0.32, 0.32, 0.45), (0, 0, 0.45))


def bac_semis(p):
    p.boite('bois', (1.0, 0.5, 0.25), (0, 0, 0.125))
    p.boite('argile', (0.92, 0.42, 0.02), (0, 0, 0.24))
    for i in range(6):
        for j in range(2):
            p.cyl('feuille_claire', 0.005, 0.12, (-0.38 + i * 0.15, -0.1 + j * 0.2, 0.25), 3, 0.04)
    p.col((0.5, 0.25, 0.13), (0, 0, 0.13))


def tabouret(p):
    p.cyl('osier_clair', 0.18, 0.05, (0, 0, 0.4), 10)
    p.tore('osier_fonce', 0.18, 0.02, (0, 0, 0.44), 10, 4)
    for i in range(3):
        an = i * 2.094
        p.baton('bois', (0.12 * math.cos(an), 0.12 * math.sin(an), 0.4), (0.16 * math.cos(an), 0.16 * math.sin(an), 0), 0.025)


def fontaine_puits(p):
    p.cyl('pierre', 0.8, 0.7, seg=14, caps=False)
    p.cyl('pierre', 0.7, 0.7, seg=14, caps=False)
    p.tore('pierre', 0.75, 0.07, (0, 0, 0.7), 14, 4)
    p.cyl('toile_ciree', 0.7, 0.02, (0, 0, 0.5), 14)
    for sx in (-0.75, 0.75):
        p.baton('bois', (sx, 0, 0.6), (sx, 0, 2.0), 0.06)
    p.baton('bois', (-0.85, 0, 1.9), (0.85, 0, 1.9), 0.05)
    p.cyl('bois_clair', 0.08, 0.4, (-0.2, 0, 1.9), 8, rot=(0, math.pi / 2, 0))
    p.baton('corde', (0, 0, 1.85), (0, 0, 1.2), 0.008, 3)
    p.panier('osier_fonce', 0.1, 0.16, (0, 0, 1.05), rangs=2)
    p.colcyl(0.82, 0.77)


def tableau_rumeurs(p):
    for sx in (-0.8, 0.8):
        p.baton('bois', (sx, 0, 0), (sx, 0, 1.9), 0.05)
    p.boite('bois_clair', (1.7, 0.05, 0.06), (0, 0, 1.85))
    p.boite('bois_clair', (1.7, 0.05, 0.06), (0, 0, 0.75))
    cols = ['teinture_rouge', 'teinture_jaune', 'teinture_indigo', 'corde', 'toile_ecrue', 'cuivre_vert']
    for i in range(10):
        x = -0.68 + i * 0.15
        p.corde(cols[i % 6], (x, 0, 1.82), (x, 0, 0.8), 0, 2, 0.008)
        for k in range(1 + i % 3):
            p.boule(cols[(i + 2) % 6], 0.025, (x, 0, 1.6 - k * 0.22 - 0.05 * (i % 2)), sub=1)
    p.col((0.85, 0.08, 0.95), (0, 0, 0.95))


# ============================================================ NATURE (11)
def saule_jeune(p):
    p.cyl('bois', 0.12, 2.8, seg=8, r2=0.07)
    for i in range(12):
        an = i * 0.52
        a0 = Vector((0, 0, 2.5 + 0.03 * i))
        a1 = a0 + Vector((math.cos(an) * (0.7 + 0.2 * (i % 2)), math.sin(an) * (0.7 + 0.2 * (i % 2)), 0.45))
        p.baton('bois', a0, a1, 0.025, 4)
        p.cyl('feuille' if i % 2 else 'feuille_claire', 0.13, 1.8 - 0.3 * (i % 3), (a1.x, a1.y, a1.z - 1.75 + 0.3 * (i % 3)), 5, 0.05, caps=False)
    p.boule('feuille', 0.7, (0, 0, 3.1), ech=(1, 1, 0.5), sub=1)
    p.colcyl(0.12, 2.5)


def roseaux(p):
    rnd = random.Random(3)
    for i in range(16):
        x, y = rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4)
        h = rnd.uniform(1.0, 1.7)
        dx = rnd.uniform(-0.15, 0.15)
        p.baton('feuille_claire' if i % 3 else 'feuille', (x, y, 0), (x + dx, y, h), 0.012, 3)
        if i % 3 == 0:
            p.cyl('bois', 0.025, 0.18, (x + dx, y, h - 0.05), 5)


def nenuphars(p):
    rnd = random.Random(5)
    for i in range(5):
        x, y = rnd.uniform(-0.7, 0.7), rnd.uniform(-0.7, 0.7)
        r = rnd.uniform(0.15, 0.28)
        p.cyl('feuille', r, 0.015, (x, y, 0), 10)
        if i % 2 == 0:
            p.boule('ivoire', 0.05, (x, y, 0.05), ech=(1, 1, 0.6), sub=1)


def fougere(p):
    for i in range(7):
        an = i * 0.9
        for k in range(4):
            t0, t1 = k / 4, (k + 1) / 4
            P = lambda t: Vector((math.cos(an) * 0.55 * t, math.sin(an) * 0.55 * t, 0.7 * math.sin(t * 2.6) * (1 - 0.2 * t)))
            p.baton('feuille' if i % 2 else 'feuille_claire', P(t0), P(t1), 0.06 * (1 - t0) + 0.01, 3)


def champignon_ombrelle(p):
    for k, (x, y, h, r) in enumerate([(0, 0, 0.9, 0.45), (0.45, 0.2, 0.5, 0.25), (-0.3, 0.35, 0.35, 0.18)]):
        p.cyl('champignon', 0.05 + r * 0.1, h, (x, y, 0), 8, r * 0.12)
        p.cyl('chapeau', r, r * 0.4, (x, y, h - r * 0.1), 12, r * 0.15)
        p.boule('ivoire', r * 0.12, (x + r * 0.4, y, h + r * 0.15), sub=1)
    p.colcyl(0.1, 0.9)


def mousse_coussin(p):
    for k, (x, y, r) in enumerate([(0, 0, 0.4), (0.4, 0.15, 0.28), (-0.3, 0.3, 0.22)]):
        p.boule('feuille_claire' if k % 2 else 'feuille', r, (x, y, 0.0), ech=(1, 1, 0.45), sub=2)
    for k in range(3):
        p.boule('mousse', 0.04, (0.1 * k - 0.1, 0.05 * k, 0.17), sub=1)


def lichen_rocher(p):
    p.boule('pierre', 0.6, (0, 0, 0.3), ech=(1.2, 0.9, 0.7), sub=2)
    for k in range(4):
        an = k * 1.6
        p.boule('lichen', 0.22, (0.55 * math.cos(an), 0.4 * math.sin(an), 0.55), ech=(1, 1, 0.25), sub=1)
    p.col((0.65, 0.5, 0.45), (0, 0, 0.45))


def galets(p):
    rnd = random.Random(8)
    for i in range(7):
        x, y = rnd.uniform(-0.6, 0.6), rnd.uniform(-0.5, 0.5)
        r = rnd.uniform(0.08, 0.2)
        p.boule('pierre' if i % 3 else 'lichen', r, (x, y, r * 0.3), ech=(1.2, 1, 0.55), sub=1)


def bloc_argile(p):
    p.boite('argile', (1.1, 0.8, 0.7), (0, 0, 0.32), (0.05, 0.03, 0.2))
    p.boite('argile', (0.6, 0.5, 0.4), (0.6, 0.4, 0.2), (0, 0.1, 0.6))
    for k in range(3):
        p.boite('toile_ocre', (1.0, 0.02, 0.04), (0, -0.41, 0.15 + 0.17 * k), (0, 0, 0.2))
    p.col((0.6, 0.45, 0.35), (0, 0, 0.35), 0.2)


def souche(p):
    p.cyl('bois', 0.45, 0.6, seg=12, r2=0.38)
    p.cyl('bois_clair', 0.38, 0.01, (0, 0, 0.6), 12)
    for i in range(5):
        an = i * 1.25
        p.baton('bois', (0.3 * math.cos(an), 0.3 * math.sin(an), 0.2), (0.85 * math.cos(an), 0.85 * math.sin(an), 0), 0.1, 5)
    p.boule('chapeau', 0.08, (0.2, -0.35, 0.45), ech=(1, 1, 0.4), sub=1)
    p.colcyl(0.45, 0.6)


def racine_aerienne(p):
    for i in range(4):
        an = i * 1.57 + 0.3
        a0 = Vector((0, 0, 2.2))
        a1 = Vector((math.cos(an) * 0.6, math.sin(an) * 0.6, 1.2))
        a2 = Vector((math.cos(an) * 1.2, math.sin(an) * 1.2, 0))
        p.baton('bois', a0, a1, 0.09, 5)
        p.baton('bois', a1, a2, 0.07, 5)
    p.cyl('bois', 0.2, 0.6, (0, 0, 2.0), 8, 0.1)
    p.boule('lichen', 0.15, (0.3, 0.3, 1.5), ech=(1, 1, 0.4), sub=1)


TOUS = {f.__name__: f for f in [
    panier_petit, panier_grand, hotte, gerbe_osier, tas_gerbes, corde_lovee, metier_tresser, nasse,
    filet_seche, rouleau_toile, pot_resine, chaudron, cuve_teinture, etabli, ratelier_outils,
    maillet_billot, carillon, mobile, banderole, sechoir_gerbes,
    plaque_cuivre, fil_sous_verre, linteau_arche, treillis_hex, cloture_treillis, eclat_arche,
    engrenage, tole_toit, coffre_cuivre, tuyaux_cuivre,
    linge, banc, table, natte, lanterne_mat, lanterne_sol, rechaud, vaisselle, toupies, cerf_volant,
    cage_insectes, ruche, bac_semis, tabouret, fontaine_puits, tableau_rumeurs,
    saule_jeune, roseaux, nenuphars, fougere, champignon_ombrelle, mousse_coussin, lichen_rocher,
    galets, bloc_argile, souche, racine_aerienne]}
FAMILLE = {}
for k, n in enumerate(TOUS):
    FAMILLE[n] = ('artisanat' if k < 20 else 'recuperation' if k < 30 else 'quotidien' if k < 46 else 'nature')


def construire(nom):
    K.neuf(); _m.clear()
    p = Prop(nom)
    TOUS[nom](p)
    lod0 = kit.joindre(p.pieces, 'LOD0')
    # Le pivot au sol : on vérifie seulement (les props sont construits posés à z = 0).
    lod1 = kit.lod(lod0, 'LOD1', 0.5)
    lod2 = kit.lod(lod0, 'LOD2', 0.2)
    rac = kit.racine(f'claie_prop_{nom}')
    rac['famille'] = FAMILLE[nom]
    for o in (lod0, lod1, lod2): o.parent = rac
    for i, c in enumerate(p.cols):
        if c[0] == 'box':
            kit.col_box(f'COL_box_{i + 1}', c[1], Vector(c[2]), c[3], rac)
        else:
            kit.col_cyl(f'COL_cyl_{i + 1}', c[1], c[2], Vector(c[3]), rac)
    for n, pos in p.ancres:
        kit.ancre(n, Vector(pos), 0, rac)
    print('TRIS', nom, kit.tris(lod0), kit.tris(lod1), kit.tris(lod2))
    return rac, (lod0, lod1, lod2)


if __name__ == '__main__':
    import newship_export as ne  # noqa: F401  (chargé par s2kit)
    for nom in TOUS:
        if VOULUS and nom not in VOULUS: continue
        rac, lods = construire(nom)
        K.exporter(rac, 'prop', OUT)
        if SH != '-':
            K.captures(rac, lods, SH, Vector((0, 0, 0.6)), 4.5, vues=((35, 20),))
