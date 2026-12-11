"""Aide à la rédaction du plan de masse de Claie (EVO-06 S2) : calcule les rotations (portes vers le
centre, rampes perpendiculaires aux passerelles, roue du moulin dans la rivière), vérifie les
écarts, et écrit content/village-claie.json (déclaratif, relu et ajustable à la main).
  python3 tools/village/generer-plan.py"""
import json, math, os
ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, '..', '..', 'content', 'village-claie.json')

riviere = [[-106, 26], [-90, 21], [-66, 12], [-40, -12], [-14, -30], [12, -40], [38, -52], [50, -68], [54, -80]]
def d_riv(x, z):
    best = 1e9
    for (ax, az), (bx, bz) in zip(riviere, riviere[1:]):
        dx, dz = bx - ax, bz - az; L2 = dx * dx + dz * dz
        t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / L2))
        best = min(best, math.hypot(x - ax - dx * t, z - az - dz * t))
    return best

E = []; occupe = []   # (x, z, rayon)
def libre(x, z, r, riv=True, marge_riv=6):
    if riv and d_riv(x, z) < r + marge_riv: return False
    if math.hypot(x - 22, z) < r + 7: return False          # aire du vaisseau
    return all(math.hypot(x - a, z - b) >= r + c for a, b, c in occupe)
def ajouter(e, r):
    E.append(e)
    if 'x' in e: occupe.append((e['x'], e['z'], r))
rot_vers_centre = lambda x, z: round(math.degrees(math.atan2(-x, z)), 2)

occupe += [(4, -15, 12), (0, 106, 24)]   # places (rayon + raccord)
# Le Hamac et le Grand Saule ; la Hune sur son ascenseur, au-dessus du tronc.
occupe.append((0, 0, 4))
ajouter({'id': 'grand_saule', 'prefab': 'osier_saule_geant_a', 'type': 'saule', 'quartier': 'hamac', 'x': -12, 'z': 6, 'echelle': 1.15}, 6)
ajouter({'id': 'ascenseur_hune', 'prefab': 'claie_ascenseur', 'type': 'ascenseur', 'quartier': 'hune', 'x': -12, 'z': 13, 'rot_deg': 0}, 2)
ajouter({'id': 'hune', 'prefab': 'claie_hune', 'type': 'hune', 'quartier': 'hune', 'sur': 'ascenseur_hune:ANC_support_haut'}, 0)
# Place aux lanternes, tour.
ajouter({'id': 'tour_lanternes', 'prefab': 'claie_tour_lanternes', 'type': 'tour', 'quartier': 'place', 'x': 7, 'z': -17}, 14)
# Rampe d'envol sur la crête nord (azimut 90°) ; moulin à brises sur la crête ouest.
ajouter({'id': 'rampe', 'prefab': 'claie_rampe_envol', 'type': 'rampe', 'quartier': 'rampe', 'x': 0, 'z': 114, 'rot_deg': 90}, 0)
occupe.append((0, 111, 18))
ajouter({'id': 'moulin_brises', 'prefab': 'claie_moulin_brises', 'type': 'moulin', 'quartier': 'rampe', 'x': -98, 'z': -40, 'rot_deg': rot_vers_centre(-98, -40), 'aplanir_m': 5}, 9)
# Moulin à aubes : à 5,5 m de la rivière, roue (+x local) vers l'eau.
ax, az, bx, bz = -40, -12, -66, 12
nx, nz = (bz - az), -(bx - ax); l = math.hypot(nx, nz); nx, nz = nx / l, nz / l
mx, mz = (ax + bx) / 2 - nx * 6.5, (az + bz) / 2 - nz * 6.5
ajouter({'id': 'moulin_aubes', 'prefab': 'claie_moulin_aubes', 'type': 'moulin', 'quartier': 'riviere', 'x': round(mx, 2), 'z': round(mz, 2),
         'rot_deg': round(math.degrees(math.atan2(nz, nx)), 2)}, 7)
