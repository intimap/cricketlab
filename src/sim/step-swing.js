import { clamp } from "../math.js";

/**
 * STEP AND SWING: the stride takes the bat back, the shot button (or the stick pushed up) brings it down, and the gap
 * between them is the size of the swing. A short one is a poke: soft hands, along the ground, hard to mistime, little
 * on it. It grows to a full swing and no further: the most power and the least room for error. Held up well past
 * that, the timing goes loose.
 */

/** Gaps (s of ball time): a poke, the usual shot, a full swing; then held too long, and as bad as that gets. */
export const GAP = Object.freeze({ poke: 0.1, normal: 0.2, full: 0.32, stale: 0.55, lost: 0.9 });
/** The shot's power (sim/batting.js charge) at a poke, the usual shot and a full swing. */
const POWER = [0, 0.25, 0.95];
/** The timing window there, times the usual, and once the bat's been held up too long. */
const WINDOW = [1.35, 1, 0.85];
const STALE_WINDOW = 0.7;
/** How softly a poke is held (0..1), as a block is: a nick drops short of the catchers. */
const SOFT = 0.6;

/** How much longer (times) a spinner's ball lets him hold it up. */
export const SPIN_PATIENCE = 1.6;

const share = (gap, a, b) => clamp((gap - a) / (b - a));
/** From a poke's figure through the usual shot's to a full swing's. */
const grow = ([poke, normal, full], gap) =>
  gap <= GAP.normal
    ? poke + (normal - poke) * share(gap, GAP.poke, GAP.normal)
    : normal + (full - normal) * share(gap, GAP.normal, GAP.full);

/**
 * The swing a gap makes: { charge (0..1), window, soft (0..1), size (0..1 of full), name }. To a spinner (`spinner`)
 * the bat can wait up there longer: feet early, hands late, is how a loop's meant to be played.
 */
export function swingFrom(gap, spinner = false) {
  const patience = spinner ? SPIN_PATIENCE : 1;
  return {
    charge: grow(POWER, gap),
    window: grow(WINDOW, gap) * (1 - (1 - STALE_WINDOW) * share(gap, GAP.stale * patience, GAP.lost * patience)),
    soft: SOFT * (1 - share(gap, GAP.poke, GAP.normal)),
    size: clamp(gap / GAP.full),
    name: nameOf(gap, patience),
  };
}

function nameOf(gap, patience) {
  if (gap <= GAP.poke) return "POKE";
  if (gap < (GAP.poke + GAP.normal) / 2) return "PUSH";
  if (gap < BIG) return "SWING";
  return gap <= GAP.stale * patience ? "FULL SWING" : "HELD TOO LONG";
}

/** Under this (s) the lesson calls it a small one. */
export const SMALL = 0.16;
/** From here (s) it's a big swing: it slogs a sweep, and counts as one in the lesson. */
export const BIG = 0.27;
