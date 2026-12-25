/**
 * A practice net: the netting round the batter's end, and what a ball does when it meets it. Metres, in the
 * striker's frame (sim/geometry.js). The far end is open, for the bowler. Pure functions, no dice.
 */

/** Netting `half` either side of the middle, from `back` behind the stumps to `front` up the pitch, and over the top. */
export const LANE = Object.freeze({ half: 1.9, back: -3, front: 13, height: 3.6 });

const BALL = 0.036;
const GRAVITY = 9.8;
/** Each side: the way out through it, and how far outside it a point is (m). */
const SIDES = [
  { out: { x: -1, y: 0, z: 0 }, past: (p) => -LANE.half - p.x },
  { out: { x: 1, y: 0, z: 0 }, past: (p) => p.x - LANE.half },
  { out: { x: 0, y: 0, z: -1 }, past: (p) => LANE.back - p.z },
  { out: { x: 0, y: 1, z: 0 }, past: (p) => p.y - LANE.height },
];
/** The way it's gone if it leaves by the open end: nothing to stop it. */
const OPEN = { past: (p) => p.z - LANE.front };

/**
 * A ball inside the lane at `a` has got to `b`: null if it's still inside, { open: true } if it's out of the far end,
 * else where it met the netting and which way that faces: { at, out }.
 */
export function meetsNet(a, b) {
  let first = null;
  for (const side of [...SIDES, OPEN]) {
    const [from, to] = [side.past(a), side.past(b)];
    if (to < 0) continue;
    const k = from >= 0 ? 0 : from / (from - to);
    if (!first || k < first.k) first = { k, side };
  }
  if (!first) return null;
  if (first.side === OPEN) return { open: true };
  const along = (key) => a[key] + (b[key] - a[key]) * first.k;
  return { at: { x: along("x"), y: Math.max(BALL, along("y")), z: along("z") }, out: first.side.out };
}

/** The fastest ball carries the netting this far out with it (m), in this long (s). */
const DEEPEST = 0.55;
const FASTEST = 36;
const CATCH_TIME = 0.07;

/** How far out (m) the netting is where the ball met it `since` s ago, hit at `speed` (m/s): out, then swinging to rest. */
export function bulge(speed, since) {
  if (since < 0) return 0;
  const deep = DEEPEST * Math.min(1, speed / FASTEST);
  if (since < CATCH_TIME) return deep * Math.sin((since / CATCH_TIME) * (Math.PI / 2));
  const t = since - CATCH_TIME;
  return deep * Math.exp(-t * 5) * Math.cos(t * 13);
}

/** Of its pace along the netting, this share is left; and it's pushed back off it this fast at most (m/s). */
const SLIDES = 0.12;
const PUSHED = 1.3;
const BOUNCES = 0.32;

/** Where the ball is `since` s after it met the netting: `hit` is { at, out, velocity }. It's caught, then drops at its foot. */
export function offNet(hit, since) {
  const { at, out, velocity } = hit;
  const speed = Math.hypot(velocity.x, velocity.y, velocity.z);
  if (since < CATCH_TIME) {
    const deep = bulge(speed, Math.max(0, since));
    return { x: at.x + out.x * deep, y: Math.max(BALL, at.y + out.y * deep), z: at.z + out.z * deep };
  }
  const t = since - CATCH_TIME;
  const deep = bulge(speed, CATCH_TIME);
  const back = PUSHED * Math.min(1, speed / FASTEST) + 0.25;
  // It rolls to a stop.
  const run = (1 - Math.exp(-t * 1.6)) / 1.6;
  const across = (key) => at[key] + out[key] * deep + (velocity[key] * SLIDES * (1 - Math.abs(out[key])) - out[key] * back) * run;
  return { x: across("x"), y: dropped(at.y + out.y * deep, t), z: across("z") };
}

/** How high a ball let go from `high` is after `t` s, with a couple of small bounces. */
function dropped(high, t) {
  let h = Math.max(0, high - BALL);
  let fall = Math.sqrt((2 * h) / GRAVITY);
  if (t < fall) return BALL + h - (GRAVITY * t * t) / 2;
  let left = t - fall;
  for (let i = 0; i < 4; i++) {
    h *= BOUNCES * BOUNCES;
    fall = Math.sqrt((2 * h) / GRAVITY);
    if (left < 2 * fall) return BALL + Math.max(0, h - (GRAVITY * (left - fall) ** 2) / 2);
    left -= 2 * fall;
  }
  return BALL;
}

/** A ball let run with nobody to field it, `since` s after it was at `at` going at `velocity`: along the ground to a stop. */
export function runsOn({ at, velocity }, since) {
  const run = (1 - Math.exp(-since * 1.4)) / 1.4;
  return { x: at.x + velocity.x * run, y: dropped(at.y, since), z: at.z + velocity.z * run };
}
