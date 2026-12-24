"""Build the Y2K look's buildings in Blender: assets/models/y2k-ground.glb.

    pip install bpy==5.3.1
    python tools/blender/make-buildings.py [--save FILE.blend]

Each piece (buildings.py) becomes one mesh, its flat sides kept sharp and its round ones smooth, with what each face is
painted with (`_PAINT`) in place of a texture: the game's own shaders draw the tiles, plaster and glass.
"""
import argparse, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import buildings, glb_file

ap = argparse.ArgumentParser()
ap.add_argument("--save", help="also save the pieces here, to look at in Blender")
ap.add_argument("--out", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../assets/models/y2k-ground.glb"))
args = ap.parse_args()

bpy.ops.wm.read_factory_settings(use_empty=True)
meshes = {}
for name, make in buildings.PIECES.items():
    p = make()
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(p.at, [], p.faces)
    for i in range(len(buildings.PAINTS)):
        mesh.materials.append(bpy.data.materials.get(buildings.PAINTS[i]) or bpy.data.materials.new(buildings.PAINTS[i]))
    mesh.polygons.foreach_set("material_index", p.paints)
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=np.radians(47))
    bpy.context.scene.collection.objects.link(bpy.data.objects.new(name, mesh))
    mesh.calc_loop_triangles()
    corners = np.array([t.loops for t in mesh.loop_triangles]).reshape(-1)
    paint = np.repeat([t.material_index for t in mesh.loop_triangles], 3)
    at = np.array([mesh.vertices[mesh.loops[i].vertex_index].co for i in corners])
    n = np.array([mesh.corner_normals[i].vector for i in corners])
    # Across, up and back, as the game has it; and each different corner once.
    rows = np.concatenate([at[:, [0, 2, 1]].round(3), np.round(n[:, [0, 2, 1]] * 127), paint[:, None]], 1)
    each, index = np.unique(rows, axis=0, return_inverse=True)
    lists = {"POSITION": (each[:, :3].astype("<f4"), False), "NORMAL": (each[:, 3:6].astype("<i1"), True), "_PAINT": (each[:, 6].astype("<u1"), False)}
    meshes[name] = (lists, index.reshape(-1, 3))
    print(f"{name}: {len(index) // 3} triangles, {len(each)} corners")
sizes = {"pavilion": buildings.PAV, "stand": buildings.STAND, "scoreboard": buildings.BOARD}
glb_file.write(args.out, meshes, extras={"paints": buildings.PAINTS, "sizes": sizes})
print(f"wrote {args.out}: {os.path.getsize(args.out) // 1000} kB")
if args.save:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.save))
