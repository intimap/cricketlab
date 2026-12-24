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
    "lean": dict(wide=0.96, jaw=0.345, chin=0.85, chin_y=-0.84, chin_z=0.565, cheek=0.95, hollow=0.45, brow=1.0, nose=1.02, bridge=0.012, tip=-0.02, wings=0.95, lips=1.0, hood=0.2, age=0.3, iris=(0.20, 0.27, 0.30)),
    # Broad and square: a wide jaw, a short broad nose, full lips and cheeks.
    "broad": dict(wide=1.05, jaw=0.400, chin=1.05, chin_y=-0.81, chin_z=0.555, cheek=0.95, hollow=0.05, brow=0.9, nose=0.94, bridge=-0.012, wings=1.22, lips=1.22, mouth=1.06, ears=0.95, age=0.1, thick=1.10),
}


def of(name):
    return {**EVEN, **FACES[name]}


EYE = V(0.248, 0.040, 0.560)
BALL = 0.122


def eye_line(q, F):
    """Up and down in the eye, its outer corner lifted or dropped by the face's tilt."""
    return q[..., 1] - EYE[1] - F["tilt"] * (q[..., 0] - EYE[0])


def lids(q, F):
    """Where the open eye ends above and below, across it."""
    across = np.clip((q[..., 0] - EYE[0]) / (0.112 * F["eyes"]), -1, 1)
    arch = np.sqrt(np.clip(1 - across**2, 0, 1))
    return (0.036 - 0.014 * F["hood"]) * arch * F["eyes"], -0.026 * arch * F["eyes"]


def lip_curve(x):
    """How far the lips drop from the middle out: a dip, then up again to the corners."""
    return 0.55 * np.minimum(x, 0.09) ** 2 - 0.35 * np.maximum(0, x - 0.09) ** 1.5


