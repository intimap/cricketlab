"""What he wears and carries: boots, pads, gloves, headgear and the bat (right-hand ones; the left are mirror images)."""
import numpy as np
from body import ANKLE, HAND, UNIT, face_at, hand_at, sided
from shapes import *
from skeleton import *

NONE = lambda p, n: (p[..., 0] * 0,) * 4

# ---------------------------------------------------------------- boots


def foot_at(p):
    """Off the foot's middle line, up, and forward of the ankle."""
    return np.stack([p[..., 0] - ANKLE[0], p[..., 1], -p[..., 2]], -1)


def boot(p, fine=True):
    q = foot_at(p)
    f = q[..., 2]
    half = np.interp(f, [-0.075, -0.03, 0.05, 0.13, 0.20, 0.25], [0.030, 0.037, 0.036, 0.047, 0.043, 0.020])
    top = np.interp(f, [-0.075, -0.02, 0.04, 0.10, 0.16, 0.25], [0.085, 0.108, 0.108, 0.078, 0.058, 0.036])
    shift = 0.010 * ramp(0.0, 0.12, f)
    u = np.abs(q[..., 0] + shift * -1) / half
    v = np.maximum(q[..., 1] - 0.012, 0) / (top - 0.012)
    d = ((u**2.6 + v**2.2) ** (1 / 2.3) - 1) * 0.036
    d = np.maximum(d, np.maximum(-0.074 - f, f - 0.232))
    d = within(d, f - 0.222 + 1.6 * (q[..., 0]) ** 2 * 8, 0.03)
    d = within(d, -0.066 - f + (q[..., 0]) ** 2 * 8, 0.02)
    d = blend(d, rod(p, ANKLE + V(0, 0.015, 0.006), ANKLE + V(0, 0.055, 0.006), 0.041, 0.044), 0.03)
    sole = np.maximum(np.maximum(np.abs(q[..., 0] - shift) - half - 0.004, np.abs(q[..., 1] - 0.011) - 0.011), np.maximum(-0.072 - f, f - 0.232))
    sole = within(sole, f - 0.226 + 1.6 * q[..., 0] ** 2 * 8, 0.01)
    d = np.minimum(d, sole)
    if fine:
        d += 0.002 * gauss(q[..., 1] - 0.024, 0.002)
        # The tongue and laces.
        lace = np.maximum(0, np.sin(f * 330)) ** 2 * (np.abs(q[..., 0] - shift) < 0.018) * ramp(0.035, 0.045, f) * ramp(0.125, 0.115, f) * (q[..., 1] > 0.05)
        d -= 0.003 * lace
        d += 0.0016 * gauss(f - 0.158 + q[..., 0] ** 2 * 6, 0.0025) * (q[..., 1] > 0.024)
    return d


def boot_masks(p, n):
    q = foot_at(p)
    f, y = q[..., 2], q[..., 1]
    dark = (y < 0.007) * 1.0
    slash = sum((np.abs(f - 0.045 - 0.026 * i - (y - 0.05) * 0.5) < 0.0062) * 1.0 for i in range(3)) * (np.abs(q[..., 0]) > 0.022) * (y > 0.026)
    trim = np.maximum(np.maximum(slash, (f < -0.035) * (y > 0.03) * (y < 0.085)), (y > 0.013) * (y < 0.019)) * 1.0
    return dark, dark * 0, np.minimum(trim, 1), dark * 0


def boot_weights(p):
    q = foot_at(p)
    toe = ramp(0.12, 0.17, q[:, 2])
    shin = ramp(0.075, 0.125, q[:, 1]) * ramp(0.08, 0.02, q[:, 2])
    return weights(p, footR=(1 - toe) * (1 - shin), toeR=toe, shinR=shin)


# ---------------------------------------------------------------- pads


def pad_at(p):
    """On the shin: across it, up it, and out in front of its bone."""
    x = p[..., 0] - np.interp(p[..., 1], [0.07, 0.534], [0.148, 0.140])
    return np.stack([x, p[..., 1], -(p[..., 2])], -1)


