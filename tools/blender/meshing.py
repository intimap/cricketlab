"""From a sculpted solid to a mesh a console could draw, in Blender: meshed, thinned, unwrapped and baked. For the model
builders (make-models.py, make-heads.py)."""
import io

import bpy
import numpy as np
from PIL import Image
from skimage.measure import marching_cubes
from shapes import V, normals


def solid_mesh(f, box, step):
    lo, hi = V(*box[0]) - step * 2, V(*box[1]) + step * 2
    n = np.ceil((hi - lo) / step).astype(int) + 1
    axes = [lo[i] + np.arange(n[i]) * step for i in range(3)]
    grid = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
    d = np.concatenate([f(slab, False) for slab in np.array_split(grid, max(1, n[0] // 24))])
    # Closed at the box's sides.
    d[[0, -1]] = d[:, [0, -1]] = d[:, :, [0, -1]] = np.maximum(step, 0)
    v, t, _, _ = marching_cubes(d, 0, spacing=(step,) * 3)
    return v + lo, t


def thinned(name, v, t, triangles, wrap=None):
    """Blender thins it and unwraps it (or `wrap` does, given each triangle's corners). Corners (split where the unwrapping is), their place on the unit square, triangles."""
    me = bpy.data.meshes.new(name)
    me.from_pydata(v.tolist(), [], t[:, ::-1].tolist())
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    # Loose specks from the meshing go first.
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=1e-5)
    bpy.ops.object.mode_set(mode="OBJECT")
    m = o.modifiers.new("thin", "DECIMATE")
    m.ratio = min(1, triangles / len(me.polygons))
    m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=m.name)
    if wrap:
        me.uv_layers.new()
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    if not wrap:
        bpy.ops.uv.smart_project(angle_limit=np.radians(68), island_margin=0.012, area_weight=0.6, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    o.select_set(False)
    me = o.data
    at = np.array([q.co[:] for q in me.vertices])
    loops = np.array([l.vertex_index for l in me.loops])
    uv = np.array([q.uv[:] for q in me.uv_layers.active.data])
    corners = np.array([p.loop_indices[:] for p in me.polygons])
    if wrap:
        uv[corners] = wrap(at[loops[corners]])
    key = np.concatenate([loops[:, None], np.round(uv * 8192)], 1)
    _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return at[loops[first]], uv[first], back.reshape(-1)[corners]


def onto(f, p, steps=5):
    """The nearest place on the full sculpt."""
    for _ in range(steps):
        p = p - normals(f, p) * np.clip(f(p), -0.012, 0.012)[..., None] * 0.9
    return p


def shade(p, n, scene):
    """How much of the sky gets to it."""
    k = 1.0
    # (Not every solid's distances are true: against how fast this one's grow.)
    true = np.clip(scene(p + n * 0.004) / 0.004, 0.3, 1.2)
    for h, w in ((0.012, 0.9), (0.03, 0.8), (0.07, 0.6), (0.14, 0.4)):
        k = k - w * np.clip(h - scene(p + n * h) / true, 0, h) / h * 0.55
    return np.clip(k, 0, 1)


def bake(side, at, uv, tri, f, masks, scene):
    """A part's square of the sheet, painted from its full sculpt."""
    px = uv * side
    where = np.full((side, side, 3), np.nan)
    for a, b, c in tri:
        q = px[[a, b, c]]
        lo = np.maximum(np.floor(q.min(0) - 1).astype(int), 0)
        hi = np.minimum(np.ceil(q.max(0) + 1).astype(int), side - 1)
        if (hi < lo).any():
            continue
        x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1) + 0.5, np.arange(lo[1], hi[1] + 1) + 0.5)
        m = np.stack([q[1] - q[0], q[2] - q[0]], 1)
        det = np.linalg.det(m)
        if abs(det) < 1e-9:
            continue
        s = np.linalg.solve(m, np.stack([x.ravel() - q[0, 0], y.ravel() - q[0, 1]]))
        near = 0.75 / np.sqrt(abs(det))
        ok = (s[0] >= -near) & (s[1] >= -near) & (s.sum(0) <= 1 + near)
        k = np.clip(np.stack([1 - s.sum(0), s[0], s[1]]), 0, 1)
        k /= k.sum(0)
        p = k.T @ at[[a, b, c]]
        iy, ix = (y.ravel() - 0.5).astype(int)[ok], (x.ravel() - 0.5).astype(int)[ok]
        # A corner that only just reaches here gives way to a triangle that covers it.
        inside = (s[0] >= 0) & (s[1] >= 0) & (s.sum(0) <= 1)
        keep = inside[ok] | np.isnan(where[iy, ix, 0])
        where[iy[keep], ix[keep]] = p[ok][keep]
    from scipy.ndimage import distance_transform_edt

    empty = np.isnan(where[..., 0])
    near = distance_transform_edt(empty, return_distances=False, return_indices=True)
    where = where[near[0], near[1]]
    p = onto(f, where.reshape(-1, 3))
    n = normals(f, p)
    # Under four samples a texel, so edges between colours are smooth.
    m = np.stack([np.broadcast_to(np.asarray(k, float), p.shape[:1]) for k in masks(p, n)], -1).reshape(side, side, -1)
    k = shade(p, n, scene).reshape(side, side)
    n = n.reshape(side, side, 3)
    return np.concatenate([n * 0.5 + 0.5, k[..., None]], -1), m


def packed(sizes, sheet, high=None):
    """Squares on a sheet this wide (and high, if it's not square), biggest first, in shelves."""
    spots = {}
    free = [(0, 0, sheet, high or sheet)]
    for name, s in sorted(sizes.items(), key=lambda kv: -kv[1]):
        free.sort(key=lambda r: (min(r[2], r[3]), r[1]))
        i = next(i for i, r in enumerate(free) if r[2] >= s and r[3] >= s)
        fx, fy, fw, fh = free.pop(i)
        spots[name] = (fx, fy)
        a, b = (fx + s, fy, fw - s, s), (fx, fy + s, fw, fh - s)
        if fw - s > fh - s:
            a, b = (fx + s, fy, fw - s, fh), (fx, fy + s, s, fh - s)
        free += [r for r in (a, b) if r[2] > 0 and r[3] > 0]
    return spots


def tube_mesh(lines, r, sides=5):
    """Wires, for the helmet's grille."""
    at, out, tri = [], [], []
    for line in lines:
        line = np.array(line)
        way = np.gradient(line, axis=0)
        base = len(at)
        for p, w in zip(line, way):
            w = w / np.linalg.norm(w)
            a = np.cross(w, V(0.13, 0.9, 0.41))
            a /= np.linalg.norm(a)
            b = np.cross(w, a)
            for i in range(sides):
                o = a * np.cos(i * 2 * np.pi / sides) + b * np.sin(i * 2 * np.pi / sides)
                at.append(p + o * r)
                out.append(o)
        for j in range(len(line) - 1):
            for i in range(sides):
                p0, p1 = base + j * sides + i, base + j * sides + (i + 1) % sides
                tri += [(p0, p1, p1 + sides), (p0, p1 + sides, p0 + sides)]
    return np.array(at), np.array(out), np.array(tri)


def lists(m):
    """A mesh's numbers as the file wants them."""
    return {
        "POSITION": (m["at"].astype("<f4"), False),
        "NORMAL": (np.round(m["n"] * 127).astype("<i1"), True),
        "TEXCOORD_0": (np.round(m["uv"].clip(0, 1) * 65535).astype("<u2"), True),
        "JOINTS_0": (m["ids"].astype("<u1"), False),
        "WEIGHTS_0": (m["w"], True),
    }, m["tri"]


def picture(a, quality):
    """A sheet (0 to 1) as webp."""
    im = Image.fromarray(np.round(a.clip(0, 1) * 255).astype("u1"))
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=quality, method=6, exact=True, alpha_quality=88)
    return buf.getvalue(), im


def built(name, f, masks, bones, box, step, triangles, side, scene=None, wrap=None):
    """One part, start to finish: meshed, thinned, unwrapped and baked, on its bones."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    v, t = solid_mesh(f, box, step)
    at, uv, tri = thinned(name, v, t, triangles, wrap)
    out, colour = bake(side, at, uv, tri, f, masks, scene or (lambda p: f(p, False)))
    ids, w = bones(at)
    w8 = np.round(w * 255).astype(int)
    w8[:, 0] += 255 - w8.sum(1)
    n = normals(lambda p: f(p, False), at, 0.004)
    return dict(at=at, n=n, uv=uv, tri=tri, ids=ids, w=w8.clip(0, 255).astype("<u1"), out=out, colour=colour)
