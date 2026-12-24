"""Build the Y2K look's models in Blender: assets/models/y2k-people.glb.

    pip install bpy==5.3.1 scikit-image scipy pillow
    python tools/blender/make-models.py [--only shirt,head --kept DIR] [--check DIR]

Each part is sculpted as a solid (body.py, kit.py), meshed, thinned to a console's budget and unwrapped by Blender,
then its creases and seams are baked from the full sculpt into two textures they all share: the way out and the shade
(normals.webp), and where its other colours go (masks.webp). src/render/y2k/y2k-models.js reads the result.
"""
import argparse, json, os, pickle, struct, subprocess, sys, tempfile, time

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from skimage.measure import marching_cubes
import body, kit
from shapes import V, normals
from skeleton import BONES

ap = argparse.ArgumentParser()
ap.add_argument("--kept", help="keep each part here, to build again with --only the ones that changed")
ap.add_argument("--only", help="the parts to make afresh; the rest are read from --kept")
ap.add_argument("--part", help="(one part of a build)")
ap.add_argument("--check", help="also save the two sheets here, as pictures")
ap.add_argument("--out", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../assets/models/y2k-people.glb"))
args = ap.parse_args()
SHEET = 1024

on = lambda *names: lambda p: body.on_head(p)
hd = ((-0.24, 1.50, -0.26), (0.24, 1.93, 0.20))
# name: (solid, masks, weights, box, voxel (m), triangles, side of its square on the sheet)
PARTS = {
    "shirt": (body.shirt, body.shirt_masks, body.shirt_weights, ((-0.42, 0.80, -0.20), (0.42, 1.62, 0.20)), 0.0060, 2000, 448),
    "trousers": (body.trousers, body.trousers_masks, body.trousers_weights, ((-0.27, 0.0, -0.19), (0.27, 1.12, 0.19)), 0.0060, 1500, 416),
    "head": (body.head, body.head_masks, body.head_weights, ((-0.13, 1.50, -0.20), (0.13, 1.86, 0.10)), 0.0030, 1900, 384),
    "arm": (body.arm, body.arm_masks, body.arm_weights, ((0.18, 0.98, -0.09), (0.72, 1.52, 0.09)), 0.0040, 420, 128),
    "hand": (body.hand, body.arm_masks, body.hand_weights, ((0.60, 0.86, -0.11), (0.78, 1.10, 0.06)), 0.0022, 700, 160),
    "hairShort": (body.hair("short"), body.arm_masks, body.on_head, hd, 0.0035, 500, 128),
    "hairLong": (body.hair("long"), body.arm_masks, body.on_head, hd, 0.0035, 600, 128),
    "hairCurly": (body.hair("curly"), body.arm_masks, body.on_head, hd, 0.0035, 700, 128),
    "cap": (kit.cap, kit.cap_masks, body.on_head, ((-0.16, 1.70, -0.27), (0.16, 1.88, 0.12)), 0.0030, 560, 160),
    "hat": (kit.hat, kit.hat_masks, body.on_head, ((-0.20, 1.70, -0.27), (0.20, 1.88, 0.18)), 0.0032, 600, 128),
    "helmet": (kit.helmet, kit.helmet_masks, body.on_head, ((-0.15, 1.62, -0.24), (0.15, 1.88, 0.12)), 0.0028, 1100, 224),
    "boot": (kit.boot, kit.boot_masks, kit.boot_weights, ((0.08, -0.01, -0.25), (0.22, 0.18, 0.09)), 0.0028, 600, 160),
    "pad": (kit.pad, kit.pad_masks, kit.pad_weights, ((0.02, 0.03, -0.16), (0.27, 0.74, 0.10)), 0.0040, 1100, 256),
    "glove": (kit.glove, kit.glove_masks, kit.glove_weights, ((0.55, 0.88, -0.09), (0.78, 1.12, 0.08)), 0.0024, 1100, 192),
    "mitt": (kit.mitt, kit.mitt_masks, kit.glove_weights, ((0.54, 0.80, -0.13), (0.84, 1.13, 0.09)), 0.0028, 900, 160),
    "bat": (kit.bat, kit.bat_masks, kit.bat_weights, ((-0.07, -0.01, -0.04), (0.07, 0.88, 0.06)), 0.0028, 460, 192),
}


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


def thinned(name, v, t, triangles):
    """Blender thins it and unwraps it. Corners (split where the unwrapping is), their place on the unit square, triangles."""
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
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=np.radians(68), island_margin=0.012, area_weight=0.6, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    o.select_set(False)
    me = o.data
    at = np.array([q.co[:] for q in me.vertices])
    loops = np.array([l.vertex_index for l in me.loops])
    uv = np.array([q.uv[:] for q in me.uv_layers.active.data])
    corners = np.array([p.loop_indices[:] for p in me.polygons])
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
    m = np.stack([np.broadcast_to(np.asarray(k, float), p.shape[:1]) for k in masks(p, n)], -1).reshape(side, side, 4)
    k = shade(p, n, scene).reshape(side, side)
    n = n.reshape(side, side, 3)
    return np.concatenate([n * 0.5 + 0.5, k[..., None]], -1), m


def packed(sizes):
    """Squares on the sheet, biggest first, in shelves."""
    spots, x, y, shelf = {}, 0, 0, 0
    free = [(0, 0, SHEET, SHEET)]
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


def glb(path, meshes, images):
    """The parts as one .glb: each a skinned mesh with the sheet as its texture."""
    blob, views, accessors = b"", [], []

    def view(data, target=None, stride=None):
        nonlocal blob
        blob += b"\0" * (-len(blob) % 4)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(data), **({"target": target} if target else {}), **({"byteStride": stride} if stride else {})})
        blob += data
        return len(views) - 1

    def accessor(a, kind, code, target=34962, norm=False, stride=None):
        o = {"bufferView": view(a.tobytes(), target, stride), "componentType": code, "count": len(a), "type": kind}
        if norm:
            o["normalized"] = True
        if kind == "VEC3" and not norm:
            o["min"], o["max"] = a.min(0).tolist(), a.max(0).tolist()
        accessors.append(o)
        return len(accessors) - 1

    out = []
    for name, m in meshes.items():
        out.append({"name": name, "primitives": [{
            "attributes": {
                "POSITION": accessor(m["at"].astype("<f4"), "VEC3", 5126),
                "NORMAL": accessor(np.pad(np.round(m["n"] * 127), ((0, 0), (0, 1))).astype("<i1"), "VEC3", 5120, norm=True, stride=4),
                "TEXCOORD_0": accessor(np.round(m["uv"].clip(0, 1) * 65535).astype("<u2"), "VEC2", 5123, norm=True),
                "JOINTS_0": accessor(m["ids"].astype("<u1"), "VEC4", 5121),
                "WEIGHTS_0": accessor(m["w"], "VEC4", 5121, norm=True),
            },
            "indices": accessor(m["tri"].reshape(-1).astype("<u2"), "SCALAR", 5123, 34963),
            "material": 0,
        }]})
    pictures = [{"bufferView": view(data), "mimeType": "image/webp", "name": name} for name, data in images.items()]
    doc = {
        "asset": {"version": "2.0", "generator": "tools/blender/make-models.py"},
        "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"],
        "scene": 0, "scenes": [{"nodes": list(range(len(out)))}], "nodes": [{"name": m["name"], "mesh": i} for i, m in enumerate(out)],
        "meshes": out, "materials": [{"name": "kit", "pbrMetallicRoughness": {"metallicFactor": 0}}],
        "images": pictures, "accessors": accessors, "bufferViews": views, "extras": {"bones": BONES},
    }
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    blob += b"\0" * (-len(blob) % 4)
    doc["buffers"] = [{"byteLength": len(blob)}]
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(blob)))
        f.write(struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(blob), 0x004E4942) + blob)


