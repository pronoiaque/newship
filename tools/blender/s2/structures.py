"""Structures du lot S2 : plateforme sur pilotis, passerelle, pont de corde, nacelle, ascenseur à
contrepoids, la Hune, la Rampe d'envol, moulin à aubes, moulin à brises, tour aux lanternes.
blender -b --python structures.py -- <sortie_glb> <captures> [noms…]"""
import bpy, bmesh, sys, math, os
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
OUT, SH = a[0], a[1]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import s2kit as K
from s2kit import kit, ZP, Z0, EP

def porte_cadre(y, z, pieces, larg=0.8, haut=1.5, x=0.0):
    pieces += [kit.boite('jg', (0.08, 0.12, haut), Vector((x - larg / 2 - 0.04, y, z + haut / 2))),
               kit.boite('jd', (0.08, 0.12, haut), Vector((x + larg / 2 + 0.04, y, z + haut / 2))),
               kit.boite('li', (larg + 0.24, 0.12, 0.1), Vector((x, y, z + haut + 0.05)))]

def trou_porte(z0, demi_angle=12.5, haut=1.5):
    return lambda c: abs(math.degrees(math.atan2(c.x, -c.y))) < demi_angle and c.z < z0 + haut

# ---------------------------------------------------------------- plateforme
def plateforme():
    K.neuf(); nom = 'claie_plateforme'
    deck, cd = K.plancher_lattes('deck', 4.4, 4.4, ZP)
    pieces = [deck]
    PIL = K.pilotis([(sx * 1.9, sy * 1.9) for sx in (-1, 1) for sy in (-1, 1)] + [(0, 1.9), (0, -1.9)], r=0.12)
    pieces += [o for _, o in PIL]
    objs, cr, bas = K.rampe('rampe', 0, -2.2, ZP)
    pieces += objs
    for (x, y) in ((2.2, 2.2), (-2.2, 2.2)):
        pieces.append(K.baton('pot', (x, y, ZP), (x, y, ZP + 1.0), 0.05))
    pieces.append(K.baton('mat', (2.0, -2.0, ZP), (2.0, -2.0, ZP + 2.2), 0.05))
    pieces += K.lanterne((2.0, -2.0, ZP + 2.15))
    for i in range(8):   # lattes visibles
        pieces.append(K.baton('latte', (-2.2, -2.2 + i * 0.6, ZP + 0.01), (2.2, -2.2 + i * 0.6, ZP + 0.01), 0.03, 4))
    rac, lods = K.finir(nom, pieces)
    d, c, rz = cd; kit.col_box('COL_box_deck', d, c, rz, rac)
    for i, (c, _) in enumerate(PIL): kit.col_cyl(f'COL_cyl_pilotis_{i+1}', 0.12, Z0, c, rac)
    d, c, rx = cr; kit.col_box('COL_box_rampe', d, c, 0, rac, rotx=rx)
    kit.col_cyl('COL_cyl_pied_rampe', 0.08, 0.3, bas, rac)
    kit.ancre('ANC_lanterne_1', Vector((2.0, -2.0, ZP + 2.15)), 0, rac)
    K.captures(rac, lods, SH, (0, -3, 2.5), 16, vann=(0.8, -9, 0))
    K.exporter(rac, 'decor', OUT)

# ---------------------------------------------------------------- passerelle / pont
def tablier(nom, L, fleche, larg, n_seg, cat):
    K.neuf()
    pieces = []; cols = []
    z = lambda y: ZP - fleche * (1 - (2 * y / L) ** 2)
    nl = int(L / 0.35)
    for i in range(nl + 1):
        y = -L / 2 + i * L / nl
        pieces.append(kit.boite('planche', (larg, 0.28, 0.06), Vector((0, y, z(y) - 0.03))))
    for sx in (-1, 1):
        pieces.append(K.corde('main', (sx * larg / 2, -L / 2, ZP + 1.0), (sx * larg / 2, L / 2, ZP + 1.0), fleche + 0.25, 12, 0.025))
        pieces.append(K.corde('porteur', (sx * larg / 2, -L / 2, ZP - 0.05), (sx * larg / 2, L / 2, ZP - 0.05), fleche, 12, 0.03))
        for y in (-L / 2 + 0.15, L / 2 - 0.15):
            pieces.append(K.baton('pot', (sx * larg / 2, y, ZP - 0.1), (sx * larg / 2, y, ZP + 1.05), 0.05))
    for k in range(0, 13):
        y = -L / 2 + k * L / 12
        for sx in (-1, 1):
            pieces.append(K.baton('suspente', (sx * larg / 2, y, z(y)), (sx * larg / 2, y, ZP + 1.0 - (fleche + 0.25) * (1 - (2 * y / L) ** 2)), 0.012, 3))
    rac, lods = K.finir(nom, pieces)
    for s in range(n_seg):   # segments de collision qui suivent la flèche
        y0 = -L / 2 + s * L / n_seg; y1 = y0 + L / n_seg
        p0 = Vector((0, y0, z(y0))); p1 = Vector((0, y1, z(y1)))
        d = p1 - p0; ang = math.atan2(d.z, d.y)
        nrm = Vector((0, -math.sin(ang), math.cos(ang)))
        kit.col_box(f'COL_box_tablier_{s+1}', (larg / 2, d.length / 2 + 0.02, 0.03), (p0 + p1) / 2 - nrm * 0.03, 0, rac, rotx=ang)
    K.captures(rac, lods, SH, (0, 0, ZP), L * 1.3, vann=(0, 0, ZP - fleche), vues=((60, 20), (10, 8)))
    K.exporter(rac, cat, OUT)

