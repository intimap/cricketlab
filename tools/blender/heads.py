"""The players' heads: each a face of his own (FACES), sculpted as a solid and painted, and the hair that goes on them.

Worked in the head's own space (body.face_at): a unit from its middle to its crown, x to the side, y up, z out of the
face. All the faces are made up.
"""
import numpy as np
from body import UNIT, face_at, sided
from shapes import V, ball, blend, carve, egg, gauss, length, ramp, rod, within

# How each face differs from an even one: sizes are times, places are units added.
EVEN = dict(
    wide=1.0, jaw=0.41, chin=1.0, chin_y=-0.82, chin_z=0.57, cheek=1.0, hollow=0.5, brow=1.0, nose=1.0, bridge=0.0,
    wings=1.0, tip=0.0, lips=1.0, mouth=1.0, eyes=1.0, hood=0.0, tilt=0.0, ears=1.0, age=0.2, thick=1.0, iris=(0.30, 0.17, 0.08),
)
FACES = {
    # Lean and long: high cheekbones, a strong straight nose, deep eyes.
    "lean": dict(wide=0.96, jaw=0.375, chin=0.95, chin_y=-0.86, chin_z=0.58, cheek=1.05, hollow=0.7, brow=1.15, nose=1.02, bridge=0.012, tip=-0.02, wings=0.95, lips=1.0, hood=0.2, age=0.3, iris=(0.20, 0.27, 0.30)),
    # Broad and square: a wide jaw, a short broad nose, full lips and cheeks.
    "broad": dict(wide=1.05, jaw=0.455, chin=1.25, chin_y=-0.81, chin_z=0.56, cheek=1.0, hollow=0.0, brow=0.95, nose=0.92, bridge=-0.015, wings=1.3, lips=1.35, mouth=1.1, ears=0.95, age=0.1, thick=1.15),
}


def of(name):
    return {**EVEN, **FACES[name]}


EYE = V(0.262, 0.045, 0.565)
BALL = 0.138


def eye_line(q, F):
    """Up and down in the eye, its outer corner lifted or dropped by the face's tilt."""
    return q[..., 1] - EYE[1] - F["tilt"] * (q[..., 0] - EYE[0])


def lids(q, F):
    """Where the open eye ends above and below, across it."""
    across = np.clip((q[..., 0] - EYE[0]) / (0.135 * F["eyes"]), -1, 1)
    arch = np.sqrt(np.clip(1 - across**2, 0, 1))
    return (0.050 - 0.022 * F["hood"]) * arch * F["eyes"], -0.036 * arch * F["eyes"]


def lip_curve(x):
    """How far the lips drop from the middle out: a dip, then up again to the corners."""
    return 0.55 * np.minimum(x, 0.09) ** 2 - 0.35 * np.maximum(0, x - 0.09) ** 1.5


