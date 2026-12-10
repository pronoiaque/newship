# Vannier — étape 2 (exécuté depuis vannier_build.py : arm, body, eyes, PY existent)
import bpy, bmesh, math
from mathutils import Vector, Matrix, noise
TEX = PY + '/../tex/'

def gw(ob, v, names):
    idx = {ob.vertex_groups[n].index for n in names if n in ob.vertex_groups}
    return sum(g.weight for g in v.groups if g.group in idx)

# --- centres des yeux d'origine, puis suppression ---------------------------
ev = [eyes.matrix_world @ v.co for v in eyes.data.vertices]
cent = {}
for side, sgn in (('l', 1), ('r', -1)):
    pts = [p for p in ev if p.x * sgn > 0]
    cent[side] = sum(pts, Vector()) / len(pts)
bpy.data.objects.remove(eyes)
print('YEUX', {k: tuple(round(c, 3) for c in v) for k, v in cent.items()})

# --- lissage : visage stylisé, musculature adoucie ----------------------------
HEADG = ['Head']
bm = bmesh.new(); bm.from_mesh(body.data)
dl = bm.verts.layers.deform.active
hidx = body.vertex_groups['Head'].index
headv = [v for v in bm.verts if v[dl].get(hidx, 0) > 0.6 and not v.is_boundary]
bmesh.ops.smooth_vert(bm, verts=headv, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
for _ in range(10):
    bmesh.ops.smooth_vert(bm, verts=headv, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
allv = [v for v in bm.verts if not v.is_boundary]
for _ in range(2):
    bmesh.ops.smooth_vert(bm, verts=allv, factor=0.4, use_axis_x=True, use_axis_y=True, use_axis_z=True)
fidx = {body.vertex_groups[n].index for n in body.vertex_groups.keys() if n.startswith(('ring_', 'pinky_'))}
fv = [v for v in bm.verts if sum(w for g, w in v[dl].items() if g in fidx) > 0.5]
bmesh.ops.remove_doubles(bm, verts=fv, dist=0.002)
bm.to_mesh(body.data); bm.free()
for n in [g.name for g in body.vertex_groups if g.name.startswith(('ring_', 'pinky_'))]:
    pass  # groupes conservés (ossature inchangée), poids résiduels négligeables

# --- budget : décimation du corps ---------------------------------------------
def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)
t0 = tris(body)
dec = body.modifiers.new('dec', 'DECIMATE'); dec.ratio = 8600 / t0
bpy.context.view_layer.objects.active = body
bpy.ops.object.modifier_move_to_index(modifier='dec', index=0)
bpy.ops.object.modifier_apply(modifier='dec')
print('TRIS corps', t0, '->', tris(body))

# --- yeux + paupières ---------------------------------------------------------
R = 0.034
def make_eye(side, c):
    sgn = 1 if side == 'l' else -1
    c = c + Vector((0.004 * sgn, -0.006, 0.004))
    me = bpy.data.meshes.new('oeil')
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=9, radius=R)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(), matrix=Matrix.Rotation(math.radians(90), 3, 'X'))
    uv = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for l in f.loops:
            co = l.vert.co
            l[uv].uv = (0.5 + co.x / (2 * R) * 1.05, 0.5 + co.z / (2 * R) * 1.05)
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    bm.to_mesh(me); bm.free()
    eo = bpy.data.objects.new(f'oeil_{side}', me); bpy.context.scene.collection.objects.link(eo)
    # paupière : calotte de 105° autour de +Z, inclinée de -35° (ouverte)
    me2 = bpy.data.meshes.new('paup')
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=R * 1.1)
    for v in [v for v in bm.verts if math.degrees(math.acos(max(-1, min(1, v.co.z / (R * 1.1))))) > 108]:
        bm.verts.remove(v)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(), matrix=Matrix.Rotation(math.radians(-35), 3, 'X'))
    uv = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for l in f.loops:
            l[uv].uv = (0.30 + l.vert.co.x * 2, 0.62 + l.vert.co.y * 2)
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    bm.to_mesh(me2); bm.free()
    lo = bpy.data.objects.new(f'paup_{side}', me2); bpy.context.scene.collection.objects.link(lo)
    for o, tag in ((eo, 'oeil'), (lo, 'paup')):
        o.vertex_groups.new(name='Head').add(range(len(o.data.vertices)), 1.0, 'REPLACE')
        o.vertex_groups.new(name=f'TMP_{tag}_{side}').add(range(len(o.data.vertices)), 1.0, 'REPLACE')
    return c, eo, lo
eyeobjs = {s: make_eye(s, cent[s]) for s in ('l', 'r')}

# --- matériaux ----------------------------------------------------------------
def img(name):
    i = bpy.data.images.load(TEX + name); return i