# ---------------------------------------------------------------- nacelle
def nacelle():
    K.neuf(); nom = 'claie_nacelle'
    RN = 2.6
    sol = kit.cylindre('sol', RN, 0.2, 24, z0=-0.2, caps=True)
    paroi = K.paroi_cyl('paroi', RN, 0.0, 1.0, seg=32, rangs=6, amp=0.025)
    fond = K.paroi_cyl('fond', RN * 0.4, -1.2, 1.0, seg=24, rangs=5, r_haut=RN, amp=0.025)
    pieces = [sol, paroi, fond]
    for i in range(4):
        an = i * math.pi / 2 + math.pi / 4
        pieces.append(K.baton('suspente', (math.cos(an) * RN, math.sin(an) * RN, 1.0), (0, 0, 7.0), 0.03, 4))
    pieces += [K.baton('crochet', (0, 0, 7.0), (0, 0, 8.0), 0.06)] + K.lanterne((0, 0, 3.0))
    rac, lods = K.finir(nom, pieces)
    kit.col_cyl('COL_cyl_sol', RN, 0.2, Vector((0, 0, -0.2)), rac)
    K.col_paroi(rac, 'paroi', RN, 0.0, 1.0, 10)
    kit.ancre('ANC_lanterne_1', Vector((0, 0, 3.0)), 0, rac)
    kit.ancre('ANC_support_1', Vector((1.0, 0, 0)), 0, rac)
    K.captures(rac, lods, SH, (0, 0, 2), 14, vann=(0.8, 0, 0))
    K.exporter(rac, 'maison', OUT)

# ---------------------------------------------------------------- ascenseur
HA = 48.0
def ascenseur():
    K.neuf(); nom = 'claie_ascenseur'
    pieces = []
    C = 0.95
    for sx in (-1, 1):
        for sy in (-1, 1):
            pieces.append(K.baton('montant', (sx * C, sy * C, 0), (sx * C, sy * C, HA + 1.5), 0.09, 6))
    for k in range(0, int(HA / 3) + 1):     # entretoises en croix
        z = k * 3.0
        for (a0, a1) in (((-C, -C), (C, -C)), ((C, -C), (C, C)), ((C, C), (-C, C)), ((-C, C), (-C, -C))):
            pieces.append(K.baton('trav', (a0[0], a0[1], z), (a1[0], a1[1], z), 0.05, 4))
        if k % 2 == 0 and z + 3 <= HA:
            pieces.append(K.baton('diag', (-C, C, z), (C, C, z + 3), 0.035, 4))
            pieces.append(K.baton('diag', (C, -C, z), (-C, -C, z + 3), 0.035, 4))
    cab = K.paroi_cyl('cabine', 0.75, 0.15, 2.0, seg=16, rangs=5, trou=trou_porte(0.15, 32), amp=0.012)
    toitc = kit.cylindre('toit_cab', 0.82, 0.1, 16, z0=2.2, caps=True)
    pieces += [cab, toitc, kit.cylindre('sol_cab', 0.8, 0.15, 16, caps=True)]
    pieces.append(kit.boite('contrepoids', (0.5, 0.35, 1.2), Vector((0, C - 0.25, HA * 0.6))))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.7, minor_radius=0.08, major_segments=16, minor_segments=5,
                                     location=(0, 0, HA + 1.2), rotation=(0, math.pi / 2, 0))
    poulie = bpy.context.active_object; bpy.ops.object.transform_apply(location=True, rotation=True); pieces.append(poulie)
    pieces.append(K.baton('cable', (0, 0, 2.3), (0, 0, HA + 1.2), 0.02, 3))
    haut, ch = K.plancher_lattes('palier', 2.2, 2.4, HA, Vector((0, 0.1, 0)))
    pieces.append(haut)
    pieces += K.lanterne((C, -C, HA + 1.4)) + K.lanterne((C, -C, 2.6))
    rac, lods = K.finir(nom, pieces)
    for sx in (-1, 1):
        for sy in (-1, 1):
            kit.col_cyl(f'COL_cyl_montant_{sx+1}{sy+1}', 0.1, HA + 1.5, Vector((sx * C, sy * C, 0)), rac)
    kit.col_cyl('COL_cyl_sol_cabine', 0.8, 0.15, Vector((0, 0, 0)), rac)
    d, c, rz = ch; kit.col_box('COL_box_palier', d, c, rz, rac)
    kit.ancre('ANC_porte_bas', Vector((0, -0.8, 0.15)), 0, rac)
    kit.ancre('ANC_porte_haut', Vector((0, 1.25, HA)), math.pi, rac)
    kit.ancre('ANC_support_haut', Vector((0, 7.0, HA)), 0, rac)
    K.captures(rac, lods, SH, (0, 0, HA / 2), 75, vann=(0.8, -2.0, 0), vues=((35, 10),))
    K.exporter(rac, 'batiment', OUT)

