"""Solid shapes as distance fields (metres), on arrays of points: what the models are sculpted from (body.py, kit.py).

The models' own space: x to the player's right, y up, z behind him (so -z is the way he faces).
"""
import numpy as np


def V(*v):
    return np.array(v, float)


def length(p):
    return np.sqrt((p * p).sum(-1))


def ball(p, at, r):
    return length(p - V(*at)) - r


def egg(p, at, r):
    q = p - V(*at)
    r = V(*r)
    k0, k1 = length(q / r), length(q / (r * r))
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def rod(p, a, b, ra, rb):
    """A limb from a to b, its radius going from ra to rb."""
    a, b = V(*a), V(*b)
    pa, ba = p - a, b - a
    h = np.clip((pa @ ba) / (ba @ ba), 0, 1)
    return length(pa - ba * h[..., None]) - (ra + (rb - ra) * h)


def chain(p, points, k=0.0):
    """Rods through (point, radius) pairs, melted into each other over k."""
    d = None
    for (a, ra), (b, rb) in zip(points, points[1:]):
        e = rod(p, a, b, ra, rb)
        d = e if d is None else (blend(d, e, k) if k else np.minimum(d, e))
    return d


def box(p, at, half, round_=0.0):
    q = np.abs(p - V(*at)) - (V(*half) - round_)
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - round_


def blend(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def carve(a, b, k):
    """a with b cut out of it (b < 0 is cut)."""
    return -blend(-a, b, k)


def within(a, b, k):
    """Only what's in both."""
    return -blend(-a, -b, k)


def ramp(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def loft(p, table, power=2.0, k=1.0):
    """A trunk: rows of (height, half width, half depth, middle's z), smoothly between; `power` over 2 squares it off."""
    from scipy.interpolate import PchipInterpolator

    t = np.array(sorted(table), float)
    y = np.clip(p[..., 1], t[0, 0], t[-1, 0])
    a, b, z = (PchipInterpolator(t[:, 0], t[:, i])(y) for i in (1, 2, 3))
    u, v = np.abs(p[..., 0]) / a, np.abs(p[..., 2] - z) / b
    r = (u**power + v**power) ** (1 / power)
    d = (r - 1) * np.minimum(a, b) * k
    return np.maximum(d, np.maximum(t[0, 0] - p[..., 1], p[..., 1] - t[-1, 0]))


def gauss(d, w):
    return np.exp(-((d / w) ** 2))


class Folds:
    """Creases in cloth: soft ridges along strokes from `a` to `b` (each wandering a little), summed."""

    def __init__(self, seed):
        self.dice = np.random.default_rng(seed)
        self.strokes = []

    def fan(self, start, end, n, spread, high, wide):
        """n strokes from about `start` to about `end`."""
        for _ in range(n):
            jig = lambda at: V(*at) + self.dice.normal(0, 1, 3) * V(*spread)
            a, b = jig(start), jig(end)
            mid = (a + b) / 2 + self.dice.normal(0, 0.012, 3)
            self.strokes.append((a, mid, b, high * self.dice.uniform(0.5, 1.3), wide * self.dice.uniform(0.7, 1.4)))
        return self

    def __call__(self, p):
        h = np.zeros(p.shape[:-1])
        for a, m, b, high, wide in self.strokes:
            # Only the points anywhere near this one.
            lo, hi = np.min([a, m, b], 0) - 3 * wide, np.max([a, m, b], 0) + 3 * wide
            by = np.nonzero(((p > lo) & (p < hi)).all(-1))
            if not len(by[0]):
                continue
            q, best = p[by], h[by]
            for s, e, r0, r1 in ((a, m, 0.25, 1.0), (m, b, 1.0, 0.25)):
                ba = e - s
                t = np.clip(((q - s) @ ba) / (ba @ ba), 0, 1)
                best = np.maximum(best, high * gauss(length(q - s - ba * t[..., None]), wide) * (r0 + (r1 - r0) * t))
            h[by] = best
        return h


def normals(f, p, e=0.0012):
    n = np.stack([f(p + V(*(e * (np.arange(3) == i)))) - f(p - V(*(e * (np.arange(3) == i)))) for i in range(3)], -1)
    return n / np.maximum(length(n), 1e-9)[..., None]
