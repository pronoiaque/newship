"""Vannier — étape 3 : coiffe, sacoche, retarget des clips UAL, captures, exports glb.
blender -b --python vannier_export.py -- <py> <v2.blend> <ual1.glb> <ual2.glb> <dossier_sortie> <dossier_captures>"""
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix
a = sys.argv[sys.argv.index('--') + 1:]
PY, BLEND, UAL1, UAL2, OUT, SHOTS = a
sys.path.insert(0, PY)
import tressage, rendutil as R

bpy.ops.wm.open_mainfile(filepath=BLEND)
arm = bpy.data.objects['Armature']; arm.name = 'vannier'
body = bpy.data.objects['vannier_corps']
arm.data.pose_position = 'POSE'

def mat(nom, rgb, rough=0.8):
    m = bpy.data.materials.get(nom) or bpy.data.materials.new(nom)
    m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[c ** 2.2 for c in rgb], 1); b.inputs['Roughness'].default_value = rough
    return m
def hexrgb(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))

def skin(ob, poids):
    for n, w in poids.items():
        ob.vertex_groups.new(name=n).add(range(len(ob.data.vertices)), w, 'REPLACE')
    ob.parent = arm; md = ob.modifiers.new('Armature', 'ARMATURE'); md.object = arm

# --- tête : boîte englobante (forme de base) ---------------------------------
hidx = body.vertex_groups['Head'].index
hp = [v.co for v in body.data.vertices if any(g.group == hidx and g.weight > 0.6 for g in v.groups)]
mn = Vector([min(p[i] for p in hp) for i in range(3)]); mx = Vector([max(p[i] for p in hp) for i in range(3)])
hc = (mn + mx) / 2; hs = (mx - mn) / 2
print('TETE bbox', tuple(round(x, 3) for x in mn), tuple(round(x, 3) for x in mx))

# --- capuche tressée ------------------------------------------------------------
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=18, v_segments=11, radius=1.0)
for v in list(bm.verts):
    d = v.co
    # ouverture du visage (avant, sous le front) et coupe basse au cou
    if (d.y < -0.25 and d.z < 0.35 and abs(d.x) < 0.85) or d.z < -0.55:
        bm.verts.remove(v)
for v in bm.verts:
    d = v.co
    v.co = Vector((d.x * (hs.x + 0.025), d.y * (hs.y + 0.03), d.z * (hs.z + 0.03)))
    if d.z > 0.3 and d.y > -0.2:          # pointe molle vers l'arrière
        k = (d.z - 0.3) / 0.7
        v.co += Vector((0, 0.10 * k * k, 0.07 * k * k))
bmesh.ops.translate(bm, verts=bm.verts, vec=hc + Vector((0, 0.01, 0.015)))
bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.008)
me = bpy.data.meshes.new('vannier_coiffe_capuche'); bm.to_mesh(me); bm.free()
cap = bpy.data.objects.new('vannier_coiffe_capuche', me); bpy.context.scene.collection.objects.link(cap)
for p in me.polygons: p.use_smooth = True
tressage.appliquer(cap, 'cyl', ns=12, nt=30, amp=0.009, subdiv=1)
cap.data.materials.append(mat('vannier_osier', hexrgb('#c9a66b')))
skin(cap, {'Head': 1.0})

# --- sacoche (côté droit) + ceinture -------------------------------------------
pel = arm.data.bones['pelvis'].head_local
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1.0)
bmesh.ops.scale(bm, vec=(0.13, 0.07, 0.12), verts=bm.verts)
bmesh.ops.bevel(bm, geom=bm.edges[:] + bm.verts[:], offset=0.015, segments=2, affect='EDGES')
bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((-0.17, -0.01, pel.z - 0.07)))
# ceinture : tore aplati autour du bassin
tor = bmesh.ops.create_circle(bm, cap_ends=False, segments=24, radius=1.0)
ring = tor['verts']
for v in ring:
    v.co = Vector((v.co.x * 0.15, v.co.y * 0.12 + pel.y, pel.z + 0.02))
e = bmesh.ops.extrude_edge_only(bm, edges=[e for e in bm.edges if all(v in ring for v in e.verts)])
for v in [x for x in e['geom'] if isinstance(x, bmesh.types.BMVert)]:
    v.co.z -= 0.035
