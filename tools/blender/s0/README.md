# Scripts Blender des prototypes S0 (pcob)

Blender 4.2 LTS, en mode headless (`blender -b --python …`). Les sources brutes restent **hors git** :
voir `assets/registre.json` pour les URL exactes.

| Script | Rôle |
|---|---|
| `textures.py` | génère les textures (écorce du Vannier, iris, vannerie, rameau de saule) |
| `vannier_build.py` + `vannier_style.py` | re-proportionne Universal Base Characters en Vannier (ossature UAL inchangée), yeux, paupières, couleur, morph targets |
| `vannier_export.py` | capuche et sacoche, retarget des clips UAL, captures, exports `.glb` |
| `maison_build.py` | maison-panier (claie), COL\_\*, ANC\_\*, LOD |
| `saule_build.py` | saule géant à partir de l'OBJ d'ez-tree, gaine, nacelle, LOD, imposteur |
| `tressage.py` | modificateur Geometry Nodes de vannerie (appliqué avant export) |
| `kit.py`, `rendutil.py`, `look.py` | outils communs, captures |
| `valider-glb.mjs` | passe les `.glb` au validateur Khronos (`npm i gltf-validator`) |

## Ordre d'exécution

```sh
B=blender   # Blender 4.2
SRC=~/sources-s0          # UBC, UAL1, UAL2, bark_willow, ez-tree (hors git)
TEX=$PWD/../tex            # les scripts lisent les textures dans <dossier_py>/../tex/
python3 textures.py $SRC/bark_willow_diff_1k.png $SRC/bark_willow_nor_gl_1k.png $TEX
$B -b --python vannier_build.py -- $PWD "$SRC/Superhero_Male_FullBody.gltf" /tmp/v2.blend
$B -b --python vannier_export.py -- $PWD /tmp/v2.blend "$SRC/AnimationLibrary_Godot_Standard.glb" \
   "$SRC/UAL2_Standard.glb" <sortie> <captures>
$B -b --python maison_build.py -- $PWD <sortie> <captures>
$B -b --python saule_build.py -- $PWD ez-tree/saule.obj <sortie> <captures>
```

## Régénérer le saule (ez-tree 1.1.0, MIT)

ez-tree charge ses textures via Vite ; sous Node on n'en garde que la géométrie :

```sh
npm i @dgreenheck/ez-tree@1.1.0 three
cp -r node_modules/@dgreenheck/ez-tree/src/lib lib && rm -rf lib/assets
# lib/textures.js -> stub qui renvoie new THREE.Texture() (getBarkTexture, getLeafTexture)
# ajouter « .js » aux imports relatifs, et « with { type: 'json' } » aux imports .json
node gen.mjs saule_params.json saule.obj
```

`saule_params.json` contient tous les paramètres (graine 1255). L'OBJ sort en unités ez-tree ;
`saule_build.py` le met à 55 m.
