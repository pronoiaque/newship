import bpy,sys; a=sys.argv[sys.argv.index('--')+1:]; sys.path.insert(0,a[0]); import rendutil as R
bpy.ops.wm.open_mainfile(filepath=a[1]); pre=a[2]
for o in bpy.data.objects:
    if o.name.startswith('COL_') or o.type=='EMPTY': o.hide_render=True
R.setup()
z=float(a[3]) if len(a)>3 else 0.6; d=float(a[4]) if len(a)>4 else 2.6
R.cam((0,0,z),d,35,12); R.shot(pre+'_34.png')
R.cam((0,0,z),d,0,5); R.shot(pre+'_face.png')