def sculpt(p, F):
    q = sided(p)
    w = F["wide"]
    # The skull: full at the back, the forehead flatter, the temples pinched.
    d = egg(p, (0, 0.25, -0.12), (0.665 * w, 0.73, 0.80))
    d = blend(d, egg(p, (0, 0.33, 0.27), (0.50 * w, 0.44, 0.42)), 0.16)
    d = blend(d, egg(p, (0, -0.26, 0.18), (0.47 * w, 0.60, 0.50)), 0.20)
    # The middle of the face, that the nose and lips stand on.
    d = blend(d, egg(p, (0, -0.20, 0.36), (0.36 * w, 0.34, 0.33)), 0.20)
    d = carve(d, egg(q, (0.80 * w, 0.20, 0.44), (0.16, 0.22, 0.22)), 0.16)
    # Cheekbones back to the ears, and the hollow under them.
    d = blend(d, rod(q, (0.37 * w, -0.09, 0.48), (0.62 * w, -0.01, 0.02), 0.095 * F["cheek"], 0.06), 0.15)
    # The jaw: down from the ear, round its corner, along to the chin.
    j, cy, cz = F["jaw"] * w, F["chin_y"], F["chin_z"]
    d = blend(d, rod(q, (0.57 * w, -0.12, -0.04), (j, -0.53, 0.06), 0.07, 0.09), 0.20)
    d = blend(d, rod(q, (j, -0.53, 0.06), (0.10 * F["chin"], cy + 0.05, cz - 0.10), 0.09, 0.11), 0.26)
    d = blend(d, egg(p, (0, cy, cz), (0.150 * F["chin"], 0.115, 0.12)), 0.20)
    d = carve(d, egg(q, (0.56 * w, -0.34, 0.50), (0.08, 0.15, 0.16)), 0.06 + 0.12 * F["hollow"])
    # Brow over the sockets.
    d = blend(d, rod(q, (0.07, 0.225, 0.69), (0.42 * w, 0.245, 0.50), 0.070 * F["brow"], 0.055 * F["brow"]), 0.10)
    d = carve(d, egg(q, (0.27, 0.055, 0.80), (0.17, 0.115, 0.17)), 0.10)
    # The nose: bridge, tip and wings.
    n = F["nose"]
    d = blend(d, rod(p, (0, 0.17, 0.665), (0, 0.02, 0.765 + F["bridge"]), 0.050, 0.052), 0.08)
    d = blend(d, rod(p, (0, 0.02, 0.765 + F["bridge"]), (0, -0.145 * n, 0.865 * (0.7 + 0.3 * n) + F["tip"]), 0.052, 0.074), 0.08)
    d = blend(d, ball(q, (0.088 * F["wings"], -0.185 * n, 0.755), 0.054 * (0.6 + 0.4 * F["wings"])), 0.085)
    d = carve(d, egg(q, (0.044 * F["wings"], -0.255 * n, 0.80), (0.030, 0.022, 0.045)), 0.025)
    # Lips on the curve of the teeth.
    m, f = F["mouth"], F["lips"]
    bow = p.copy()
    bow[..., 1] += lip_curve(np.abs(p[..., 0]))
    d = blend(d, egg(p, (0, -0.44, 0.48), (0.29 * m, 0.21, 0.22)), 0.12)
    d = blend(d, egg(bow, (0, -0.398, 0.665), (0.165 * m, 0.042 * f, 0.060)), 0.035)
    d = blend(d, egg(bow, (0, -0.486, 0.655), (0.140 * m, 0.054 * f, 0.066)), 0.04)
    d = carve(d, egg(bow, (0, -0.440, 0.735), (0.165 * m, 0.010, 0.08)), 0.020)
    d = carve(d, rod(p, (0, -0.27, 0.76), (0, -0.36, 0.765), 0.016, 0.020), 0.04)
    d = carve(d, egg(p, (0, -0.585, 0.70), (0.15, 0.030, 0.05)), 0.07)
    # The fold from the nose past the mouth, deeper with age.
    d = carve(d, rod(q, (0.155 * F["wings"], -0.20, 0.755), (0.275 * m, -0.44, 0.60), 0.007, 0.007), 0.045 + 0.05 * F["age"])
    # Ears: a rim, a bowl and a lobe.
    e = F["ears"]
    at = V(0.665 * w, 0.0, -0.09)
    ear = egg(q, at, (0.050, 0.185 * e, 0.115 * e))
    ear = blend(ear, ball(q, at + V(-0.01, -0.155 * e, 0.045), 0.045), 0.05)
    ear = carve(ear, egg(q, at + V(0.055, 0.025, 0.015), (0.036, 0.105 * e, 0.058 * e)), 0.025)
    d = blend(d, ear, 0.05)
    # Eyes, their lids over them.
    size = BALL * F["eyes"] ** 0.5
    top, low = lids(q, F)
    line = eye_line(q, F)
    front = q[..., 2] > 0.4
    upper = np.maximum(ball(q, EYE, size + 0.017), np.where(front, top - line, 1))
    lower = np.maximum(ball(q, EYE, size + 0.007), np.where(front, line - low, 1))
    d = blend(d, upper, 0.012)
    d = blend(d, lower, 0.012)
    d = np.minimum(d, ball(q, EYE, size))
    # The neck and its muscles.
    t = F["thick"]
    neck = rod(p, (0, -0.40, -0.16), (0, -1.75, -0.24), 0.37 * t, 0.46 * t)
    neck = blend(neck, rod(q, (0.46, -0.35, -0.14), (0.10, -1.45, 0.17), 0.09, 0.09), 0.13)
    d = blend(d, neck, 0.12)
    return blend(d, ball(p, (0, -1.04, 0.20), 0.05), 0.16)


