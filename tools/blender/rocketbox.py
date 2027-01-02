"""The players' bodies, from real models: Microsoft Rocketbox's people (MIT licence: assets/models/ROCKETBOX-LICENSE.txt),
stood in our own models' pose, cut into the pieces the wardrobe asks for, put on our bones, and their creases baked to our
sheets. A polo shirt from one of them, plain trousers from another, bare arms and hands from a third."""
import os, sys

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy import ndimage

import body
from shapes import V, ramp
from skeleton import *

SOURCES = {
    "shirt": ("Adults/Male_Adult_01", "m002"),
    "trousers": ("Professions/Business_Male_06", "m025"),
    "arm": ("Professions/Sports_Male_04", "m026"),
    "hand": ("Professions/Sports_Male_04", "m026"),
}
THUMB = V(0, 0, -1)
PALM = V(-0.7071, -0.7071, 0)
# Our shoulders are jointed high, near the skin, for the way the game's skeleton shrugs; a real one's is lower and further in.
SOCKET = V(0.198, 1.474, -0.006)
# They're office workers: an athlete's arms are this much thicker, his chest and shoulders this much broader.
ARMS, CHEST_WIDE = 1.20, 1.07
# How far the fingers curl at each joint (degrees), so an empty hand hangs easy.
CURL = (22, 34, 24)

ours = lambda p: V(-p[0], p[2], p[1])


def unit(v):
    return v / np.linalg.norm(v)


def turned(a, b):
    """The shortest turn taking direction a to b."""
    return np.array(Vector(unit(a)).rotation_difference(Vector(unit(b))).to_matrix())


def ways_out(at, tri):
    """Each corner's way out."""
    n = np.zeros_like(at)
    a, b, c = (at[tri[:, i]] for i in range(3))
    face = np.cross(b - a, c - a)
    for i in range(3):
        np.add.at(n, tri[:, i], face)
    # (Corners split for the sheet's sake still share one.)
    _, same = np.unique(np.round(at, 5), axis=0, return_inverse=True)
    whole = np.zeros((same.max() + 1, 3))
    np.add.at(whole, same.reshape(-1), n)
    n = whole[same.reshape(-1)]
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]


def open_sky(at, out, tri, rays=48, far=0.16):
    """How much light gets to each corner past the rest of him."""
    tree = BVHTree.FromPolygons(at.tolist(), tri.tolist())
    rng = np.random.default_rng(1)
    ways = rng.normal(size=(rays, 3))
    ways /= np.linalg.norm(ways, axis=1)[:, None]
    sky = np.ones(len(at))
    for i, (p, n) in enumerate(zip(at, out)):
        shut = 0
        for w in ways:
            w = unit(w + n * 1.02)
            hit = tree.ray_cast(Vector(p + n * 0.003), Vector(w), far)
            if hit[0] is not None:
                shut += 1 - hit[3] / far * 0.6
        sky[i] = 1 - 0.8 * shut / rays
    return sky


def long_shirt(p):
    """Broader across the chest, with tails well over the belt, so they stay there when he bends."""
    p = p.copy()
    p[:, 0] *= 1 + (CHEST_WIDE - 1) * ramp(1.05, 1.32, p[:, 1]) * ramp(0.32, 0.20, np.abs(p[:, 0]))
    # Its collar higher up his neck.
    p[:, 1] += 0.014 * ramp(1.46, 1.54, p[:, 1])
    p[:, 1] -= np.maximum(0, 1.15 - p[:, 1]) * 0.10
    return p


def over_boots(p):
    """Cuffs that go round the heels of our boots."""
    p = p.copy()
    low = ramp(0.20, 0.06, p[:, 1])
    p[:, 2] += low * 0.024 * ramp(-0.01, 0.05, p[:, 2])
    p[:, 0] += np.sign(p[:, 0]) * (np.abs(p[:, 0]) - ANKLE[0]) * low * 0.10
    return p


