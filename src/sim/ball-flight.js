/**
 * The ball through the air, bowled or hit: drag slows it, spin bends its path (the Magnus force) and the wind
 * carries it. Accelerations only: sim/ball-roll.js moves a hit ball, sim/delivery.js a bowled one.
 */

/** Drag (per metre): 0.5 x air density x area x a drag coefficient of about 0.45 / the ball's mass. */
export const AIR_DRAG = 0.007;
/** Magnus: sideways acceleration (m/s^2) per rad/s of spin per m/s of speed, for a cricket ball. */
export const MAGNUS = 0.00056;

export const CALM = Object.freeze({ x: 0, z: 0 });

/**
 * The air's push on a hit ball (m/s^2). `spin` is rad/s of topspin as it goes (backspin is negative, and holds
 * it up), `side` rad/s about the vertical (it curls), `wind` the air's own velocity over the ground (m/s).
 */
export function airForce(vel, spin = 0, side = 0, wind = CALM) {
  const x = vel.x - wind.x;
  const z = vel.z - wind.z;
  const drag = -AIR_DRAG * Math.hypot(x, vel.y, z);
  const flat = Math.hypot(x, z) || 1;
  // Topspin's push is square to the path: down when it's flat, forward as it climbs.
  const top = MAGNUS * spin;
  const curl = MAGNUS * side;
  return {
    x: drag * x + top * vel.y * (x / flat) + curl * z,
    y: drag * vel.y - top * flat,
    z: drag * z + top * vel.y * (z / flat) - curl * x,
  };
}
