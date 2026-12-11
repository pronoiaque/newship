"""Toit conique tressé (réutilisé par les structures)."""
import math, bmesh
from mathutils import Vector
import s2kit as K
from s2kit import kit, tressage

def toit_conique(nom, r, h, z0, c=Vector(), seg=40, ann=8):
    bm = bmesh.new(); ring = []
    for j in range(ann):
        rr = r * (1 - j / ann); z = z0 + h * j / ann
        ring.append([bm.verts.new((c.x + rr * math.cos(2 * math.pi * i / seg), c.y + rr * math.sin(2 * math.pi * i / seg), c.z + z)) for i in range(seg)])
    pointe = bm.verts.new((c.x, c.y, c.z + z0 + h + 0.2))
    for j in range(ann - 1):
        for i in range(seg):
            bm.faces.new((ring[j][i], ring[j][(i + 1) % seg], ring[j + 1][(i + 1) % seg], ring[j + 1][i]))
    for i in range(seg):
        bm.faces.new((ring[-1][i], ring[-1][(i + 1) % seg], pointe))
    o = kit._obj(nom, bm)
    K.uv_cyl(o, ru=2 * math.pi * r / 0.5, rv=2.0)
    K.appliquer_mod(o, 'SOLIDIFY', thickness=0.05)
    return o
