// The commentary doesn't wear thin: simulated matches checked for repeated lines and calls.
import { test } from "node:test";
import assert from "node:assert/strict";
import { playMatch } from "./commentary-play.mjs";
import { varietyTally, note, summary } from "./commentary-variety.mjs";

// [format, seed, the most the box may repeat itself, the most times one box line may be said]
const RUNS = [
  ["t20", 7, 0.05, 2],
  ["odi", 3, 0.06, 3],
  ["test", 9, 0.12, 4],
];

for (const [format, seed, boxRepeat, topTimes] of RUNS) {
  const tally = varietyTally();
  playMatch(format, seed, { onBall: (ball) => note(tally, ball), maxBalls: format === "test" ? 900 : Infinity });
  const s = summary(tally);

  test(`${format} ${seed}: the box rarely repeats a line`, () => {
    assert.ok(s.boxRepeat <= boxRepeat, `${(100 * s.boxRepeat).toFixed(1)}% of remarks were repeats`);
    assert.ok(!s.topBox || s.topBox.times <= topTimes, `"${s.topBox?.text}" said ${s.topBox?.times} times`);
  });

  test(`${format} ${seed}: the caller never repeats a call within two overs`, () => {
    assert.equal(s.nearCalls, 0);
  });
}
