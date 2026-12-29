"""The players' heads, from real models: Microsoft Rocketbox's people (as rocketbox.py; MIT licence there). Each is set in
our own head's space, so caps, blinks, moods and beards fit him, and his photograph turned into what's lighter and darker
than his own skin (and hair), so he can be any colour. Their longer hair's still in hair.py."""
import os

import bpy
import numpy as np
from PIL import Image
from scipy import ndimage

import body, heads, rocketbox
from shapes import V, gauss, ramp
from skeleton import *

# Our name for each, and who he is. How they're dealt out is in src/render/y2k/y2k-looks.js.
PEOPLE = {
    "cropped": ("Adults/Male_Adult_11", "m001"),
    "fair": ("Adults/Male_Adult_16", "m019"),
    "senior": ("Adults/Male_Adult_13", "m010"),
    "square": ("Professions/Business_Male_06", "m025"),
    "keen": ("Professions/Sports_Male_04", "m026"),
    "young": ("Professions/Police_Male_06", "m175"),
    "quiff": ("Adults/Male_Adult_07", "m013"),
    "shaved": ("Professions/Business_Male_05", "m016"),
    "goatee": ("Professions/Police_Male_01", "m220"),
    "stubbly": ("Professions/Police_Male_07", "m176"),
    "strong": ("Adults/Male_Adult_12", "m007"),
    "afro": ("Adults/Male_Adult_04", "m006"),
    "trimmed": ("Professions/Sports_Male_01", "m021"),
    "dreads": ("Professions/Sports_Male_03", "m300"),
    "spiky": ("Adults/Male_Adult_08", "m014"),
}
# Where ours has his eyes (heads.py), and theirs, all alike; and where their lips come, so mouths open in the right place.
EYES, LIPS = V(0, 1.7207, -0.109), 1.6541
SHORT = 0.85  # as y2k-face-shader.js
THEIR_EYES, SCALE = V(0, 1.686, -0.105), 0.965
SKIN_POWER = 1 / 0.7  # y2k-face-shader.js undoes it


class Head:
    """One of them, as rocketbox.Person has a body: only his head and the eyes in it."""

    def __init__(self, folder, key):
        where, sheet = PEOPLE[key]
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.fbx(filepath=os.path.join(folder, where, "Export", os.path.basename(where) + ".fbx"), use_anim=False)
        o = next(o for o in bpy.data.objects if o.type == "MESH")
        me = o.data
        me.calc_loop_triangles()
        at = np.array([rocketbox.ours(o.matrix_world @ v.co) for v in me.vertices])
        names = [g.name.replace("Bip01 ", "") for g in o.vertex_groups]
        share = np.zeros((len(at), len(names)))
        for v in me.vertices:
            for g in v.groups:
                share[v.index, g.group] = g.weight
        of = lambda n: share[:, names.index(n)]
        uv = np.array([q.uv[:] for q in me.uv_layers[0].data])
        tris = [t for t in me.loop_triangles if me.materials[t.material_index].name.endswith("head")]
        tri, uv = np.array([t.vertices[:] for t in tris]), uv[np.array([t.loops[:] for t in tris])]
        # His skin's the biggest island on the sheet; hats, loose hair and the inside of his mouth are others.
        parts = islands(uv)
        skin = parts == np.bincount(parts).argmax()
        self.eye = (of("REye") + of("LEye"))[tri].min(1) > 0.5
        keep = skin | self.eye
        self.tri, self.uv, self.eye = tri[keep], uv[keep], self.eye[keep]
        self.at = self.fitted(at, at[of("MUpperLip") > 0.5][:, 1].min())
        self.n = rocketbox.ways_out(self.at, self.tri)
        read = lambda kind: np.asarray(
            Image.open(os.path.join(folder, where, "Textures", f"{sheet}_head_{kind}.tga")).convert("RGB")
        ).astype(np.float32) / 255
        self.colour, self.creases = read("color"), read("normal")

    def fitted(self, at, lips):
        p = (at - THEIR_EYES) * SCALE + EYES
        # His neck's long enough to go down inside the collar.
        drop = LIPS - ((lips - THEIR_EYES[1]) * SCALE + EYES[1])
        p[:, 1] += drop * ramp(EYES[1], LIPS, p[:, 1])
        p[:, 1] -= np.maximum(0, 1.595 - p[:, 1]) * 0.9
        return p


