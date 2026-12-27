"""Backt die gescannten Felsen von Poly Haven (CC0) in einen gemeinsamen Atlas und schreibt vereinfachte Netze.

Aufruf: python tools/landschaft/felsen.py <Ordner mit den glTF-Modellen> [Name ...]   (Python mit bpy)
Ergebnis je Vorlage in <Ordner>/../fels: <name>.npz (Netze) und <name>_{farbe,form,schatten}.png. Danach packen.py aufrufen.
"""
import os
import sys

import bpy
import numpy as np

# Kachel im Atlas (Kantenlänge) und Dreiecke je Stein; vorn liegt in Blender -y
VORLAGEN = {
    'namaqualand_cliff_02': (1024, 1500), 'mountainside': (1024, 1300), 'namaqualand_cliff_01': (1024, 1100),
    'namaqualand_boulder_02': (512, 460), 'namaqualand_boulder_03': (512, 260), 'rock_moss_set_01': (512, 240), 'rock_moss_set_02': (512, 220),
}


def baue(quelle, name):
    px, zahl = VORLAGEN[name]
    ziel = os.path.join(quelle, '..', 'fels')
    os.makedirs(ziel, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(quelle, name, name + '.gltf'))
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.use_denoising = False
    b = s.render.bake
    b.use_selected_to_active, b.use_clear, b.margin = True, False, 6
    bilder = {a: bpy.data.images.new(a, px, px, alpha=False, is_data=a != 'farbe') for a in ('farbe', 'form', 'schatten')}
    bilder['form'].generated_color = (.5, .5, 1, 1)
    bilder['schatten'].generated_color = (1, 1, 1, 1)
    hoch = [o for o in s.objects if o.type == 'MESH']
    for o in hoch:      # Farbe wird als Leuchten gebacken, dann stört kein Licht
        o.hide_render = True
    m = bpy.data.materials.new('ziel')
    m.use_nodes = True
    bild = m.node_tree.nodes.new('ShaderNodeTexImage')
    m.node_tree.nodes.active = bild
    netze = {}
    for i, o in enumerate(hoch):
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        t = o.copy()
        t.data = o.data.copy()
        t.data.materials.clear()
        t.data.materials.append(m)
        t.hide_render = False
        s.collection.objects.link(t)
        d = t.modifiers.new('d', 'DECIMATE')
        d.ratio = zahl / len(o.data.polygons)
        d.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = t
        o.select_set(False)
        t.select_set(True)
        bpy.ops.object.modifier_apply(modifier='d')
        bpy.ops.object.shade_smooth()
        gr = max(o.dimensions)
        b.cage_extrusion, b.max_ray_distance = gr * .03, gr * .08
        o.select_set(True)
        o.hide_render = False
        for art, was, n in (('farbe', 'DIFFUSE', 2), ('form', 'NORMAL', 2), ('schatten', 'AO', 24)):
            bild.image = bilder[art]
            s.cycles.samples = n
            if was == 'DIFFUSE':
                bpy.ops.object.bake(type=was, pass_filter={'COLOR'})
            else:
                bpy.ops.object.bake(type=was)
        o.hide_render = True
        t.hide_render = True
        me = t.data
        me.calc_loop_triangles()
        ecke = [(l.vertex_index, *(round(c, 5) for c in me.uv_layers[0].data[l.index].uv)) for d_ in me.loop_triangles for l in (me.loops[k] for k in d_.loops)]
        nr, index = {}, []
        for e in ecke:
            index.append(nr.setdefault(e, len(nr)))
        pos = np.array([me.vertices[e[0]].co for e in nr])
        nor = np.array([me.vertices[e[0]].normal for e in nr])
        dreh = lambda v: np.c_[v[:, 0], v[:, 2], -v[:, 1]]      # Blender -> three.js
        pos = dreh(pos)
        lo, hi = pos.min(0), pos.max(0)
        pos -= [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]
        netze.update({f'{i}_pos': pos, f'{i}_nor': dreh(nor), f'{i}_uv': np.array([e[1:] for e in nr]), f'{i}_index': np.array(index)})
        print(name, i, o.name, 'Punkte', len(nr), 'Dreiecke', len(index) // 3, 'Maß', (hi - lo).round(2), flush=True)
    np.savez(os.path.join(ziel, name + '.npz'), **netze)
    for a, im in bilder.items():
        im.filepath_raw = os.path.join(ziel, f'{name}_{a}.png')
        im.file_format = 'PNG'
        im.save()


for n in sys.argv[2:] or VORLAGEN:
    baue(sys.argv[1], n)