# ---------------------------------------------------------------- la Hune
def hune():
    K.neuf(); nom = 'claie_hune'
    RH = 4.5
    sol = kit.cylindre('sol', RH, 0.25, 32, z0=-0.25, caps=True)
    balcon, cb = K.plancher_lattes('balcon', 2.6, 1.9, 0.0, Vector((0, -RH - 0.75, 0)), ep=0.25)
    # nasse renversée : panse qui s'élargit puis goulot en entonnoir vers le haut
    panse = K.paroi_cyl('panse', RH, 0.0, 3.0, seg=48, rangs=10, r_haut=RH + 0.8, trou=trou_porte(0.0, 10.5), amp=0.03)
    epaule = K.paroi_cyl('epaule', RH + 0.8, 3.0, 2.6, seg=48, rangs=8, r_haut=2.2, amp=0.03)
    goulot = K.paroi_cyl('goulot', 2.2, 5.6, 1.6, seg=32, rangs=5, r_haut=1.6, amp=0.025)
    entonnoir = K.paroi_cyl('entonnoir', 1.6, 7.2, 1.2, seg=32, rangs=4, r_haut=2.6, amp=0.025)
    pieces = [sol, balcon, panse, epaule, goulot, entonnoir]
    for i in range(10):      # poutres porteuses sous le plancher
        an = i / 10 * 2 * math.pi
        pieces.append(K.baton('poutre', (math.cos(an) * RH, math.sin(an) * RH, -0.25), (math.cos(an) * 0.8, math.sin(an) * 0.8, -4.0), 0.12, 5))
    # lunette de laiton sur trépied, vitrine, maquette du système (anneaux et perles)
    lp = Vector((2.0, 1.2, 0))
    for i in range(3):
        an = i * 2.09
        pieces.append(K.baton('trepied', lp + Vector((math.cos(an) * 0.35, math.sin(an) * 0.35, 0)), lp + Vector((0, 0, 1.0)), 0.025, 4))
    pieces.append(K.baton('lunette', lp + Vector((-0.4, -0.3, 1.0)), lp + Vector((0.5, 0.4, 1.5)), 0.08, 8))
    pieces.append(kit.boite('vitrine', (1.2, 0.6, 0.9), Vector((-2.4, 1.2, 0.45))))
    for k, r in enumerate((0.3, 0.5, 0.75)):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.012, major_segments=20, minor_segments=3, location=(0, 0, 2.2 - k * 0.05))
        pieces.append(bpy.context.active_object); bpy.ops.object.transform_apply(location=True)
    pieces.append(K.baton('fil', (0, 0, 2.2), (0, 0, 5.4), 0.01, 3))
    pieces += K.lanterne((0, 0, 3.0)) + K.lanterne((1.1, -RH - 1.5, 1.9))
    pieces.append(K.baton('mat_lant', (1.1, -RH - 1.5, 0), (1.1, -RH - 1.5, 2.0), 0.05))
    porte_cadre(-RH, 0.0, pieces)
    rac, lods = K.finir(nom, pieces)
    kit.col_cyl('COL_cyl_sol', RH, 0.25, Vector((0, 0, -0.25)), rac)
    d, c, rz = cb; kit.col_box('COL_box_balcon', d, c, rz, rac)
    K.col_paroi(rac, 'paroi', RH + 0.3, 0.0, 3.0, 14, sans=(0,))
    kit.col_box('COL_box_vitrine', (0.6, 0.3, 0.45), Vector((-2.4, 1.2, 0.45)), 0, rac)
    kit.ancre('ANC_porte_1', Vector((0, -RH, 0)), 0, rac)
    kit.ancre('ANC_lanterne_1', Vector((0, 0, 3.0)), 0, rac)
    kit.ancre('ANC_vitrine_1', Vector((-2.4, 1.2, 0.9)), 0, rac)
    K.captures(rac, lods, SH, (0, 0, 2.5), 22, vann=(0.6, -RH - 1.0, 0))
    K.exporter(rac, 'batiment', OUT)