def islands(uv):
    """Which island of the sheet each triangle's on."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    _, back = np.unique(np.round(uv.reshape(-1, 2), 4), axis=0, return_inverse=True)
    t = back.reshape(-1, 3)
    n = t.max() + 1
    a, b = np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]]
    return connected_components(coo_matrix((np.ones(len(a)), (a, b)), (n, n)), directed=False)[1][t[:, 0]]


def laid_out(who):
    """Their sheet with more room for the face, and the eyes in a bottom corner it leaves empty."""
    uv = who.uv
    a = (uv[..., 0] - 0.5) * 2
    out = np.stack([0.5 + 0.495 * np.sign(a) * np.abs(a) ** 0.78, (1 - uv[..., 1]) / 0.76], -1)
    eye = uv[who.eye]
    lo, hi = eye.reshape(-1, 2).min(0), eye.reshape(-1, 2).max(0)
    q = (eye - lo) / (hi - lo)
    out[who.eye] = np.stack([0.01 + q[..., 0] * 0.17, 0.99 - q[..., 1] * 0.17], -1)
    return out.clip(0.002, 0.998)


def blurred(a, by, where):
    """`a` smoothed, looking only at the dots in `where`."""
    k = where.astype(np.float32)
    under = ndimage.gaussian_filter(k, by)
    smooth = lambda c: ndimage.gaussian_filter(c * k, by) / np.maximum(under, 1e-4)
    return np.stack([smooth(a[..., i]) for i in range(a.shape[-1])], -1)


def painted(who, side, uv, sky):
    """His square of the sheets: way out and shade, then the paint's three numbers and the masks' four (as heads.paint)."""
    every = np.arange(len(who.tri))
    where, way, spot, open_ = rocketbox.printed(who, side, every, uv, sky, 0.9)
    # Two dots of his photograph for one of ours, and smoothed to suit.
    photo = np.stack([ndimage.gaussian_filter(who.colour[..., i], who.colour.shape[0] / side / 2.6) for i in range(3)], -1)[spot]
    p, n = body.face_at(where), way * V(1, 1, -1)
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    yy, xx = np.mgrid[0:side, 0:side] / side
    eye = (xx < 0.19) & (yy > 0.81)
    cheeks = ~eye & (z > 0.35) & (np.abs(y + 0.15) < 0.12) & (x > 0.2) & (x < 0.45)
    crown = ~eye & (heads.hairline(p) > 0.15) & (z < 0.2)
    skin, hair = np.median(photo[cheeks], 0), photo[crown]
    # (The darker half of it: some have gone bald on top.)
    lit = hair.mean(-1)
    hair = np.median(hair[lit <= np.median(lit)], 0) if skin.mean() > 0.25 else np.median(hair, 0)
    # Hair's where it's nearer the crown's colour than the cheeks', and somewhere hair grows.
    d = hair - skin
    like = ((photo - skin) @ d) / max(d @ d, 1e-4)
    grows = ramp(-0.30, -0.12, heads.hairline(p)) * ~eye
    scalp = ndimage.gaussian_filter(ramp(0.10, 0.85, like), 1.0) * grows
    # Lighter and darker than his own colours. (His skin's own unevenness over a wide patch is lighting: half of it goes.)
    broad = blurred(photo, side / 14, ~eye & (scalp < 0.3))
    own = skin * (broad / skin) ** 0.45
    strands = np.median(photo[(scalp > 0.9)], 0) if (scalp > 0.9).sum() > 200 else hair
    base = own * (1 - scalp[..., None]) + strands * scalp[..., None]
    ratio = photo / np.maximum(base, 0.02)
    # Very dark hair's all noise as a share of itself.
    calm = 0.65 * ramp(0.25, 0.08, strands.mean()) * scalp[..., None]
    ratio = ratio * (1 - calm) + ratio.mean(-1, keepdims=True) ** 0.6 * calm
    # (Where the two meet it's neither, and would shine.)
    ratio = np.minimum(ratio, 1.45 - 0.25 * ramp(0.05, 0.3, scalp)[..., None])
    dab = 0.5 * ratio.clip(0.03, 1.6) ** SKIN_POWER
    dab = np.where(eye[..., None], photo, dab).clip(0, 1)
    q = p.copy()
    q[..., 1] = np.where(y < 0.04, 0.04 + (y - 0.04) * SHORT, y)
    _, ours = heads.paint(q, n, heads.EVEN)
    masks = np.stack([eye * 1.0, eye * 0.0, ours[..., 2] * ~eye, scalp], -1)
    shade = np.where(eye, 1.0, open_)
    return np.concatenate([way * 0.5 + 0.5, shade[..., None]], -1), np.concatenate([dab, masks], -1)


def piece(key, folder, side):
    """One head, as meshing.built gives them."""
    who = Head(folder, key)
    uv = laid_out(who)
    sky = rocketbox.open_sky(who.at, who.n, who.tri, rays=32, far=0.06)
    out, colour = painted(who, side, uv, sky)
    return rocketbox.corners(who, np.arange(len(who.tri)), uv, lambda at, i: body.head_weights(at), out=out, colour=colour)
