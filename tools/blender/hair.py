"""The players' hair: each cut a solid that fits an even head (the game stretches it to the head it's on), and its strands.

In the head's own space, as heads.py: a unit from its middle to its crown, x to the side, y up, z out of the face.
"""
import numpy as np
from body import UNIT, face_at, sided, weights
from heads import EVEN, hairline, specks
from shapes import V, ball, blend, carve, egg, gauss, ramp, rod, within


def cap(p, up, front):
    """The skull and forehead, `up` units bigger."""
    d = egg(p, (0, 0.25, -0.12), V(0.670, 0.735, 0.805) + up)
    return blend(d, egg(p, (0, 0.33, 0.27), V(0.505, 0.445, 0.425) + front), 0.16)


def crop(p):
    """Short all over, shorter at the sides, brushed up a little at the front."""
    up = ramp(0.35, 0.85, p[..., 1])
    d = cap(p, 0.006, 0.020) - 0.050 * up
    # Tufts, no two alike.
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    tufts = specks(x * 7 + z * 2, z * 6 - x * 2, 21) + 0.6 * specks(x * 15 + z * 4, z * 11 + y * 3, 22)
    return d - 0.055 * up * tufts - 0.010


def parting(p):
    """Combed over from a parting on his left, longer on top."""
    x = p[..., 0]
    d = cap(p, 0.016, 0.040)
    sweep = rod(p, (-0.30, 0.84, 0.36), (0.36, 0.66, 0.50), 0.17, 0.12)
    sweep = blend(sweep, rod(p, (-0.32, 0.90, 0.0), (0.46, 0.74, 0.02), 0.17, 0.13), 0.14)
    sweep = blend(sweep, rod(p, (-0.28, 0.86, -0.38), (0.44, 0.66, -0.42), 0.17, 0.14), 0.14)
    d = blend(d, sweep, 0.12)
    line = np.abs(x + 0.40 - 0.05 * p[..., 2]) * ramp(0.4, 0.6, p[..., 1]) + 9 * (p[..., 1] < 0.45)
    d = d + 0.016 * gauss(line, 0.018) * ramp(-0.6, -0.3, p[..., 2])
    lock = np.sin((p[..., 2] - 0.35 * x) * 24 + np.sin(x * 5) * 1.2)
    return d - (0.007 * lock + 0.030 * specks((p[..., 2] - 0.35 * x) * 9, x * 3, 23)) * ramp(0.35, 0.7, p[..., 1])


def curls(p):
    """Tight curls, high on top."""
    up = ramp(0.20, 0.75, p[..., 1])
    d = blend(egg(p, (0, 0.27, -0.12), (0.70, 0.76, 0.84)) - 0.09 * up, egg(p, (0, 0.35, 0.26), (0.53, 0.52, 0.45)), 0.18)
    return d - ringlets(p, 15, 0.026 + 0.012 * up)


def ringlets(p, fine, deep):
    a, b, c = p[..., 0] * fine + np.sin(p[..., 1] * 9), p[..., 1] * fine + np.sin(p[..., 2] * 8), p[..., 2] * fine + np.sin(p[..., 0] * 9)
    return deep * np.sin(a) * np.sin(b) * np.sin(c) + 0.012 * np.sin(a * 2.1 + 1) * np.sin(b * 2.3) * np.sin(c * 1.9)


def afro(p):
    """A big round one."""
    d = egg(p, (0, 0.40, -0.12), (0.90, 0.88, 0.94))
    return d - ringlets(p, 19, 0.022) - 0.05 * specks(p[..., 0] * 4 + p[..., 2] * 2, p[..., 1] * 4, 31)


def locks_back(p, wide=11):
    """The ridges of hair combed back off the face, wandering a little."""
    a = p[..., 0] * wide + np.sin(p[..., 2] * 5) * 0.5
    return specks(a, p[..., 2] * 1.6 + 3, 33) + 0.5 * specks(a * 2.3, p[..., 2] * 2.5, 34)


def swept(p):
    """Longer, brushed straight back, with some lift at the front."""
    d = cap(p, 0.024, 0.045)
    d = blend(d, rod(p, (-0.26, 0.80, 0.40), (0.26, 0.80, 0.40), 0.19, 0.19), 0.16)
    d = blend(d, egg(p, (0, 0.72, -0.12), (0.52, 0.34, 0.66)), 0.16)
    # Down over the collar behind.
    d = blend(d, egg(p, (0, -0.22, -0.62), (0.42, 0.34, 0.22)), 0.14)
    return d - 0.045 * locks_back(p) * ramp(-0.1, 0.4, p[..., 1])


def receding(p):
    """Fine and short, gone back at the temples."""
    d = cap(p, 0.004, 0.012) - 0.022 * ramp(0.45, 0.9, p[..., 1])
    return d - 0.020 * locks_back(p, 13) * ramp(0.3, 0.6, p[..., 1]) - 0.008


