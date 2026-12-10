"""Saule géant prototype : géométrie ez-tree (MIT) -> 55 m, rideaux de rameaux, gaine d'ascenseur,
nacelle d'essai tressée, COL_*, ANC_*, LOD0/1/2, imposteur 8 vues.
blender -b --python saule_build.py -- <py> <saule.obj> <sortie_dir> <captures_dir>"""
import bpy, bmesh, sys, math, random, json
from mathutils import Vector, Matrix
a = sys.argv[sys.argv.index('--') + 1:]
PY, OBJ, OUT, SH = a
sys.path.insert(0, PY)
import tressage, rendutil as R, kit
TEX = PY + '/../tex/'
HAUT = 55.0
NACELLE_Z = 30.0

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=OBJ)
br = bpy.data.objects['branches']; fe = bpy.data.objects['feuilles']
zmax = max(v.co.z for v in br.data.vertices)
# Les rideaux pendent sous les branches : la hauteur totale est celle du houppier
k = HAUT / zmax
for o in (br, fe):
    o.scale = (k, k, k)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.transform_apply(scale=True)
print('ECHELLE ez-tree -> m', round(k, 3))

# --- matériaux -----------------------------------------------------------------
M_EC = kit.mat_tex('osier_saule_ecorce', TEX + 'saule_ecorce.png', TEX + 'saule_ecorce_normal.png', rough=0.9)
M_FE = kit.mat_tex('osier_saule_feuillage', TEX + 'saule_rameau.png', None, rough=0.7, alpha=True)
br.data.materials.clear(); br.data.materials.append(M_EC)

# --- rideaux : une bande verticale par point d'accroche ------------------------
random.seed(55)
pts = []
fm = fe.data
for p in fm.polygons:
    pts.append(p.center.copy())
bpy.data.objects.remove(fe)
bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap')
for c in pts:
    L = random.uniform(5.0, 11.0) * (0.6 + 0.4 * min(1, c.z / 40))
    L = min(L, c.z - 0.5)
    if L < 1.5: continue
    w = random.uniform(1.6, 2.4); a0 = random.uniform(0, math.pi)
    dx = Vector((math.cos(a0), math.sin(a0), 0)) * w / 2
    v = [bm.verts.new(c - dx), bm.verts.new(c + dx),
         bm.verts.new(c + dx + Vector((0, 0, -L))), bm.verts.new(c - dx + Vector((0, 0, -L)))]
    f = bm.faces.new(v)
    for l, uvc in zip(f.loops, ((0, 1), (1, 1), (1, 0), (0, 0))):
        l[uv].uv = uvc
me = bpy.data.meshes.new('rideaux'); bm.to_mesh(me); bm.free()
rid = bpy.data.objects.new('rideaux', me); bpy.context.scene.collection.objects.link(rid)
rid.data.materials.append(M_FE)

# --- tronc : rayon au sol, gaine d'ascenseur -----------------------------------
base = [v.co for v in br.data.vertices if v.co.z < 1.0]
rt = sum(Vector((p.x, p.y, 0)).length for p in base) / max(1, len(base))
print('RAYON TRONC au sol', round(rt, 2))
# ouverture de porte (face -Y) : on retire les faces du tronc dans l'emprise 0,8 x 1,5 m (+marge)
bm = bmesh.new(); bm.from_mesh(br.data)
door = [f for f in bm.faces if f.calc_center_median().z < 1.75 and f.calc_center_median().y < 0
        and abs(f.calc_center_median().x) < 0.55 and Vector(f.calc_center_median().xy).length < rt * 1.6]
bmesh.ops.delete(bm, geom=door, context='FACES')
bm.to_mesh(br.data); bm.free()
RG = 1.0   # rayon de la gaine (cabine pour 2 Vanniers)
gaine = kit.cylindre('gaine', RG, NACELLE_Z + 0.2, 16, inverse=True)
kit.retirer_faces(gaine, lambda c: c.z < 1.6 and c.y < 0 and abs(c.x) < 0.45)
# couloir de porte : du bord du tronc jusqu'à la gaine
couloir = kit.boite_ouverte('couloir', 0.9, rt * 1.2, 1.6, Vector((0, -rt * 0.6, 0)))
for o in (gaine, couloir):
    o.data.materials.append(M_EC)

