"""Maison-panier prototype (kit claie) : pilotis, plancher, murs tressés, toit conique tressé (GN),
porte 1,5 x 0,8 m, fenêtre ronde, échelle, lanterne de mousse sur ANC_lanterne_1, COL_*, LOD0/1/2.
blender -b --python maison_build.py -- <py> <sortie_dir> <captures_dir>"""
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix
a = sys.argv[sys.argv.index('--') + 1:]
PY, OUT, SH = a
sys.path.insert(0, PY)
import tressage, rendutil as R, kit
TEX = PY + '/../tex/'
bpy.ops.wm.read_factory_settings(use_empty=True)

Z0 = 3.0        # dessus des pilotis
EP = 0.15       # épaisseur plancher
ZP = Z0 + EP    # niveau du sol intérieur (seuil)
RM = 1.9        # rayon des murs
HM = 2.0        # hauteur des murs
SEG = 60        # 6° par segment -> 4 segments = porte de 0,8 m
RANGS = 16
PORTE_L, PORTE_H = 0.8, 1.5
FEN_Z, FEN_R = ZP + 1.15, 0.3

M_OS = kit.mat_tex('claie_osier', TEX + 'claie_osier_tresse.png', TEX + 'claie_osier_tresse_normal.png', rough=0.85)
M_MO = kit.mat_couleur('claie_mousse', '#9be37a', rough=0.6, emission=True)

def uv_cyl(o, ru=4.0, rv=1.0):
    me = o.data
    uv = me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]
    for l in me.loops:
        co = me.vertices[l.vertex_index].co
        ang = math.atan2(co.y, co.x)
        uv.data[l.index].uv = ((ang / (2 * math.pi) + 0.5) * ru, co.z * rv)

# --- murs : grille cylindrique, porte et fenêtre découpées -------------------
bm = bmesh.new()
rows = []
for j in range(RANGS + 1):
    z = ZP + HM * j / RANGS
    rows.append([bm.verts.new((RM * math.cos(2 * math.pi * i / SEG - math.pi / 2 + math.pi / SEG),
                               RM * math.sin(2 * math.pi * i / SEG - math.pi / 2 + math.pi / SEG), z))
                 for i in range(SEG)])
# (décalage d'un demi-segment : un sommet tombe pile sur l'axe -Y, la porte est symétrique)
for j in range(RANGS):
    for i in range(SEG):
        bm.faces.new((rows[j][i], rows[j][(i + 1) % SEG], rows[j + 1][(i + 1) % SEG], rows[j + 1][i]))
fc = Vector((RM, 0, FEN_Z))
def trou(c):
    ang = math.degrees(math.atan2(c.x, -c.y))       # 0 = axe -Y (porte)
    if abs(ang) < 12.5 and c.z < ZP + PORTE_H: return True
    if c.x > 0 and (Vector((0, c.y, c.z)) - Vector((0, 0, FEN_Z))).length < FEN_R: return True
    return False