def sculpt(p, F):
    q = sided(p)
    w = F["wide"]
    # The skull: full at the back, the forehead flatter, the temples pinched.
    d = egg(p, (0, 0.25, -0.12), (0.665 * w, 0.73, 0.80))
    d = blend(d, egg(p, (0, 0.33, 0.27), (0.50 * w, 0.44, 0.42)), 0.16)
    d = blend(d, egg(p, (0, -0.26, 0.18), (0.445 * w, 0.60, 0.50)), 0.20)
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
    d = carve(d, egg(q, (0.27, 0.055, 0.80), (0.165, 0.100, 0.165)), 0.13)
    # The nose: bridge, tip and wings.
    n = F["nose"]
    d = blend(d, rod(p, (0, 0.17, 0.665), (0, 0.02, 0.765 + F["bridge"]), 0.050, 0.052), 0.08)
    d = blend(d, rod(p, (0, 0.02, 0.765 + F["bridge"]), (0, -0.145 * n, 0.865 * (0.7 + 0.3 * n) + F["tip"]), 0.050, 0.066), 0.09)
    d = blend(d, ball(q, (0.088 * F["wings"], -0.185 * n, 0.755), 0.054 * (0.6 + 0.4 * F["wings"])), 0.085)
    d = carve(d, egg(q, (0.044 * F["wings"], -0.255 * n, 0.80), (0.030, 0.022, 0.045)), 0.025)
    # Lips on the curve of the teeth.
    m, f = F["mouth"], F["lips"]
    bow = p.copy()
    bow[..., 1] += lip_curve(np.abs(p[..., 0]))
    d = blend(d, egg(p, (0, -0.44, 0.48), (0.29 * m, 0.21, 0.22)), 0.12)
    d = blend(d, egg(bow, (0, -0.396, 0.674), (0.170 * m, 0.040 * f, 0.060)), 0.035)
    d = blend(d, egg(bow, (0, -0.489, 0.666), (0.142 * m, 0.052 * f, 0.066)), 0.035)
    d = carve(d, egg(bow, (0, -0.440, 0.735), (0.165 * m, 0.010, 0.08)), 0.020)
    d = carve(d, rod(p, (0, -0.27, 0.76), (0, -0.36, 0.765), 0.010, 0.013), 0.045)
    d = carve(d, egg(p, (0, -0.590, 0.70), (0.13, 0.024, 0.045)), 0.09)
    # The fold from the nose past the mouth, deeper with age.
    d = carve(d, rod(q, (0.155 * F["wings"], -0.20, 0.755), (0.262 * m, -0.42, 0.695), 0.004, 0.004), 0.030 + 0.045 * F["age"])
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
    lower = np.maximum(ball(q, EYE, size + 0.002), np.where(front, line - low, 1))
    d = blend(d, upper, 0.030)
    d = blend(d, lower, 0.034)
    d = np.minimum(d, ball(q, EYE, size))
    # The neck and its muscles.
    t = F["thick"]
    neck = rod(p, (0, -0.40, -0.16), (0, -1.75, -0.24), 0.355 * t, 0.43 * t)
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
    front = 0.600 - 0.025 * gauss(x, 0.14) + 0.075 * gauss(x - 0.33, 0.11)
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
    age, wings = F["age"], F["wings"]
    # A little light from above, and shade under the ledges: the game's own light does the rest.
    dab(0.30 * ramp(0.1, 0.9, n[..., 1]) * face, (1.10, 1.09, 1.06))
    dab(0.50 * ramp(0.05, 0.85, -n[..., 1]) * ramp(-1.2, -0.7, y), (0.74, 0.66, 0.65))
    dab(0.7 * ramp(-0.80, -1.05, y), (0.86, 0.81, 0.80))
    # The face in three bands: the forehead paler and yellower, the middle ruddy, the jaw greyer where he shaves.
    dab(0.45 * ramp(0.20, 0.42, y) * face, (1.04, 1.02, 0.95))
    dab(0.40 * gauss(y + 0.12, 0.20) * face, (1.03, 0.90, 0.87))
    dab(0.38 * gauss(length((q - V(0.38, -0.17, 0.50)) * V(1, 1.2, 0.7)), 0.17), (1.05, 0.86, 0.83))
    dab(0.55 * gauss(length((q - V(0.03, -0.16, 0.88)) * V(0.8, 1, 0.8)), 0.12), (1.04, 0.83, 0.80))
    dab(0.60 * ramp(0.60, 0.70, x) * ramp(0.10, -0.02, z), (1.03, 0.80, 0.76))
    # Sockets, thinner skin under the eyes, beside the nose, under the cheekbones, the temples.
    dab(0.42 * gauss(length((q - V(0.17, 0.090, 0.66)) * V(1.0, 1.4, 0.6)), 0.10), (0.68, 0.57, 0.58))
    dab(0.30 * gauss(length((q - V(0.255, 0.105, 0.66)) * V(0.7, 2.0, 0.6)), 0.10), (0.80, 0.68, 0.67))
    dab((0.16 + 0.22 * age) * gauss(length((q - V(0.235, -0.055, 0.66)) * V(0.8, 2.4, 0.6)), 0.09), (0.76, 0.66, 0.72))
    dab((0.18 + 0.3 * F["hollow"]) * gauss(length((q - V(0.45, -0.35, 0.44)) * V(1.2, 0.9, 0.6)), 0.17), (0.78, 0.70, 0.69))
    dab(0.28 * gauss(length((q - V(0.115, -0.03, 0.74)) * V(2.2, 0.8, 0.6)), 0.11), (0.82, 0.73, 0.71))
    dab(0.35 * gauss(length((q - V(0.125 * wings, -0.215, 0.76)) * V(1.6, 1.0, 0.6)), 0.050), (0.70, 0.56, 0.54))
    fold = length(np.stack([x - (0.150 * wings + (-(y + 0.20)) * 0.46), np.maximum(0, np.abs(y + 0.31) - 0.10)], -1))
    dab((0.14 + 0.38 * age) * gauss(fold, 0.020) * face, (0.68, 0.57, 0.55))
    # Lines of age: the forehead (never quite straight), between the brows, crow's feet.
    wave = 0.018 * np.cos(x * 7) + 0.012 * specks(p[..., 0] * 7, y * 3, 9)
    rows = sum(k * gauss(y - at - wave, 0.007) for at, k in ((0.375, 0.8), (0.435, 1.0), (0.50, 0.6)))
    dab(age * 0.8 * rows * ramp(0.32, 0.18, x) * (0.6 + 0.8 * specks(p[..., 0] * 9, y * 30, 10)) * face, (0.76, 0.67, 0.65))
    dab(age * 0.7 * gauss(x - 0.040 - 0.1 * np.maximum(0, y - 0.2), 0.008) * gauss(y - 0.215, 0.045) * face, (0.70, 0.60, 0.57))
    feet = np.sin(np.arctan2(y - 0.035, np.maximum(x - 0.33, 1e-3)) * 7) ** 8
    dab(age * 0.6 * feet * gauss(x - 0.415, 0.035) * gauss(y - 0.035, 0.055) * face, (0.74, 0.64, 0.62))
    # Lips: hardly more than redder skin, their edges soft; a thin shadow between.
    m, f = F["mouth"], F["lips"]
    bow = y + lip_curve(x)
    inside = ramp(0.190 * m, 0.120 * m, x) * face
    upper = ramp(-0.366 + 0.016 * f, -0.392 + 0.012 * f, bow + 0.13 * x) * ramp(-0.448, -0.438, bow)
    under = ramp(-0.512 - 0.030 * f, -0.480 - 0.026 * f, bow - 0.35 * x**2) * ramp(-0.434, -0.444, bow)
    creases = 0.85 + 0.35 * specks(p[..., 0] * 70, y * 6, 11)
    dab(0.85 * upper * inside * creases, (0.78, 0.50, 0.49))
    dab(0.80 * under * inside * creases, (0.94, 0.61, 0.59))
    dab(0.80 * gauss(bow + 0.440, 0.0075) * ramp(0.190 * m, 0.130 * m, x) * face, (0.36, 0.22, 0.21))
    dab(0.30 * gauss(length((q - V(0.178 * m, -0.440, 0.60)) * V(1, 1, 0.3)), 0.018), (0.60, 0.46, 0.45))
    dab(0.35 * gauss(y + 0.570, 0.026) * ramp(0.14, 0.04, x) * face, (0.80, 0.71, 0.70))
    hole = length((q - V(0.046 * wings, -0.245 * F["nose"], 0.80)) * V(1, 1.7, 0.5))
    dab(0.85 * ramp(0.040, 0.018, hole), (0.30, 0.18, 0.17))
    # Skin's never one colour: blotches, pores, a few marks.
    dab(0.30 * np.clip(specks(p[..., 0] * 6 + 7, y * 6 + z * 4, 3) * 2, 0, 1), (0.95, 0.84, 0.82))
    dab(0.22 * np.clip(-specks(p[..., 0] * 8 + 3, y * 8 + z * 5, 4) * 2, 0, 1), (1.05, 1.03, 0.97))
    dab(0.22 * np.clip(specks(p[..., 0] * 75, y * 75 + z * 40, 5) * 2, 0, 1), (0.84, 0.77, 0.75))
    dab(0.45 * ramp(0.40, 0.47, specks(p[..., 0] * 13 + 40 * age, y * 13 + z * 9, 12)) * face, (0.80, 0.68, 0.63))
    # The bowl of the ear.
    dab(0.6 * gauss(length((q - V(0.70 * F["wide"], 0.02, -0.07)) * V(0.6, 1, 1.5)), 0.070), (0.58, 0.44, 0.42))
    # Eyes: soft lashes, thickest outside, and the lid's crease; then the eye itself, in the lid's shadow.
    near = ramp(0.150 * F["eyes"], 0.110 * F["eyes"], np.abs(x - EYE[0])) * ramp(0.42, 0.50, z)
    out = ramp(-0.10, 0.10, x - EYE[0])
    dab((0.62 + 0.28 * out) * gauss(line - top - 0.004, 0.0085) * near, (0.24, 0.17, 0.16))
    dab((0.18 + 0.22 * out) * gauss(line - low + 0.004, 0.008) * near, (0.52, 0.39, 0.38))
    dab(0.42 * gauss(line - top - 0.036 + 0.02 * F["hood"], 0.009) * near, (0.60, 0.49, 0.48))
    is_eye = (np.abs(ball(q, EYE, BALL * F["eyes"] ** 0.5)) < 0.006) & (line < top + 0.003) & (line > low - 0.003) & (z > 0.45)
    r = np.sqrt((x - 0.243) ** 2 + (line - 0.006) ** 2)
    white = V(0.66, 0.62, 0.59) * (1 - 0.45 * ramp(0.045, 0.110, np.abs(x - 0.243)))[..., None] * (1 - 0.55 * ramp(top * 0.1, top, line))[..., None]
    white = white * (1 - 0.35 * gauss(x - EYE[0] + 0.105, 0.03)[..., None] * V(0.2, 1, 1))
    rays = 1 + 0.5 * specks(np.arctan2(line - 0.006, x - 0.243) * 9, r * 30, 13)
    iris = V(*F["iris"]) * (0.60 * rays + 0.55 * ramp(0.015, -0.03, line))[..., None]
    k = ramp(0.058, 0.049, r)[..., None]
    eye = white * (1 - k) + iris * k
    eye = eye * (1 - 0.70 * (gauss(r - 0.052, 0.007) + 1.3 * ramp(0.026, 0.019, r)).clip(0, 1.25))[..., None]
    glint = 0.75 * ramp(0.012, 0.005, np.sqrt((p[..., 0] - np.sign(p[..., 0]) * 0.243 - 0.018) ** 2 + (line - 0.022) ** 2))[..., None]
    eye = eye * (1 - glint) + glint * 0.9
    skin = np.where(is_eye[..., None], eye, skin)
    # Brows: hairs, not a shape: sparse at both ends, lying outward.
    bx = (x - 0.075) / 0.345
    curve = 0.185 + 0.070 * np.sin(np.clip(bx, 0, 1) * 2.1) - 0.050 * np.clip(bx, 0, 1) ** 3 + 0.4 * F["tilt"] * x
    thick = 0.046 * F["brow"] * (1 - 0.60 * np.clip(bx, 0, 1))
    hairs = 0.5 + specks((x - (y - curve) * 1.3) * 60, (y - curve) * 34 + x * 14, 2) + 0.6 * specks((x - (y - curve) * 1.1) * 130, (y - curve) * 40, 14)
    brow = ramp(thick * 1.15, thick * 0.1, np.abs(y - curve)) * ramp(-0.10, 0.16, bx) * ramp(1.05, 0.70, bx) * (0.45 + 0.75 * hairs) * (z > 0.2)
    # Where a beard grows: jaw, chin and lip, thinner towards the cheek.
    cheek = -0.18 - 0.27 * ramp(0.52, 0.22, x) + 0.05 * specks(x * 18, z * 12, 16)
    jaw = ramp(0.0, 0.14, cheek - y) * ramp(-0.10, 0.04, z) * ramp(-1.08, -0.86, y + 0.10 * specks(x * 20, z * 14, 17))
    lip = ramp(0.0, 0.03, 0.050 - np.abs(y + 0.335 + 0.75 * x**2)) * ramp(0.27, 0.21, x) * (z > 0.4)
    bare = ramp(0.0, 0.03, length(np.stack([x * 0.42 / m, bow + 0.443], -1)) - 0.070)
    beard = np.maximum(lip, jaw * bare) * (1.02 + 0.45 * specks(p[..., 0] * 90, y * 42 + z * 40, 8) + 0.35 * specks(p[..., 0] * 40, y * 18 + z * 18, 15))
    scalp = ramp(-0.10, 0.05, hairline(p) + 0.05 * specks(np.arctan2(p[..., 0], z) * 22, y * 9, 4)) * (y > -0.55)
    masks = [is_eye * 1.0, brow.clip(0, 1), beard.clip(0, 1) * (1 - is_eye), scalp.clip(0, 1)]
    return skin.clip(0, 1), np.stack([np.broadcast_to(k, p.shape[:-1]) for k in masks], -1)