# ---------------------------------------------------------------- la Rampe d'envol
def rampe_envol():
    K.neuf(); nom = 'claie_rampe_envol'
    L, LARG, H = 30.0, 5.0, 7.0
    ang = math.atan2(H, L)
    pieces = []; cols = []
    tab = K.planche('tablier', (LARG, math.hypot(L, H), 0.2), Vector((0, L / 2, H / 2 - 0.1)), rotx=ang)
    pieces.append(tab)
    n = int(math.hypot(L, H) / 0.5)
    for i in range(n + 1):    # brins tressés transversaux
        t = i / n
        pieces.append(K.baton('brin', (-LARG / 2, t * L, t * H + 0.03), (LARG / 2, t * L, t * H + 0.03), 0.04, 4))
    pieds = []
    for k in range(1, 7):     # chevalets
        y = k * L / 7; z = y * H / L
        for sx in (-1, 1):
            pieces.append(K.baton('pied', (sx * LARG / 2 * 1.1, y, 0), (sx * LARG / 2, y, z - 0.2), 0.12, 6))
            pieds.append(Vector((sx * LARG / 2 * 1.1, y, 0)))
        pieces.append(K.baton('trav', (-LARG / 2, y, z * 0.5), (LARG / 2, y, z * 0.5), 0.07, 4))
    for sx in (-1, 1):
        pieces.append(K.corde('garde', (sx * LARG / 2, 0, 1.0), (sx * LARG / 2, L, H + 1.0), 0.3, 12, 0.03))
    # manche à air
    pieces.append(K.baton('mat', (LARG / 2 + 1, L, 0), (LARG / 2 + 1, L, H + 4), 0.07))
    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.4, radius2=0.15, depth=1.8, location=(LARG / 2 + 1.9, L, H + 3.6), rotation=(0, math.pi / 2, 0))
    m = bpy.context.active_object; bpy.ops.object.transform_apply(location=True, rotation=True); pieces.append(m)
    # hangar-panier au pied
    hg = K.paroi_cyl('hangar', 2.6, 0.0, 2.6, seg=40, rangs=8, trou=trou_porte(0.0, 10), amp=0.025)
    hg.location = (-7.0, 3.0, 0); bpy.ops.object.select_all(action='DESELECT')
    with bpy.context.temp_override(object=hg, active_object=hg, selected_editable_objects=[hg]):
        bpy.ops.object.transform_apply(location=True)
    pieces.append(hg)
    from maisons_toit import toit_conique
    pieces.append(toit_conique('toit_hangar', 3.0, 2.0, 2.45, Vector((-7.0, 3.0, 0))))
    pieces += K.lanterne((-7.0 + 0.8, 3.0 - 2.9, 2.0))
    rac, lods = K.finir(nom, pieces)
    nrm = Vector((0, -math.sin(ang), math.cos(ang)))
    kit.col_box('COL_box_tablier', (LARG / 2, math.hypot(L, H) / 2, 0.1), Vector((0, L / 2, H / 2)) - nrm * 0.1, 0, rac, rotx=ang)
    for i, p in enumerate(pieds): kit.col_cyl(f'COL_cyl_pied_{i+1}', 0.12, 0.5, p, rac)
    kit.col_cyl('COL_cyl_pied_depart', 0.1, 0.2, Vector((0, 0.2, 0)), rac)
    K.col_paroi_centre(rac, 'hangar', Vector((-7.0, 3.0, 0)), 2.6, 0.0, 2.6, 12, sans=(0,))
    kit.ancre('ANC_porte_hangar', Vector((-7.0, 3.0 - 2.6, 0)), 0, rac)
    kit.ancre('ANC_envol_1', Vector((0, L, H)), 0, rac)
    # Origine au milieu : un prefab rigide de 30 m épouse mieux la courbure d'Osier (R = 400 m).
    for o in rac.children:
        o.location.y -= L / 2
    K.captures(rac, lods, SH, (0, L / 2, 3), 45, vann=(1.5, -1.5, 0))
    K.exporter(rac, 'batiment', OUT)