def pad(p, fine=True):
    q = pad_at(p)
    y = q[..., 1]
    half = np.interp(y, [0.05, 0.10, 0.25, 0.45, 0.56, 0.68, 0.72], [0.078, 0.088, 0.092, 0.099, 0.104, 0.092, 0.076])
    front = np.interp(y, [0.05, 0.12, 0.30, 0.46, 0.55, 0.63, 0.72], [0.112, 0.094, 0.098, 0.106, 0.122, 0.116, 0.108])
    # A plate wrapped round the front of the leg.
    u = q[..., 0] / half
    out = q[..., 2] - front * np.sqrt(np.clip(1 - 0.80 * u * u, 0.02, 1))
    d = np.maximum(np.abs(out + 0.014) - 0.015, np.abs(q[..., 0]) - half + 0.012) - 0.004
    top = 0.715 - 1.6 * (q[..., 0] - 0.02) ** 2 * 5
    d = within(d, y - top, 0.02)
    d = within(d, 0.055 + 1.2 * q[..., 0] ** 2 * 3 - y, 0.02)
    # Canes down the shin, three rolls across the knee.
    ribs = np.abs(np.sin(q[..., 0] * np.pi / 0.0335)) ** 0.6
    d -= 0.008 * ribs * ramp(0.08, 0.11, y) * ramp(0.475, 0.455, y) * (q[..., 2] > 0)
    for h in (0.492, 0.535, 0.578):
        d = blend(d, chain(q, [((-0.078, h, 0.072), 0.020), ((-0.040, h + 0.002, 0.108), 0.0225), ((0.040, h + 0.002, 0.108), 0.0225), ((0.078, h, 0.072), 0.020)], 0.01), 0.006)
    ribs = np.abs(np.sin(q[..., 0] * np.pi / 0.05)) ** 0.6
    d -= 0.005 * ribs * ramp(0.60, 0.615, y) * ramp(0.71, 0.69, y)
    # Straps behind.
    for h in (0.16, 0.32, 0.455):
        r = 0.083 if h < 0.4 else 0.078
        ring = np.sqrt(q[..., 0] ** 2 + (q[..., 2] - 0.004) ** 2)
        strap = np.maximum(np.maximum(np.abs(ring - r) - 0.004, np.abs(y - h) - 0.016), q[..., 2] - 0.05)
        d = np.minimum(d, strap)
    return d


def pad_masks(p, n):
    q = pad_at(p)
    y = q[..., 1]
    strap = (q[..., 2] < 0.035) & (np.min([np.abs(y - h) for h in (0.16, 0.32, 0.455)], 0) < 0.017) & (y < 0.48)
    badge = (np.abs(q[..., 0]) < 0.028) & (np.abs(y - 0.655) < 0.014) & (q[..., 2] > 0.05)
    edge = (y < 0.092) & (q[..., 2] > 0.03)
    return y * 0, y * 0, np.maximum(strap, np.maximum(badge, edge)) * 1.0, y * 0


def pad_weights(p):
    y = p[:, 1]
    return weights(p, shinR=1 - 0.45 * ramp(0.52, 0.72, y), thighR=0.45 * ramp(0.52, 0.72, y))


# ---------------------------------------------------------------- gloves


def palm_at(p):
    from body import PALM, THUMB

    return np.stack([(p - HAND) @ D, (p - HAND) @ THUMB, (p - HAND) @ PALM], -1)


# The middle of what a closed glove's holding, along the hand from the wrist.
GRIP = 0.050


def cuff(q, long_=0.075):
    return np.maximum(np.maximum(np.abs(np.sqrt(q[..., 1] ** 2 + (q[..., 2] * 1.08 - 0.004) ** 2) - (0.042 - q[..., 0] * 0.10)) - 0.007, -long_ - q[..., 0]), q[..., 0] - 0.012)


def glove(p, fine=True):
    """A batting glove closed round a handle that lies across the palm (the thumb's way)."""
    q = palm_at(p)
    d = box(q, (0.018, 0.0, -0.030), (0.040, 0.042, 0.013), 0.012)
    d = blend(d, rod(q, (-0.04, 0, -0.004), (0.0, 0, -0.018), 0.034, 0.032), 0.03)
    for i, t in enumerate((0.033, 0.011, -0.011, -0.033)):
        r = 0.0142 - 0.001 * (i == 3)
        points = [((0.030, t, -0.040), r), ((0.072, t, -0.034), r), ((0.093, t, -0.004), r), ((0.080, t, 0.027), r * 0.95), ((0.045, t, 0.034), r * 0.9)]
        for (a, ra), (b, rb) in zip(points, points[1:]):
            a, b = V(*a), V(*b)
            # Each joint its own sausage of padding.
            d = blend(d, rod(q, a + (b - a) * 0.16, b - (b - a) * 0.16, ra, rb), 0.003)
    d = blend(d, chain(q, [((0.000, 0.040, -0.012), 0.017), ((0.030, 0.050, 0.014), 0.016), ((0.060, 0.044, 0.034), 0.014)], 0.004), 0.010)
    d = np.minimum(d, cuff(q))
    if fine:
        for t in (0.022, 0.0, -0.022):
            d += 0.004 * gauss(q[..., 1] - t, 0.0025) * (q[..., 2] < -0.036)
        d += 0.002 * gauss(q[..., 0] + 0.040, 0.0025)
    return d


