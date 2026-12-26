// The end of a limited-overs innings: the bowling's planned for it, and the batters go for it (sim/bowling-plan.js, sim/finish.js).
import test from "node:test";
import assert from "node:assert/strict";
import { createMatch } from "../src/sim/formats.js";
import { deathFrom, finishers } from "../src/sim/bowling-plan.js";
import { finishing, playingIn } from "../src/sim/finish.js";
import { Rng } from "../src/sim/rng.js";

const cfg = (overs) => ({
  format: overs === 20 ? "match" : "odi",
  overs,
  mode: "bat",
  team: "AUS",
  opponent: "ENG",
  pitch: "dust",
  ground: "parklands",
});

/** Who bowled each over of a full first innings. */
function overs(n, seed) {
  const { inn } = createMatch(cfg(n), new Rng(seed));
  const match = createMatch(cfg(n), new Rng(seed));
  const by = [];
  while (!match.inn.isOver) {
    const over = match.inn.overNo;
    by[over] = match.simBall().rec.bowler;
  }
  return { by, inn: match.inn, fresh: inn };
}

test("a T20's bowling: short spells, nobody over his share, and the two finishers at the end", () => {
  let kept = 0;
  let full = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { by, inn, fresh } = overs(20, seed);
    for (const b of inn.bowl) assert.ok(b.balls <= 24, `${b.balls} balls`);
    by.forEach((b, i) => assert.ok(i === 0 || b !== by[i - 1], "two overs running"));
    if (by.length < 20) continue;
    const last = finishers(fresh);
    const death = by.slice(deathFrom(20));
    full += death.length;
    kept += death.filter((b) => last.includes(b)).length;
  }
  assert.ok(full >= 16);
  assert.ok(kept / full > 0.8, `${kept} of ${full} by the finishers`);
});

test("the finish: from the last quarter, more with wickets in hand, and by what's needed in a chase", () => {
  const { inn } = createMatch(cfg(20), new Rng(3));
  inn.legal = 60;
  assert.equal(finishing(inn), 0);
  inn.legal = 108;
  const [set, tail] = [2, 9].map((wkts) => finishing(Object.create(inn, { wkts: { value: wkts } })));
  assert.ok(set > 0.8 && tail < set / 2);
  // (Twelve balls left.)
  const chasing = (need) => finishing(Object.create(inn, { target: { value: need }, requiredRate: { value: need / 2 } }));
  assert.equal(chasing(8), 0);
  assert.equal(chasing(30), 1);
  // Somebody new plays himself in, unless there's no time.
  assert.equal(playingIn(inn, 5) < 0.2, true);
  inn.legal = 60;
  assert.equal(playingIn(inn, 5), 1);
});
