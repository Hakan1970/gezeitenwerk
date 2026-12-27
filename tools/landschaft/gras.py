"""Rendert einen Grashorst von der Seite. Aufruf: gras.py <Modelle> <Ziel>"""
import bpy,math,random,sys
Q,Z=sys.argv[1:3]
from mathutils import Vector,Matrix
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=Q+'/grass_medium_02/grass_medium_02.gltf')
s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=32; s.cycles.use_denoising=False; s.render.film_transparent=True; s.view_settings.view_transform='Standard'
w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1)
ob=[o for o in s.objects if o.type=='MESH']; R=random.Random(4)
for o in ob:
    o.location=(0,0,0)
for i in range(46):
    o=ob[i%5].copy(); s.collection.objects.link(o); x=R.gauss(0,.25); o.rotation_mode='XYZ'; o.location=(max(-.55,min(.55,x)),R.uniform(-.1,.1),0); o.rotation_euler=(0,x*.8,R.random()*6.28); o.scale=[(1.25-abs(x)*1.1)*R.uniform(.9,1.3)]*3
for o in ob: o.hide_render=True
c=bpy.data.objects.new('c',bpy.data.cameras.new('c'));s.collection.objects.link(c);s.camera=c;c.data.type='ORTHO';c.data.ortho_scale=1.4
c.location=(0,-5,.33);c.rotation_euler=(math.radians(90),0,0);s.render.resolution_x=1024;s.render.resolution_y=512;s.render.filepath=Z+'/gras.png';bpy.ops.render.render(write_still=True)