def up_the_sleeve(p):
    """Bare arms, slimmer where they're inside a sleeve so they never show through it."""
    p = p.copy()
    for x in (1, -1):
        way = D * V(x, 1, 1)
        q = p - SHOULDER * V(x, 1, 1)
        s = q @ way
        off = q - way * s[:, None]
        middle = V(-0.012 * x, -0.012, 0.0)
        slim = ramp(0.25, 0.18, s) * 0.30 * (p[:, 0] * x > 0.15)
        p -= (off - middle) * slim[:, None]
    return p


FITS = {"shirt": long_shirt, "trousers": over_boots, "arm": up_the_sleeve}


class Person:
    """One of them: corners, triangles, places on the sheet, each corner's share of each bone, and the joints; in our axes."""

    def __init__(self, folder, piece):
        self.piece = piece
        where, sheet = SOURCES[piece]
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.fbx(filepath=os.path.join(folder, where, "Export", os.path.basename(where) + ".fbx"), use_anim=False)
        rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
        o = next(o for o in bpy.data.objects if o.type == "MESH")
        me = o.data
        me.calc_loop_triangles()
        self.at = np.array([ours(o.matrix_world @ v.co) for v in me.vertices])
        dressed = [i for i, m in enumerate(me.materials) if "body" in m.name]
        tris = [t for t in me.loop_triangles if t.material_index in dressed]
        self.tri = np.array([t.vertices[:] for t in tris])
        self.all = np.array([t.vertices[:] for t in me.loop_triangles])
        uv = np.array([q.uv[:] for q in me.uv_layers[0].data])
        self.uv = uv[np.array([t.loops[:] for t in tris])]
        names = [g.name.replace("Bip01 ", "") for g in o.vertex_groups]
        self.share = {n: np.zeros(len(self.at)) for n in names}
        for v in me.vertices:
            for g in v.groups:
                self.share[names[g.group]][v.index] = g.weight
        self.joint = {b.name.replace("Bip01 ", ""): ours(rig.matrix_world @ b.head_local) for b in rig.data.bones}
        read = lambda kind: np.asarray(
            Image.open(os.path.join(folder, where, "Textures", f"{sheet}_body_{kind}.tga")).convert("RGB")
        ).astype(np.float32) / 255
        self.colour, self.creases = read("color"), read("normal")
        self.pose()

    def of(self, *starts):
        return sum(w for n, w in self.share.items() if n.startswith(starts))

    def pose(self):
        """Stand him as our models are built: each part carried from his joints to ours."""
        J = self.joint
        out, total = np.zeros_like(self.at), np.zeros(len(self.at))

        def carry(names, how):
            nonlocal out, total
            w = self.of(*names)
            out += how(self.at) * w[:, None]
            total += w

        # His trunk's as tall as ours: only set back a little.
        carry(("Pelvis", "Spine", "Neck", "Head", "M", "REye", "LEye", "RMo", "LMo", "RMa", "LMa", "RC", "LC", "RU", "LU", "RI", "LI", "RO", "LO"), lambda p: p + V(0, 0, -0.012))

        def bone(a, b, to_a, to_b, fat=1.0):
            """Turned to lie from to_a to to_b, as long, and `fat` times as thick."""
            R, d = turned(b - a, to_b - to_a), unit(to_b - to_a)
            k = np.linalg.norm(to_b - to_a) / np.linalg.norm(b - a)
            def how(p):
                q = (p - a) @ R.T
                return to_a + q * fat + d * ((q @ d) * (k - fat))[:, None]
            return how, R

        for s, x in (("R", 1), ("L", -1)):
            m = V(x, 1, 1)
            j = lambda n: J[f"{s} {n}"]
            carry((f"{s} Clavicle",), lambda p: p + (SOCKET * m - j("UpperArm")) * 0.85 + V(0, 0, -0.003))
            carry((f"{s} UpperArm",), bone(j("UpperArm"), j("Forearm"), SOCKET * m, ELBOW * m, ARMS)[0])
            carry((f"{s} Forearm",), bone(j("Forearm"), j("Hand"), ELBOW * m, HAND * m, 1 + (ARMS - 1) * 0.7)[0])
            # The hand: its fingers along the arm, its thumb to the front.
            frame = lambda d, t: np.stack([d, unit(t - d * (t @ d)), np.cross(d, unit(t - d * (t @ d)))], 1)
            wrist = j("Hand")
            was = frame(unit(j("Finger2") - wrist), j("Finger0") - wrist)
            R = frame(D * m, THUMB) @ was.T
            hand = lambda p, R=R, wrist=wrist: (p - wrist) @ R.T * 1.09 + HAND * m
            carry((f"{s} Hand",), hand)
            for f in range(5):
                bones = [f"{s} Finger{f}", f"{s} Finger{f}1", f"{s} Finger{f}2"]
                move = hand
                for i, b in enumerate(bones):
                    pivot = move(J[b][None])[0]
                    axis = np.cross(D * m, PALM * m)
                    turn = np.array(Matrix.Rotation(np.radians(CURL[i] * (0.35 if f == 0 else 0.85 + 0.1 * f)), 3, Vector(axis)))
                    before = move
                    move = lambda p, before=before, pivot=pivot, turn=turn: (before(p) - pivot) @ turn.T + pivot
                    w = self.share[b]
                    out += move(self.at) * w[:, None]
                    total += w
            carry((f"{s} Thigh",), bone(j("Thigh"), j("Calf"), V(0.118, 0.895, -0.006) * m, KNEE * m)[0])
            carry((f"{s} Calf",), bone(j("Calf"), j("Foot"), KNEE * m, ANKLE * m)[0])
            carry((f"{s} Foot", f"{s} Toe"), lambda p: p - j("Foot") + ANKLE * m)
        self.at = out / np.maximum(total, 1e-6)[:, None]
        fit = FITS.get(self.piece)
        if fit:
            self.at = fit(self.at)
        self.n = ways_out(self.at, self.all)