def long(p):
    """Down to his shoulders, parted in the middle and tucked behind the ears."""
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    q = sided(p)
    d = cap(p, 0.040, 0.050) - 0.02 * ramp(0.4, 0.8, y)
    fall = blend(egg(p, (0, -0.10, -0.42), (0.66, 0.70, 0.42)), egg(p, (0, -0.72, -0.44), (0.58, 0.52, 0.30)), 0.25)
    fall = blend(fall, rod(q, (0.60, 0.16, -0.26), (0.52, -0.88, -0.22), 0.10, 0.12), 0.14)
    d = blend(d, fall, 0.14)
    d = d + 0.018 * gauss(x, 0.020) * ramp(0.5, 0.7, y) * ramp(-0.5, -0.2, z)
    a = np.arctan2(x, z + 0.15)
    return d - 0.050 * specks(a * 9 + np.sin(y * 4) * 0.4, y * 1.2, 35) - 0.022 * specks(a * 21, y * 2.0, 36)


def tail(p):
    """Pulled back tight and tied behind."""
    y, z = p[..., 1], p[..., 2]
    d = cap(p, 0.014, 0.024) - 0.018 * locks_back(p, 14)
    tied = V(0, 0.30, -0.98)
    knot = blend(ball(p, tied + V(0, 0, 0.06), 0.13), ball(p, tied, 0.095), 0.05)
    hung = blend(rod(p, tied, tied + V(0, -0.42, -0.20), 0.10, 0.15), rod(p, tied + V(0, -0.42, -0.20), tied + V(0, -1.05, -0.04), 0.15, 0.05), 0.08)
    hung = hung - 0.03 * specks(np.arctan2(p[..., 0], z + 1.1) * 7, y * 1.5, 37)
    return blend(blend(d, knot, 0.06), hung, 0.04)


STYLES = {"crop": crop, "parting": parting, "curls": curls, "afro": afro, "swept": swept, "receding": receding, "long": long, "tail": tail}
# How far each has receded, and those that hang down behind.
BACK = {"receding": 1.0, "long": 0.65}
LOOSE = {"long", "tail"}


def edge_of(style, p):
    """Above 0 where this cut grows, in units from its edge."""
    line = hairline(p, BACK.get(style, 0.0))
    y, z = p[..., 1], p[..., 2]
    behind = np.minimum(-0.15 - z, y + 9)
    if style in LOOSE:
        return np.maximum(line, behind * 2 if style == "long" else np.minimum(-0.62 - z, 1.0))
    if style == "swept":
        return np.maximum(line, np.minimum(-0.32 - z, y + 0.58))
    return line


def solid(style):
    def f(p, fine=True):
        p = face_at(p)
        edge = edge_of(style, p)
        # Thinner to its edge, so it lies on the skin there. A little past where it grows: its painted edge does the rest.
        d = STYLES[style](p) + (0.10 * ramp(0.24, 0.0, edge) if style == "afro" else 0.028 * ramp(0.16, 0.0, edge))
        d = within(d, -(edge + 0.06) * 0.6, 0.03)
        ear = egg(sided(p), (0.80, 0.0, -0.09), (0.22, 0.215, 0.145))
        return (d if style == "afro" else carve(d, ear, 0.03)) * UNIT * 0.7

    return f


def paint(style):
    """Its strands as a multiplier, and how thick it is there (a ragged edge where it thins)."""
    def f(p, n):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        a = np.arctan2(x, z + 0.1)
        round_ = 0.9 * specks(a * 26, y * 6 + z * 3, 1) + 0.6 * specks(a * 62, y * 12 + z * 7, 2)
        top = ramp(0.35, 0.6, y)
        if style in ("curls", "afro"):
            s = 0.9 * specks(x * 26 + z * 9, y * 26 - z * 13, 1) + 0.6 * specks(x * 60, y * 60 + z * 40, 2)
        elif style == "parting":
            over = 1.0 * specks((z - 0.35 * x) * 34, x * 5, 1) + 0.5 * specks((z - 0.35 * x) * 85, x * 8, 2)
            s = over * top + round_ * (1 - top)
        elif style in ("swept", "receding", "tail"):
            back = 1.0 * specks(x * 34 + np.sin(z * 5), z * 4, 1) + 0.6 * specks(x * 85, z * 7, 2)
            s = back * top + (0.9 * specks(y * 30 - z * 6, z * 4, 3) + 0.6 * specks(y * 72 - z * 14, z * 7, 4)) * (1 - top)
        elif style == "long":
            s = 1.0 * specks(a * 30 + np.sin(y * 4), y * 3, 1) + 0.6 * specks(a * 74, y * 5, 2)
        else:
            s = round_
        tone = 0.50 * (1 + 0.95 * s) * (0.80 + 0.28 * ramp(-0.2, 0.9, n[..., 1]))
        edge = edge_of(style, p) + 0.012
        ragged = specks(a * 34, y * 5, 6) * 0.030 + specks(a * 130 + z * 40, y * 30, 7) * 0.050
        return np.repeat(tone[..., None], 3, -1).clip(0, 1), ramp(-0.030, 0.040, edge + ragged)

    return f


def bones(p):
    """On the head, but what hangs below it goes with the neck and the back."""
    y = face_at(p)[:, 1]
    low = ramp(-0.55, -1.15, y)
    return weights(p, head=1 - low, neck=low * 0.6, ribs=low * 0.4)