# ---------------------------------------------------------------- hair


def crop(p, F):
    """Short all over, shorter at the sides, brushed up a little at the front."""
    a = np.arctan2(p[..., 0], p[..., 2] + 0.1)
    w = F["wide"]
    up = ramp(0.35, 0.85, p[..., 1])
    d = egg(p, (0, 0.25, -0.12), (0.676 * w, 0.742, 0.812)) - 0.050 * up
    d = blend(d, egg(p, (0, 0.33, 0.27), (0.51 * w, 0.470, 0.435)), 0.16)
    # Tufts, no two alike.
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    tufts = specks(x * 7 + z * 2, z * 6 - x * 2, 21) + 0.6 * specks(x * 15 + z * 4, z * 11 + y * 3, 22)
    return d - 0.055 * up * tufts - 0.010


def parting(p, F):
    """Combed over from a parting on his left, longer on top."""
    w = F["wide"]
    x = p[..., 0]
    d = egg(p, (0, 0.25, -0.13), (0.688 * w, 0.75, 0.825))
    d = blend(d, egg(p, (0, 0.33, 0.27), (0.54 * w, 0.49, 0.46)), 0.16)
    sweep = rod(p, (-0.30, 0.84, 0.36), (0.36, 0.66, 0.50), 0.17, 0.12)
    sweep = blend(sweep, rod(p, (-0.32, 0.90, 0.0), (0.46, 0.74, 0.02), 0.17, 0.13), 0.14)
    sweep = blend(sweep, rod(p, (-0.28, 0.86, -0.38), (0.44, 0.66, -0.42), 0.17, 0.14), 0.14)
    d = blend(d, sweep, 0.12)
    line = np.abs(x + 0.40 - 0.05 * p[..., 2]) * ramp(0.4, 0.6, p[..., 1]) + 9 * (p[..., 1] < 0.45)
    d = d + 0.016 * gauss(line, 0.018) * ramp(-0.6, -0.3, p[..., 2])
    lock = np.sin((p[..., 2] - 0.35 * x) * 24 + np.sin(x * 5) * 1.2)
    return d - (0.007 * lock + 0.030 * specks((p[..., 2] - 0.35 * x) * 9, x * 3, 23)) * ramp(0.35, 0.7, p[..., 1])


