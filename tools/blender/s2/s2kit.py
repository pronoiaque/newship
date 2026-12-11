"""Outils du lot S2 (pcob) : planchers, rampes, pilotis, cordes, parois tressées, export.
S'appuie sur tools/blender/s0/kit.py (conventions COL_/ANC_, LOD) et newship_export (ne.verifier/exporter).
Repère Blender : Z en haut, portes vers -Y. Niveau des planchers sur pilotis : ZP = 3,15 m."""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, '..', 's0'))
sys.path.insert(0, os.path.join(ICI, '..'))
import kit, tressage, rendutil as R   # noqa: E402
import newship_export as ne            # noqa: E402

TEX = os.environ.get('NS_TEX', os.path.join(ICI, '..', 'tex')) + '/'
Z0, EP = 3.0, 0.15
ZP = Z0 + EP
PENTE_RAMPE = math.radians(28)

_mats = {}
def M(nom):
    """Deux matériaux partagés par tout le kit : osier (texture tressée) et mousse (émissive)."""
    if nom not in _mats:
        if nom == 'osier':
            _mats[nom] = kit.mat_tex('claie_osier', TEX + 'claie_osier_tresse.png', TEX + 'claie_osier_tresse_normal.png', rough=0.85)
        elif nom == 'mousse':
            _mats[nom] = kit.mat_couleur('claie_mousse', '#9be37a', rough=0.6, emission=True)
    return _mats[nom]

def neuf():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()

def uv_auto(o, k=1.0):
    """UV « boîte » : projection selon l'axe dominant de la normale (échelle k par mètre)."""
    me = o.data
    uv = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n = p.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            u, v = [(c.y, c.z), (c.x, c.z), (c.x, c.y)][ax]
            uv.data[li].uv = (u * k, v * k)

def uv_cyl(o, ru=4.0, rv=1.0):
    me = o.data
    uv = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name='UVMap')
    for l in me.loops:
        co = me.vertices[l.vertex_index].co
        uv.data[l.index].uv = ((math.atan2(co.y, co.x) / (2 * math.pi) + 0.5) * ru, co.z * rv)

def appliquer_mod(o, typ, **kw):
    md = o.modifiers.new('m', typ)
    for k, v in kw.items(): setattr(md, k, v)
    with bpy.context.temp_override(object=o, active_object=o):
        bpy.ops.object.modifier_apply(modifier=md.name)

def baton(nom, a, b, r, seg=6):
    """Cylindre (bâton, poteau, corde) entre deux points."""
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=seg, radius1=r, radius2=r, depth=d.length)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(), matrix=q.to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=(a + b) / 2)
    return kit._obj(nom, bm)