# What else shades a part.
OVER = {"head": ("shirt",), "trousers": ("shirt", "boot"), "arm": ("shirt",), "shirt": ("trousers",)}


def make(name):
    """One part, start to finish."""
    f, masks, bones, box, step, triangles, side = PARTS[name]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    v, t = solid_mesh(f, box, step)
    at, uv, tri = thinned(name, v, t, triangles)
    scene = lambda p: np.min([f(p, False)] + [PARTS[o][0](p, False) for o in OVER.get(name, ())], 0)
    out, colour = bake(side, at, uv, tri, f, masks, scene)
    ids, w = bones(at)
    w8 = np.round(w * 255).astype(int)
    w8[:, 0] += 255 - w8.sum(1)
    n = normals(lambda p: f(p, False), at, 0.004)
    return dict(at=at, n=n, uv=uv, tri=tri, ids=ids, w=w8.clip(0, 255).astype("<u1"), out=out, colour=colour)


def parts():
    """Every part, each made by its own run of this script (--part), or read back from --kept."""
    from concurrent.futures import ThreadPoolExecutor

    kept = args.kept or tempfile.mkdtemp()
    file = lambda name: os.path.join(kept, name + ".pickle")

    def run(name):
        subprocess.run([sys.executable, __file__, "--part", name, "--kept", kept], check=True, stdout=subprocess.DEVNULL)

    with ThreadPoolExecutor(os.cpu_count()) as pool:
        list(pool.map(run, args.only.split(",") if args.only else PARTS))
    return {name: pickle.load(open(file(name), "rb")) for name in PARTS}


def main():
    import io
    from PIL import Image

    start = time.time()
    spots = packed({k: v[6] for k, v in PARTS.items()})
    sheet = [np.zeros((SHEET, SHEET, 4)), np.zeros((SHEET, SHEET, 4))]
    meshes = {}
    found = parts()
    for name in PARTS:
        m, side, (x, y) = found[name], PARTS[name][6], spots[name]
        sheet[0][y : y + side, x : x + side] = m["out"]
        sheet[1][y : y + side, x : x + side] = m["colour"]
        meshes[name] = {**m, "uv": (m["uv"] * side + V(x, y)) / SHEET}
        print(f"{name}: {len(m['tri'])} triangles, {len(m['at'])} corners")
    bars, r = kit.grille_bars()
    at, n, tri = tube_mesh(bars, r)
    ids, w = body.on_head(at)
    flat = np.zeros((len(at), 2))
    meshes["grille"] = dict(at=body.HEAD + at * V(1, 1, -1) * body.UNIT, n=n * V(1, 1, -1), uv=flat, tri=tri, ids=ids, w=np.round(w * 255).astype("<u1"))
    images = {}
    for name, a, q in (("normals", sheet[0], 90), ("masks", sheet[1], 88)):
        im = Image.fromarray(np.round(a.clip(0, 1) * 255).astype("u1"), "RGBA")
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=q, method=6, exact=True, alpha_quality=88)
        images[name] = buf.getvalue()
        if args.check:
            im.convert("RGB").save(os.path.join(args.check, name + ".png"))
    glb(args.out, meshes, images)
    print(f"wrote {args.out}: {os.path.getsize(args.out) // 1000} kB, {time.time() - start:.0f} s")


if args.part:
    pickle.dump(make(args.part), open(os.path.join(args.kept, args.part + ".pickle"), "wb"))
else:
    main()