def wrapped(p):
    """Triangles of the head (their corners) laid out flat: round it from a seam at the back, with more room for the face."""
    a = np.arctan2(p[..., 0], p[..., 2] + 0.12) / np.pi
    # One across the seam goes all on one side of it.
    a = np.where((np.ptp(a, axis=1) > 1)[:, None] & (a < 0), a + 2, a)
    u = np.sign(a) * np.abs(a) ** 0.72
    # Up and down by height, but by angle over the crown, where it's flat.
    out = np.sqrt(p[..., 0] ** 2 + (p[..., 2] + 0.12) ** 2)
    v = np.where(p[..., 1] < 0.3, p[..., 1], 0.3 + 0.72 * np.arctan2(p[..., 1] - 0.3, out))
    return np.stack([0.5 + u * 0.40, (1.45 - np.maximum(v, -1.6)) / 3.1], -1)


def solid(name):
    F = of(name)
    return lambda p, fine=True: sculpt(face_at(p), F) * UNIT * 0.85


# ---------------------------------------------------------------- paint


def specks(x, y, seed=0):
    """Smooth noise about 0, on two numbers."""
    def hashed(i, j):
        n = np.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453
        return n - np.floor(n)

    i, j = np.floor(x), np.floor(y)
    u, v = x - i, y - j
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    a = hashed(i, j) * (1 - u) + hashed(i + 1, j) * u
    b = hashed(i, j + 1) * (1 - u) + hashed(i + 1, j + 1) * u
    return a * (1 - v) + b * v - 0.5


def hairline(p):
    """Above 0 where hair grows on the scalp, in units from its edge."""
    x = np.abs(p[..., 0])
    front = 0.585 - 0.02 * gauss(x, 0.16) + 0.055 * gauss(x - 0.36, 0.13)
    # Forward of the ear it's a sideburn's edge; behind it, the nape.
    edge = p[..., 1] - (front - ramp(0.42, 0.60, x) * 0.62)
    side = p[..., 1] + 0.16 - ramp(0.02, -0.25, p[..., 2]) * -0.34
    return np.where(p[..., 2] > 0.10, np.minimum(edge, 0.42 - p[..., 2] + 2.2 * np.maximum(0, p[..., 1] - 0.28)), p[..., 1] + 0.16 + 0.32 * ramp(-0.05, -0.35, p[..., 2]))