def glove_masks(p, n):
    q = palm_at(p)
    band = (q[..., 0] < -0.018) & (q[..., 0] > -0.040)
    knuckles = (q[..., 2] < -0.036) & (np.abs(q[..., 0] - 0.030) < 0.008)
    inside = (q[..., 0] < -0.068) & (n @ D < -0.8)
    return inside * 1.0, inside * 0.0, (band | knuckles) * 1.0, inside * 0.0


def mitt(p, fine=True):
    """A keeper's glove, open and webbed."""
    q = palm_at(p)
    d = blend(rod(q, (-0.04, 0, 0), (0.0, 0, 0), 0.036, 0.034), box(q, (0.055, 0, -0.004), (0.052, 0.054, 0.020), 0.018), 0.03)
    for t, long_ in ((0.040, 0.066), (0.014, 0.076), (-0.013, 0.072), (-0.040, 0.056)):
        d = blend(d, chain(q, [((0.095, t, -0.004), 0.0165), ((0.095 + long_ * 0.6, t * 1.12, 0.003), 0.0160), ((0.095 + long_, t * 1.15, 0.018), 0.0150)], 0.005), 0.012)
    thumb = chain(q, [((0.015, 0.040, 0.004), 0.021), ((0.060, 0.078, 0.014), 0.019), ((0.105, 0.088, 0.026), 0.0165)], 0.006)
    d = blend(d, thumb, 0.02)
    web = np.maximum(np.abs(q[..., 2] - 0.012) - 0.004, np.maximum(np.abs(q[..., 0] - 0.085) - 0.030, np.abs(q[..., 1] - 0.062) - 0.022))
    d = blend(d, web, 0.012)
    d = np.minimum(d, cuff(q, 0.085))
    if fine:
        d += 0.0025 * gauss(np.sin(q[..., 0] * 190), 0.22) * (q[..., 2] > 0.008) * (q[..., 0] > 0.01) * (q[..., 0] < 0.1)
        d += 0.003 * gauss(q[..., 0] - 0.010, 0.0025)
    return d


def mitt_masks(p, n):
    q = palm_at(p)
    palm = (q[..., 2] > 0.012) & (q[..., 0] > 0.012)
    return ((q[..., 0] < -0.078) & (n @ D < -0.8)) * 1.0, q[..., 0] * 0, (palm | (np.abs(q[..., 0] + 0.03) < 0.012)) * 1.0, q[..., 0] * 0


def glove_weights(p):
    q = palm_at(p)
    on = ramp(-0.07, -0.02, q[:, 0])
    return weights(p, handR=on, foreR=1 - on)


# ---------------------------------------------------------------- headgear


def cap(p, fine=True):
    p = face_at(p)
    q = sided(p)
    # Tilted: down at the back, up at the front.
    tilt = p[..., 1] - 0.29 - 0.15 * p[..., 2]
    crown = np.maximum(egg(p, (0, 0.30, -0.09), (0.755, 0.86, 0.91)), -tilt)
    d = blend(crown, egg(p, (0, 0.66, 0.36), (0.50, 0.34, 0.42)), 0.14)
    d = np.maximum(d, -tilt)
    drop = 0.50 - 0.42 * p[..., 0] ** 2 - 0.34 * np.maximum(p[..., 2] - 0.62, 0)
    peak = np.maximum(np.abs(p[..., 1] - drop) - 0.018, np.sqrt((p[..., 0] / 0.66) ** 2 + ((p[..., 2] - 0.62) / 0.80) ** 2) * 0.66 - 0.66)
    peak = np.maximum(peak, 0.35 - p[..., 2])
    d = blend(d, peak, 0.03)
    d = np.minimum(d, ball(p, (0, 1.14, -0.10), 0.045))
    if fine:
        around = np.arctan2(p[..., 0], p[..., 2] + 0.10)
        d += 0.010 * gauss(np.sin(around * 3), 0.06) * (tilt > 0.10)
        d += 0.010 * gauss(tilt - 0.10, 0.012) * (p[..., 2] < 0.75)
    return d * UNIT * 0.85