# Saules géants.
for i, (n, x, z) in enumerate([('b', -64, 46), ('c', 50, 60), ('a', 84, -6), ('b', -30, -74), ('c', 26, -88), ('c', -92, -6)]):
    assert libre(x, z, 7, riv=False), (n, x, z)
    ajouter({'id': f'saule_{i+1}', 'prefab': f'osier_saule_geant_{n}', 'type': 'saule', 'quartier': 'jardins' if z > 0 else 'riviere', 'x': x, 'z': z}, 14)
# Nacelles suspendues dans trois saules.
for i, (x, z) in enumerate([(-64, 46), (50, 60), (-30, -74)]):
    E.append({'id': f'nacelle_{i+1}', 'prefab': 'claie_nacelle', 'type': 'nacelle', 'quartier': 'canopee', 'x': x + 9, 'z': z + 3, 'hauteur_m': 21 + 3 * i})
# Ateliers : trois plateformes, une passerelle, un pont de corde.
# sur le premier gradin (plat), le long d'arcs de 10 m puis 16 m.
R1 = 50.0
th = [math.radians(142), None, None]
th[1] = th[0] - 10 / R1
th[2] = th[1] - 16 / R1
P = [(round(R1 * math.cos(t), 2), round(R1 * math.sin(t), 2)) for t in th]
for i, (x, z) in enumerate(P):
    a = th[min(i, 1)] - (5 if i == 0 else 8) / R1 if i < 2 else th[2] + 8 / R1
    rot = round(math.degrees(math.atan2(math.cos(a), -math.sin(a))) + 180, 2)
    ajouter({'id': f'plateforme_{i+1}', 'prefab': 'claie_plateforme', 'type': 'plateforme', 'quartier': 'ateliers', 'x': x, 'z': z, 'rot_deg': rot}, 4)