def corde(nom, a, b, fleche=0.0, n=8, r=0.025):
    """Corde tendue (chaînette approchée par une parabole) : suite de bâtons."""
    a, b = Vector(a), Vector(b)
    pts = [a.lerp(b, i / n) - Vector((0, 0, fleche * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]
    return kit.joindre([baton(f'{nom}_{i}', pts[i], pts[i + 1], r, 4) for i in range(n)], nom)

def planche(nom, dims, centre, rotx=0.0, rotz=0.0):
    o = kit.boite(nom, dims, Vector())
    o.rotation_euler = (rotx, 0, rotz); o.location = centre
    with bpy.context.temp_override(object=o, active_object=o, selected_editable_objects=[o]):
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o

def plancher_lattes(nom, larg, long, z_haut, centre=Vector(), ep=EP, rotz=0.0, lattes=True):
    """Plancher (boîte) + COL_box identique (coïncidence visuel/collision)."""
    c = Vector((centre.x, centre.y, z_haut - ep / 2))
    o = kit.boite(nom, (larg, long, ep), c, rotz=rotz)
    return o, ((larg / 2, long / 2, ep / 2), c, rotz)

def rampe(nom, x, y_haut, z_haut, larg=1.6, sens=-1, ep=0.12):
    """Rampe-escalier droite qui descend de (x, y_haut, z_haut) jusqu'au sol, vers sens*Y.
    Renvoie (objets visuels, COL box du tablier, pied, COL box des deux garde-corps).
    Les garde-corps sont des planches pleines (0,9 m) qui ont leur collision : on ne tombe plus
    de la rampe ni ne passe au travers (retour d'Olivier après S3)."""
    run = z_haut / math.tan(PENTE_RAMPE)
    L = math.hypot(run, z_haut)
    a = math.atan2(z_haut, run)
    rotx = a if sens < 0 else -a
    mid = Vector((x, y_haut + sens * run / 2, z_haut / 2))
    nrm = Matrix.Rotation(rotx, 3, 'X') @ Vector((0, 0, 1))
    c = mid - nrm * ep / 2
    deck = planche(nom, (larg, L, ep), c, rotx=rotx)
    objs = [deck]
    n = int(L / 0.45)
    for i in range(1, n):   # lattes transversales (relief des marches)
        p = Vector((x, y_haut + sens * run * i / n, z_haut * (1 - i / n)))
        objs.append(baton(f'{nom}_latte_{i}', p + Vector((-larg / 2, 0, 0.02)), p + Vector((larg / 2, 0, 0.02)), 0.03, 4))
    rails = []
    HR, ER = 0.9, 0.08   # hauteur et épaisseur des garde-corps
    for sx in (-1, 1):
        cr = mid + nrm * (HR / 2) + Vector((sx * (larg / 2 + ER / 2), 0, 0))
        objs.append(planche(f'{nom}_garde_{sx}', (ER, L, HR), cr, rotx=rotx))
        objs.append(baton(f'{nom}_main_{sx}', (x + sx * (larg / 2 + ER / 2), y_haut, z_haut + HR + 0.03),
                          (x + sx * (larg / 2 + ER / 2), y_haut + sens * run, HR + 0.03), 0.04, 6))
        rails.append(((ER / 2, L / 2, HR / 2), cr, rotx))
    bas = Vector((x, y_haut + sens * run, 0))
    return objs, ((larg / 2, L / 2, ep / 2), c, rotx), bas, rails

def col_rampe(rac, col_r, rails):
    """COL du tablier et des deux garde-corps d'une rampe."""
    d, c, rx = col_r
    kit.col_box('COL_box_rampe', d, c, 0, rac, rotx=rx)
    for i, (d, c, rx) in enumerate(rails):
        kit.col_box(f'COL_box_rampe_garde_{i + 1}', d, c, 0, rac, rotx=rx)

def pilotis(cs, h=Z0, r=0.1):
    return [(Vector((c[0], c[1], 0)), kit.cylindre(f'pilotis_{i}', r, h, 7, centre=Vector((c[0], c[1], 0)))) for i, c in enumerate(cs)]

def paroi_cyl(nom, r, z0, h, seg=48, rangs=12, trou=None, amp=0.02, ep=0.06, r_haut=None):
    """Paroi tressée (cylindre ou tronc de cône), `trou(centre)` retire des faces (portes, fenêtres)."""
    r_haut = r if r_haut is None else r_haut
    bm = bmesh.new(); rows = []
    for j in range(rangs + 1):
        t = j / rangs; rr = r + (r_haut - r) * t; z = z0 + h * t
        rows.append([bm.verts.new((rr * math.cos(2 * math.pi * i / seg - math.pi / 2 + math.pi / seg),
                                   rr * math.sin(2 * math.pi * i / seg - math.pi / 2 + math.pi / seg), z)) for i in range(seg)])
    for j in range(rangs):
        for i in range(seg):
            bm.faces.new((rows[j][i], rows[j][(i + 1) % seg], rows[j + 1][(i + 1) % seg], rows[j + 1][i]))
    if trou:
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if trou(f.calc_center_median())], context='FACES')
    o = kit._obj(nom, bm)
    uv_cyl(o, ru=2 * math.pi * r / 0.45, rv=1 / 0.45)
    tressage.appliquer(o, 'cyl', ns=seg // 2, nt=rangs / h * 0.5, amp=amp, subdiv=0)
    appliquer_mod(o, 'SOLIDIFY', thickness=ep, offset=1.0)
    return o

def col_paroi(rac, prefixe, r, z0, h, pans=12, sans=(), a0=-math.pi / 2):
    """COL_box le long d'une paroi circulaire ; pans de `sans` omis (porte)."""
    arc = 2 * math.pi * r / pans
    for i in range(pans):
        if i in sans: continue
        an = a0 + i / pans * 2 * math.pi
        kit.col_box(f'COL_box_{prefixe}_{i+1}', (arc / 2 * 1.02, 0.05, h / 2),
                    Vector((math.cos(an) * r, math.sin(an) * r, z0 + h / 2)), an + math.pi / 2, rac)

def lanterne(pos):
    """Lanterne de mousse (cage + boule émissive) suspendue sous `pos`."""
    pos = Vector(pos)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.13, location=pos - Vector((0, 0, 0.2)))
    m = bpy.context.active_object; m.name = 'mousse'
    bpy.ops.object.transform_apply(location=True)
    m.data.materials.append(M('mousse'))
    cage = kit.joindre([kit.cylindre('cage_h', 0.16, 0.04, 8, z0=pos.z - 0.06, centre=pos, solid=0.012),
                        kit.cylindre('cage_b', 0.16, 0.04, 8, z0=pos.z - 0.38, centre=pos, solid=0.012)]
                       + [kit.cylindre(f'brin_{i}', 0.012, 0.32, 4, z0=pos.z - 0.36,
                                       centre=pos + Vector((math.cos(i * 2.09) * 0.15, math.sin(i * 2.09) * 0.15, 0))) for i in range(3)], 'cage')
    return [m, cage]

