"""The pose the models are built in, and its bones: the same as src/render/y2k/y2k-bones.js (REST and BONES there)."""
import numpy as np
from shapes import V

D = V(0.7071, -0.7071, 0)
SHOULDER = V(0.197, 1.505, -0.01)
ELBOW = SHOULDER + D * 0.305
HAND = ELBOW + D * 0.344
FINGERS = HAND + D * 0.133
HIP = V(0.128, 0.98, 0)
KNEE = V(0.14, 0.534, -0.012)
ANKLE = V(0.148, 0.069, 0)
HEEL = V(0.148, 0, 0.049)
BALL = V(0.148, 0, -0.146)
TOE = V(0.148, 0, -0.214)
CHEST = V(0, 1.277, 0)
NECK = V(0, 1.52, -0.012)
HEAD = V(0, 1.716, -0.045)

BONES = [
    "pelvis", "belly", "ribs", "neck", "head", "hem",
    "clavR", "armR", "foreR", "handR", "thighR", "shinR", "footR", "toeR", "sleeveR", "legR",
    "clavL", "armL", "foreL", "handL", "thighL", "shinL", "footL", "toeL", "sleeveL", "legL",
]
AT = {name: i for i, name in enumerate(BONES)}


def weights(p, **shares):
    """The four strongest bones for each point, adding up to one: (indices, weights)."""
    names = list(shares)
    w = np.stack([np.broadcast_to(shares[n], p.shape[:1]) for n in names], -1).clip(0)
    order = np.argsort(-w, axis=1)[:, :4]
    top = np.take_along_axis(w, order, 1)
    if top.shape[1] < 4:
        pad = 4 - top.shape[1]
        top, order = np.pad(top, ((0, 0), (0, pad))), np.pad(order, ((0, 0), (0, pad)))
    ids = np.array([AT[n] for n in names])[order]
    return ids, top / top.sum(1, keepdims=True).clip(1e-6)
