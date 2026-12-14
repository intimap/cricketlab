// The innings' charts: every ball kept, shots with where they got to, the filters and the side split.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Match } from "../src/sim/match.js";
import { Rng } from "../src/sim/rng.js";
import { australia, england } from "../src/sim/teams.js";
import { chartFilters, chartBalls, wagonShots, sideSplit, insideRope } from "../src/sim/innings-charts.js";
import { BOUNDARY, MID_PITCH, distFromCentre } from "../src/sim/geometry.js";

function play(seed, overs = 20) {
  const m = new Match(australia(), england(), "green", overs, new Rng(seed), "bat", {});
  while (!m.inn.isOver) m.simBall();
  return m.inn;
}

test("every ball goes on the chart, and boundaries reach the rope", () => {
  const inn = play(3);
  assert.equal(inn.chart.filter((b) => !b.extra).length, inn.legal);
  const fours = inn.chart.filter((b) => b.boundary === 4);
  assert.ok(fours.length > 0);
  for (const b of fours) assert.ok(distFromCentre(b.reach.x, b.reach.z) > BOUNDARY - 3, "a four reaches the rope");
  // Runs off the bat came from somewhere.
  for (const b of inn.chart) if (b.runs > 0) assert.ok(b.reach, "a scoring shot has an end point");
});

test("the filters split the innings by batter and by bowler", () => {
  const inn = play(5);
  const filters = chartFilters(inn);
  assert.equal(filters[0].kind, "all");
  const byBat = filters.filter((f) => f.kind === "bat").reduce((n, f) => n + chartBalls(inn, f).length, 0);
  const byBowl = filters.filter((f) => f.kind === "bowl").reduce((n, f) => n + chartBalls(inn, f).length, 0);
  assert.equal(byBat, inn.chart.length);
  assert.equal(byBowl, inn.chart.length);
  const { off, leg } = sideSplit(inn.chart);
  const offBat = inn.chart.reduce((n, b) => n + b.runs, 0);
  assert.equal(off + leg, offBat);
  assert.ok(wagonShots(inn.chart).every((b) => b.runs > 0 || b.wicket));
});

test("a six is drawn at the rope", () => {
  const p = insideRope({ x: 0, z: MID_PITCH + 90 });
  assert.ok(Math.abs(distFromCentre(p.x, p.z) - BOUNDARY) < 1e-9);
});
