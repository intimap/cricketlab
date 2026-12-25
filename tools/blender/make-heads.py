"""Build the Y2K look's heads and hair in Blender: assets/models/y2k-heads.glb.

    pip install bpy==5.3.1 scikit-image scipy pillow
    python tools/blender/make-heads.py [--check DIR]

Each is sculpted and painted in heads.py and hair.py. They share three sheets: the way out and the shade (normals.webp), the paint
(paint.webp), and what's eye, brow, beard and scalp (masks.webp; for hair, how thick it is). src/render/y2k/y2k-models.js
reads the result.
"""
import argparse, os, pickle, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import body, glb_file, hair, heads
from meshing import built, lists, packed, picture
from shapes import V
from skeleton import BONES

ap = argparse.ArgumentParser()
ap.add_argument("--part", help="(one part of a build: its name and the file it goes in)", nargs=2)
ap.add_argument("--check", help="also save the sheets here, as pictures")
ap.add_argument("--out", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../assets/models/y2k-heads.glb"))
args = ap.parse_args()
WIDE, HIGH = 2048, 1024
FACE_BOX = ((-0.13, 1.50, -0.20), (0.13, 1.86, 0.10))
HAIR_BOX = ((-0.15, 1.56, -0.16), (0.15, 1.88, 0.20))
PARTS = [*(("head", k) for k in heads.FACES), *(("hair", k) for k in hair.STYLES)]
SIDE = {"head": 512, "hair": 256}
# Triangles for the bigger ones.
HAIRY = {"afro": 1100, "curls": 1100, "long": 1000, "tail": 1000}
named = lambda kind, key: kind + key.capitalize()


def seven(parts):
    """The paint's three numbers and the masks' four, one after the other."""
    return lambda p, n: np.moveaxis(np.concatenate(parts(body.face_at(p), n * V(1, 1, -1)), -1), -1, 0)


def make(kind, key):
    name = named(kind, key)
    if kind == "head":
        F = heads.of(key)
        paint = seven(lambda p, n: heads.paint(p, n, F))
        return built(name, heads.solid(key), paint, body.head_weights, FACE_BOX, 0.0022, 2600, SIDE[kind], wrap=lambda p: heads.wrapped(body.face_at(p)))

    def strands(p, n):
        tone, thick = hair.paint(key)(p, n)
        return tone, np.stack([thick] * 4, -1)

    return built(name, hair.solid(key), seven(strands), hair.bones, HAIR_BOX, 0.0032, HAIRY.get(key, 800), SIDE[kind])


def main():
    start = time.time()
    kept = tempfile.mkdtemp()
    file = lambda name: os.path.join(kept, name)
    run = lambda part: subprocess.run([sys.executable, __file__, "--part", "-".join(part), file(named(*part))], check=True, stdout=subprocess.DEVNULL)
    with ThreadPoolExecutor(os.cpu_count()) as pool:
        list(pool.map(run, PARTS))
    spots = packed({named(*p): SIDE[p[0]] for p in PARTS}, WIDE, HIGH)
    out, colour, meshes = np.zeros((HIGH, WIDE, 4)), np.zeros((HIGH, WIDE, 7)), {}
    for part in PARTS:
        name, side = named(*part), SIDE[part[0]]
        x, y = spots[name]
        m = pickle.load(open(file(name), "rb"))
        out[y : y + side, x : x + side] = m["out"]
        colour[y : y + side, x : x + side] = m["colour"]
        meshes[name] = lists({**m, "uv": (m["uv"] * side + V(x, y)) / V(WIDE, HIGH)})
        print(f"{name}: {len(m['tri'])} triangles, {len(m['at'])} corners")
    images = {}
    for name, sheet, q in (("normals", out, 82), ("paint", colour[..., :3], 84), ("masks", colour[..., 3:], 80)):
        images[name], im = picture(sheet, q)
        if args.check:
            im.convert("RGB").save(os.path.join(args.check, name + ".png"))
    glb_file.write(args.out, meshes, images, {"bones": BONES})
    print(f"wrote {args.out}: {os.path.getsize(args.out) // 1000} kB, {time.time() - start:.0f} s")


if args.part:
    pickle.dump(make(*args.part[0].split("-")), open(args.part[1], "wb"))
else:
    main()
