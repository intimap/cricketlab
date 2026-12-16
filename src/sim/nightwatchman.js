import { battingRating } from "./ratings.js";

/**
 * The nightwatchman (a Test): a wicket late in the day with the top order still to come, and the side sends
 * in a tail-ender to see out the last overs, so a proper batter needn't face them. The batter who'd have come
 * in waits one place. No dice: the same wicket at the same time always sends the same man.
 */

/** Within this many overs of the close. */
export const NIGHTWATCH_OVERS = 8;
/** Only while this many wickets or fewer are down, and the one coming in is in the top seven. */
const MAX_WKTS = 5;
const TOP_ORDER = 7;
/** He's one of these places (the bowlers who can hold a bat). */
const TAIL = [7, 8, 9];

/**
 * After a wicket in a Test: send a nightwatchman in place of the batter who just came in, if it's time.
 * Moves him up the order (the rest moving down one) and marks him. Returns his index, or -1.
 */
export function sendNightwatchman(match, inn) {
  const clock = match.clock;
  if (!clock || inn.isOver || inn.wkts > MAX_WKTS || clock.quota - clock.today > NIGHTWATCH_OVERS) return -1;
  // One a day.
  if (inn.nightwatchDay === clock.day) return -1;
  const idx = inn.nextIn - 1;
  if (idx >= TOP_ORDER) return -1;
  const tail = TAIL.filter((k) => !inn.bat[k].batted).sort((a, b) => battingRating(inn.bat[b].p) - battingRating(inn.bat[a].p));
  if (!tail.length) return -1;
  const k = tail[0];
  const [watchman] = inn.bat.splice(k, 1);
  inn.bat.splice(idx, 0, watchman);
  watchman.batted = true;
  watchman.nightwatchman = true;
  inn.bat[idx + 1].batted = false;
  inn.nightwatchDay = clock.day;
  return idx;
}