def wanted(name, who):
    """Which triangles are this piece."""
    mid, uv = who.at[who.tri].mean(1), who.uv.mean(1)
    torso = (uv[:, 0] > 0.32) & (uv[:, 0] < 0.68)
    s = (mid - SHOULDER) @ D
    if name == "shirt":
        return (torso & (mid[:, 1] > 0.75)) | (~torso & (1 - uv[:, 1] > 0.43) & (1 - uv[:, 1] < 0.625) & (mid[:, 1] > 1.0))
    if name == "trousers":
        return ~torso & (1 - uv[:, 1] < 0.46) & (mid[:, 1] < 1.12) & (np.abs(mid[:, 0]) < 0.3)
    limb = who.of("R UpperArm", "R Forearm", "R Hand", "R Finger")[who.tri].min(1) > 0.5
    return limb & ~torso & ((s > 0.13) & (s < 0.655) if name == "arm" else s > 0.625)


def shirt_weights(who, p, i):
    """His own shares for the shoulders, ours down the trunk (and for what hangs loose)."""
    y = p[:, 1]
    out = dict(hem=ramp(1.02, 0.86, y), pelvis=ramp(1.10, 1.0, y) * ramp(0.86, 1.02, y))
    belly, ribs = ramp(1.0, 1.10, y) * ramp(1.37, 1.20, y), ramp(1.20, 1.37, y)
    arms = 0
    for s, x in (("R", 1), ("L", -1)):
        a, clav = who.of(f"{s} UpperArm", f"{s} Forearm")[i], who.of(f"{s} Clavicle")[i] * 0.9
        loose = ramp(0.08, body.CUFF, body.arm_at(p * V(x, 1, 1))[0]) * 0.7
        out[f"arm{s}"], out[f"sleeve{s}"], out[f"clav{s}"] = a * (1 - loose), a * loose, clav
        # The tail rides on the thighs, more at the front, where they come up under it.
        out[f"thigh{s}"] = ramp(1.0, 0.87, y) * ramp(-0.05, 0.07, p[:, 0] * x) * np.where(p[:, 2] < 0, 1.6, 0.6)
        arms = arms + a + clav
    rest = np.clip(1 - arms, 0, 1)
    for k in ("hem", "pelvis"):
        out[k] = out[k] * rest
    out.update(belly=belly * rest, ribs=ribs * rest)
    return weights(p, **out)