bmesh.ops.delete(bm, geom=[f for f in bm.faces if trou(f.calc_center_median())], context='FACES')
murs = kit._obj('murs', bm)
uv_cyl(murs, ru=28.0, rv=2.2)
tressage.appliquer(murs, 'cyl', ns=SEG // 2, nt=RANGS / HM * 0.5, amp=0.02, subdiv=0)
md = murs.modifiers.new('ep', 'SOLIDIFY'); md.thickness = 0.06; md.offset = 1.0
with bpy.context.temp_override(object=murs, active_object=murs):
    bpy.ops.object.modifier_apply(modifier='ep')

# --- toit conique tressé -----------------------------------------------------
bm = bmesh.new()
RT, HT, ZT = 2.45, 2.2, ZP + HM - 0.15
ANN = 10
ring = []
for j in range(ANN):
    r = RT * (1 - j / ANN); z = ZT + HT * j / ANN
    ring.append([bm.verts.new((r * math.cos(2 * math.pi * i / 48), r * math.sin(2 * math.pi * i / 48), z)) for i in range(48)])
pointe = bm.verts.new((0, 0, ZT + HT + 0.25))
for j in range(ANN - 1):
    for i in range(48):
        bm.faces.new((ring[j][i], ring[j][(i + 1) % 48], ring[j + 1][(i + 1) % 48], ring[j + 1][i]))
for i in range(48):
    bm.faces.new((ring[-1][i], ring[-1][(i + 1) % 48], pointe))
toit = kit._obj('toit', bm)
uv_cyl(toit, ru=30.0, rv=2.2)
tressage.appliquer(toit, 'cyl', ns=24, nt=ANN / HT * 0.5, amp=0.035, subdiv=0)
md = toit.modifiers.new('ep', 'SOLIDIFY'); md.thickness = 0.05
with bpy.context.temp_override(object=toit, active_object=toit):
    bpy.ops.object.modifier_apply(modifier='ep')

# --- plancher, pilotis, cadres ---------------------------------------------------
plancher = kit.cylindre('plancher', 2.2, EP, 24, z0=Z0, caps=True)
PIL = []
for i in range(6):
    an = i / 6 * 2 * math.pi + math.pi / 6
    c = Vector((math.cos(an) * 1.6, math.sin(an) * 1.6, 0))
    PIL.append((c, kit.cylindre(f'pilotis_{i+1}', 0.09, Z0, 6, caps=False, centre=c)))
porte_cadre = [kit.boite('jambage_g', (0.08, 0.12, PORTE_H), Vector((-PORTE_L / 2 - 0.04, -RM, ZP + PORTE_H / 2))),
               kit.boite('jambage_d', (0.08, 0.12, PORTE_H), Vector((PORTE_L / 2 + 0.04, -RM, ZP + PORTE_H / 2))),
               kit.boite('linteau', (PORTE_L + 0.24, 0.12, 0.1), Vector((0, -RM, ZP + PORTE_H + 0.05)))]
bpy.ops.mesh.primitive_torus_add(major_radius=FEN_R + 0.03, minor_radius=0.045, major_segments=14, minor_segments=5,
                                 location=(RM + 0.02, 0, FEN_Z), rotation=(0, math.pi / 2, 0))
fen = bpy.context.active_object; fen.name = 'fenetre_cadre'
bpy.ops.object.transform_apply(location=True, rotation=True)

# --- échelle -------------------------------------------------------------------
bas = Vector((0, -RM - 1.25, 0)); haut = Vector((0, -2.2, Z0 + EP))
dirv = (haut - bas); L = dirv.length
ech = []
for sx in (-0.22, 0.22):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=6, radius1=0.035, radius2=0.035, depth=L + 0.4)
    q = Vector((0, 0, 1)).rotation_difference(dirv.normalized())
    bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(), matrix=q.to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=(bas + haut) / 2 + Vector((sx, 0, 0.2)))
    ech.append(kit._obj('montant', bm))
for k in range(1, 10):
    p = bas + dirv * (k / 10)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=5, radius1=0.025, radius2=0.025, depth=0.48)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=p)
    ech.append(kit._obj('barreau', bm))

# --- lanterne de mousse --------------------------------------------------------
ANC_L = Vector((0.75, -RM - 0.2, ZP + 1.75))
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.12, location=ANC_L - Vector((0, 0, 0.18)))
mousse = bpy.context.active_object; mousse.name = 'lanterne_mousse'
bpy.ops.object.transform_apply(location=True)
mousse.data.materials.append(M_MO)
cage = kit.joindre([kit.cylindre('lanterne_cage_h', 0.15, 0.04, 8, z0=ANC_L.z - 0.06, centre=ANC_L, solid=0.012),
                    kit.cylindre('lanterne_cage_b', 0.15, 0.04, 8, z0=ANC_L.z - 0.36, centre=ANC_L, solid=0.012)]
                   + [kit.cylindre(f'lanterne_brin_{i}', 0.012, 0.3, 4, z0=ANC_L.z - 0.34,
                                   centre=ANC_L + Vector((math.cos(i * 2.09) * 0.14, math.sin(i * 2.09) * 0.14, 0))) for i in range(3)],
                   'lanterne_cage')
potence = kit.boite('lanterne_potence', (0.04, 0.24, 0.04), ANC_L + Vector((0, 0.1, 0.02)))