def mat_peau():
    m = bpy.data.materials.new('vannier_peau'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img('vannier_peau_albedo.png')
    ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Col'
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'
    mx.inputs[0].default_value = 1.0
    nt.links.new(t.outputs[0], mx.inputs[6]); nt.links.new(ca.outputs[0], mx.inputs[7])
    nt.links.new(mx.outputs[2], b.inputs['Base Color'])
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = img('vannier_peau_normal.png'); n.image.colorspace_settings.name = 'Non-Color'
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = 1.0
    nt.links.new(n.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = 0.85
    return m
def mat_oeil():
    m = bpy.data.materials.new('vannier_oeil'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img('vannier_oeil.png')
    t.extension = 'EXTEND'
    nt.links.new(t.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.15
    return m
MP, MO = mat_peau(), mat_oeil()
body.data.materials.clear(); body.data.materials.append(MP)
for s, (c, eo, lo) in eyeobjs.items():
    eo.data.materials.append(MO); lo.data.materials.append(MP)
    for o in (eo, lo):
        o.parent = arm
        mod = o.modifiers.new('Armature', 'ARMATURE'); mod.object = arm

# --- fusion en un maillage ----------------------------------------------------
bpy.ops.object.select_all(action='DESELECT')
for s, (c, eo, lo) in eyeobjs.items():
    eo.select_set(True); lo.select_set(True)
body.select_set(True); bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
me = body.data
for p in me.polygons:
    p.use_smooth = True

# --- couleur de sommet : écorce + lichen argenté ------------------------------
ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
ECORCE = Vector((0.42, 0.30, 0.18))   # x albédo ~0.72 -> ≈ #8a6a3f
LICHEN = Vector((0.93, 0.96, 0.94))
REG = ['Head', 'neck_01', 'clavicle_l', 'clavicle_r', 'spine_03', 'upperarm_l', 'upperarm_r']
lich = []
for v in me.vertices:
    w = min(1.0, gw(body, v, REG))
    nz = noise.noise(v.co * 14.0) * 0.5 + noise.noise(v.co * 40.0) * 0.25
    m = max(0.0, min(1.0, (nz + 0.1 * w - 0.15) * 3.0)) * min(1.0, w)
    lich.append(m)
eyev = {v.index for v in me.vertices if gw(body, v, ['TMP_oeil_l', 'TMP_oeil_r']) > 0.5}
for l in me.loops:
    vi = l.vertex_index
    col = Vector((1, 1, 1)) if vi in eyev else ECORCE.lerp(LICHEN, lich[vi])
    ca.data[l.index].color = (*col, 1.0)
me.color_attributes.active_color = ca

# --- morph targets ------------------------------------------------------------
body.shape_key_add(name='Basis', from_mix=False)
def key(name, fn):
    k = body.shape_key_add(name=name, from_mix=False)
    for v in me.vertices:
        k.data[v.index].co = fn(v, Vector(v.co))
A = arm.data.bones
def hd(b):
    return arm.matrix_world @ A[b].head_local
ez = (eyeobjs['l'][0].z + eyeobjs['r'][0].z) / 2
TORSO = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'thigh_l', 'thigh_r']
key('forme_age', lambda v, co: Vector((co.x, co.y - 0.025 * min(1, gw(body, v, ['Head', 'neck_01'])),
                                         co.z * 0.95 - 0.01 * min(1, gw(body, v, ['Head'])))))
key('forme_corpulence', lambda v, co: co + v.normal * 0.035 * min(1, gw(body, v, TORSO)))
def bras(v, co):
    out = Vector(co)
    for s, sg in (('l', 1), ('r', -1)):
        w = min(1, gw(body, v, [f'upperarm_{s}', f'lowerarm_{s}', f'hand_{s}'] +
                       [f'{f}_0{i}_{s}' for f in ('index', 'middle', 'thumb') for i in (1, 2, 3)]))
        sx = hd(f'upperarm_{s}').x
        if w > 0 and (co.x - sx) * sg > 0:
            out.x = co.x + (co.x - sx) * 0.15 * w
    return out
key('forme_bras', bras)
key('forme_crane', lambda v, co: co + Vector((0, 0, max(0, co.z - ez) * 0.3 * min(1, gw(body, v, ['Head'])))) if gw(body, v, ['TMP_oeil_l','TMP_oeil_r','TMP_paup_l','TMP_paup_r']) == 0 else co)
def yeux(v, co):
    for s in ('l', 'r'):
        if gw(body, v, [f'TMP_oeil_{s}', f'TMP_paup_{s}']) > 0.5:
            c = eyeobjs[s][0]; return c + (co - c) * 1.25
    return co
key('forme_yeux', yeux)
sy = hd('spine_02').y
key('forme_dos', lambda v, co: co + Vector((0, 0.045 * min(1, gw(body, v, ['spine_02', 'spine_03'])) * (1 if co.y > sy else 0.3), -0.01 * min(1, gw(body, v, ['Head', 'neck_01'])))))
def paup(s):
    c = eyeobjs[s][0]; Rm = Matrix.Rotation(math.radians(90), 3, 'X')
    return lambda v, co: (c + Rm @ (co - c)) if gw(body, v, [f'TMP_paup_{s}']) > 0.5 else co
key('paupiere_g', paup('l'))
key('paupiere_d', paup('r'))
for g in [g for g in body.vertex_groups if g.name.startswith('TMP_')]:
    body.vertex_groups.remove(g)
print('TRIS total', sum(len(p.vertices) - 2 for p in me.polygons), 'shape keys', [k.name for k in me.shape_keys.key_blocks])