def bones_for(name, who, p, i):
    if name == "shirt":
        return shirt_weights(who, p, i)
    return {"trousers": body.trousers_weights, "arm": body.arm_weights, "hand": body.hand_weights}[name](p)


def laid_out(at, tri):
    """Each triangle's corners on the unit square. (Not as his own sheets have him: they squash his sides.)"""
    used, back = np.unique(tri, return_inverse=True)
    me = bpy.data.meshes.new("flat")
    me.from_pydata(at[used].tolist(), [], back.reshape(-1, 3).tolist())
    o = bpy.data.objects.new("flat", me)
    bpy.context.collection.objects.link(o)
    # On its own: whatever else is selected would be packed on the square with it.
    for other in bpy.context.selected_objects:
        other.select_set(False)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    # Corners split for his own sheets' sake are one again.
    bpy.ops.mesh.remove_doubles(threshold=1e-6)
    bpy.ops.uv.smart_project(angle_limit=np.radians(66), island_margin=0.008, area_weight=0.6, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    place = {}
    for poly in me.polygons:
        spots = [(np.array(me.vertices[me.loops[l].vertex_index].co), np.array(me.uv_layers.active.data[l].uv)) for l in poly.loop_indices]
        place[tuple(np.round(np.mean([p for p, _ in spots], 0), 5))] = spots
    out = np.full((len(tri), 3, 2), np.nan)
    middles = np.array(list(place))
    lists_ = list(place.values())
    for t, ids in enumerate(tri):
        near = np.argmin(((middles - at[ids].mean(0)) ** 2).sum(1))
        for c, i in enumerate(ids):
            out[t, c] = min(lists_[near], key=lambda q: ((q[0] - at[i]) ** 2).sum())[1]
    return out


def trim_of(colour):
    """The polo's dark collar and cuffs, not its thin stripes."""
    dark = (colour @ V(0.3, 0.59, 0.11)) < 0.34
    k = max(9, colour.shape[0] // 90)
    kept = ndimage.binary_opening(dark, np.ones((k, k)))
    return ndimage.gaussian_filter(kept.astype(np.float32), 1.5)


def printed(who, side, tri, uv, sky, fold):
    """His triangles `tri` laid on a square of ours at `uv`. For each dot of it: where on him it is, its way out (his creases
    `fold` times as deep), the place on his own sheets, and how much light gets there."""
    H = who.colour.shape[0]
    src = who.uv[tri]
    where, way, spot, open_ = (np.full((side, side, k), np.nan) for k in (3, 3, 2, 1))
    for t, (ids, q, s) in enumerate(zip(who.tri[tri], uv * side, src)):
        lo, hi = np.maximum(np.floor(q.min(0) - 1).astype(int), 0), np.minimum(np.ceil(q.max(0) + 1).astype(int), side - 1)
        m = np.stack([q[1] - q[0], q[2] - q[0]], 1)
        det = np.linalg.det(m)
        if abs(det) < 1e-9 or (hi < lo).any():
            continue
        x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
        k = np.linalg.solve(m, np.stack([x.ravel() + 0.5 - q[0, 0], y.ravel() + 0.5 - q[0, 1]]))
        near = 0.75 / np.sqrt(abs(det))
        ok = (k[0] >= -near) & (k[1] >= -near) & (k.sum(0) <= 1 + near)
        b = np.stack([1 - k.sum(0), k[0], k[1]])
        inside = (b >= 0).all(0)
        iy, ix = y.ravel(), x.ravel()
        ok &= inside | np.isnan(where[iy, ix, 0])
        b, iy, ix = b[:, ok].T, iy[ok], ix[ok]
        P = who.at[ids]
        n = b @ who.n[ids]
        # The creases are drawn against the sheet's own directions: along it, and up it.
        e, d = np.stack([P[1] - P[0], P[2] - P[0]]), np.stack([s[1] - s[0], s[2] - s[0]])
        if abs(np.linalg.det(d)) < 1e-12:
            continue
        T, B = np.linalg.solve(d, e)
        c = b @ s
        px = np.clip((c * V(1, -1) + V(0, 1)) * H, 0, H - 1).astype(int)
        crease = np.zeros((len(px), 3))
        for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1)):
            crease += who.creases[np.minimum(px[:, 1] + dy, H - 1), np.minimum(px[:, 0] + dx, H - 1)] / 4
        crease = crease * 2 - 1
        way[iy, ix] = unit(T) * crease[:, :1] * fold + unit(B) * crease[:, 1:2] * fold + n
        where[iy, ix], spot[iy, ix], open_[iy, ix, 0] = b @ P, px, b @ sky[ids]
    empty = np.isnan(where[..., 0])
    near = ndimage.distance_transform_edt(empty, return_distances=False, return_indices=True)
    where, way, spot, open_ = (a[near[0], near[1]] for a in (where, way, spot, open_))
    way /= np.linalg.norm(way, axis=-1, keepdims=True)
    return where, way, (spot[..., 1].astype(int), spot[..., 0].astype(int)), open_[..., 0]


