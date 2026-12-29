"""What the player's own pieces share: where the colours go on his clothes, which bones move them, and his hands' and
head's own spaces. His shirt, trousers, arms and hands are real people's (rocketbox.py). `masks` are (dark, white, trim,
beard), 0 to 1."""
import numpy as np
from shapes import *
from skeleton import *


def sided(p):
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    return q


def arm_at(p):
    """How far along the right arm from the shoulder, and off its line."""
    q = p - SHOULDER
    s = q @ D
    return s, length(q - D * s[..., None])


# ---------------------------------------------------------------- shirt

CUFF = 0.215
HEM = 0.835


def shirt_masks(p, n):
    q = sided(p)
    s, off = arm_at(q)
    sleeve = (s > 0.012) & (off < 0.1)
    trim = ((s > CUFF - 0.028) & (off < 0.1))
    # Panels down his sides, curving up under the arms, a light stripe along their edge.
    edge = np.interp(p[..., 1], [0.8, 1.0, 1.15, 1.3, 1.38, 1.43], [0.140, 0.132, 0.130, 0.146, 0.172, 0.24])
    side = q[..., 0] - edge
    dark = (side > 0) & ~sleeve
    stripe = (np.abs(side) < 0.0065) & ~sleeve
    # And one down the sleeve from the shoulder.
    top = sleeve & (np.abs(p[..., 2] + 0.008) < 0.010) & ((q - SHOULDER) @ V(0.7071, 0.7071, 0) > 0)
    inside = (np.abs(p[..., 1] - HEM) < 0.03) & (n[..., 1] < -0.9)
    cap = sleeve & (n @ D > 0.9 if n.ndim == 2 else False) & (q[..., 0] > 0.3)
    dark = np.maximum(dark * 1.0, 1.0 * (inside | cap))
    return dark, (stripe | top) * 1.0, trim * 1.0, dark * 0


# ---------------------------------------------------------------- trousers

def trousers_masks(p, n):
    q = sided(p)
    middle = np.interp(p[..., 1], [0, 0.36, 0.54, 0.76, 0.9], [0.006, 0.014, -0.006, 0.0, 0.006])
    out = q[..., 0] > np.interp(p[..., 1], [0, 0.54, 0.9], [0.148, 0.14, 0.1])
    off = np.abs(p[..., 2] - middle)
    dark = np.maximum((out & (off < 0.021)) * 1.0, (n[..., 1] < -0.9) & (p[..., 1] < 0.1))
    stripe = out & (np.abs(off - 0.024) < 0.0042)
    return dark, stripe * 1.0, dark * 0, dark * 0


def trousers_weights(p):
    y = p[:, 1]
    out = {}
    hips = ramp(0.80, 0.985, y)
    # The front of the hip bends higher up than the seat.
    hips = np.where(p[:, 2] < 0, ramp(0.84, 0.99, y), ramp(0.79, 0.99, y))
    out["pelvis"] = hips
    for side, x in (("R", 1), ("L", -1)):
        mine = ramp(-0.022, 0.022, p[:, 0] * x)
        shin = ramp(0.60, 0.47, y)
        loose = ramp(0.32, 0.08, y) * 0.8
        out[f"thigh{side}"] = (1 - hips) * mine * (1 - shin)
        out[f"shin{side}"] = (1 - hips) * mine * shin * (1 - loose)
        out[f"leg{side}"] = (1 - hips) * mine * shin * loose
    return weights(p, **out)


# ---------------------------------------------------------------- arms and hands (the right one; the left's its mirror image)

PALM = V(-0.7071, -0.7071, 0)
THUMB = V(0, 0, -1)


def hand_at(a, t=0.0, n=0.0):
    """A point by the hand: along it from the wrist, towards the thumb, out of the palm."""
    return HAND + D * a + THUMB * t + PALM * n


def arm_masks(p, n):
    z = p[..., 0] * 0
    return z, z, z, z


def arm_weights(p):
    s, _ = arm_at(p)
    bend = ramp(0.255, 0.355, s)
    wrist = ramp(0.60, 0.665, s)
    return weights(p, armR=1 - bend, foreR=bend * (1 - wrist), handR=bend * wrist)


def hand_weights(p):
    s, _ = arm_at(p)
    return weights(p, foreR=1 - ramp(0.60, 0.665, s), handR=ramp(0.60, 0.665, s))


# ---------------------------------------------------------------- head

UNIT = 0.118


