"""Maisons-paniers sur pilotis, 4 toits (a conique, b dôme, c chapeau à large bord, d pagode).
Terrasse devant la porte (-Y) et rampe-escalier tressée jusqu'au sol (pente 28°).
blender -b --python maisons.py -- <sortie_glb> <captures> [a b c d]"""
import bpy, bmesh, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
OUT, SH = a[0], a[1]
VARIANTES = a[2:] or ['a', 'b', 'c', 'd']
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import s2kit as K
from s2kit import kit, tressage, ZP, Z0, EP

RM, HM = 1.9, 2.0
PORTE_L, PORTE_H = 0.8, 1.5
FEN_Z, FEN_R = ZP + 1.15, 0.3
TY0, TY1 = -1.75, -3.6          # terrasse : de y=-1,75 à -3,6

def trou(c):
    ang = math.degrees(math.atan2(c.x, -c.y))
    if abs(ang) < 12.5 and c.z < ZP + PORTE_H: return True
    if c.x > 0 and (Vector((0, c.y, c.z)) - Vector((0, 0, FEN_Z))).length < FEN_R: return True
    return False

def toit_profil(nom, prof, seg=48, amp=0.035):
    """Toit de révolution : prof = [(r, z), ...] du bas vers le haut."""
    bm = bmesh.new(); rings = []
    for (r, z) in prof:
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
    for j in range(len(rings) - 1):
        for i in range(seg):
            bm.faces.new((rings[j][i], rings[j][(i + 1) % seg], rings[j + 1][(i + 1) % seg], rings[j + 1][i]))
    top = bm.verts.new((0, 0, prof[-1][1] + 0.12))
    for i in range(seg):
        bm.faces.new((rings[-1][i], rings[-1][(i + 1) % seg], top))
    o = kit._obj(nom, bm)
    K.uv_cyl(o, ru=30.0, rv=2.2)
    zs = [z for _, z in prof]
    tressage.appliquer(o, 'cyl', ns=24, nt=len(prof) / max(0.5, max(zs) - min(zs)) * 0.5, amp=amp, subdiv=0)
    K.appliquer_mod(o, 'SOLIDIFY', thickness=0.05)
    return o

ZT = ZP + HM - 0.15
def toit(v):
    if v == 'a':   # cône
        return [toit_profil('toit', [(2.45 * (1 - j / 10), ZT + 2.2 * j / 10) for j in range(10)])]
    if v == 'b':   # dôme en bulbe + épi
        prof = [(2.3 * math.cos(t) * (1 + 0.12 * math.sin(2 * t)), ZT + 2.0 * math.sin(t)) for t in [k / 10 * math.pi / 2 * 0.95 for k in range(11)]]
        return [toit_profil('toit', prof), K.baton('epi', (0, 0, ZT + 1.9), (0, 0, ZT + 3.0), 0.05)]
    if v == 'c':   # chapeau : large bord relevé, calotte basse
        prof = [(3.1, ZT + 0.35), (2.7, ZT + 0.1), (2.2, ZT + 0.25)] + [(2.0 * (1 - j / 7), ZT + 0.45 + 1.1 * (j / 7) ** 0.8) for j in range(7)]
        return [toit_profil('toit', prof)]
    if v == 'd':   # pagode : deux cônes étagés
        bas = toit_profil('toit_bas', [(2.6, ZT), (2.1, ZT + 0.7), (1.4, ZT + 1.1)])
        haut = toit_profil('toit_haut', [(1.7, ZT + 1.0), (1.0, ZT + 1.9), (0.5, ZT + 2.4), (0.15, ZT + 2.8)])
        return [bas, haut, K.paroi_cyl('lanternon', 0.6, ZT + 0.9, 0.6, seg=16, rangs=3, amp=0.01)]