def baked(name, who, side, tri, uv, sky):
    """The piece's square of our sheets: the way out and how much light gets there; and its masks."""
    H = who.colour.shape[0]
    light = who.colour @ V(0.3, 0.59, 0.11)
    where, way, spot, open_ = printed(who, side, tri, uv, sky, FOLD[name])
    # Hollows between creases catch less light: found by blurring the creases' own slopes.
    slope = (who.creases[..., :2] * 2 - 1) * V(1, -1)
    step = H / 1024
    smooth = [ndimage.gaussian_filter(slope[..., i], 3 * step) for i in (0, 1)]
    hollow = -(np.gradient(smooth[0], axis=1) + np.gradient(smooth[1], axis=0)) * 14 * step
    k = open_ * np.clip(1 - np.clip(hollow, -0.12, 0.35)[spot], 0, 1.1)
    if name != "shirt":
        # (The shirt's own picture has stripes on it.)
        broad = ndimage.gaussian_filter(light, 30 * step)
        k = k * np.clip((light / np.maximum(broad, 0.02))[spot], 0.72, 1.15) ** (0.5 if name == "trousers" else 0.8)
    masks = np.stack([np.broadcast_to(np.asarray(m, float), (side * side,)) for m in PAINTED[name](where.reshape(-1, 3), way.reshape(-1, 3))], -1)
    masks = masks.reshape(side, side, 4).copy()
    if name == "shirt":
        trim = trim_of(who.colour)[spot]
        masks[..., 2] = trim
        masks[..., :2] *= 1 - trim[..., None]
    masks = ndimage.gaussian_filter(masks, (0.6, 0.6, 0))
    return np.concatenate([way * 0.5 + 0.5, np.clip(k, 0, 1)[..., None]], -1), masks


FOLD = {"shirt": 1.25, "trousers": 1.1, "arm": 0.8, "hand": 0.9}


def shirt_panels(p, n):
    dark, light, _, none = body.shirt_masks(p, n)
    return dark, light, none, none


PAINTED = {"shirt": shirt_panels, "trousers": body.trousers_masks, "arm": body.arm_masks, "hand": body.arm_masks}


def piece(name, folder, side):
    """One piece, as meshing.built gives them."""
    who = Person(folder, name)
    tri = np.flatnonzero(wanted(name, who))
    uv = laid_out(who.at, who.tri[tri])
    out, colour = baked(name, who, side, tri, uv, open_sky(who.at, who.n, who.all))
    return corners(who, tri, uv, lambda at, i: bones_for(name, who, at, i), out=out, colour=colour)


def corners(who, tri, uv, bones, **sheets):
    """The mesh itself: a corner for every place on the sheet, on its bones."""
    ids = who.tri[tri].reshape(-1)
    key = np.concatenate([ids[:, None], np.round(uv.reshape(-1, 2) * 8192)], 1)
    _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    i = ids[first]
    at = who.at[i]
    joints, w = bones(at, i)
    w8 = np.round(w * 255).astype(int)
    w8[:, 0] += 255 - w8.sum(1)
    return dict(at=at, n=who.n[i], uv=uv.reshape(-1, 2)[first], tri=back.reshape(-1, 3), ids=joints, w=w8.clip(0, 255).astype("<u1"), **sheets)
