"""Outils communs des assets NewShip (pcob).  Conventions : docs/blender/PROMPT-PCOB.md
- COL_* : nœuds VIDES (invisibles) ; extras glTF {forme, ...dimensions en m} ;
  box : origine au centre, scale = demi-dimensions ; cyl : origine au centre de la base, axe +Z Blender (= +Y glTF).
- ANC_* : nœuds vides ; ANC_porte_* : -Y Blender (= +Z glTF) vers l'extérieur."""
import bpy, bmesh, math
from mathutils import Vector, Matrix

def lien(o):
    bpy.context.scene.collection.objects.link(o); return o

def mat_tex(nom, col, nrm=None, rough=0.8, alpha=False, emission=None):
    m = bpy.data.materials.new(nom); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    if col:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(col)
        nt.links.new(t.outputs[0], b.inputs['Base Color'])
        if alpha:
            nt.links.new(t.outputs[1], b.inputs['Alpha'])
            m.blend_method = 'CLIP'; m.alpha_threshold = 0.5
            try: m.surface_render_method = 'DITHERED'
            except Exception: pass
    if nrm:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(nrm)
        n.image.colorspace_settings.name = 'Non-Color'
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(n.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = rough
    if emission:
        b.inputs['Emission Color'].default_value = (*emission, 1); b.inputs['Emission Strength'].default_value = 3.0
    if alpha:
        m.use_backface_culling = False
    return m

def mat_couleur(nom, hexa, rough=0.8, emission=False, vcol=False):
    rgb = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    lin = [c ** 2.2 for c in rgb]
    m = bpy.data.materials.new(nom); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin, 1); b.inputs['Roughness'].default_value = rough
    if vcol:   # COLOR_0 multiplie la couleur de base (spec glTF)
        ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Col'
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'
        mx.inputs[0].default_value = 1.0; mx.inputs[6].default_value = (*lin, 1)
        nt.links.new(ca.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
    if emission:
        b.inputs['Emission Color'].default_value = (*lin, 1); b.inputs['Emission Strength'].default_value = 4.0
    return m

def _obj(nom, bm):
    me = bpy.data.meshes.new(nom); bm.to_mesh(me); bm.free()
    o = lien(bpy.data.objects.new(nom, me))
    for p in me.polygons: p.use_smooth = True
    return o

def cylindre(nom, r, h, seg, z0=0.0, inverse=False, solid=0.0, caps=False, centre=Vector()):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, segments=seg, radius1=r, radius2=r, depth=h)
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((centre.x, centre.y, z0 + h / 2)))
    if inverse:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    if solid:
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=solid)
    return _obj(nom, bm)

def anneau(nom, r0, r1, ep, seg, base):
    bm = bmesh.new()
    a = bmesh.ops.create_circle(bm, segments=seg, radius=r1)['verts']
    b = bmesh.ops.create_circle(bm, segments=seg, radius=r0)['verts']
    for i in range(seg):
        bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=ep)
    bmesh.ops.translate(bm, verts=bm.verts, vec=base + Vector((0, 0, ep)))
    return _obj(nom, bm)

def boite(nom, dims, centre, rotz=0.0, ouverte=False):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=dims, verts=bm.verts)
    if ouverte:   # sans faces Y (couloir)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs(f.normal.y) > 0.9], context='FACES')
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(), matrix=Matrix.Rotation(rotz, 3, 'Z'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=centre)
    return _obj(nom, bm)

def boite_ouverte(nom, larg, prof, haut, centre):
    return boite(nom, (larg, prof, haut), centre + Vector((0, 0, haut / 2)), ouverte=True)

def retirer_faces(o, pred):
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if pred(f.calc_center_median())], context='FACES')
    bm.to_mesh(o.data); bm.free()

def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)

def joindre(objs, nom):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join(); o = objs[0]; o.name = nom; o.data.name = nom
    return o

def lod(src, nom, ratio):
    o = src.copy(); o.data = src.data.copy(); o.name = nom; o.data.name = nom
    lien(o)
    d = o.modifiers.new('dec', 'DECIMATE'); d.ratio = ratio; d.use_collapse_triangulate = True
    with bpy.context.temp_override(object=o, active_object=o):
        bpy.ops.object.modifier_apply(modifier='dec')
    return o

def racine(nom):
    e = lien(bpy.data.objects.new(nom, None)); e.empty_display_type = 'PLAIN_AXES'; return e

def _vide(nom, parent, typ='PLAIN_AXES'):
    e = lien(bpy.data.objects.new(nom, None)); e.empty_display_type = typ; e.parent = parent
    return e

def col_box(nom, demi, centre, rotz=0.0, parent=None, rotx=0.0):
    e = _vide(nom, parent, 'CUBE'); e.location = centre; e.rotation_euler = (rotx, 0, rotz); e.scale = demi
    e['forme'] = 'box'; e['demi_dimensions_m'] = [round(x, 4) for x in demi]
    return e

def col_cyl(nom, r, h, base, parent=None):
    e = _vide(nom, parent, 'CIRCLE'); e.location = base; e.scale = (r, r, h)
    e['forme'] = 'cyl'; e['rayon_m'] = round(r, 4); e['hauteur_m'] = round(h, 4)
    e['origine'] = 'centre de la base'
    return e

def col_capsule(nom, r, h, base, parent=None):
    e = col_cyl(nom, r, h, base, parent); e['forme'] = 'capsule'; return e

def ancre(nom, pos, rotz=0.0, parent=None):
    e = _vide(nom, parent, 'SINGLE_ARROW'); e.location = pos; e.rotation_euler = (0, 0, rotz); return e

import os
_VANN = os.environ.get('VANNIER_GLB', os.path.join(os.path.dirname(__file__), '..', '..', '..', 'public', 'assets', 'personnages', 'vannier', 'vannier_base.glb'))
def silhouette_vannier():
    """Importe le Vannier livré (1,2 m) comme repère d'échelle ; renvoie l'armature (déplaçable)."""
    avant = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=_VANN)
    neufs = [o for o in bpy.data.objects if o not in avant]
    arm = [o for o in neufs if o.type == 'ARMATURE'][0]
    class _V:
        def __init__(s): s.arm = arm; s.objs = neufs
        @property
        def location(s): return s.arm.location
        @location.setter
        def location(s, v): s.arm.location = v
    v = _V()
    return v

def retirer(v):
    for o in getattr(v, 'objs', [v]):
        bpy.data.objects.remove(o)

def exporter(racine_obj, chemin):
    bpy.ops.object.select_all(action='DESELECT')
    def sel(o):
        o.select_set(True); [sel(c) for c in o.children]
    sel(racine_obj)
    bpy.ops.export_scene.gltf(filepath=chemin, export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=True, export_extras=True, export_animations=False,
                              export_vertex_color='ACTIVE', export_image_format='AUTO')