# --- nacelle d'essai -------------------------------------------------------------
# centre du tronc à la hauteur de la nacelle (le tronc n'est pas parfaitement droit)
tz = [v.co for v in br.data.vertices if abs(v.co.z - NACELLE_Z) < 3.0 and Vector(v.co.xy).length < rt * 1.1]
CN = sum((Vector((p.x, p.y, 0)) for p in tz), Vector()) / max(1, len(tz))
rn_t = sorted((Vector(p.xy) - CN.xy).length for p in tz)[len(tz) // 2] * 1.05 if tz else rt
print('CENTRE TRONC nacelle', tuple(round(x, 2) for x in CN), 'rayon', round(rn_t, 2))
RN = rn_t + 3.0
for v in gaine.data.vertices:   # gaine inclinée : suit l'axe du tronc jusqu'à la nacelle
    v.co.x += CN.x * v.co.z / NACELLE_Z; v.co.y += CN.y * v.co.z / NACELLE_Z
print('GAINE inclinaison deg', round(math.degrees(math.atan(CN.length / NACELLE_Z)), 2))
plancher = kit.anneau('nacelle_plancher', rn_t * 0.9, RN, 0.25, 24, CN + Vector((0, 0, NACELLE_Z)))
garde = kit.cylindre('nacelle_garde_corps', RN, 1.1, 32, z0=NACELLE_Z + 0.25, solid=0.06, centre=CN)
tressage.appliquer(garde, 'cyl', ns=16, nt=10, amp=0.03, subdiv=1)
for o in (plancher, garde):
    o.data.materials.append(M_EC)

# --- LOD0 -----------------------------------------------------------------------
lod0 = kit.joindre([br, rid, gaine, couloir, plancher, garde], 'LOD0')
t0 = kit.tris(lod0); print('TRIS LOD0', t0)
lod1 = kit.lod(lod0, 'LOD1', 0.40); lod2 = kit.lod(lod0, 'LOD2', 0.12)
print('TRIS LOD1', kit.tris(lod1), 'LOD2', kit.tris(lod2))

# --- collisions et ancres -------------------------------------------------------
racine = kit.racine('osier_saule_geant_a')
for o in (lod0, lod1, lod2): o.parent = racine
kit.col_cyl('COL_cyl_tronc_bas', rt * 1.05, NACELLE_Z, Vector((0, 0, 0)), racine)
kit.col_cyl('COL_cyl_nacelle_plancher', RN, 0.25, CN + Vector((0, 0, NACELLE_Z)), racine)
kit.col_cyl('COL_cyl_gaine_cabine', RG * 0.9, 0.1, Vector((0, 0, 0)), racine)  # plancher de cabine (mobile)
for i in range(12):
    ang = i / 12 * 2 * math.pi
    kit.col_box(f'COL_box_garde_corps_{i+1}', (2 * math.pi * RN / 12 / 2, 0.05, 0.55),
                CN + Vector((math.cos(ang) * RN, math.sin(ang) * RN, NACELLE_Z + 0.25 + 0.55)), ang + math.pi / 2, racine)
kit.ancre('ANC_porte_ascenseur_sol', Vector((0, -rt * 1.05, 0)), 0, racine)
kit.ancre('ANC_porte_ascenseur_nacelle', CN + Vector((0, -RG, NACELLE_Z + 0.25)), 0, racine)
kit.ancre('ANC_support_nacelle_1', CN + Vector(((RN + rn_t) / 2, 0, NACELLE_Z + 0.25)), 0, racine)
kit.ancre('ANC_lanterne_nacelle_1', CN + Vector((0, RN, NACELLE_Z + 1.4)), 0, racine)

# --- captures -------------------------------------------------------------------
R.setup(res=(900, 900))
lod1.hide_render = lod2.hide_render = True
vann = kit.silhouette_vannier()   # repère d'échelle 1,2 m
vann.location = (0, -rt * 1.05 - 1.5, 0)
R.cam((0, 0, 27), 200, 35, 8, lens=50); R.shot(f'{SH}/saule_34.png')
R.cam((0, 0, 27), 200, 0, 3, lens=50); R.shot(f'{SH}/saule_face.png')
R.cam((0, -rt, 2.0), 12, 25, 8, lens=35); R.shot(f'{SH}/saule_pied_vannier.png')
R.cam(CN + Vector((0, 0, NACELLE_Z + 1)), 24, 30, 25, lens=35); R.shot(f'{SH}/saule_nacelle.png')
kit.retirer(vann)

# --- imposteur 8 vues (atlas 4 x 2, 512 x 1024 chacune, alpha) -------------------
sc = bpy.context.scene
bpy.data.objects['SOL'].hide_render = True
sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = 512, 1024
import os
tiles = []
for i in range(8):
    R.cam((0, 0, HAUT / 2), 200, i * 45, 0, ortho=HAUT * 1.08)
    p = f'{SH}/_imp_{i}.png'; R.shot(p); tiles.append(p)
imgs = [bpy.data.images.load(p) for p in tiles]
atlas = bpy.data.images.new('imposteur', 2048, 2048, alpha=True)
import array
px = array.array('f', [0.0]) * (2048 * 2048 * 4)
for i, im in enumerate(imgs):
    src = array.array('f', [0.0]) * (512 * 1024 * 4); im.pixels.foreach_get(src)
    ox, oy = (i % 4) * 512, (1 - i // 4) * 1024
    for row in range(1024):
        d0 = ((oy + row) * 2048 + ox) * 4
        px[d0:d0 + 512 * 4] = src[row * 512 * 4:(row + 1) * 512 * 4]
atlas.pixels.foreach_set(px)
atlas.filepath_raw = f'{OUT}/osier_saule_geant_a_imposteur.png'; atlas.file_format = 'PNG'; atlas.save()
for p in tiles: os.remove(p)
json.dump({'vues': 8, 'pas_degres': 45, 'atlas': [4, 2], 'tuile_px': [512, 1024],
           'cadre_m': [HAUT * 1.08 * 0.5, HAUT * 1.08], 'centre_y_m': HAUT / 2,
           'ordre': 'vue i = caméra à i*45° autour de +Y glTF, i=0 face -Z glTF... (voir LIVRAISON-S0)'},
          open(f'{OUT}/osier_saule_geant_a_imposteur.json', 'w'), indent=2)
sc.render.film_transparent = False
lod1.hide_render = lod2.hide_render = False

kit.exporter(racine, f'{OUT}/osier_saule_geant_a.glb')
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/../saule.blend')
