// The nightwatchman (sim/nightwatchman.js): late in a Test day, a tail-ender goes in ahead of the top order,
// the batter he replaced comes in next, and nobody's lost or doubled in the order.
import test from "node:test";
import assert from "node:assert/strict";
import { Match } from "../src/sim/match.js";
import { Rng } from "../src/sim/rng.js";
import { australia, england } from "../src/sim/teams.js";

test("a nightwatchman goes in ahead of the top order, and the order keeps every player once", () => {
  let seen = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const m = new Match(australia(), england(), "green", 0, new Rng(seed), "bat", { test: true, ground: "abbeyfield" });
    for (;;) {
      while (!m.inn.isOver) {
        const before = m.inn.bat.map((b) => b.p.name);
        const { applied } = m.simBall();
        const inn = m.inn;
        const after = inn.bat.map((b) => b.p.name);
        assert.deepEqual([...after].sort(), [...before].sort(), "the same eleven, once each");
        const idx = inn.bat.findIndex((b) => b.nightwatchman && b.balls === 0 && !b.out);
        if (applied.wicket && idx >= 0 && before.join() !== after.join()) {
          seen++;
          assert.ok(idx < 7, "he goes in ahead of the top order's next man");
          assert.equal(after[idx + 1], before[idx], "the batter he replaced is next");
          assert.equal(inn.bat[idx + 1].batted, false);
          assert.ok(inn.striker === idx || inn.nonStriker === idx, "he's in");
        }
      }
      if (!m.hasNextInnings) break;
      m.nextInnings(false);
    }
  }
  assert.ok(seen > 0, "some Test sends one in");
});
