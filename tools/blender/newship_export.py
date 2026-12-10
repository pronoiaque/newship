"""NewShip — vérification des conventions et export glTF depuis Blender (EVO-06, pcob).

À exécuter dans Blender (4.x), par le MCP Blender ou la console Python :

    import sys; sys.path.append('<dépôt>/tools/blender')
    import newship_export as ne
    rapport = ne.verifier('maison')                       # catégorie : prop, maison, batiment, personnage, arbre, decor
    ne.exporter('<dépôt>/assets-sources/claie_maison_panier_a.glb', 'maison')

Conventions (docs/blender/PROMPT-PCOB.md) :
- 1 unité = 1 m, transformations appliquées, pivot au sol ;
- nœuds LOD0 / LOD1 / LOD2 (suffixe), collisions COL_box_* / COL_capsule_* / COL_cyl_* / COL_sphere_*,
  ancrages ANC_* (vides) ;
- au plus 2 matériaux (sauf personnage), textures en puissances de 2, budgets de budgets.json.

`exporter` refuse d'écrire si `verifier` trouve une erreur bloquante (sauf force=True).
Le fichier exporté passe ensuite par `npx tsx tools/assets/optimiser.ts` (meshopt + KTX2), côté
actob ou pcob : aucun binaire natif requis.
"""

import json
import math
import os
import re

import bpy
import mathutils

ICI = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(ICI, 'budgets.json'), encoding='utf8') as f:
    BUDGETS = json.load(f)

RE_COL = re.compile(r'^COL_(box|capsule|cyl|sphere)_[A-Za-z0-9_]+$')
RE_LOD = re.compile(r'(^|_)LOD([0-9])$')
RE_ANC = re.compile(r'^ANC_[a-z]+_[A-Za-z0-9_]+$')


def _niveau_lod(obj):
    o = obj
    while o is not None:
        m = RE_LOD.search(o.name)
        if m:
            return int(m.group(2))
        o = o.parent
    return 0


def _est_collision(obj):
    o = obj
    while o is not None:
        if o.name.startswith('COL_'):
            return True
        o = o.parent
    return False


def _triangles(obj, depsgraph):
    ev = obj.evaluated_get(depsgraph)
    me = ev.to_mesh()
    try:
        me.calc_loop_triangles()
        return len(me.loop_triangles)
    finally:
        ev.to_mesh_clear()