def cap_masks(p, n):
    p = face_at(p)
    under = (p[..., 1] < 0.40) & (n[..., 1] < -0.6)
    badge = (np.abs(p[..., 0]) < 0.13) & (np.abs(p[..., 1] - 0.73) < 0.13) & (p[..., 2] > 0.4)
    ring = np.sqrt((p[..., 0] / 0.13) ** 2 + ((p[..., 1] - 0.73) / 0.13) ** 2)
    edge = (p[..., 2] > 0.6) & (np.sqrt((p[..., 0] / 0.66) ** 2 + ((p[..., 2] - 0.62) / 0.80) ** 2) > 0.955) & (p[..., 1] < 0.6)
    button = ball(p, (0, 1.14, -0.10), 0.045) < 0.01
    return under * 0.8, badge * (ring > 0.55) * (ring < 0.8) * 1.0, np.maximum(badge * (ring < 1.0), edge | button) * 1.0, p[..., 0] * 0


def hat(p, fine=True):
    p = face_at(p)
    crown = np.maximum(egg(p, (0, 0.40, -0.10), (0.80, 0.78, 0.93)), 0.36 - p[..., 1])
    crown = within(crown, p[..., 1] - 1.05 - 0.10 * np.sqrt(p[..., 0] ** 2 + p[..., 2] ** 2), 0.14)
    r = np.sqrt((p[..., 0] / 1.38) ** 2 + ((p[..., 2] + 0.06) / 1.52) ** 2)
    droop = 0.42 - 0.16 * r**2 + 0.10 * (p[..., 0]) ** 2 * 0.6
    brim = np.maximum(np.abs(p[..., 1] - droop) - 0.024, (r - 1) * 1.4)
    d = blend(crown, brim, 0.08)
    if fine:
        d += 0.012 * gauss(np.sin(r * 34), 0.25) * (r > 0.66)
        d += 0.012 * (gauss(p[..., 1] - 0.62, 0.012)) * (r < 0.66)
    return d * UNIT * 0.8


def hat_masks(p, n):
    q = face_at(p)
    r = np.sqrt((q[..., 0] / 1.38) ** 2 + ((q[..., 2] + 0.06) / 1.52) ** 2)
    return ((n[..., 1] < -0.7) * 0.45), r * 0, ((q[..., 1] > 0.44) & (q[..., 1] < 0.62) & (r < 0.68)) * 1.0, r * 0


def helmet(p, fine=True):
    p = face_at(p)
    q = sided(p)
    shell = egg(p, (0, 0.30, -0.12), (0.93, 0.93, 1.05))
    # Open for the face; down over the ears and the back of the neck.
    face = np.maximum(0.10 - p[..., 2] - 0.0 * p[..., 1], p[..., 1] - 0.40)
    d = carve(shell, face, 0.04)
    d = within(d, -0.50 + 0.14 * ramp(-0.2, -0.8, p[..., 2]) - p[..., 1], 0.05)
    d = carve(d, egg(p, (0, 0.10, 0.0), (0.80, 0.85, 0.94)), 0.02)
    drop = 0.45 - 0.34 * p[..., 0] ** 2 - 0.16 * np.maximum(p[..., 2] - 0.7, 0)
    peak = np.maximum(np.abs(p[..., 1] - drop) - 0.026, np.sqrt((p[..., 0] / 0.74) ** 2 + ((p[..., 2] - 0.60) / 0.80) ** 2) * 0.7 - 0.7)
    d = blend(d, np.maximum(peak, 0.40 - p[..., 2]), 0.05)
    # Raised ribs over the crown, and the vents between.
    crest = gauss(q[..., 0] - 0.0, 0.10) + gauss(q[..., 0] - 0.34, 0.06)
    d -= 0.035 * crest * ramp(0.62, 0.78, p[..., 1]) * ramp(-0.9, -0.6, p[..., 2])
    if fine:
        d += 0.05 * gauss(q[..., 0] - 0.19, 0.035) * ramp(0.03, 0.0, np.abs(p[..., 2] + 0.15) - 0.28) * (p[..., 1] > 0.8)
        d += 0.02 * gauss(length((q - V(0.93, 0.05, -0.1))[..., 1:]), 0.05)
    return d * UNIT * 0.85