# ---------------------------------------------------------------- moulins et tour
def maisonnette(rac_pieces, c, r, h, nom):
    p = K.paroi_cyl(nom, r, 0.0, h, seg=40, rangs=8, trou=trou_porte(0.0, 13), amp=0.025)
    p.location = c
    with bpy.context.temp_override(object=p, active_object=p, selected_editable_objects=[p]):
        bpy.ops.object.transform_apply(location=True)
    rac_pieces.append(p)
    rac_pieces.append(kit.cylindre(nom + '_sol', r, 0.12, 20, z0=0, caps=True, centre=c))
    porte_cadre(c.y - r, 0.12, rac_pieces, x=c.x)

def moulin_aubes():
    K.neuf(); nom = 'claie_moulin_aubes'
    pieces = []
    from maisons_toit import toit_conique
    maisonnette(pieces, Vector((0, 0, 0)), 2.4, 2.6, 'murs')
    pieces.append(toit_conique('toit', 2.9, 2.2, 2.55, Vector((0, 0, 0))))
    RW, X = 2.6, 4.2           # roue côté +X (dans la rivière)
    for i in range(12):
        an = i / 12 * 2 * math.pi
        p = Vector((X, math.cos(an) * RW, 1.4 + math.sin(an) * RW))
        pieces.append(K.baton('rayon', (X, 0, 1.4), p, 0.05, 4))
        pieces.append(kit.boite('aube', (0.9, 0.08, 0.5), p))
    for dx in (-0.4, 0.4):
        bpy.ops.mesh.primitive_torus_add(major_radius=RW, minor_radius=0.06, major_segments=24, minor_segments=4, location=(X + dx, 0, 1.4), rotation=(0, math.pi / 2, 0))
        pieces.append(bpy.context.active_object); bpy.ops.object.transform_apply(location=True, rotation=True)
    pieces.append(K.baton('axe', (1.8, 0, 1.4), (X + 0.8, 0, 1.4), 0.12))
    pieces.append(K.baton('chevalet', (X + 0.8, 0, -0.5), (X + 0.8, 0, 1.4), 0.12))
    pieces += K.lanterne((0.9, -2.7, 2.0))
    rac, lods = K.finir(nom, pieces)
    K.col_paroi_centre(rac, 'mur', Vector((0, 0, 0)), 2.4, 0.0, 2.6, 12, sans=(0,))
    kit.col_cyl('COL_cyl_sol', 2.4, 0.12, Vector((0, 0, 0)), rac)
    kit.ancre('ANC_porte_1', Vector((0, -2.4, 0.12)), 0, rac)
    kit.ancre('ANC_lanterne_1', Vector((0.9, -2.7, 2.0)), 0, rac)
    K.captures(rac, lods, SH, (1.5, 0, 2), 16, vann=(0.8, -3.6, 0))
    K.exporter(rac, 'batiment', OUT)

