"""Vannier prototype — étape 1 : re-proportion de Universal Base Characters (Quaternius, CC0)
sur l'ossature UAL (noms et hiérarchie inchangés).  Usage :
blender -b --python vannier_build.py -- <dossier_py> <ubc.gltf> <sortie.blend>
"""
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix
args = sys.argv[sys.argv.index('--') + 1:]
PY, UBC, OUT = args[:3]
sys.path.insert(0, PY)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=UBC)
for n in ('Icosphere', 'Eyebrows'):
    bpy.data.objects.remove(bpy.data.objects[n])
arm = bpy.data.objects['Armature']
body = bpy.data.objects['SuperHero_Male']
eyes = bpy.data.objects['Eyes']
body.name = 'vannier_corps'

# --- 1. Pose de re-proportion -------------------------------------------------
P = arm.pose.bones
def sc(name, s):
    P[name].scale = s if isinstance(s, tuple) else (s, s, s)
sc('thigh_l', (1.25, 0.62, 1.25)); sc('thigh_r', (1.25, 0.62, 1.25))
for s in 'lr':
    sc(f'foot_{s}', (1.15, 1.25, 1.15))
sc('spine_01', (1.12, 0.85, 1.12))
sc('neck_01', (1.0, 0.7, 1.0))
sc('Head', 2.6)
for s in 'lr':
    sc(f'upperarm_{s}', (1.0, 0.85, 1.0))
    sc(f'hand_{s}', (1.15, 1.25, 1.15))
    for f in ('ring', 'pinky'):
        sc(f'{f}_01_{s}', 0.02)          # 2 doigts repliés dans la paume -> 3 doigts
    for f in ('index', 'middle'):
        sc(f'{f}_01_{s}', (1.0, 1.35, 1.0))
    sc(f'thumb_01_{s}', (1.0, 1.3, 1.0))
bpy.context.view_layer.update()

# --- 2. Appliquer la pose aux maillages, puis comme pose de repos -------------
for ob in (body, eyes):
    bpy.context.view_layer.objects.active = ob
    m = [m for m in ob.modifiers if m.type == 'ARMATURE'][0]
    keep = m.name
    bpy.ops.object.modifier_copy(modifier=keep)
    bpy.ops.object.modifier_apply(modifier=keep)
    ob.modifiers[-1].name = 'Armature'
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='POSE')
bpy.ops.pose.armature_apply(selected=False)
bpy.ops.object.mode_set(mode='OBJECT')

# --- 2b. Pieds au sol : raccourcir les jambes a remonté les pieds --------------
zpied = min((body.matrix_world @ v.co).z for v in body.data.vertices)
arm.location.z -= zpied
bpy.context.view_layer.update()
bpy.ops.object.select_all(action='DESELECT')
for o in (arm, body, eyes):
    o.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
print('PIEDS remontés de', round(zpied, 3))

# --- 3. Échelle globale : hauteur 1,2 m ---------------------------------------
def zmax(o):
    return max((o.matrix_world @ v.co).z for v in o.data.vertices)
h = zmax(body)
k = 1.2 / h
for o in (arm,):
    o.scale = (o.scale[0] * k, o.scale[1] * k, o.scale[2] * k)
bpy.ops.object.select_all(action='DESELECT')
for o in (arm, body, eyes):
    o.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
print('HAUTEUR', round(zmax(body), 3), 'k', round(k, 3))
# mesure de la tête
hv = body.vertex_groups['Head'].index
zs = [(body.matrix_world @ v.co).z for v in body.data.vertices
      if any(g.group == hv and g.weight > 0.5 for g in v.groups)]
print('TETE', round(min(zs), 3), round(max(zs), 3), 'ratio', round((max(zs) - min(zs)) / zmax(body), 3))
exec(open(PY + '/vannier_style.py').read())
bpy.ops.wm.save_as_mainfile(filepath=OUT)