pieces = [murs, toit, plancher, fen, cage, potence] + [p for _, p in PIL] + porte_cadre + ech
for o in pieces:
    if not o.data.materials: o.data.materials.append(M_OS)
    if not o.data.uv_layers or o.name.startswith(('pilotis', 'montant', 'barreau', 'plancher')): uv_cyl(o, ru=3.0, rv=3.0)
lod0 = kit.joindre([murs] + [o for o in pieces if o is not murs] + [mousse], 'LOD0')
print('TRIS LOD0', kit.tris(lod0), 'materiaux', [m.name for m in lod0.data.materials])
lod1 = kit.lod(lod0, 'LOD1', 0.40); lod2 = kit.lod(lod0, 'LOD2', 0.12)
print('TRIS LOD1', kit.tris(lod1), 'LOD2', kit.tris(lod2))

# --- COL_* et ANC_* ------------------------------------------------------------
rac = kit.racine('claie_maison_panier_a')
for o in (lod0, lod1, lod2): o.parent = rac
kit.col_cyl('COL_cyl_plancher', 2.2, EP, Vector((0, 0, Z0)), rac)
for i, (c, _) in enumerate(PIL):
    kit.col_cyl(f'COL_cyl_pilotis_{i+1}', 0.09, Z0, c, rac)
n = 0
for i in range(12):                          # murs : 12 pans, le pan de la porte est omis
    an = -math.pi / 2 + i / 12 * 2 * math.pi
    if i == 0: continue
    n += 1
    arc = 2 * math.pi * RM / 12
    kit.col_box(f'COL_box_mur_{n}', (arc / 2, 0.05, HM / 2),
                Vector((math.cos(an) * RM, math.sin(an) * RM, ZP + HM / 2)), an + math.pi / 2, rac)
for sx, nom in ((-1, 'g'), (1, 'd')):        # petits pans de part et d'autre de la porte
    kit.col_box(f'COL_box_mur_porte_{nom}', (0.12, 0.05, HM / 2), Vector((sx * 0.55, -RM + 0.06, ZP + HM / 2)), 0, rac)
kit.col_box('COL_box_mur_linteau', (0.45, 0.05, (HM - PORTE_H) / 2), Vector((0, -RM, ZP + PORTE_H + (HM - PORTE_H) / 2)), 0, rac)
pente = math.atan2(dirv.z, -dirv.y)
mil = (bas + haut) / 2
kit.col_box('COL_box_echelle', (0.3, L / 2, 0.05), mil, 0, rac, rotx=-pente + 0.0)
kit.ancre('ANC_porte_1', Vector((0, -RM, ZP)), 0, rac)
kit.ancre('ANC_lanterne_1', ANC_L, 0, rac)
kit.ancre('ANC_assise_1', Vector((0, 0.9, ZP)), math.pi, rac)
kit.ancre('ANC_support_1', Vector((1.0, 0.6, ZP)), 0, rac)

# --- captures (avec le Vannier de 1,2 m au pied de l'échelle) -------------------
R.setup(res=(900, 900))
lod1.hide_render = lod2.hide_render = True
v = kit.silhouette_vannier(); v.location = (0.9, -RM - 1.6, 0)
R.cam((0, 0, 2.9), 13, 35, 12); R.shot(f'{SH}/maison_34.png')
R.cam((0, 0, 2.9), 13, 0, 5); R.shot(f'{SH}/maison_face.png')
v.location = (0.0, -RM - 0.45, ZP)
R.cam((0, -RM, ZP + 0.9), 4.0, 25, 10); R.shot(f'{SH}/maison_porte_vannier.png')
kit.retirer(v)
lod1.hide_render = lod2.hide_render = False
for i, o in enumerate((lod0, lod1, lod2)):      # planche des LOD
    for p in (lod0, lod1, lod2): p.hide_render = (p is not o)
    R.cam((0, 0, 2.9), 13, 35, 12); R.shot(f'{SH}/maison_lod{i}.png')
for p in (lod0, lod1, lod2): p.hide_render = False
kit.exporter(rac, f'{OUT}/claie_maison_panier_a.glb')
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/../maison.blend')
