"""Saule géant de Claie (EVO-06 S2) : géométrie ez-tree 1.1.0 (MIT) -> 55 m de haut, houppier
resserré (x0,65 à l'horizontale), rideaux de rameaux, COL_cyl du tronc, LOD0/1/2, imposteur 8 vues.
Correctif S0 : les transformations de l'import OBJ (axe Y en haut) sont appliquées AVANT la mesure
de la hauteur (le saule S0 mesurait 101 m).
blender -b --python saule_build.py -- <saule.obj> <nom> <sortie_dir> <captures_dir> <graine>"""
import bpy, bmesh, sys, math, random, json, os, array
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
OBJ, NOM, OUT, SH, GRAINE = a[0], a[1], a[2], a[3], int(a[4])
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, '..', 'blender', 's2'))
import s2kit as K
from s2kit import kit, R
HAUT, SERRE = 55.0, 0.65

K.neuf()
bpy.ops.wm.obj_import(filepath=OBJ)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
br = bpy.data.objects['branches']; fe = bpy.data.objects['feuilles']
zmax = max(v.co.z for v in br.data.vertices)
k = HAUT / zmax
for o in (br, fe):
    for v in o.data.vertices:
        v.co.x *= k * SERRE; v.co.y *= k * SERRE; v.co.z *= k
print('ECHELLE', round(k, 3), 'HAUT', HAUT)
M_EC = kit.mat_tex('osier_saule_ecorce', K.TEX + 'saule_ecorce.png', K.TEX + 'saule_ecorce_normal.png', rough=0.9)
M_FE = kit.mat_tex('osier_saule_feuillage', K.TEX + 'saule_rameau.png', None, rough=0.7, alpha=True)
br.data.materials.clear(); br.data.materials.append(M_EC)
random.seed(GRAINE)
pts = [p.center.copy() for p in fe.data.polygons]
bpy.data.objects.remove(fe)
bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap')
for c in pts:
    L = min(random.uniform(5.0, 11.0) * (0.6 + 0.4 * min(1, c.z / 40)), c.z - 2.0)
    if L < 1.5: continue
    w = random.uniform(1.6, 2.4); a0 = random.uniform(0, math.pi)
    dx = Vector((math.cos(a0), math.sin(a0), 0)) * w / 2
    v = [bm.verts.new(c - dx), bm.verts.new(c + dx), bm.verts.new(c + dx + Vector((0, 0, -L))), bm.verts.new(c - dx + Vector((0, 0, -L)))]
    f = bm.faces.new(v)
    for l, uvc in zip(f.loops, ((0, 1), (1, 1), (1, 0), (0, 0))): l[uv].uv = uvc
me = bpy.data.meshes.new('rideaux'); bm.to_mesh(me); bm.free()
rid = bpy.data.objects.new('rideaux', me); bpy.context.scene.collection.objects.link(rid)
rid.data.materials.append(M_FE)
base = [v.co for v in br.data.vertices if v.co.z < 1.0]
rt = sum(Vector((p.x, p.y, 0)).length for p in base) / max(1, len(base))
print('RAYON TRONC', round(rt, 2))
lod0 = kit.joindre([br, rid], 'LOD0')
lod1 = kit.lod(lod0, 'LOD1', 0.40); lod2 = kit.lod(lod0, 'LOD2', 0.12)
print('TRIS', NOM, kit.tris(lod0), kit.tris(lod1), kit.tris(lod2))
rac = kit.racine(NOM)
for o in (lod0, lod1, lod2): o.parent = rac
kit.col_cyl('COL_cyl_tronc', rt * 1.05, 18.0, Vector((0, 0, 0)), rac)
kit.ancre('ANC_support_tronc', Vector((0, -rt * 1.05, 0)), 0, rac)
R.setup(res=(900, 900))
lod1.hide_render = lod2.hide_render = True
v = kit.silhouette_vannier(); v.location = (0, -rt * 1.05 - 1.5, 0)
R.cam((0, 0, 27), 150, 35, 8); R.shot(f'{SH}/{NOM}_0.png')
kit.retirer(v)
sc = bpy.context.scene
bpy.data.objects['SOL'].hide_render = True
sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = 256, 512
L = max(max(abs(v.co.x), abs(v.co.y)) for v in lod0.data.vertices) * 2.1
cadre_h = max(HAUT * 1.08, L * 2)
tiles = []
for i in range(8):
    R.cam((0, 0, cadre_h / 2), 300, i * 45, 0, ortho=cadre_h)
    p = f'{SH}/_imp_{i}.png'; R.shot(p); tiles.append(p)
imgs = [bpy.data.images.load(p) for p in tiles]
atlas = bpy.data.images.new('imposteur', 1024, 1024, alpha=True)
px = array.array('f', [0.0]) * (1024 * 1024 * 4)
for i, im in enumerate(imgs):
    src = array.array('f', [0.0]) * (256 * 512 * 4); im.pixels.foreach_get(src)
    ox, oy = (i % 4) * 256, (1 - i // 4) * 512
    for row in range(512):
        d0 = ((oy + row) * 1024 + ox) * 4
        px[d0:d0 + 256 * 4] = src[row * 256 * 4:(row + 1) * 256 * 4]
atlas.pixels.foreach_set(px)
atlas.filepath_raw = f'{OUT}/{NOM}_imposteur.png'; atlas.file_format = 'PNG'; atlas.save()
for p in tiles: os.remove(p)
rac['imposteur'] = json.dumps({'fichier': f'osier/{NOM}_imposteur.png', 'vues': 8, 'pas_degres': 45, 'atlas': [4, 2],
                               'tuile_px': [256, 512], 'cadre_m': [cadre_h * 0.5, cadre_h], 'centre_y_m': cadre_h / 2})
lod1.hide_render = lod2.hide_render = False
K.exporter(rac, 'arbre', OUT)
