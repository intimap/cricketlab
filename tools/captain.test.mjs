// The computer's captain (sim/captain.js), the ring's limits (sim/powerplay.js) and the player's side of both.
import test from "node:test";
import assert from "node:assert/strict";
import { Match } from "../src/sim/match.js";
import { Rng } from "../src/sim/rng.js";
import { TEAMS } from "../src/sim/team-list.js";
import { PRESET_ORDER } from "../src/sim/field.js";
import { BOUNDARY, bearingOf, distFromCentre, fromBearing } from "../src/sim/geometry.js";
import { allowedSpot, countOutside, deepLimit, inPowerplay, outsideRing, powerplayOvers } from "../src/sim/powerplay.js";
import { bowlToPlan, hotAreas, plansAgainst, setCaptainsField } from "../src/sim/captain.js";

const game = (side, overs, opts = { innings: 2 }, human = "bat", seed = 1) =>
  new Match(TEAMS.AUS(side), TEAMS.ENG(side), "cracked", overs, new Rng(seed), human, opts);

/** Give the striker `n` balls hit for `runs` at `bearing` (his frame), pitched at `pitched`. */
function hits(inn, n, runs, bearing, pitched = { x: 0.1, z: 6.5 }) {
  const at = fromBearing(bearing, 60);
  for (let i = 0; i < n; i++)
    inn.chart.push({ striker: inn.striker, bowler: 0, facing: 1, pitched, reach: at, runs, boundary: 0, wicket: false });
}

test("the powerplay's limits: two out, then five; four through the middle of fifty overs; none in a Test or the nets", () => {
  const at = (inn, over) => ((inn.legal = over * 6), deepLimit(inn));
  const t20 = game("t20", 20).inn;
  assert.deepEqual(
    [0, 5, 6, 19].map((o) => at(t20, o)),
    [2, 2, 5, 5],
  );
  const odi = game("odi", 50).inn;
  assert.deepEqual(
    [0, 9, 10, 39, 40, 49].map((o) => at(odi, o)),
    [2, 2, 4, 4, 5, 5],
  );
  assert.equal(deepLimit(game("test", 90, { test: true }).inn), Infinity);
  assert.equal(deepLimit(game("t20", 50, { nets: true }).inn), Infinity);
  // Cut by rain, it keeps its share.
  assert.equal(powerplayOvers(10), 3);
});

test("every field keeps to the limit, inside the rope, whoever sets it", () => {
  for (const [side, overs] of [
    ["t20", 20],
    ["odi", 50],
  ]) {
    const { inn } = game(side, overs);
    for (const over of [0, Math.floor(overs * 0.5), overs - 1]) {
      inn.legal = over * 6;
      for (const preset of PRESET_ORDER) {
        inn.setPreset(preset);
        assert.equal(inn.placements.length, 9);
        assert.ok(countOutside(inn.placements) <= deepLimit(inn), `${preset} over ${over}`);
        for (const p of inn.placements) assert.ok(distFromCentre(p.pos.x, p.pos.z) < BOUNDARY - 1, `${preset} ${p.name}`);
      }
    }
  }
});

test("a whole T20: never too many out, and the field spreads after the powerplay", () => {
  for (const sharp of [0.25, 1]) {
    const m = game("t20", 20);
    m.sharp = sharp;
    let spread = 0;
    while (!m.inn.isOver) {
      m.simBall();
      if (m.needOver) continue;
      const out = countOutside(m.inn.placements);
      assert.ok(out <= deepLimit(m.inn));
      if (!inPowerplay(m.inn)) spread = Math.max(spread, out);
    }
    assert.equal(spread, 5);
  }
});

test("simulated, the player's side is captained too: its field changes as the innings goes on", () => {
  const m = game("t20", 20, { innings: 2 }, "bowl");
  const seen = new Set();
  while (!m.inn.isOver) {
    m.simBall();
    seen.add(m.inn.preset);
  }
  assert.ok(seen.size >= 2, [...seen].join());
});

test("a player's fielder is held at the ring when the others out there are all that's allowed", () => {
  const { inn } = game("t20", 20, { innings: 2 }, "bowl");
  inn.setPreset("powerplay");
  const ring = inn.placements.findIndex((p) => !outsideRing(p.pos));
  const deep = inn.placements.findIndex((p) => outsideRing(p.pos));
  const wanted = fromBearing(40, 60);
  assert.ok(!outsideRing(allowedSpot(inn, ring, wanted)));
  assert.deepEqual(allowedSpot(inn, deep, wanted), wanted);
  inn.legal = 36;
  assert.deepEqual(allowedSpot(inn, ring, wanted), wanted);
});

test("score in one place and a man goes there: sooner for a sharper captain, and it's news once", () => {
  const covered = (sharp, balls) => {
    const m = game("t20", 20);
    m.startOver();
    m.inn.legal = 60;
    hits(m.inn, balls, 4, 82);
    setCaptainsField(m.inn, sharp);
    return m.inn;
  };
  const guarded = (inn) => inn.placements.some((p) => outsideRing(p.pos) && Math.abs(bearingOf(p.pos.x, p.pos.z) - 82) < 12);
  assert.ok(guarded(covered(1, 2)));
  assert.ok(!guarded(covered(0.25, 2)));
  assert.ok(guarded(covered(0.25, 7)));
  const inn = covered(1, 3);
  assert.equal(inn.fieldChange.to, "deep point");
  inn.fieldChange = null;
  setCaptainsField(inn, 1);
  assert.equal(inn.fieldChange, null);
});

test("what he hits, they stop bowling; and hitting elsewhere wins the gap back", () => {
  const m = game("t20", 20);
  m.startOver();
  const { inn } = m;
  const best = () => plansAgainst(inn, inn.striker, false, () => true)[0].plan.key;
  assert.equal(best(), "good");
  hits(inn, 4, 4, 10);
  assert.notEqual(best(), "good");
  assert.equal(hotAreas(inn, inn.striker, 6, 1)[0].bearing, 8);
  hits(inn, 12, 4, -80);
  assert.ok(Math.abs(hotAreas(inn, inn.striker, 6, 1)[0].bearing + 80) <= 8);
});

test("they only bowl to a plan once he's getting away from them, and never in a Test", () => {
  const own = { intent: { type: "seam", line: 9, length: 9, effort: "med" }, releaseError: 0 };
  const changed = (m, runs) => {
    m.startOver();
    hits(m.inn, 8, runs, 10);
    let n = 0;
    for (let i = 0; i < 40; i++) n += bowlToPlan(m.inn, own, 1, new Rng(i)).intent.line !== 9;
    return n;
  };
  assert.equal(changed(game("t20", 20), 0), 0);
  assert.ok(changed(game("t20", 20), 4) > 25);
  assert.equal(changed(game("test", 90, { test: true }), 4), 0);
});

test("a no-ball brings a free hit in limited overs, not in a Test", () => {
  for (const [m, free] of [
    [game("t20", 20), true],
    [game("test", 90, { test: true }), false],
  ]) {
    m.startOver();
    const { intent } = m.aiPlan();
    const d = { ...m.deliver(intent, 0), noBall: true };
    const play = m.resolve(intent, d, m.aiShot(d), false);
    for (let i = 0; !play.live.dead && i < 2000; i++) play.live.step(0.02);
    m.finish(play);
    assert.equal(m.inn.freeHit, free);
  }
});
