import test from "node:test";
import assert from "node:assert/strict";
import { Match } from "../src/sim/match.js";
import { Rng } from "../src/sim/rng.js";
import { TEAMS } from "../src/sim/team-list.js";
import { dropCost, dropStory, dropWords, noteDrop, putDown } from "../src/sim/drops.js";
import { inningsCard } from "../src/sim/player-card.js";

test("only a chance that would have been out counts", () => {
  assert.ok(putDown({ dropped: "SLIP", extra: { type: null } }));
  assert.ok(!putDown({ dropped: "SLIP", freeHit: true }));
  assert.ok(!putDown({ dropped: "SLIP", extra: { type: "nb" } }));
  assert.ok(!putDown({ dropped: null }));
  const b = { runs: 5 };
  noteDrop(b, { dropped: "SLIP", striker: 0, wicket: { batter: 0 } }, 5);
  assert.equal(b.drops, undefined);
});

test("the words say when, and what it cost once that's something", () => {
  const b = { runs: 5, balls: 9, fours: 0, sixes: 0 };
  assert.equal(dropStory(b), "");
  noteDrop(b, { dropped: "SLIP", striker: 0 }, 5);
  assert.equal(dropStory(b), "DROPPED ON 5");
  b.runs = 62;
  assert.equal(dropStory(b), "DROPPED ON 5, COST 57");
  noteDrop(b, { dropped: "MID ON", striker: 0 }, 40);
  assert.equal(dropWords(b), "DROPPED ON 5 AND 40");
  assert.equal(dropCost(b), 57);
  assert.equal(inningsCard(b).foot, "DROPPED ON 5 AND 40");
  noteDrop(b, { dropped: "MID ON", striker: 0 }, 50);
  assert.equal(dropWords(b), "DROPPED 3 TIMES, FIRST ON 5");
});

test("a match keeps every drop with the batter's score at the time", () => {
  let seen = 0;
  for (let seed = 1; seed < 8; seed++) {
    const m = new Match(TEAMS.AUS("odi"), TEAMS.ENG("odi"), "green", 50, new Rng(seed), "bat", { innings: 2 });
    while (!m.inn.isOver) {
      const { inn } = m;
      const before = inn.bat.map((b) => ({ b, runs: b.runs, n: b.drops?.length ?? 0 }));
      m.simBall();
      for (const { b, runs, n } of before)
        if ((b.drops?.length ?? 0) > n) {
          seen++;
          assert.equal(b.drops.at(-1).on, runs);
          assert.equal(typeof b.drops.at(-1).by, "string");
        }
      if (m.inn !== inn) break;
    }
  }
  assert.ok(seen > 0);
});