def paint(p, n, F):
    """The face as it's painted: skin as a multiplier (0.5 is his own colour), eyes as they are, and four masks:
    how much is eye, brow, beard and scalp."""
    q = sided(p)
    x, y, z = q[..., 0], p[..., 1], p[..., 2]
    face = ramp(0.15, 0.40, z)
    skin = np.ones(p.shape[:-1] + (3,)) * 0.5

    def dab(k, colour):
        nonlocal skin
        k = np.clip(k, 0, 1)[..., None]
        skin = skin * (1 - k) + skin * V(*colour) * k

    line = eye_line(q, F)
    top, low = lids(q, F)
    # Light from above, painted in as they did: a bright forehead, cheekbones and nose; shade under every ledge.
    dab(0.55 * ramp(0.1, 0.9, n[..., 1]) * face, (1.12, 1.10, 1.06))
    dab(0.75 * ramp(0.05, 0.85, -n[..., 1]) * ramp(-1.2, -0.7, y), (0.66, 0.56, 0.54))
    dab(0.9 * ramp(-0.80, -1.05, y), (0.80, 0.74, 0.72))
    # Warm blood in the cheeks, nose and ears.
    dab(0.60 * gauss(length((q - V(0.40, -0.18, 0.50)) * V(1, 1.2, 0.7)), 0.20), (1.06, 0.84, 0.80))
    dab(0.50 * gauss(length(p - V(0, -0.16, 0.90)), 0.13), (1.06, 0.84, 0.80))
    dab(0.60 * ramp(0.60, 0.70, x) * ramp(0.10, -0.02, z), (1.0, 0.78, 0.74))
    # Sockets, the shade beside the nose, under the cheekbones, the temples.
    dab(0.50 * gauss(length((q - V(0.22, 0.115, 0.66)) * V(0.75, 1.5, 0.6)), 0.12), (0.62, 0.50, 0.50))
    dab(0.16 * gauss(length((q - V(0.27, -0.075, 0.66)) * V(0.8, 2.2, 0.6)), 0.10), (0.74, 0.62, 0.64))
    dab((0.25 + 0.4 * F["hollow"]) * gauss(length((q - V(0.44, -0.36, 0.44)) * V(1.2, 0.9, 0.6)), 0.17), (0.72, 0.62, 0.60))
    dab(0.40 * gauss(length((q - V(0.120, -0.03, 0.74)) * V(2.2, 0.8, 0.6)), 0.11), (0.76, 0.66, 0.64))
    fold = length(np.stack([x - (0.165 * F["wings"] + (-(y + 0.20)) * 0.46), np.maximum(0, np.abs(y + 0.32) - 0.12)], -1))
    dab((0.35 + 0.4 * F["age"]) * gauss(fold, 0.022) * face, (0.62, 0.50, 0.48))
    # Lines of age: the forehead and between the brows.
    rows = sum(gauss(y - at - 0.02 * np.cos(x * 6), 0.010) for at in (0.40, 0.475))
    dab(F["age"] * 0.7 * rows * ramp(0.34, 0.22, x) * face, (0.72, 0.62, 0.60))
    dab(F["age"] * 0.7 * gauss(x - 0.045, 0.010) * gauss(y - 0.24, 0.06) * face, (0.66, 0.55, 0.52))
    # Lips, the dark line between them, nostrils.
    m, f = F["mouth"], F["lips"]
    bow = y + lip_curve(x)
    inside = ramp(0.185 * m, 0.145 * m, x) * face
    upper = ramp(-0.375 + 0.026 * f, -0.385 + 0.018 * f - 0.05, bow + 0.10 * x) * ramp(-0.446, -0.440, bow)
    under = ramp(-0.505 - 0.040 * f, -0.490 - 0.030 * f, bow - 0.35 * x**2) * ramp(-0.436, -0.442, bow)
    dab(0.9 * upper * inside, (0.80, 0.48, 0.46))
    dab(0.8 * under * inside, (0.98, 0.62, 0.58))
    dab(0.5 * gauss(bow + 0.485, 0.016) * ramp(0.12, 0.05, x) * face, (1.2, 1.15, 1.12))
    dab(0.95 * gauss(bow + 0.440, 0.011) * ramp(0.200 * m, 0.165 * m, x) * face, (0.22, 0.10, 0.10))
    dab(0.6 * gauss(y + 0.575, 0.030) * ramp(0.16, 0.06, x) * face, (0.74, 0.62, 0.60))
    hole = length((q - V(0.048 * F["wings"], -0.245 * F["nose"], 0.80)) * V(1, 1.6, 0.5))
    dab(0.95 * ramp(0.042, 0.022, hole), (0.20, 0.10, 0.09))
    # Skin's never one colour.
    dab(0.35 * np.abs(specks(p[..., 0] * 9 + 7, y * 9 + z * 5, 3)) * 2, (0.90, 0.80, 0.78))
    dab(0.25 * np.clip(specks(p[..., 0] * 38, y * 38 + z * 17, 5) * 2, 0, 1), (0.84, 0.76, 0.74))
    # The bowl of the ear.
    dab(0.7 * gauss(length((q - V(0.70 * F["wide"], 0.02, -0.07)) * V(0.6, 1, 1.5)), 0.075), (0.52, 0.38, 0.36))
    # Eyes: the lid's thick dark edge and its crease, then the eye itself.
    near = ramp(0.175 * F["eyes"], 0.145 * F["eyes"], np.abs(x - EYE[0])) * ramp(0.42, 0.50, z)
    dab(0.95 * gauss(line - top - 0.007, 0.013) * near, (0.14, 0.08, 0.07))
    dab(0.45 * gauss(line - low + 0.004, 0.009) * near, (0.42, 0.28, 0.27))
    dab(0.55 * gauss(line - top - 0.052, 0.012) * near, (0.52, 0.40, 0.39))
    is_eye = (np.abs(ball(q, EYE, BALL * F["eyes"] ** 0.5)) < 0.006) & (line < top + 0.003) & (line > low - 0.003) & (z > 0.45)
    r = np.sqrt((x - 0.255) ** 2 + (line - 0.008) ** 2)
    white = V(0.80, 0.77, 0.73) * (1 - 0.35 * ramp(0.07, 0.14, np.abs(x - 0.255)))[..., None] * (1 - 0.45 * ramp(top * 0.3, top, line))[..., None]
    iris = V(*F["iris"]) * (0.75 + 0.9 * ramp(0.02, -0.04, line))[..., None]
    k = ramp(0.066, 0.058, r)[..., None]
    eye = white * (1 - k) + iris * k
    eye = eye * (1 - 0.85 * (gauss(r - 0.060, 0.008) + ramp(0.032, 0.026, r)).clip(0, 1))[..., None]
    glint = ramp(0.017, 0.011, np.sqrt((p[..., 0] * np.sign(p[..., 0]) - 0.255 - 0.022 * np.sign(p[..., 0])) ** 2 + (line - 0.030) ** 2))[..., None]
    eye = eye * (1 - glint) + glint * 0.95
    skin = np.where(is_eye[..., None], eye, skin)
    # Brows: strands, thick by the nose and thinning outward.
    bx = (x - 0.085) / 0.36
    curve = 0.205 + 0.085 * np.sin(np.clip(bx, 0, 1) * 2.0) - 0.055 * np.clip(bx, 0, 1) ** 3 + 0.4 * F["tilt"] * x
    thick = 0.056 * F["brow"] * (1 - 0.55 * np.clip(bx, 0, 1))
    strands = 0.92 + 0.6 * specks((x + (y - curve) * 0.9) * 75, (y - curve) * 14, 2)
    brow = ramp(thick, thick * 0.45, np.abs(y - curve)) * ramp(-0.05, 0.06, bx) * ramp(1.03, 0.88, bx) * strands * (z > 0.2)
    # Where a beard grows: jaw, chin and lip, thinner towards the cheek.
    cheek = -0.20 - 0.28 * ramp(0.52, 0.22, x)
    jaw = ramp(0.0, 0.09, cheek - y) * ramp(-0.10, 0.04, z) * ramp(-1.02, -0.90, y)
    lip = ramp(0.0, 0.03, 0.050 - np.abs(y + 0.335 + 0.75 * x**2)) * ramp(0.27, 0.21, x) * (z > 0.4)
    bare = ramp(0.0, 0.03, length(np.stack([x * 0.42 / m, bow + 0.443], -1)) - 0.070)
    beard = np.maximum(lip, jaw * bare) * (0.95 + 0.35 * specks(p[..., 0] * 60, y * 26 + z * 20, 8))
    scalp = ramp(-0.03, 0.05, hairline(p) + 0.05 * specks(np.arctan2(p[..., 0], z) * 22, y * 9, 4)) * (y > -0.55)
    masks = [is_eye * 1.0, brow.clip(0, 1), beard.clip(0, 1) * (1 - is_eye), scalp.clip(0, 1)]
    return skin.clip(0, 1), np.stack([np.broadcast_to(k, p.shape[:-1]) for k in masks], -1)


