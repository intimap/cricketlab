/** Small, deterministic 3D helpers for the rigs (render/rig/). Coordinates use Y up and Z down the pitch. */
export const add3 = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub3 = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const mul3 = (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k });
export const length3 = (a) => Math.hypot(a.x, a.y, a.z);
export const unit3 = (a, fallback = { x: 0, y: 1, z: 0 }) => (length3(a) > 1e-8 ? mul3(a, 1 / length3(a)) : { ...fallback });
export const cross3 = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
export const mix3 = (a, b, k) => add3(mul3(a, 1 - k), mul3(b, k));

/** Keep a target inside a reach sphere without moving a reachable target. */
export function withinReach3(origin, target, radius) {
  const delta = sub3(target, origin);
  return length3(delta) > radius ? add3(origin, mul3(unit3(delta), radius)) : { ...target };
}

export const v3 = (x, y, z) => ({ x, y, z });
export const dot3 = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