def finir(nom, pieces, ratio1=0.4, ratio2=0.12):
    """Matériau osier par défaut, UV, jonction en LOD0, LOD1/LOD2 décimés, racine."""
    for o in pieces:
        if not o.data.materials: o.data.materials.append(M('osier'))
        if not o.data.uv_layers: uv_auto(o, 2.0)
    lod0 = kit.joindre(pieces, 'LOD0')
    lod1 = kit.lod(lod0, 'LOD1', ratio1); lod2 = kit.lod(lod0, 'LOD2', ratio2)
    rac = kit.racine(nom)
    for o in (lod0, lod1, lod2): o.parent = rac
    print('TRIS', nom, kit.tris(lod0), kit.tris(lod1), kit.tris(lod2))
    return rac, (lod0, lod1, lod2)

def arbre(o):
    out = [o]
    for c in o.children: out += arbre(c)
    return out

def exporter(rac, categorie, sortie):
    rap = ne.verifier(categorie, arbre(rac))
    print('VERIF', rac.name, rap)
    ne.exporter(f'{sortie}/{rac.name}.glb', categorie, objets=arbre(rac))

def captures(rac, lods, sh, cible, dist, vann=None, vues=((35, 14), (0, 6))):
    R.setup(res=(900, 900))
    lods[1].hide_render = lods[2].hide_render = True
    for o in bpy.data.objects:
        if o.type == 'EMPTY': o.hide_render = True
    v = None
    if vann is not None:
        v = kit.silhouette_vannier(); v.location = vann
    for i, (az, el) in enumerate(vues):
        R.cam(cible, dist, az, el); R.shot(f'{sh}/{rac.name}_{i}.png')
    if v: kit.retirer(v)
    lods[1].hide_render = lods[2].hide_render = False

def col_paroi_centre(rac, prefixe, c, r, z0, h, pans=12, sans=()):
    arc = 2 * math.pi * r / pans
    for i in range(pans):
        if i in sans: continue
        an = -math.pi / 2 + i / pans * 2 * math.pi
        kit.col_box(f'COL_box_{prefixe}_{i+1}', (arc / 2 * 1.02, 0.05, h / 2),
                    Vector((c.x + math.cos(an) * r, c.y + math.sin(an) * r, z0 + h / 2)), an + math.pi / 2, rac)