# ---------------------------------------------------------------- hair


def crop(p, F):
    """Short all over, shorter at the sides, brushed up a little at the front."""
    a = np.arctan2(p[..., 0], p[..., 2] + 0.1)
    w = F["wide"]
    up = ramp(0.35, 0.85, p[..., 1])
    d = egg(p, (0, 0.25, -0.12), (0.685 * w, 0.750, 0.820)) - 0.060 * up
    d = blend(d, egg(p, (0, 0.33, 0.27), (0.52 * w, 0.475, 0.44)), 0.16)
    d = blend(d, rod(p, (-0.27, 0.76, 0.44), (0.27, 0.76, 0.44), 0.115, 0.115), 0.16)
    return d - 0.020 * up * np.sin(a * 17 + np.sin(p[..., 1] * 9) * 1.5) - 0.012 * up * np.sin(a * 31 + p[..., 2] * 11)


def parting(p, F):
    """Combed over from a parting on his left, longer on top."""
    w = F["wide"]
    x = p[..., 0]
    d = egg(p, (0, 0.25, -0.13), (0.710 * w, 0.765, 0.84))
    d = blend(d, egg(p, (0, 0.33, 0.27), (0.54 * w, 0.49, 0.46)), 0.16)
    sweep = rod(p, (-0.30, 0.84, 0.36), (0.36, 0.66, 0.50), 0.17, 0.12)
    sweep = blend(sweep, rod(p, (-0.32, 0.90, 0.0), (0.46, 0.74, 0.02), 0.17, 0.13), 0.14)
    sweep = blend(sweep, rod(p, (-0.28, 0.86, -0.38), (0.44, 0.66, -0.42), 0.17, 0.14), 0.14)
    d = blend(d, sweep, 0.12)
    line = np.abs(x + 0.40 - 0.05 * p[..., 2]) * ramp(0.4, 0.6, p[..., 1]) + 9 * (p[..., 1] < 0.45)
    d = d + 0.045 * gauss(line, 0.022) * ramp(-0.6, -0.3, p[..., 2])
    lock = np.sin((p[..., 2] - 0.35 * x) * 24 + np.sin(x * 5) * 1.2)
    return d - 0.016 * lock * ramp(0.35, 0.7, p[..., 1]) - 0.008 * np.sin(np.arctan2(x, p[..., 2]) * 40)


