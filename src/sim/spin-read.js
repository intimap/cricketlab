import { clamp } from "../math.js";

/**
 * Playing the turn, with the feet. Nobody can react to a ball that has only just pitched, so what matters is how
 * long it has had to turn when it meets the bat:
 * - right to the pitch of it, it hasn't turned yet: smothered;
 * - right back, there's time to watch it turn;
 * - caught in between, he's playing where he thinks it's going, and it beats him unless he's stepped across the
 *   way it turns.
 * The batter's own skill (sim/batting.js) says how far out his guess is; this says how much of that matters.
 */

/** Time since it pitched (s): smothered up to the first, in between from the second to the third, watched after the last. */
const SMOTHERED = 0.07;
const TURNING = 0.14;
const STILL_TURNING = 0.2;
const WATCHED = 0.32;
/** The share of his misjudgement that counts: safe either way, and caught in between. */
const SAFE = 0.4;
const CAUGHT = 2.1;
/** Stepping the way it turns takes this much off that; the wrong way (or at all, to one that goes straight on) adds it. */
const STEP = 0.5;
/** On EASY the batter lines it up himself, nearly as well; a computer's does as well as he plays spin. */
const AUTO = 0.4;
const BY_SKILL = 0.45;
/** A step across this far (m) is all the way, and turn under this (m/s) is no turn. */
const FULL_STEP = 0.08;
const NO_TURN = 0.3;

/** His weight's gone forward: he can't follow one that has had time to turn, as he could right back (0..1 caught). */
const COMMITTED = 0.8;

/** 0 (to the pitch of it, or right back) to 1 (caught in between), `since` seconds after it pitched. */
export function caughtBetween(since, forward = false) {
  if (forward && since > STILL_TURNING) return Math.max(COMMITTED, caughtBetween(since));
  if (since <= STILL_TURNING) return clamp((since - SMOTHERED) / (TURNING - SMOTHERED));
  return 1 - clamp((since - STILL_TURNING) / (WATCHED - STILL_TURNING));
}

/** -1 (stepped the wrong way) to 1 (stepped the way it turns), for a step `across` (m, + his off side). */
export function steppedWith(across, kick) {
  const step = clamp(across / FULL_STEP, -1, 1);
  return Math.abs(kick) < NO_TURN ? -Math.abs(step) : step * Math.sign(kick);
}

/**
 * How much of a batter's misjudgement counts against spin (times): { line, height }. `lineUp`: "auto" (EASY),
 * "own" (the player's step decides), or nothing for the computer's batters, who line it up as well as they play
 * spin (`vsSpin`). Smothered, he's over the top of it too, however it dipped.
 */
export function misjudged(d, at, feet, lineUp, vsSpin) {
  const across = feet.across ?? 0;
  const forward = feet.stride === "forward" || feet.stride === "down";
  const pitched = d.bounceIndex >= 0 ? d.samples[d.bounceIndex].t : Infinity;
  const since = Math.max(0, at.t - pitched);
  const step = lineUp === "auto" ? AUTO : lineUp === "own" ? STEP * steppedWith(across, d.spinKick) : BY_SKILL * vsSpin;
  return {
    line: SAFE + (CAUGHT - SAFE) * caughtBetween(since, forward) * (1 - step),
    height: SAFE + (1 - SAFE) * clamp((since - SMOTHERED) / (TURNING - SMOTHERED)),
  };
}