def helmet_masks(p, n):
    p = face_at(p)
    q = sided(p)
    vent = gauss(q[..., 0] - 0.19, 0.035) * (np.abs(p[..., 2] + 0.15) < 0.30) * (p[..., 1] > 0.8)
    inside = egg(p, (0, 0.10, 0.0), (0.80, 0.85, 0.94)) < 0.03
    badge = (np.abs(p[..., 0]) < 0.12) & (np.abs(p[..., 1] - 0.66) < 0.11) & (p[..., 2] > 0.4)
    line = (np.abs(p[..., 1] - 0.40 - 0.1 * p[..., 2]) < 0.022) & (p[..., 2] < 0.3)
    return np.maximum(vent, inside * 1.0), line * 1.0, badge * 1.0, vent * 0


def grille_bars():
    """The bars, as lists of points in the head's own space, and how thick."""
    bars = []
    for k in range(5):
        y = 0.13 - 0.165 * k
        front = 1.20 - 0.035 * k
        a = np.linspace(-1.42, 1.42, 13)
        bars.append([(0.93 * np.sin(t) * (1 - 0.02 * k), y + 0.05 * abs(np.sin(t)) ** 2, -0.02 + front * np.cos(t) * 0.99) for t in a])
    for x in (-0.36, 0.0, 0.36):
        bars.append([(x * (1 - 0.02 * k), 0.13 - 0.165 * k, -0.02 + (1.20 - 0.035 * k) * np.sqrt(1 - (x / 0.93) ** 2)) for k in np.linspace(-1.0, 4, 6)])
    return bars, 0.021


# ---------------------------------------------------------------- the bat: its own space, x across the blade, y up the handle from the toe, -z out of the face

BAT = 0.86


def bat(p, fine=True):
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    half = np.interp(y, [0, 0.02, 0.08, 0.46, 0.52, 0.555, 0.58], [0.040, 0.049, 0.054, 0.054, 0.052, 0.038, 0.017])
    spine = np.interp(y, [0, 0.03, 0.16, 0.26, 0.42, 0.56], [0.018, 0.030, 0.042, 0.044, 0.027, 0.016])
    edge = np.interp(y, [0, 0.05, 0.2, 0.4, 0.56], [0.014, 0.024, 0.030, 0.018, 0.012])
    back = edge + (spine - edge) * np.clip(1 - x / half, 0, 1) ** 1.25
    face = 0.010 + 0.004 * (1 - (x / half) ** 2)
    d = np.maximum(np.maximum(x - half, z - back), np.maximum(-face - z, np.maximum(-y, y - 0.58)))
    d = within(d, -y + 6 * x * x, 0.012)
    handle = rod(p, (0, 0.55, 0.006), (0, 0.845, 0.006), 0.0165, 0.0170)
    d = blend(d, handle, 0.012)
    d = np.minimum(d, rod(p, (0, 0.842, 0.006), (0, 0.848, 0.006), 0.020, 0.019))
    if fine:
        d += 0.0016 * (np.sin((y + np.arctan2(p[..., 0], z) * 0.004) * 420) > 0.5) * (y > 0.585)
        d += 0.0010 * gauss(np.abs(np.sin(p[..., 0] * 260 + np.sin(y * 9) * 0.4)), 0.22) * (y < 0.56)
    return d


def bat_masks(p, n):
    x, y = p[..., 0], p[..., 1]
    grip = y > 0.592
    face = n[..., 2] < -0.5
    back = n[..., 2] > 0.2
    sticker = (y > 0.34) & (y < 0.53) & (np.abs(x) < 0.044) & (face | back)
    slant = (y - 0.435) + x * 0.9
    bar = sticker & (np.abs(slant) < 0.032)
    white = sticker & ~bar & (np.abs(np.abs(slant) - 0.045) < 0.007)
    toe = (y < 0.012) * 0.5
    grain = 0.10 * gauss(np.abs(np.sin(x * 260 + np.sin(y * 9) * 0.4)), 0.3) * (~grip) * (~sticker)
    knock = 0.22 * gauss(length(p[..., :2] - V(0.006, 0.17)), 0.05) * face
    return np.maximum(np.maximum(toe, grain), knock), white * 1.0, (grip | bar) * 1.0, y * 0


def bat_weights(p):
    return weights(p, pelvis=1.0)