def maison(v):
    K.neuf()
    nom = f'claie_maison_panier_{v}'
    murs = K.paroi_cyl('murs', RM, ZP, HM, seg=60, rangs=16, trou=trou)
    pieces = [murs] + toit(v)
    disque = kit.cylindre('plancher', 2.2, EP, 24, z0=Z0, caps=True)
    terr, col_terr = K.plancher_lattes('terrasse', 2.6, TY0 - TY1, ZP, Vector((0, (TY0 + TY1) / 2, 0)))
    pieces += [disque, terr]
    PIL = K.pilotis([(math.cos(a) * 1.6, math.sin(a) * 1.6) for a in [i / 6 * 2 * math.pi + math.pi / 6 for i in range(6)]]
                    + [(-1.1, TY1 + 0.2), (1.1, TY1 + 0.2)])
    pieces += [o for _, o in PIL]
    objs, col_r, bas, rails = K.rampe('rampe', 0, TY1, ZP)
    pieces += objs
    # cadre de porte, fenêtre ronde, garde-corps de terrasse (cordes)
    pieces += [kit.boite('jambage_g', (0.08, 0.12, PORTE_H), Vector((-PORTE_L / 2 - 0.04, -RM, ZP + PORTE_H / 2))),
               kit.boite('jambage_d', (0.08, 0.12, PORTE_H), Vector((PORTE_L / 2 + 0.04, -RM, ZP + PORTE_H / 2))),
               kit.boite('linteau', (PORTE_L + 0.24, 0.12, 0.1), Vector((0, -RM, ZP + PORTE_H + 0.05)))]
    bpy.ops.mesh.primitive_torus_add(major_radius=FEN_R + 0.03, minor_radius=0.045, major_segments=14, minor_segments=5,
                                     location=(RM + 0.02, 0, FEN_Z), rotation=(0, math.pi / 2, 0))
    fen = bpy.context.active_object; fen.name = 'fenetre'
    bpy.ops.object.transform_apply(location=True, rotation=True)
    pieces.append(fen)
    # Garde-corps de terrasse : planches pleines avec collision (côtés, et avant hors de la rampe).
    GC = []
    for sx in (-1, 1):
        GC.append(((0.04, (TY0 - TY1) / 2, 0.45), Vector((sx * 1.3, (TY0 + TY1) / 2, ZP + 0.45))))
        GC.append(((0.25, 0.04, 0.45), Vector((sx * 1.1, TY1, ZP + 0.45))))
        pieces.append(K.baton(f'gc_pot_{sx}', (sx * 1.3, TY1, ZP), (sx * 1.3, TY1, ZP + 0.95), 0.04))
    for i, (d, c) in enumerate(GC):
        pieces.append(kit.boite(f'gc_{i}', (d[0] * 2, d[1] * 2, d[2] * 2), c))
    ANC_L = Vector((0.75, -RM - 0.25, ZP + 1.8))
    pieces += K.lanterne(ANC_L)
    pieces.append(kit.boite('potence', (0.04, 0.3, 0.04), ANC_L + Vector((0, 0.13, 0.02))))
    rac, lods = K.finir(nom, pieces)
    # COL_*
    kit.col_cyl('COL_cyl_plancher', 2.2, EP, Vector((0, 0, Z0)), rac)
    d, c, rz = col_terr; kit.col_box('COL_box_terrasse', d, c, rz, rac)
    for i, (c, _) in enumerate(PIL):
        kit.col_cyl(f'COL_cyl_pilotis_{i+1}', 0.1, Z0, c, rac)
    K.col_rampe(rac, col_r, rails)
    for i, (d, c) in enumerate(GC):
        kit.col_box(f'COL_box_garde_{i + 1}', d, c, 0, rac)
    kit.col_cyl('COL_cyl_pied_rampe', 0.08, 0.3, bas, rac)
    K.col_paroi(rac, 'mur', RM, ZP, HM, 12, sans=(0,))
    for sx, n in ((-1, 'g'), (1, 'd')):
        kit.col_box(f'COL_box_mur_porte_{n}', (0.12, 0.05, HM / 2), Vector((sx * 0.55, -RM + 0.06, ZP + HM / 2)), 0, rac)
    kit.col_box('COL_box_mur_linteau', (0.45, 0.05, (HM - PORTE_H) / 2), Vector((0, -RM, ZP + PORTE_H + (HM - PORTE_H) / 2)), 0, rac)
    kit.ancre('ANC_porte_1', Vector((0, -RM, ZP)), 0, rac)
    kit.ancre('ANC_lanterne_1', ANC_L, 0, rac)
    kit.ancre('ANC_assise_1', Vector((0, 0.9, ZP)), math.pi, rac)
    kit.ancre('ANC_support_1', Vector((1.0, 0.6, ZP)), 0, rac)
    K.captures(rac, lods, SH, (0, -2.5, 3.0), 17, vann=(0.8, TY1 - 6.0, 0))
    K.exporter(rac, 'maison', OUT)

for v in VARIANTES:
    maison(v)
