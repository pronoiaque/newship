import bpy, math, mathutils
def setup(engine='BLENDER_EEVEE_NEXT', res=(900,900)):
    sc=bpy.context.scene; sc.render.engine=engine
    sc.render.resolution_x,sc.render.resolution_y=res
    w=bpy.data.worlds.get('W') or bpy.data.worlds.new('W'); sc.world=w; w.use_nodes=True
    w.node_tree.nodes['Background'].inputs[0].default_value=(0.55,0.62,0.7,1); w.node_tree.nodes['Background'].inputs[1].default_value=0.8
    if not bpy.data.objects.get('SUN'):
        l=bpy.data.lights.new('SUN','SUN'); l.energy=3.5; o=bpy.data.objects.new('SUN',l); sc.collection.objects.link(o)
        o.rotation_euler=(math.radians(50),0,math.radians(35))
    if not bpy.data.objects.get('SOL'):   # sol de capture (jamais exporté : hors hiérarchie des assets)
        me=bpy.data.meshes.new('SOL'); import bmesh; bm=bmesh.new(); bmesh.ops.create_grid(bm,x_segments=1,y_segments=1,size=300); bm.to_mesh(me); bm.free()
        so=bpy.data.objects.new('SOL',me); sc.collection.objects.link(so)
        m=bpy.data.materials.new('SOL'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(0.16,0.2,0.1,1); me.materials.append(m)
    sc.view_settings.view_transform='AgX' if 'AgX' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
def cam(target, dist, az, el=15, lens=50, ortho=None):
    sc=bpy.context.scene
    c=bpy.data.objects.get('CAM')
    if not c:
        c=bpy.data.objects.new('CAM',bpy.data.cameras.new('CAM')); sc.collection.objects.link(c)
    c.data.lens=lens; c.data.clip_end=2000
    if ortho: c.data.type='ORTHO'; c.data.ortho_scale=ortho
    else: c.data.type='PERSP'
    t=mathutils.Vector(target); a=math.radians(az); e=math.radians(el)
    c.location=t+mathutils.Vector((math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e)))*dist
    c.rotation_euler=(t-c.location).to_track_quat('-Z','Y').to_euler(); sc.camera=c
def shot(path):
    bpy.context.scene.render.filepath=path; bpy.ops.render.render(write_still=True)
