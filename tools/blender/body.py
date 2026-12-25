"""The player himself: shirt, trousers, arms, hands, head and hair, each as a solid, its creases, what colour goes
where on it, and which bones move it. `masks` are (dark, white, trim, beard), 0 to 1."""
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
TRUNK = [
    (0.80, 0.206, 0.156, 0.012), (0.90, 0.203, 0.152, 0.013), (1.00, 0.186, 0.132, 0.007), (1.10, 0.175, 0.119, -0.002),
    (1.20, 0.179, 0.121, -0.005), (1.32, 0.190, 0.126, -0.005), (1.40, 0.191, 0.121, -0.002), (1.47, 0.162, 0.100, 0.002),
    (1.53, 0.098, 0.074, 0.002), (1.60, 0.066, 0.064, -0.012),
]

shirt_folds = Folds(4)
for x in (1, -1):
    shirt_folds.fan((0.17 * x, 1.40, -0.09), (0.05 * x, 1.24, -0.13), 5, (0.02, 0.04, 0.01), 0.006, 0.011)
    shirt_folds.fan((0.17 * x, 1.40, 0.09), (0.05 * x, 1.25, 0.12), 5, (0.02, 0.04, 0.01), 0.006, 0.011)
    shirt_folds.fan((0.17 * x, 1.13, -0.03), (0.10 * x, 1.05, -0.11), 5, (0.02, 0.05, 0.02), 0.007, 0.012)
    shirt_folds.fan((0.17 * x, 1.13, 0.03), (0.07 * x, 1.05, 0.12), 6, (0.02, 0.05, 0.02), 0.007, 0.012)
    shirt_folds.fan((0.14 * x, 1.02, -0.09), (0.15 * x, 0.84, -0.10), 4, (0.05, 0.02, 0.02), 0.006, 0.013)
    shirt_folds.fan((0.13 * x, 1.02, 0.10), (0.14 * x, 0.84, 0.11), 4, (0.05, 0.02, 0.02), 0.006, 0.013)
    e = SHOULDER * V(x, 1, 1) + D * V(x, 1, 1) * 0.12
    shirt_folds.fan(e + V(0, 0.03, -0.06), e + V(0.01 * x, -0.06, -0.05), 4, (0.03, 0.02, 0.01), 0.005, 0.010)
    shirt_folds.fan(e + V(0, 0.03, 0.06), e + V(0.01 * x, -0.06, 0.05), 4, (0.03, 0.02, 0.01), 0.005, 0.010)


def shirt_smooth(p):
    q = sided(p)
    d = loft(q, TRUNK, 2.25)
    d = blend(d, rod(q, (0.05, 1.520, 0.002), (0.160, 1.462, -0.006), 0.05, 0.053), 0.06)
    d = blend(d, egg(q, (0.080, 1.395, -0.075), (0.095, 0.085, 0.050)), 0.09)
    d = blend(d, egg(q, (0.085, 1.40, 0.075), (0.085, 0.10, 0.045)), 0.06)
    s, off = arm_at(q)
    # (Its top set low at the shoulder, so with his arms by his sides it slopes and doesn't peak.)
    low = q - SHOULDER + V(0.7071, 0.7071, 0) * (0.034 * ramp(0.16, 0.02, s))[..., None]
    low = length(low - D * (low @ D)[..., None])
    sleeve = np.maximum(low - (0.050 + 0.027 * ramp(-0.01, 0.16, s)), np.maximum(-0.02 - s, s - CUFF))
    return blend(d, sleeve, 0.08)


def shirt(p, fine=True):
    d = shirt_smooth(p) - shirt_folds(p) * ramp(1.52, 1.46, p[..., 1])
    d = within(d, HEM + 0.012 * np.cos(p[..., 0] * 9) - p[..., 1], 0.012)
    q = sided(p)
    s, off = arm_at(q)
    d = np.where((s > 0.1) & (off < 0.13), within(d, s - CUFF, 0.008), d)
    d = carve(d, rod(p, (0, 1.50, -0.02), (0, 1.75, -0.04), 0.060, 0.062), 0.008)
    # Its neck stops inside the collar.
    d = within(d, p[..., 1] - 1.543 - (p[..., 2] + 0.016) * 0.32, 0.004)
    if fine:
        # Hems, the placket and its buttons, the seams at the shoulders.
        d += 0.0016 * gauss(p[..., 1] - HEM - 0.03, 0.003) * (off > 0.12)
        d += 0.0016 * gauss(s - CUFF + 0.028, 0.003) * (off < 0.12)
        front = (p[..., 2] < 0) * ramp(1.33, 1.34, p[..., 1]) * ramp(1.545, 1.535, p[..., 1])
        d += front * (0.0022 * gauss(np.abs(p[..., 0]) - 0.016, 0.0022))
        for y in (1.37, 1.42, 1.47):
            d -= front * 0.003 * (length(p[..., :2] - V(0, y)) < 0.0055)
        d += 0.0018 * gauss(s - 0.012, 0.003) * (off < 0.1) * (p[..., 1] > 1.4)
    return d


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


