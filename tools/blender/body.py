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


def head_weights(p):
    q = face_at(p)
    low = ramp(-0.72, -1.05, q[:, 1] - 0.35 * np.maximum(q[:, 2], 0))
    deep = ramp(1.555, 1.50, p[:, 1])
    return weights(p, head=1 - low, neck=low * (1 - deep), ribs=low * deep)


def on_head(p):
    return weights(p, head=1.0)
