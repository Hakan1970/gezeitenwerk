"""Rendert Laubbüschel aus der Krone von island_tree_02. Aufruf: laub.py <Modelle> <Ziel>"""
import bpy,sys,math,bmesh,numpy as np
from mathutils import Vector,Matrix
Q,Z=sys.argv[1:3]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{Q}/island_tree_02/island_tree_02.gltf')
s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=24; s.cycles.use_denoising=False; s.cycles.max_bounces=3; s.render.film_transparent=True; s.view_settings.view_transform='Standard'
w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1)
c=bpy.data.objects.new('c',bpy.data.cameras.new('c'));s.collection.objects.link(c);s.camera=c;c.data.type='ORTHO';c.data.clip_end=200
obs=[o for o in s.objects if o.type=='MESH']
for o in obs: print(o.name,[round(v,2) for v in o.dimensions],len(o.data.polygons),[m.name for m in o.data.materials],flush=True)
def bild(name,ort,blick,oben,gr,px):
    b=-Vector(blick).normalized(); r=Vector(oben).cross(b).normalized(); u=b.cross(r)
    m=Matrix((r,u,b)).transposed().to_4x4(); m.translation=Vector(ort)+b*60; c.matrix_world=m
    c.data.ortho_scale=gr; s.render.resolution_x=s.render.resolution_y=px; s.render.filepath=f'{Z}/{name}.png'; bpy.ops.render.render(write_still=True)
o=obs[0]; me=o.data; n=len(me.vertices); co=np.empty(n*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
ls=np.empty(len(me.polygons),np.int32); me.polygons.foreach_get('loop_start',ls); lv=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',lv); mi=np.empty(len(me.polygons),np.int32); me.polygons.foreach_get('material_index',mi); p=co[lv[ls]]
o.hide_render=True; laub=p[mi==1]; mitte=np.median(laub,0); print('Mitte',mitte,laub.min(0),laub.max(0))
# dichteste Stellen am Rand der Krone suchen, je eine Kugel Laub samt Zweigen
for j,(az,r) in enumerate(((20,1.0),(140,1.0),(260,.95))):
    d=Vector((math.cos(math.radians(az)),math.sin(math.radians(az)),.55)).normalized(); R=.62
    best=max((np.sum(np.linalg.norm(laub-(mitte+np.array(d)*k),axis=1)<R),k) for k in np.arange(.5,1.7,.1)); m=mitte+np.array(d)*best[1]
    gut=(np.linalg.norm(p-m,axis=1)<R)&(mi>0); k=o.copy(); k.data=me.copy(); s.collection.objects.link(k); k.hide_render=False
    bm=bmesh.new(); bm.from_mesh(k.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.faces[q] for q in np.nonzero(~gut)[0]],context='FACES'); bm.to_mesh(k.data); bm.free()
    bild(f'laub_{j}',m,-d,(0,0,1),R*2.1,768); bpy.data.objects.remove(k); print('laub',j,int(gut.sum()),flush=True)
