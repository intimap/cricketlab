/**
 * When everything happens in an LBW review (s into the review phase). The full show (POSTER and Y2K looks): the umpire
 * asks for it, the ball again from behind the bowler, stopped as it hits the pad, its path drawn back; the players
 * scanned away; one flight of the camera with the ball into the stumps and round behind them; and the umpire's signal.
 */
export const SHOW = {
  /** The replay, and how long it takes to come to a stop at the pad. */
  replay: 1.4,
  stopped: 3.4,
  /** The path so far drawn in. */
  path: 3.6,
  pathDone: 4.4,
  /** The players scanned away. */
  scan: 4.6,
  scanned: 5.15,
  /** The ball sets off from the pad again, and reaches the stumps. */
  off: 5.5,
  arrives: 7.5,
  /** Back to the umpire, who signals, and the words over him. */
  umpire: 9.3,
  signal: 9.5,
  words: 10.5,
  end: 12.3,
  /** Each check's answer. */
  checks: [3.8, 4.35, 7.65],
};

/** The PIXEL look's: REPLAY on screen, the dots and three boxes, then the verdict in words. */
export const PLAIN = { replay: 2, verdict: 5.4, words: 6.9, end: 8.4, checks: [3, 3.6, 4.2] };

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
/** How far `t` is from `a` to `b`, 0..1, easing at both ends. */
export function between(a, b, t) {
  const k = clamp01((t - a) / (b - a));
  return k * k * (3 - 2 * k);
}
