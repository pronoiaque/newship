"""Ré-export S0 par l'outillage d'actob (tools/blender/newship_export.py : ne.verifier puis ne.exporter).
blender -b <scène.blend> --python reexport_ne.py -- <dépôt> <dossier assets-sources> <vannier|maison|saule>
Les .glb bruts vont dans assets-sources/ (hors git), puis tools/assets/optimiser.ts les écrit dans public/assets/."""
import bpy, sys, os, json
a = sys.argv[sys.argv.index('--') + 1:]
DEPOT, SRC, QUOI = a
sys.path.append(os.path.join(DEPOT, 'tools', 'blender'))
import newship_export as ne


def arbre(rac):
    out = [rac]
    for c in rac.children:
        out += arbre(c)
    return out


if QUOI == 'vannier':
    arm = bpy.data.objects['vannier']
    corps = bpy.data.objects['vannier_corps']
    cap = bpy.data.objects['vannier_coiffe_capuche']
    sac = bpy.data.objects['vannier_acc_sacoche']
    for t in arm.animation_data.nla_tracks:
        t.mute = False
    ne.exporter(f'{SRC}/vannier_anims.glb', 'personnage', objets=[arm])
    # pièces sans animation : on retire les clips avant export
    arm.animation_data_clear()
    for act in list(bpy.data.actions):
        bpy.data.actions.remove(act)
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.scale = (1, 1, 1)
    ne.exporter(f'{SRC}/vannier_base.glb', 'personnage', objets=[arm, corps])
    ne.exporter(f'{SRC}/vannier_coiffe_capuche.glb', 'personnage', objets=[arm, cap])
    ne.exporter(f'{SRC}/vannier_acc_sacoche.glb', 'personnage', objets=[arm, sac])
elif QUOI == 'maison':
    rac = bpy.data.objects['claie_maison_panier_a']
    ne.exporter(f'{SRC}/claie_maison_panier_a.glb', 'maison', objets=arbre(rac))
elif QUOI == 'saule':
    rac = bpy.data.objects['osier_saule_geant_a']
    meta = json.load(open(os.environ['IMPOSTEUR_META']))   # .json produit par saule_build.py
    rac['imposteur'] = json.dumps(dict(meta, fichier='osier/osier_saule_geant_a_imposteur.png'), ensure_ascii=False)
    ne.exporter(f'{SRC}/osier_saule_geant_a.glb', 'arbre', objets=arbre(rac))
