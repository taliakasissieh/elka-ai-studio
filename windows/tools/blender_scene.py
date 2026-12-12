# ELKA AI - photoreal still from the SAME engineered model as the cut list (Blender, Cycles).
# This file is fixed: the app sends only scene DATA (panel boxes in metres, materials, room), never code.
# Usage (showroom PC):  blender -b --factory-startup -P tools\blender_scene.py -- scene.json out.png [samples] [texdir]
# Licence: Blender is GPL-3.0; renders you make with it are yours to use commercially.
# Status: not yet run on the showroom PC. The build machine has no Blender. Check the first render visually.
import bpy, json, sys, os, math

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if len(argv) < 2:
    raise SystemExit('usage: blender -b -P blender_scene.py -- scene.json out.png [samples] [texdir]')
scene_path, out = argv[0], argv[1]
samples = int(argv[2]) if len(argv) > 2 else 128
texdir = argv[3] if len(argv) > 3 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'tex')
with open(scene_path, encoding='utf-8') as f:
    D = json.load(f)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = samples
try:
    sc.cycles.use_denoising = True
except Exception:
    pass
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
for transform in ('AgX', 'Filmic', 'Standard'):
    try:
        sc.view_settings.view_transform = transform
        break
    except TypeError:
        continue
def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (1,)


def mat(name, hexcol, rough, tex=None, scale=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = rgb(hexcol)
    b.inputs['Roughness'].default_value = rough
    if not tex:
        return m
    co = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (scale, scale, scale)
    nt.links.new(co.outputs['Object'], mp.inputs['Vector'])
    for suffix, sock, non_color in (('', 'Base Color', False), ('_r', 'Roughness', True), ('_n', None, True)):
        p = os.path.join(texdir, tex + suffix + '.jpg')
        if not os.path.exists(p):
            continue
        n = nt.nodes.new('ShaderNodeTexImage')
        n.projection = 'BOX'
        n.projection_blend = 0.2
        n.image = bpy.data.images.load(p)
        if non_color:
            n.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
        if sock:
            nt.links.new(n.outputs['Color'], b.inputs[sock])
        else:
            nm = nt.nodes.new('ShaderNodeNormalMap')
            nt.links.new(n.outputs['Color'], nm.inputs['Color'])
            nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m


M = {'front': mat('front', D['colours']['front'], 0.45, D['tex'].get('front'), 1.5),
     'carcass': mat('carcass', '#f2f0ea', 0.6), 'back': mat('back', '#eeeeea', 0.7),
     'top': mat('top', D['colours']['top'], 0.25, D['tex'].get('top'), 1.0)}

bronze = mat('brushed bronze', '#ad8558', .32)
for bx in D['boxes']:
    bpy.ops.mesh.primitive_cube_add(size=1, location=bx['c'])
    o = bpy.context.active_object
    o.name = bx['id']
    o.scale = bx['s']
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(M[bx['m']])
    bv = o.modifiers.new('bevel', 'BEVEL')
    bv.width = 0.0015
    bv.segments = 2
    if bx.get('hinge') in ('left', 'right'):
        x,y,z = bx['c']
        x += (1 if bx['hinge']=='left' else -1)*(bx['s'][0]/2-.038)
        for dz, size in ((.1,(.012,.012,.32)),(-.05,(.008,.02,.008)),(.25,(.008,.02,.008))):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x,y-(.02 if dz==.1 else .012),z+dz))
            pull = bpy.context.active_object
            pull.scale = size
            pull.data.materials.append(bronze)

L, W, H = D['room']
fl = mat('floor', '#c9a27a', 0.5, 'floor', 0.5)
wl = mat('wall', '#f1ede6', 0.9, 'plaster', 0.7)
bpy.ops.mesh.primitive_plane_add(size=1, location=(L / 2, -W / 2, 0))
f = bpy.context.active_object
f.scale = (L, W, 1)
f.data.materials.append(fl)
for (cx, cy, rz, w) in [(L / 2, 0, 0, L), (0, -W / 2, math.pi / 2, W), (L, -W / 2, math.pi / 2, W)]:
    bpy.ops.mesh.primitive_plane_add(size=1, location=(cx, cy, H / 2), rotation=(math.pi / 2, 0, rz))
    o = bpy.context.active_object
    o.scale = (w, H, 1)
    o.data.materials.append(wl)

bpy.ops.object.light_add(type='SUN', location=(L, -W, H))
s = bpy.context.active_object
s.data.energy = 3
s.rotation_euler = (math.radians(50), 0, math.radians(35))
bpy.ops.object.light_add(type='AREA', location=(L / 2, -W / 2, H - 0.05))
a = bpy.context.active_object
a.data.energy = 600
a.data.size = min(L, W) * 0.6
w = bpy.data.worlds.new('w')
sc.world = w
w.use_nodes = True
hdri = os.path.join(texdir, 'env.hdr')
if os.path.exists(hdri):
    env = w.node_tree.nodes.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(hdri)
    w.node_tree.links.new(env.outputs['Color'], w.node_tree.nodes['Background'].inputs['Color'])
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.6

bpy.ops.object.camera_add(location=(L * 0.92, -W * 0.95, 1.55))
cam = bpy.context.active_object
sc.camera = cam
cam.data.lens = 22
tg = bpy.data.objects.new('target', None)
tg.location = (L * 0.4, -W * 0.3, 0.95)
if D.get('kind') == 'furniture':
    height = max(b['c'][2] + b['s'][2]/2 for b in D['boxes'])
    cam.location = (L*.54, -W*.98, height*.52)
    tg.location = (L*.5, -.3, height*.5)
    cam.data.lens = min(32, 16*(W-.7)/height, 30*(W-.7)/L)
sc.collection.objects.link(tg)
tc = cam.constraints.new('TRACK_TO')
tc.target = tg
tc.track_axis = 'TRACK_NEGATIVE_Z'
tc.up_axis = 'UP_Y'
sc.render.filepath = out
try:
    bpy.ops.render.render(write_still=True)
except RuntimeError as error:
    if "denoise" not in str(error).lower():
        raise
    sc.cycles.use_denoising = False
    bpy.ops.render.render(write_still=True)
print('ELKA render written to', out, 'project', D.get('ref'), 'revision', D.get('rev'))