def moulin_brises():
    K.neuf(); nom = 'claie_moulin_brises'
    pieces = []
    tour = K.paroi_cyl('tour', 2.6, 0.0, 9.0, seg=40, rangs=18, r_haut=1.8, trou=trou_porte(0.0, 12), amp=0.03)
    pieces += [tour, kit.cylindre('sol', 2.6, 0.12, 20, caps=True)]
    porte_cadre(-2.6, 0.12, pieces)
    from maisons_toit import toit_conique
    pieces.append(toit_conique('toit', 2.3, 2.2, 1.8, Vector((0, 0, 8.8))))
    hub = Vector((0, -2.3, 8.2))
    pieces.append(K.baton('arbre', (0, 0, 8.2), hub, 0.15))
    for i in range(4):
        an = i * math.pi / 2 + 0.3
        bout = hub + Vector((math.cos(an) * 6.5, 0, math.sin(an) * 6.5))
        pieces.append(K.baton('vergue', hub, bout, 0.08))
        perp = Vector((-math.sin(an), 0, math.cos(an)))
        bm = bmesh.new()
        vs = [bm.verts.new(hub + (bout - hub) * 0.2), bm.verts.new(bout), bm.verts.new(bout + perp * 1.3), bm.verts.new(hub + (bout - hub) * 0.2 + perp * 0.9)]
        bm.faces.new(vs); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.03)
        pieces.append(kit._obj('aile', bm))
    pieces += K.lanterne((1.0, -2.95, 2.0))
    rac, lods = K.finir(nom, pieces)
    K.col_paroi_centre(rac, 'mur', Vector((0, 0, 0)), 2.5, 0.0, 6.0, 12, sans=(0,))
    kit.col_cyl('COL_cyl_sol', 2.6, 0.12, Vector((0, 0, 0)), rac)
    kit.ancre('ANC_porte_1', Vector((0, -2.6, 0.12)), 0, rac)
    kit.ancre('ANC_lanterne_1', Vector((1.0, -2.95, 2.0)), 0, rac)
    K.captures(rac, lods, SH, (0, 0, 6), 30, vann=(0.8, -3.8, 0))
    K.exporter(rac, 'batiment', OUT)

def tour_lanternes():
    K.neuf(); nom = 'claie_tour_lanternes'
    H = 18.0
    pieces = []
    for i in range(6):     # treillis tressé hexagonal qui s'affine
        an = i / 6 * 2 * math.pi; an2 = (i + 1) / 6 * 2 * math.pi
        b = Vector((math.cos(an) * 2.4, math.sin(an) * 2.4, 0)); t = Vector((math.cos(an) * 1.1, math.sin(an) * 1.1, H))
        pieces.append(K.baton('arete', b, t, 0.12, 6))
        for k in range(0, 9):
            z0 = k * H / 9; z1 = (k + 1) * H / 9
            r0 = 2.4 - 1.3 * z0 / H; r1 = 2.4 - 1.3 * z1 / H
            pieces.append(K.baton('croix', (math.cos(an) * r0, math.sin(an) * r0, z0), (math.cos(an2) * r1, math.sin(an2) * r1, z1), 0.04, 4))
            pieces.append(K.baton('anneau', (math.cos(an) * r1, math.sin(an) * r1, z1), (math.cos(an2) * r1, math.sin(an2) * r1, z1), 0.05, 4))
    couronne = K.paroi_cyl('couronne', 1.6, H, 1.4, seg=24, rangs=4, r_haut=1.9, amp=0.02)
    pieces.append(couronne)
    from maisons_toit import toit_conique
    pieces.append(toit_conique('chapeau', 2.2, 1.6, 0.0, Vector((0, 0, H + 1.4))))
    for i in range(6):
        an = i / 6 * 2 * math.pi + 0.5
        pieces += K.lanterne((math.cos(an) * 1.75, math.sin(an) * 1.75, H + 1.2))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.7, location=(0, 0, H + 0.8))
    m = bpy.context.active_object; bpy.ops.object.transform_apply(location=True); m.data.materials.append(K.M('mousse')); pieces.append(m)
    rac, lods = K.finir(nom, pieces)
    for i in range(6):
        an = i / 6 * 2 * math.pi
        kit.col_cyl(f'COL_cyl_pied_{i+1}', 0.15, 3.0, Vector((math.cos(an) * 2.4, math.sin(an) * 2.4, 0)), rac)
    kit.ancre('ANC_lanterne_1', Vector((0, 0, H + 0.8)), 0, rac)
    K.captures(rac, lods, SH, (0, 0, H / 2), 40, vann=(3.0, -2.0, 0))
    K.exporter(rac, 'batiment', OUT)

TOUS = {'plateforme': plateforme,
        'passerelle': lambda: tablier('claie_passerelle_6', 6.6, 0.05, 1.6, 2, 'decor'),
        'pont': lambda: tablier('claie_pont_corde_12', 12.6, 0.35, 1.4, 6, 'decor'),
        'nacelle': nacelle, 'ascenseur': ascenseur, 'hune': hune, 'rampe': rampe_envol,
        'moulin_aubes': moulin_aubes, 'moulin_brises': moulin_brises, 'tour': tour_lanternes}
for n in (a[2:] or list(TOUS)):
    TOUS[n]()
