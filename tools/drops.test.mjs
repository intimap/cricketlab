import test from "node:test";
import assert from "node:assert/strict";
import { Match } from "../src/sim/match.js";
import { Rng } from "../src/sim/rng.js";
import { TEAMS } from "../src/sim/team-list.js";
import { dropCost, dropStory, dropWords, noteDrop, putDown } from "../src/sim/drops.js";
import { arrivalCard, inningsCard } from "../src/sim/player-card.js";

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

test("a new batter's card says only what's known, and never too much", () => {
  const score = { runs: 45, wkts: 3 };
  const partner = { p: { short: "Bat" }, runs: 34 };
  const bare = arrivalCard({ score, chase: null, first: null, season: null, partner, bowled: null }).rows;
  assert.deepEqual(bare, [
    ["BATS", "RIGHT-HANDED"],
    ["COMES IN AT", "45/3"],
    ["JOINS", "BAT 34*"],
  ]);
  const season = { runs: 90, balls: 60, inns: 3, outs: 2, best: 50 };
  const first = { runs: 7, balls: 9, out: false };
  const full = arrivalCard({
    score,
    chase: { runs: 9, balls: 6 },
    first,
    season,
    partner,
    bowled: { balls: 6, wkts: 1, runs: 4 },
  }).rows;
  assert.equal(full.length, 5);
  assert.deepEqual(full[0], ["FIRST INNINGS", "7* (9)"]);
  // (No average for a batter who's not been out.)
  const never = arrivalCard({ score, season: { ...season, outs: 0 }, partner }).rows.map(([label]) => label);
  assert.ok(!never.includes("AVERAGE"));
});
