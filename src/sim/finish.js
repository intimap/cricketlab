import { clamp } from "../math.js";

/**
 * The end of a limited-overs innings, and the start of a batter's. The last quarter is for hitting: how hard they go at
 * it depends on the wickets in hand when they're setting a target, and on what's needed when they're chasing one. And
 * somebody just in gives himself a few balls, unless there's no time for it.
 */

/** The finish is the last quarter: five overs of twenty. */
const FROM = 0.75;
/** Chasing, he starts to hurry at this rate and throws everything at it by this one (runs an over). */
const HURRY = 6;
const ALL_OUT = 11;
/** Balls he gives himself to play in. */
const PLAY_IN = 6;

const limited = (inn) => !inn.test && !inn.nets && inn.tempo > 0 && Number.isFinite(inn.oversLimit);

/** How much this is the finish, 0..1. */
export function finishing(inn) {
  if (!limited(inn)) return 0;
  const total = inn.oversLimit * 6;
  const gone = clamp((inn.legal / total - FROM) / (1 - FROM));
  if (gone <= 0) return 0;
  if (inn.target !== null) return clamp((inn.requiredRate - HURRY) / (ALL_OUT - HURRY));
  // Four wickets in hand is enough to go for it; with the last pair in, less so.
  return clamp(0.4 + gone) * clamp((10 - inn.wkts) / 4, 0.3, 1);
}

/** How new to the crease the batter is, 1 (his first ball) down to 0, in limited overs with time to play himself in. */
export function playingIn(inn, index) {
  if (!limited(inn)) return 0;
  return clamp(1 - inn.bat[index].balls / PLAY_IN) * (1 - finishing(inn));
}