def curls(p, F):
    """Tight curls, high on top."""
    w = F["wide"]
    up = ramp(0.20, 0.75, p[..., 1])
    d = egg(p, (0, 0.27, -0.12), (0.70 * w, 0.76, 0.84)) - 0.09 * up
    d = blend(d, egg(p, (0, 0.35, 0.26), (0.53 * w, 0.52, 0.45)), 0.18)
    a, b, c = p[..., 0] * 15 + np.sin(p[..., 1] * 9), p[..., 1] * 15 + np.sin(p[..., 2] * 8), p[..., 2] * 15 + np.sin(p[..., 0] * 9)
    return d - (0.045 + 0.02 * up) * np.sin(a) * np.sin(b) * np.sin(c) - 0.02 * np.sin(a * 2.1 + 1) * np.sin(b * 2.3) * np.sin(c * 1.9)


STYLES = {"crop": crop, "parting": parting, "curls": curls}


def hair_solid(style, F=EVEN):
    def f(p, fine=True):
        p = face_at(p)
        # A little past where it grows: its painted edge does the rest.
        d = within(STYLES[style](p, F), -(hairline(p) + 0.07) * 0.6, 0.04)
        ear = egg(sided(p), (0.74, 0.0, -0.06), (0.16, 0.20, 0.135))
        return carve(d, ear, 0.03) * UNIT * 0.7

    return f


def hair_paint(style):
    """Its strands as a multiplier, and how thick it is there (a ragged edge where it thins)."""
    def f(p, n):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        a = np.arctan2(x, z + 0.1)
        if style == "curls":
            s = 0.9 * specks(x * 26 + z * 9, y * 26 - z * 13, 1) + 0.6 * specks(x * 60, y * 60 + z * 40, 2)
        elif style == "parting":
            t = ramp(0.35, 0.6, y)
            s = (1.0 * specks((z - 0.35 * x) * 34, x * 5, 1) + 0.5 * specks((z - 0.35 * x) * 85, x * 8, 2)) * t + (1.0 * specks(a * 26, y * 4, 3) + 0.5 * specks(a * 60, y * 6, 4)) * (1 - t)
        else:
            s = 0.9 * specks(a * 26, y * 6 + z * 3, 1) + 0.6 * specks(a * 62, y * 12 + z * 7, 2)
        tone = 0.50 * (1 + 0.75 * s) * (0.80 + 0.28 * ramp(-0.2, 0.9, n[..., 1]))
        edge = hairline(p) + 0.01
        ragged = specks(a * 34, y * 7, 6) * 0.10 + specks(a * 80, y * 12, 7) * 0.05
        return np.repeat(tone[..., None], 3, -1).clip(0, 1), ramp(-0.012, 0.012, edge + ragged)

    return f