me = bpy.data.meshes.new('vannier_acc_sacoche'); bm.to_mesh(me); bm.free()
sac = bpy.data.objects.new('vannier_acc_sacoche', me); bpy.context.scene.collection.objects.link(sac)
bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
tressage.appliquer(sac, 'plan', ns=30, nt=40, amp=0.003, subdiv=1)
sac.data.materials.append(mat('vannier_osier', hexrgb('#c9a66b')))
skin(sac, {'pelvis': 1.0})

def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
print('TRIS corps', tris(body), 'capuche', tris(cap), 'sacoche', tris(sac))

# --- retarget des clips UAL ---------------------------------------------------
MAP1 = {'DEF-hips': 'pelvis', 'DEF-spine.001': 'spine_01', 'DEF-spine.002': 'spine_02',
        'DEF-spine.003': 'spine_03', 'DEF-neck': 'neck_01', 'DEF-head': 'Head', 'root': 'root'}
for s, S in (('L', 'l'), ('R', 'r')):
    MAP1.update({f'DEF-shoulder.{s}': f'clavicle_{S}', f'DEF-upper_arm.{s}': f'upperarm_{S}',
                 f'DEF-forearm.{s}': f'lowerarm_{S}', f'DEF-hand.{s}': f'hand_{S}',
                 f'DEF-thigh.{s}': f'thigh_{S}', f'DEF-shin.{s}': f'calf_{S}',
                 f'DEF-foot.{s}': f'foot_{S}', f'DEF-toe.{s}': f'ball_{S}'})
    for f in ('index', 'middle', 'ring', 'pinky'):
        for i in (1, 2, 3):
            MAP1[f'DEF-f_{f}.0{i}.{s}'] = f'{f}_0{i}_{S}'
    for i in (1, 2, 3):
        MAP1[f'DEF-thumb.0{i}.{s}'] = f'thumb_0{i}_{S}'
CLIPS = [  # (fichier, action source, nom livré)
    (UAL1, 'Walk_Loop_Rig', 'marche'), (UAL1, 'Jog_Fwd_Loop_Rig', 'course'),
    (UAL1, 'Idle_Loop_Rig', 'attente'), (UAL1, 'Idle_Talking_Loop_Rig', 'parole'),
    (UAL1, 'Crouch_Idle_Loop_Rig', 'accroupi'), (UAL1, 'Idle_Loop_Rig', 'saluer', 'coucou'),
    (UAL2, 'Idle_Rail_Call_Armature', 'appeler'), (UAL1, 'Interact_Rig', 'designer'),
]
def importer(path):
    avant = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    neufs = [o for o in bpy.data.objects if o not in avant]
    src = [o for o in neufs if o.type == 'ARMATURE'][0]
    for o in neufs:
        if o is not src: bpy.data.objects.remove(o)
    return src
SRC = {}
def ordre(armo):
    out = []
    def rec(b):
        out.append(b.name); [rec(c) for c in b.children]
    [rec(b) for b in armo.data.bones if b.parent is None]
    return out
TORD = ordre(arm)
def hauteur_bassin(armo, nom):
    return (armo.matrix_world @ armo.data.bones[nom].head_local).z

def viser(bn, d):
    tb = arm.pose.bones[bn]; Mw = arm.matrix_world @ tb.matrix
    q = Mw.col[1].to_3d().normalized().rotation_difference(Vector(d).normalized())
    Rw = q.to_matrix() @ Mw.to_3x3().normalized()
    tb.matrix = arm.matrix_world.inverted() @ (Matrix.Translation(Mw.to_translation()) @ Rw.to_4x4())
    bpy.context.view_layer.update()
def coucou(f, f0, f1):
    # salut original : bras droit levé (côté -X), avant-bras qui balance ±25° deux fois
    t = (f - f0) / max(1, f1 - f0); mont = min(1.0, t * 6, (1 - t) * 6)
    th = math.radians(25) * math.sin(t * 4 * math.pi) * mont
    base = Vector((-0.35, -0.05, 1.0 * mont - 0.9 * (1 - mont)))
    viser('upperarm_r', base)
    viser('lowerarm_r', Vector((-math.sin(th) - 0.1, -0.15, math.cos(th) * mont - (1 - mont))))
    viser('hand_r', Vector((-math.sin(th) * 1.2 - 0.1, -0.1, math.cos(th) * mont - (1 - mont))))