def collar(p, fine=True):
    """Turned down over the shirt round the neck, open at the front, its points on his chest."""
    q = p - V(0, 1.553, -0.016)
    x, y, z = np.abs(q[..., 0]), q[..., 1] - q[..., 2] * 0.32, q[..., 2]
    r = np.sqrt(x**2 + (z * 0.98) ** 2)
    # It leans out from his neck and folds over: solid under the fold, as a wall that thin wouldn't mesh.
    fold = np.maximum(r - (0.0755 + (0.020 - y) * 0.50), (0.066 + (0.020 - y) * 0.10) - r)
    lying = np.maximum(np.abs(shirt_smooth(p) - 0.001) - 0.0085, np.maximum(r - 0.125, y - 0.008))
    drop = 0.030 + 0.030 * ramp(0.02, -0.075, z) * ramp(0.075, 0.03, x)
    d = within(within(blend(fold, lying, 0.006), y - 0.022, 0.005), -drop - y, 0.003)
    # Open at the front, wider towards the bottom.
    open_ = 0.012 + np.maximum(0, 0.022 - y) * 0.42 - x
    return np.where(z < 0, within(d, open_ * 0.9, 0.004), d)


def collar_masks(p, n):
    z = p[..., 0] * 0
    return z, z, z + 1, z


def shirt_weights(p):
    y = p[:, 1]
    out = dict(hem=ramp(1.02, 0.86, y), pelvis=ramp(1.10, 1.0, y) * ramp(0.86, 1.02, y))
    belly = ramp(1.0, 1.10, y) * ramp(1.37, 1.20, y)
    ribs = ramp(1.20, 1.37, y)
    trunk = np.maximum(loft(sided(p), TRUNK, 2.25), -0.02)
    arms = 0
    for side, x in (("R", 1), ("L", -1)):
        s, off = arm_at(p * V(x, 1, 1))
        a = ramp(-0.06, 0.09, s) * ramp(0.125, 0.075, off) * ramp(-0.05, 0.02, trunk + ramp(1.36, 1.44, y) * 0.05)
        loose = ramp(0.08, CUFF, s)
        out[f"arm{side}"], out[f"sleeve{side}"] = a * (1 - loose * 0.7), a * loose * 0.7
        clav = (1 - a) * ramp(0.05, 0.16, p[:, 0] * x) * ramp(1.40, 1.48, y) * 0.8
        out[f"clav{side}"] = clav
        arms = arms + a + clav
        # The tail follows the thighs a little.
        out[f"thigh{side}"] = 0.45 * ramp(0.95, 0.84, y) * ramp(-0.03, 0.10, p[:, 0] * x)
    rest = np.clip(1 - arms, 0, 1)
    out.update(belly=belly * rest, ribs=ribs * rest)
    return weights(p, **out)


# ---------------------------------------------------------------- trousers

trouser_folds = Folds(9)
for x in (1, -1):
    trouser_folds.fan((0.05 * x, 0.90, -0.10), (0.17 * x, 0.83, -0.08), 5, (0.01, 0.03, 0.01), 0.006, 0.010)
    trouser_folds.fan((0.05 * x, 0.84, 0.11), (0.16 * x, 0.80, 0.09), 5, (0.01, 0.03, 0.01), 0.006, 0.011)
    trouser_folds.fan((0.08 * x, 0.55, 0.06), (0.20 * x, 0.50, 0.04), 6, (0.01, 0.045, 0.01), 0.007, 0.010)
    trouser_folds.fan((0.09 * x, 0.52, -0.08), (0.19 * x, 0.42, -0.07), 4, (0.01, 0.05, 0.01), 0.006, 0.012)
    trouser_folds.fan((0.09 * x, 0.13, -0.08), (0.21 * x, 0.11, -0.06), 7, (0.01, 0.035, 0.01), 0.008, 0.009)
    trouser_folds.fan((0.09 * x, 0.13, 0.08), (0.21 * x, 0.10, 0.06), 6, (0.01, 0.035, 0.01), 0.008, 0.009)
    trouser_folds.fan((0.15 * x, 0.75, -0.09), (0.15 * x, 0.58, -0.08), 3, (0.03, 0.03, 0.01), 0.005, 0.014)
    trouser_folds.fan((0.15 * x, 0.42, 0.07), (0.15 * x, 0.2, 0.08), 3, (0.03, 0.03, 0.01), 0.005, 0.014)
CUFFS = 0.045


