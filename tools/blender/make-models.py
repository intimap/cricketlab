"""Build the Y2K look's models in Blender: assets/models/y2k-people.glb.

    pip install bpy==5.3.1 scikit-image scipy pillow
    python tools/blender/make-models.py [--only shirt,head --kept DIR] [--check DIR]

Each part is sculpted as a solid (body.py, kit.py), meshed, thinned to a console's budget and unwrapped by Blender,
then its creases and seams are baked from the full sculpt into two textures they all share: the way out and the shade
(normals.webp), and where its other colours go (masks.webp). src/render/y2k/y2k-models.js reads the result.
"""
import argparse, os, pickle, subprocess, sys, tempfile, time

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import body, glb_file, kit
from meshing import built, lists, packed, picture, tube_mesh
from shapes import V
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


# What else shades a part.
OVER = {"head": ("shirt",), "trousers": ("shirt", "boot"), "arm": ("shirt",), "shirt": ("trousers",)}


def make(name):
    """One part, start to finish."""
    f, masks, bones, box, step, triangles, side = PARTS[name]
    scene = lambda p: np.min([f(p, False)] + [PARTS[o][0](p, False) for o in OVER.get(name, ())], 0)
    return built(name, f, masks, bones, box, step, triangles, side, scene)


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
    start = time.time()
    spots = packed({k: v[6] for k, v in PARTS.items()}, SHEET)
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
        images[name], im = picture(a, q)
        if args.check:
            im.convert("RGB").save(os.path.join(args.check, name + ".png"))
    glb_file.write(args.out, {name: lists(m) for name, m in meshes.items()}, images, {"bones": BONES})
    print(f"wrote {args.out}: {os.path.getsize(args.out) // 1000} kB, {time.time() - start:.0f} s")


if args.part:
    pickle.dump(make(args.part), open(os.path.join(args.kept, args.part + ".pickle"), "wb"))
else:
    main()