def face_at(p):
    """The head's own space (the portraits' too: src/render/y2k/y2k-bust-shader.js): a unit from its middle to its crown, z out of the face."""
    q = (p - HEAD) / UNIT
    return q * V(1, 1, -1)


EYE = V(0.275, 0.05, 0.60)


def head(p, fine=True):
    p = face_at(p)
    q = sided(p)
    d = egg(p, (0, 0.22, -0.08), (0.68, 0.79, 0.84))
    d = blend(d, egg(p, (0, -0.32, 0.14), (0.53, 0.56, 0.56)), 0.28)
    # Chin, jaw corners, cheekbones, brow.
    d = blend(d, egg(p, (0, -0.76, 0.46), (0.19, 0.13, 0.15)), 0.2)
    d = blend(d, ball(q, (0.40, -0.46, 0.06), 0.13), 0.22)
    d = blend(d, egg(q, (0.40, -0.10, 0.46), (0.17, 0.12, 0.17)), 0.2)
    d = blend(d, rod(q, (0.09, 0.25, 0.70), (0.40, 0.25, 0.55), 0.075, 0.06), 0.13)
    d = carve(d, ball(q, (0.27, 0.05, 0.86), 0.145), 0.13)
    # The nose: bridge, tip, wings and nostrils.
    d = blend(d, rod(p, (0, 0.16, 0.72), (0, -0.17, 0.885), 0.052, 0.078), 0.09)
    d = blend(d, ball(q, (0.085, -0.19, 0.80), 0.055), 0.05)
    d = carve(d, ball(q, (0.045, -0.262, 0.845), 0.026), 0.02)
    # Lips.
    l = p.copy()
    l[..., 1] -= 0.5 * np.minimum(p[..., 0] ** 2, 0.06) * (p[..., 1] < -0.2)
    d = blend(d, egg(p, (0, -0.44, 0.52), (0.30, 0.20, 0.22)), 0.1)
    d = blend(d, egg(l, (0, -0.405, 0.695), (0.18, 0.042, 0.055)), 0.05)
    d = blend(d, egg(l, (0, -0.485, 0.685), (0.155, 0.048, 0.06)), 0.05)
    d = carve(d, egg(l, (0, -0.443, 0.76), (0.19, 0.010, 0.12)), 0.03)
    d = carve(d, rod(q, (0.17, -0.22, 0.80), (0.26, -0.44, 0.68), 0.008, 0.008), 0.07)
    # Ears.
    ear = egg(q, (0.70, 0.02, -0.03), (0.06, 0.18, 0.115))
    ear = carve(ear, egg(q, (0.76, 0.03, 0.0), (0.03, 0.11, 0.055)), 0.03)
    d = blend(d, ear, 0.05)
    # Eyes under their lids.
    d = blend(d, np.maximum(ball(q, EYE, 0.150), 0.035 + 0.12 * (0.27 - q[..., 0]) * 0.3 - (q[..., 1] - 0.05)), 0.02)
    d = blend(d, np.maximum(ball(q, EYE, 0.146), (q[..., 1] - 0.05) + 0.055), 0.02)
    d = np.minimum(d, ball(q, EYE, 0.132))
    # The neck, its muscles down to the collarbone.
    neck = rod(p, (0, -0.42, -0.14), (0, -1.75, -0.24), 0.43, 0.50)
    neck = blend(neck, rod(q, (0.40, -0.35, -0.10), (0.10, -1.45, 0.16), 0.09, 0.09), 0.14)
    d = blend(d, neck, 0.16)
    d = blend(d, ball(p, (0, -1.02, 0.26), 0.06), 0.10)
    return d * UNIT * 0.9


