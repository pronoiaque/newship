"""Tressage par Geometry Nodes : relief de vannerie (brins alternés dessus/dessous)
le long de deux coordonnées (s, t).  mode 'cyl' : s = angle autour de Z, t = Z (toits, capuches,
paniers) ; mode 'plan' : s = X ou Y, t = Z (parois planes, sacoches).
appliquer(obj, ...) ajoute le modificateur puis l'applique (convention : appliqué avant export)."""
import bpy, math

def _groupe(nom, mode, ns, nt, amp, subdiv):
    if nom in bpy.data.node_groups:
        return bpy.data.node_groups[nom]
    g = bpy.data.node_groups.new(nom, 'GeometryNodeTree')
    g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N = g.nodes; L = g.links.new
    gi = N.new('NodeGroupInput'); go = N.new('NodeGroupOutput')
    sub = N.new('GeometryNodeSubdivideMesh'); sub.inputs['Level'].default_value = subdiv
    pos = N.new('GeometryNodeInputPosition'); sep = N.new('ShaderNodeSeparateXYZ')
    L(pos.outputs[0], sep.inputs[0])
    def m(op, a, b=None, v=None):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, x in enumerate((a, b)):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L(x, n.inputs[i])
        return n.outputs[0]
    if mode == 'cyl':
        s = m('MULTIPLY', m('ARCTAN2', sep.outputs[1], sep.outputs[0]), ns / math.pi)
    else:
        s = m('MULTIPLY', m('ADD', sep.outputs[0], sep.outputs[1]), ns)
    t = m('MULTIPLY', sep.outputs[2], nt)
    # brin : sin(pi s) * sin(pi t) -> alternance dessus/dessous ; + rainure entre rangs
    f = m('MULTIPLY', m('SINE', m('MULTIPLY', s, math.pi)), m('SINE', m('MULTIPLY', t, math.pi)))
    rain = m('MULTIPLY', m('ABSOLUTE', m('SINE', m('MULTIPLY', t, math.pi))), 0.6)
    h = m('MULTIPLY', m('ADD', f, rain), amp)
    nrm = N.new('GeometryNodeInputNormal')
    sc = N.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'
    L(nrm.outputs[0], sc.inputs[0]); L(h, sc.inputs['Scale'])
    sp = N.new('GeometryNodeSetPosition')
    L(gi.outputs[0], sub.inputs[0]); L(sub.outputs[0], sp.inputs['Geometry'])
    L(sc.outputs[0], sp.inputs['Offset']); L(sp.outputs[0], go.inputs[0])
    return g

def appliquer(obj, mode='cyl', ns=24, nt=30, amp=0.006, subdiv=1):
    g = _groupe(f'tressage_{mode}_{ns}_{nt}_{amp}_{subdiv}', mode, ns, nt, amp, subdiv)
    md = obj.modifiers.new('tressage', 'NODES'); md.node_group = g
    bpy.context.view_layer.objects.active = obj
    with bpy.context.temp_override(object=obj, active_object=obj):
        bpy.ops.object.modifier_apply(modifier=md.name)
