// How varied the commentary is through a match: repeats of the box's lines and of the caller's calls.
// Used by tools/commentary-transcript.mjs (printed) and tools/commentary-variety.test.mjs (checked).

/** Fresh tallies to feed with `note(tally, ball)` for each ball, then read with `summary(tally)`. */
export const varietyTally = () => ({ ball: 0, box: new Map(), boxSaid: 0, calls: new Map(), callSaid: 0, nearCalls: 0 });

/** A ball's words: the caller's call and the box's remarks (the recap aside, which is facts). */
export function note(tally, { primary, box }) {
  tally.ball++;
  for (const c of box) {
    if (c.topic === "overSummary") continue;
    tally.boxSaid++;
    tally.box.set(c.text, [...(tally.box.get(c.text) ?? []), tally.ball]);
  }
  if (primary) {
    tally.callSaid++;
    const seen = tally.calls.get(primary.text) ?? [];
    if (seen.length && tally.ball - seen[seen.length - 1] <= 12) tally.nearCalls++;
    tally.calls.set(primary.text, [...seen, tally.ball]);
  }
}

/** Repeats as shares of what was said, the most repeated box line, and caller calls repeated within 12 balls. */
export function summary(tally) {
  const repeats = (map) => [...map.values()].reduce((n, at) => n + at.length - 1, 0);
  const top = [...tally.box.entries()].sort((a, b) => b[1].length - a[1].length)[0];
  return {
    boxRepeat: tally.boxSaid ? repeats(tally.box) / tally.boxSaid : 0,
    callRepeat: tally.callSaid ? repeats(tally.calls) / tally.callSaid : 0,
    nearCalls: tally.nearCalls,
    distinctCalls: tally.calls.size,
    topBox: top ? { text: top[0], times: top[1].length } : null,
  };
}