def head_masks(p, n):
    p = face_at(p)
    q = sided(p)
    eye = ball(q, EYE, 0.132) < 0.004
    open_ = eye & (q[..., 1] < 0.092) & (q[..., 1] > -0.008)
    iris = np.sqrt((q[..., 0] - 0.268) ** 2 + (q[..., 1] - 0.046) ** 2)
    look = open_ & (iris < 0.052)
    dark = look * 1.0
    # Lashes, the line of the mouth, nostrils, the hollows of the eyes, the lips.
    lash = ramp(0.03, 0.0, np.abs(ball(q, EYE, 0.152)) ) * ramp(0.03, 0.0, np.abs(q[..., 1] - 0.092)) * (p[..., 2] > 0.4) * (np.abs(q[..., 0] - 0.27) < 0.15)
    mouth = gauss(p[..., 1] + 0.443 - 0.5 * np.minimum(p[..., 0] ** 2, 0.06), 0.014) * (q[..., 0] < 0.185) * (p[..., 2] > 0.4)
    nostril = gauss(length(q - V(0.045, -0.262, 0.83)), 0.035)
    lips = 0.32 * ramp(0.075, 0.05, np.abs(p[..., 1] + 0.447)) * ramp(0.19, 0.15, q[..., 0]) * (p[..., 2] > 0.5)
    hollow = 0.22 * gauss(length((q - V(0.26, 0.10, 0.62)) * V(0.8, 1.3, 1)), 0.17)
    dark = np.max([dark, 0.95 * lash, 0.8 * mouth, 0.8 * nostril, lips, hollow * ~open_], 0)
    white = (open_ & ~look) * 1.0
    # Brows, in the hair's colour (trim).
    line = 0.255 + 0.10 * (q[..., 0] - 0.1) - 0.55 * np.maximum(0, q[..., 0] - 0.33) ** 1.2
    brow = ramp(0.042, 0.018, np.abs(p[..., 1] - line)) * ramp(0.06, 0.10, q[..., 0]) * ramp(0.45, 0.38, q[..., 0]) * (p[..., 2] > 0.2)
    # Where a beard grows: the jaw and chin up to the ears, and the lip.
    jaw = ramp(0.0, 0.10, -0.24 + 0.55 * np.maximum(0, q[..., 0] - 0.25) - p[..., 1]) * ramp(-0.12, 0.0, p[..., 2]) * ramp(-1.0, -0.86, p[..., 1])
    lip = ramp(0.0, 0.03, 0.055 - np.abs(p[..., 1] + 0.325 + 0.3 * q[..., 0] ** 2 * 2)) * ramp(0.27, 0.22, q[..., 0]) * (p[..., 2] > 0.4)
    bare = ramp(0.0, 0.03, length((p[..., :2] - V(0, -0.445)) * V(0.5, 1.0)) - 0.075)
    return dark, white, brow, np.maximum(lip, jaw * bare)


def head_weights(p):
    q = face_at(p)
    low = ramp(-0.72, -1.05, q[:, 1] - 0.35 * np.maximum(q[:, 2], 0))
    deep = ramp(1.555, 1.50, p[:, 1])
    return weights(p, head=1 - low, neck=low * (1 - deep), ribs=low * deep)


def scalp(p, style):
    """Hair as the portraits have it, a little fuller so it shows past a cap."""
    q = np.abs(p[..., 0])
    big = {"curly": 0.10, "short": 0.028, "long": 0.075}[style]
    d = egg(p, (0, 0.24, -0.10), V(0.69, 0.80, 0.85) + big)
    if style == "curly":
        d = d - np.sin(p[..., 0] * 17) * np.sin(p[..., 1] * 19 + 1) * np.sin(p[..., 2] * 18) * 0.045
    else:
        d = d - np.sin(np.arctan2(p[..., 0], p[..., 2] + 0.1) * 24 + p[..., 1] * 4) * 0.010 - np.sin(np.arctan2(p[..., 0], p[..., 2]) * 41 + p[..., 1] * 9) * 0.005
    # An uneven hairline, back at the temples.
    x = p[..., 0]
    line = 0.47 + 0.10 * gauss(q - 0.40, 0.12) + 0.035 * np.sin(x * 23 + 1) + 0.02 * np.sin(x * 51)
    front = p[..., 2] - 0.10 - np.maximum(0, p[..., 1] - line) * 5.0
    d = within(d, front * 0.5, 0.05)
    hem = -1.02 if style == "long" else -0.34
    d = within(d, hem + 0.25 * np.maximum(p[..., 2], 0) - p[..., 1], 0.06)
    # Clear of the ears.
    d = carve(d, egg(sided(p), (0.80, -0.02, 0.02), (0.22, 0.24, 0.17)), 0.05)
    if style == "long":
        d = blend(d, within(egg(p, (0, -0.42, -0.42), (0.60, 0.85, 0.40)), hem - p[..., 1], 0.1), 0.2)
    if style != "curly":
        d = blend(d, rod(p, (-0.30, 0.78, 0.46), (0.30, 0.82, 0.44), 0.10, 0.13), 0.2)
    return d


def hair(style):
    return lambda p, fine=True: scalp(face_at(p), style) * UNIT * 0.8


def on_head(p):
    return weights(p, head=1.0)
