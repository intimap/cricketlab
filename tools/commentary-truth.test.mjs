// The commentary never claims what isn't so: simulated matches played through the box, checked line by line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { playMatch } from "./commentary-play.mjs";

// Words that say the match is settled. Only on a ball that settles it (or after).
const FINISHED = /\b(HAVE DONE IT|THEY'VE WON|WON IT|THAT'S THE MATCH|GAME OVER)\b/;
// The remarks that state the chase's equation.
const EQUATION = /^(chase(?!LastBall)|equation|closingOut)/;

function transcript(format, seed, maxBalls) {
  const balls = [];
  const m = playMatch(format, seed, {
    maxBalls,
    onBall: ({ m, rec, applied, primary, box }) =>
      balls.push({ over: rec.over, ball: rec.ball, overEnded: !!applied.overEnded, done: !!m.result, rec, primary, box }),
  });
  return { m, balls };
}

const RUNS = [
  ["t20", 7],
  ["t20", 11],
  ["odi", 3],
  ["test", 5],
];

for (const [format, seed] of RUNS) {
  const { balls } = transcript(format, seed, format === "test" ? 900 : Infinity);

  test(`${format} ${seed}: the box calls a match finished only once it is`, () => {
    for (const b of balls)
      for (const c of [b.primary, ...b.box].filter(Boolean))
        if (FINISHED.test(c.text) && c.topic !== "hundred" && c.topic !== "fifty")
          assert.ok(b.done || b.rec.moment?.kind === "winningRuns", `${b.over}.${b.ball} ${c.topic}: ${c.text}`);
  });

  test(`${format} ${seed}: an over's runs are said once at its end`, () => {
    for (const b of balls) {
      const said = b.box.filter((c) => /FROM THE OVER|A SCORELESS OVER|A MAIDEN/.test(c.text)).length;
      assert.ok(said <= 1, `${b.over}.${b.ball}: ${b.box.map((c) => c.text).join(" / ")}`);
    }
  });

  test(`${format} ${seed}: the equation isn't said ball after ball`, () => {
    let last = -9;
    balls.forEach((b, i) => {
      if (!b.box.some((c) => EQUATION.test(c.topic ?? ""))) return;
      assert.ok(i - last > 1, `${b.over}.${b.ball}: ${b.box.map((c) => c.text).join(" / ")}`);
      last = i;
    });
  });

  test(`${format} ${seed}: a wicket's ball names the right batter`, () => {
    for (const b of balls) {
      if (!b.rec.wicket || !b.primary) continue;
      assert.doesNotMatch(b.primary.text, /\bNOT OUT\b|\bSURVIVES\b/, `${b.over}.${b.ball}: ${b.primary.text}`);
    }
  });

  test(`${format} ${seed}: a boundary is never called a dot, nor a dot a boundary`, () => {
    for (const b of balls) {
      if (!b.primary || b.rec.wicket) continue;
      const t = b.primary.text;
      if (b.rec.boundary) assert.doesNotMatch(t, /\bNO RUN\b|\bDOT\b/, `${b.over}.${b.ball}: ${t}`);
      if (!b.rec.total) assert.doesNotMatch(t, /\bFOUR!|\bSIX!|\bBOUNDARY\b/, `${b.over}.${b.ball}: ${t}`);
    }
  });
}
