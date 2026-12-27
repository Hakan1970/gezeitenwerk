"""Schneidet Äste aus den Bäumen von Poly Haven und rendert sie von oben. Aufruf: zweig.py <Modelle> <Ziel> fir_sapling_medium|pine_sapling_medium"""
import bpy,sys,math,numpy as np
from mathutils import Vector
# art wahl: ganzer Baum von schräg oben und Keile als Zweigbilder
import os
Q,Z=sys.argv[1:3]; art=sys.argv[3]
keile={'fir_sapling_medium':[(0,a,z,z+1.1,24,.12,2.3,1.9) for a,z in ((0,3.6),(60,4.2),(120,3.2),(200,3.6),(270,4.4),(320,3.0))],
       'pine_sapling_medium':[(0,a,z,z+1.5,26,.25,2.5,2.1) for a,z in ((0,4.5),(60,6.0),(120,5.0),(200,6.4),(270,4.6),(320,5.4))]}[art]
if not os.path.exists(f'{Z}/{art}.blend'):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{Q}/{art}/{art}.gltf')
    bpy.ops.wm.save_as_mainfile(filepath=f'{Z}/{art}.blend')
else: bpy.ops.wm.open_mainfile(filepath=f'{Z}/{art}.blend')
s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=24; s.cycles.use_denoising=False; s.cycles.max_bounces=3; s.render.film_transparent=True; s.view_settings.view_transform='Standard'
w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=1.0
c=bpy.data.objects.new('c',bpy.data.cameras.new('c'));s.collection.objects.link(c);s.camera=c;c.data.type='ORTHO';c.data.clip_end=100
obs=[o for o in s.objects if o.type=='MESH']
for o in obs: print(o.name,o.location[:]); o.hide_render=True
def bild(name,ort,blick,oben,breite,hoehe,px):
    b=-Vector(blick).normalized(); r=Vector(oben).cross(b).normalized(); u=b.cross(r)
    from mathutils import Matrix
    m=Matrix((r,u,b)).transposed().to_4x4(); m.translation=Vector(ort)+b*30; c.matrix_world=m
    c.data.ortho_scale=max(breite,hoehe); s.render.resolution_x=int(px*breite/max(breite,hoehe)); s.render.resolution_y=int(px*hoehe/max(breite,hoehe))
    s.render.filepath=f'{Z}/{name}.png'; bpy.ops.render.render(write_still=True)
if not keile:
    for i,o in enumerate(obs):
        o.hide_render=False; bild(f'baum_{art}_{i}',Vector(o.location)+Vector((0,0,o.dimensions.z/2)),(0,1,-.3),(0,0,1),6,11,700); o.hide_render=True
for j,(i,az,z0,z1,br,steig,laenge,breite) in enumerate(keile):
    o=obs[i]; me=o.data; n=len(me.vertices); co=np.empty(n*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
    rr=np.hypot(co[:,0],co[:,1]); a=np.arctan2(co[:,1],co[:,0]); da=np.abs((a-math.radians(az)+math.pi)%(2*math.pi)-math.pi); h=co[:,2]-steig*rr
    # am Stamm in Metern statt Winkel, sonst ist der Ansatz spitz abgeschnitten
    ok=((da<math.radians(br))|((rr*np.sin(np.minimum(da,1.5))<.12)&(da<1.4)))&(h>z0)&(h<z1)&(rr>.09)
    lt=np.empty(len(me.polygons)*1,np.int32); ls=np.empty(len(me.polygons),np.int32); me.polygons.foreach_get('loop_start',ls); lv=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',lv)
    gut=ok[lv[ls]]; k=o.copy(); k.data=me.copy(); s.collection.objects.link(k); k.hide_render=False
    import bmesh
    bm=bmesh.new(); bm.from_mesh(k.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.faces[q] for q in np.nonzero(~gut)[0]],context='FACES'); bm.to_mesh(k.data); bm.free()
    d=Vector((math.cos(math.radians(az)),math.sin(math.radians(az)),steig)).normalized(); q=Vector((-d.y,d.x,0)).normalized(); n_=d.cross(q); n_=n_ if n_.z>0 else -n_
    bild(f'zweig_{art}_{j}',Vector(o.location)+Vector((0,0,(z0+z1)/2))+d*laenge/2,-n_,d,breite,laenge,768); k.hide_render=True; print('keil',j,int(gut.sum()),flush=True)