E.append({'id': 'passerelle_1', 'prefab': 'claie_passerelle_6', 'type': 'passerelle', 'quartier': 'ateliers', 'de': 'plateforme_1', 'vers': 'plateforme_2'})
E.append({'id': 'pont_1', 'prefab': 'claie_pont_corde_12', 'type': 'pont', 'quartier': 'ateliers', 'de': 'plateforme_2', 'vers': 'plateforme_3'})
occupe += [((P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2, 6), ((P[1][0] + P[2][0]) / 2, (P[1][1] + P[2][1]) / 2, 9)]
# Maisons-paniers : deux anneaux, porte vers le centre ; l'atelier de Jonc est la première.
n = 0
for rayon, nb, phase in ((47, 12, 0.0), (78, 16, 0.5)):
    for k in range(nb):
        an = (k + phase) / nb * 2 * math.pi
        for essai in range(6):
            a2 = an + (essai // 2 + 0.5 * (essai % 2)) * 0.06 * (-1) ** essai
            x, z = round(math.cos(a2) * rayon, 2), round(math.sin(a2) * rayon, 2)
            # emprise : maison (r 2,4) et rampe vers le centre (9,4 m)
            # emprise : maison et rampe tangentielle (le long du gradin)
            tx, tz = -z / rayon, x / rayon
            cx, cz = x + tx * 4.5, z + tz * 4.5
            if libre(cx, cz, 7, marge_riv=17) and d_riv(x, z) > 24:
                n += 1
                ajouter({'id': f'maison_{n}', 'prefab': f'claie_maison_panier_{"abcd"[n % 4]}', 'type': 'maison',
                         'quartier': 'ateliers' if x < -20 and z < 0 else ('jardins' if z > 0 else 'riviere'),
                         'x': x, 'z': z, 'rot_deg': round(rot_vers_centre(x, z) + 90, 2)}, 0)
                occupe.append((cx, cz, 7))
                break
print('maisons', n, 'emplacements', len(E))

plan = {
    'centre': {'lieu': 'os12', 'lat': 15.6, 'lon': -98.1},
    'quartiers': [
        {'id': 'place', 'nom': 'La Place aux lanternes', 'centre': [4, -15], 'rayon': 12},
        {'id': 'hamac', 'nom': 'Le Hamac et le Grand Saule', 'centre': [-6, 5], 'rayon': 18},
        {'id': 'hune', 'nom': 'La Hune', 'centre': [-12, 6], 'rayon': 8},
        {'id': 'musee', 'nom': 'Le Musée bas', 'centre': [-12, 0], 'rayon': 6},
        {'id': 'rampe', 'nom': "La Rampe d'envol", 'centre': [0, 110], 'rayon': 25},
        {'id': 'ateliers', 'nom': 'Les Ateliers', 'centre': [-30, 38], 'rayon': 22},
        {'id': 'riviere', 'nom': 'La Rivière lente et le Gué', 'centre': [0, -36], 'rayon': 30},
        {'id': 'jardins', 'nom': 'Les Jardins de mousse et les Ruches', 'centre': [55, 55], 'rayon': 30},
        {'id': 'canopee', 'nom': 'La canopée', 'centre': [0, 0], 'rayon': 100},
    ],
    'axes': [
        {'id': 'grande_allee', 'nom': 'Grande allée (Hamac → Rampe)', 'points': [[0, 4], [4, 40], [0, 96]]},
        {'id': 'allee_place', 'nom': 'Allée de la Place', 'points': [[2, -3], [4, -15]]},
        {'id': 'allee_gue', 'nom': 'Allée du Gué', 'points': [[0, -4], [2, -33], [8, -60]]},
    ],
    'places': [
        {'id': 'crete_rampe', 'nom': "Le replat de la Rampe", 'centre': [0, 120], 'rayon': 12},
        {'id': 'place_lanternes', 'nom': 'La Place aux lanternes', 'centre': [4, -15], 'rayon': 9},
    ],
    'riviere': {'points': riviere, 'gue': [2, -34]},
    'rampe': {'azimut_deg': 90},
    'gradins': [[41, 53], [75, 81]],
    'emplacements': E,
    'sentiers': {
        'noeuds': [{'id': 'hamac', 'x': 0, 'z': 0}, {'id': 'place', 'x': 4, 'z': -15}, {'id': 'gue', 'x': 2, 'z': -34},
                   {'id': 'ateliers', 'x': -30, 'z': 38}, {'id': 'grand_saule', 'x': -12, 'z': 4}, {'id': 'rampe', 'x': 0, 'z': 90},
                   {'id': 'jardins', 'x': 40, 'z': 40}, {'id': 'moulin', 'x': -46, 'z': 4}],
        'aretes': [['hamac', 'place'], ['hamac', 'gue'], ['hamac', 'grand_saule'], ['hamac', 'rampe'], ['gue', 'ateliers'],
                   ['grand_saule', 'moulin'], ['moulin', 'ateliers'], ['place', 'jardins'], ['jardins', 'rampe']],
    },
    'liaisons': [{'type': 'ascenseur', 'de': 'ascenseur_hune:ANC_porte_bas', 'vers': 'ascenseur_hune:ANC_porte_haut'}],
    'sites': [
        {'lieu': 'os12', 'x': 0, 'z': 0},
        {'lieu': 'os1', 'emplacement': 'hune', 'ancre': 'ANC_lanterne_1', 'hauteur_m': -3.0},
        {'lieu': 'os2', 'emplacement': 'rampe', 'ancre': 'ANC_envol_1'},
        {'lieu': 'os4', 'x': 2, 'z': -13},
        {'lieu': 'os5', 'x': 62, 'z': 74},
        {'lieu': 'os6', 'emplacement': 'atelier_jonc', 'ancre': 'ANC_porte_1'},
        {'lieu': 'os9', 'x': -12, 'z': 0},
        {'lieu': 'os11', 'x': 2, 'z': -34},
    ],
}
json.dump(plan, open(SORTIE, 'w'), ensure_ascii=False, indent=1)