def verifier(categorie, objets=None):
    """Contrôle les conventions sur les objets donnés (par défaut : toute la scène visible).

    Renvoie un dict {erreurs, avertissements, mesures} et l'affiche.
    """
    if categorie not in BUDGETS['triangles'] and categorie != 'animation':
        connues = ', '.join([*BUDGETS['triangles'], 'animation'])
        raise ValueError(f'catégorie inconnue : {categorie} ({connues})')
    objets = list(objets or [o for o in bpy.context.scene.objects if o.visible_get()])
    dg = bpy.context.evaluated_depsgraph_get()
    erreurs, avert = [], []
    tris_lod = {}
    materiaux = set()
    for o in objets:
        nom = o.name
        if nom.startswith('COL_') and not RE_COL.match(nom):
            erreurs.append(f'collision mal nommée : {nom} (COL_box_|capsule_|cyl_|sphere_<nom>)')
        if nom.startswith('ANC_') and not RE_ANC.match(nom):
            erreurs.append(f'ancrage mal nommé : {nom} (ANC_<type>_<nom>)')
        if nom.startswith('ANC_') and o.type != 'EMPTY':
            erreurs.append(f'ancrage {nom} : doit être un objet vide (Empty)')
        if o.type == 'MESH':
            s = o.matrix_world.to_scale()
            if o.parent is None and any(abs(c - 1) > 1e-4 for c in s):
                avert.append(f'{nom} : échelle {tuple(round(c, 3) for c in s)} non appliquée (Ctrl+A)')
            if _est_collision(o):
                continue
            n = _niveau_lod(o)
            tris_lod[n] = tris_lod.get(n, 0) + _triangles(o, dg)
            for slot in o.material_slots:
                if slot.material:
                    materiaux.add(slot.material.name)
    # « animation » : clips seuls (ossature sans maillage), pas de budget de triangles.
    budget = BUDGETS['triangles'].get(categorie, 0)
    lod0 = tris_lod.get(0, 0)
    if lod0 > budget:
        erreurs.append(f'LOD0 : {lod0} triangles > budget {budget} ({categorie})')
    for n, ratio in ((1, 0.6), (2, 0.25)):
        if n in tris_lod and lod0 and tris_lod[n] > ratio * lod0:
            avert.append(f'LOD{n} : {tris_lod[n]} triangles, plus de {int(ratio * 100)} % du LOD0')
    if categorie != 'personnage' and len(materiaux) > BUDGETS['materiauxMax']:
        erreurs.append(f'{len(materiaux)} matériaux > {BUDGETS["materiauxMax"]} : {sorted(materiaux)}')
    px_max = BUDGETS['texturePx'].get(categorie)
    for img in bpy.data.images:
        if img.users == 0 or img.size[0] == 0:
            continue
        w, h = img.size
        if not (w & (w - 1) == 0 and h & (h - 1) == 0):
            erreurs.append(f'texture {img.name} {w}×{h} : pas en puissances de 2')
        if px_max and max(w, h) > px_max:
            erreurs.append(f'texture {img.name} {w}×{h} > {px_max} px ({categorie})')
    # Pivot au sol : la base de l'ensemble doit être à z ≈ 0 (Blender est Z-haut).
    zmin = math.inf
    for o in objets:
        if o.type == 'MESH' and not _est_collision(o):
            for c in o.bound_box:
                zmin = min(zmin, (o.matrix_world @ mathutils.Vector(c)).z)
    if zmin is not math.inf and abs(zmin) > 0.05:
        avert.append(f'base à z = {zmin:.2f} m : le pivot doit être au sol (z = 0)')
    rapport = {
        'erreurs': erreurs,
        'avertissements': avert,
        'mesures': {
            'triangles_par_lod': {f'LOD{k}': v for k, v in sorted(tris_lod.items())},
            'materiaux': sorted(materiaux),
            'collisions': sorted(o.name for o in objets if o.name.startswith('COL_')),
            'ancrages': sorted(o.name for o in objets if o.name.startswith('ANC_')),
        },
    }
    print(json.dumps(rapport, ensure_ascii=False, indent=2))
    return rapport


def exporter(chemin, categorie, objets=None, force=False):
    """Vérifie puis exporte en glb (+Y en haut, transformations appliquées, sélection seule si objets)."""
    rapport = verifier(categorie, objets)
    if rapport['erreurs'] and not force:
        raise RuntimeError(f'export refusé : {len(rapport["erreurs"])} erreur(s), voir le rapport')
    os.makedirs(os.path.dirname(os.path.abspath(chemin)), exist_ok=True)
    if objets:
        bpy.ops.object.select_all(action='DESELECT')
        for o in objets:
            o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=chemin,
        export_format='GLB',
        use_selection=bool(objets),
        export_apply=True,
        export_yup=True,
        export_extras=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_animations=categorie in ('personnage', 'animation'),
        export_skins=categorie in ('personnage', 'animation'),
        export_morph=categorie == 'personnage',
    )
    print(f'exporté : {chemin}')
    return rapport


def gabarits():
    """Ajoute un Vannier de 1,2 m et une porte de 1,5 × 0,8 m (gabarits d'échelle pour les captures)."""
    e = BUDGETS['echelle']
    col = bpy.data.collections.get('GABARITS') or bpy.data.collections.new('GABARITS')
    if col.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(col)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.3, depth=e['vannier_m'], location=(1.5, 0, e['vannier_m'] / 2))
    v = bpy.context.active_object
    v.name = 'GABARIT_vannier_1m20'
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-1.5, 0, e['porteHauteur_m'] / 2))
    p = bpy.context.active_object
    p.scale = (e['porteLargeur_m'], 0.05, e['porteHauteur_m'])
    p.name = 'GABARIT_porte_1m50'
    for o in (v, p):
        for c in o.users_collection:
            c.objects.unlink(o)
        col.objects.link(o)
        o.hide_render = False
    print('gabarits ajoutés (collection GABARITS, à masquer avant export)')