def trousers_smooth(p):
    q = sided(p)
    leg = chain(q, [((0.096, 0.90, 0.006), 0.090), ((0.120, 0.76, 0.0), 0.084), ((0.140, 0.54, -0.006), 0.068)], 0.03)
    leg = blend(leg, chain(q, [((0.140, 0.54, -0.006), 0.067), ((0.145, 0.36, 0.014), 0.070), ((0.148, 0.02, 0.006), 0.080)], 0.03), 0.02)
    seat = loft(p, [(0.86, 0.168, 0.112, 0.012), (0.94, 0.170, 0.116, 0.010), (1.03, 0.158, 0.104, 0.002), (1.09, 0.150, 0.098, 0)], 2.2)
    d = blend(leg, seat, 0.05)
    d = blend(d, egg(q, (0.075, 0.90, 0.075), (0.080, 0.085, 0.062)), 0.05)
    # Between the legs.
    return carve(d, rod(p, (0, 0.2, 0), (0, 0.80, 0), 0.05, 0.004), 0.03)


def trousers(p, fine=True):
    d = trousers_smooth(p) - trouser_folds(p)
    d = within(d, CUFFS - 0.02 * ramp(0.0, 0.07, p[..., 2]) - p[..., 1], 0.008)
    if fine:
        q = sided(p)
        d += 0.0016 * gauss(p[..., 1] - CUFFS - 0.02, 0.003)
        d += 0.0014 * gauss(p[..., 2] - 0.002, 0.003) * (q[..., 0] > 0.17)
        # Pockets.
        d += 0.002 * gauss((q[..., 0] - 0.155) * 0.8 + (p[..., 1] - 0.93) * 0.3, 0.003) * (np.abs(p[..., 1] - 0.92) < 0.06) * (p[..., 2] < 0)
    return d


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


def arm(p, fine=True):
    e = lambda s, z=0.0, n=0.0: SHOULDER + D * s + V(0, 0, z) + PALM * n
    d = chain(p, [(e(0.12), 0.044), (e(0.16), 0.050), (e(0.25), 0.043), (e(0.305), 0.040)], 0.03)
    d = blend(d, egg_along(p, e(0.17, -0.012), 0.085, 0.037), 0.05)
    d = blend(d, chain(p, [(e(0.305), 0.039), (e(0.39, -0.002), 0.0415), (e(0.50), 0.0345), (e(0.61), 0.0275), (e(0.665), 0.027)], 0.03), 0.02)
    d = blend(d, egg_along(p, e(0.40, -0.010, -0.004), 0.09, 0.034), 0.05)
    d = blend(d, ball(p, e(0.312, 0.012, -0.026), 0.016), 0.03)
    if fine:
        d += 0.002 * gauss(length(p - e(0.312, -0.02, 0.028)), 0.02)
    return d


def egg_along(p, at, long_, r):
    q = p - at
    s = q @ D
    off = length(q - D * s[..., None])
    k = np.sqrt((s / long_) ** 2 + (off / r) ** 2)
    return (k - 1) * r


def arm_masks(p, n):
    z = p[..., 0] * 0
    return z, z, z, z


def arm_weights(p):
    s, _ = arm_at(p)
    bend = ramp(0.255, 0.355, s)
    wrist = ramp(0.60, 0.665, s)
    return weights(p, armR=1 - bend, foreR=bend * (1 - wrist), handR=bend * wrist)


def hand(p, fine=True):
    q = np.stack([(p - HAND) @ D, (p - HAND) @ THUMB, (p - HAND) @ PALM], -1)
    d = blend(rod(q, (-0.03, 0, 0), (0.02, 0, 0), 0.026, 0.024), box(q, (0.050, 0.0, -0.002), (0.040, 0.039, 0.0145), 0.013), 0.03)
    d = blend(d, egg(q, (0.035, 0.026, 0.008), (0.032, 0.016, 0.016)), 0.015)
    for i, (t, long_) in enumerate(((0.029, 0.94), (0.0095, 1.03), (-0.0100, 0.98), (-0.0285, 0.80))):
        f = chain(q, [((0.082, t, -0.003), 0.0105), ((0.082 + 0.040 * long_, t * 1.02, 0.004), 0.0095),
                      ((0.082 + 0.064 * long_, t, 0.021), 0.0088), ((0.082 + 0.070 * long_, t * 0.95, 0.040), 0.0080)], 0.004)
        d = blend(d, f, 0.008)
    d = blend(d, chain(q, [((0.020, 0.028, 0.004), 0.014), ((0.056, 0.050, 0.012), 0.0125), ((0.090, 0.052, 0.022), 0.0098)], 0.006), 0.014)
    if fine:
        for t in (0.029, 0.0095, -0.01, -0.0285):
            d -= 0.0015 * gauss(length(q - V(0.084, t, -0.016)), 0.007)
    return d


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