for clip in CLIPS:
    path, act, nom = clip[:3]; cb = clip[3] if len(clip) > 3 else None
    if path not in SRC:
        SRC[path] = importer(path)
    src = SRC[path]
    mp = MAP1 if path == UAL1 else {b.name: b.name for b in src.data.bones if b.name in arm.data.bones}
    inv = {v: k for k, v in mp.items()}
    action = bpy.data.actions[act]
    src.animation_data_create(); src.animation_data.action = action
    sp = inv['pelvis']
    ratio = hauteur_bassin(arm, 'pelvis') / hauteur_bassin(src, sp)
    f0, f1 = map(int, action.frame_range)
    new = bpy.data.actions.new(nom); arm.animation_data_create(); arm.animation_data.action = new
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    Sw, Tw = src.matrix_world, arm.matrix_world
    for f in range(f0, f1 + 1):
        bpy.context.scene.frame_set(f)
        for pb in arm.pose.bones:
            pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.scale = (1, 1, 1)
        bpy.context.view_layer.update()
        for bn in TORD:
            if bn not in inv: continue
            sb = src.pose.bones[inv[bn]]; tb = arm.pose.bones[bn]
            Rs = (Sw @ sb.matrix).to_3x3().normalized()
            Rs0 = (Sw @ src.data.bones[sb.name].matrix_local).to_3x3().normalized()
            Rt0 = (Tw @ arm.data.bones[bn].matrix_local).to_3x3().normalized()
            Rw = Rs @ Rs0.inverted() @ Rt0
            if bn in ('pelvis', 'root'):
                d = (Sw @ sb.head) - (Sw @ src.data.bones[sb.name].head_local)
                pos = (Tw @ arm.data.bones[bn].head_local) + d * ratio
            else:
                pos = Tw @ tb.head
            M = Tw.inverted() @ (Matrix.Translation(pos) @ Rw.to_4x4())
            tb.matrix = M
            bpy.context.view_layer.update()
        if cb == 'coucou':
            coucou(f, f0, f1)
        for bn in TORD:
            if bn not in inv: continue
            tb = arm.pose.bones[bn]
            tb.keyframe_insert('rotation_quaternion', frame=f, group=bn)
            if bn in ('pelvis', 'root'):
                tb.keyframe_insert('location', frame=f, group=bn)
    new.use_fake_user = True
    tr = arm.animation_data.nla_tracks.new(); tr.name = nom
    tr.strips.new(nom, f0, new); arm.animation_data.action = None
    print('CLIP', nom, act, f0, f1, 'ratio', round(ratio, 3))
for s in SRC.values():
    bpy.data.objects.remove(s)

# --- captures : un par clip, à mi-course --------------------------------------
R.setup(res=(700, 700))
cap.hide_render = True
for tr in arm.animation_data.nla_tracks:
    for t2 in arm.animation_data.nla_tracks: t2.mute = (t2 != tr)
    st = tr.strips[0]
    bpy.context.scene.frame_set(int((st.frame_start + st.frame_end) / 2))
    R.cam((0, 0, 0.6), 2.6, 35, 12); R.shot(f'{SHOTS}/clip_{tr.name}.png')
for t2 in arm.animation_data.nla_tracks: t2.mute = True
bpy.context.scene.frame_set(0)
cap.hide_render = False
for pb in arm.pose.bones:
    pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0)
R.cam((0, 0, 0.62), 2.4, 35, 12); R.shot(f'{SHOTS}/vannier_equipe_34.png')
R.cam((0, 0, 0.62), 2.4, 0, 5); R.shot(f'{SHOTS}/vannier_equipe_face.png')
R.cam((0, 0, 1.0), 0.9, 25, 8); R.shot(f'{SHOTS}/vannier_tete.png')
R.cam((0.48, -0.05, 0.92), 0.45, 0, 85); R.shot(f'{SHOTS}/vannier_main.png')

# --- exports --------------------------------------------------------------------
def export(objs, fichier, anims=False):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{fichier}', export_format='GLB', use_selection=True,
                              export_yup=True, export_apply=False, export_animations=anims,
                              export_animation_mode='NLA_TRACKS', export_morph=True,
                              export_vertex_color='ACTIVE', export_skins=True, export_def_bones=False)
arm.animation_data.action = None
export([arm, body], 'vannier_base.glb')
export([arm, cap], 'vannier_coiffe_capuche.glb')
export([arm, sac], 'vannier_acc_sacoche.glb')
for t2 in arm.animation_data.nla_tracks: t2.mute = False
export([arm], 'vannier_anims.glb', anims=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND.replace('.blend', '_final.blend'))
