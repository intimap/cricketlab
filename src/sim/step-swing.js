import { clamp } from "../math.js";

/**
 * STEP AND SWING (a prototype): the stride takes the bat back, the shot button brings it down, and the gap between
 * them is the size of the swing. Under POKE it's a push; it grows to FULL and no further; held up beyond STALE the
 * timing goes loose, so stepping early every ball isn't free.
 */

/** Gaps (s of ball time) for a poke, a normal shot, a full swing, and one held too long; and when that's at its worst. */
export const GAP = { poke: 0.1, normal: 0.2, full: 0.32, stale: 0.55, lost: 0.9 };
/** The shot's power (batting.js charge) at each. */
const POWER = { poke: 0, normal: 0.25, full: 0.95 };
/** The timing window, times the usual: a poke forgives, a bat held up too long doesn't. */
const WINDOW = { poke: 1.35, stale: 0.7 };

/** How much swing a gap makes: { charge (0..1), window, size (0..1 of full), name }. */
export function swingFrom(gap) {
  const between = (a, b) => clamp((gap - a) / (b - a));
  const charge =
    gap <= GAP.normal
      ? POWER.poke + (POWER.normal - POWER.poke) * between(GAP.poke, GAP.normal)
      : POWER.normal + (POWER.full - POWER.normal) * between(GAP.normal, GAP.full);
  const window =
    (WINDOW.poke + (1 - WINDOW.poke) * between(GAP.poke, GAP.normal)) * (1 - (1 - WINDOW.stale) * between(GAP.stale, GAP.lost));
  const name =
    gap < GAP.poke ? "POKE" : gap < 0.17 ? "PUSH" : gap < 0.27 ? "SWING" : gap <= GAP.stale ? "FULL SWING" : "HELD TOO LONG";
  return { charge, window, size: clamp(gap / GAP.full), name };
}