def curls(p, F):
    """Tight curls, high on top."""
    w = F["wide"]
    up = ramp(0.20, 0.75, p[..., 1])
    d = egg(p, (0, 0.27, -0.12), (0.70 * w, 0.76, 0.84)) - 0.09 * up
    d = blend(d, egg(p, (0, 0.35, 0.26), (0.53 * w, 0.52, 0.45)), 0.18)
    a, b, c = p[..., 0] * 15 + np.sin(p[..., 1] * 9), p[..., 1] * 15 + np.sin(p[..., 2] * 8), p[..., 2] * 15 + np.sin(p[..., 0] * 9)
    return d - (0.026 + 0.012 * up) * np.sin(a) * np.sin(b) * np.sin(c) - 0.012 * np.sin(a * 2.1 + 1) * np.sin(b * 2.3) * np.sin(c * 1.9)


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
        tone = 0.50 * (1 + 0.95 * s) * (0.80 + 0.28 * ramp(-0.2, 0.9, n[..., 1]))
        edge = hairline(p) + 0.01
        ragged = specks(a * 34, y * 5, 6) * 0.035 + specks(a * 110, y * 8, 7) * 0.075
        return np.repeat(tone[..., None], 3, -1).clip(0, 1), ramp(-0.035, 0.045, edge + ragged)

    return f
