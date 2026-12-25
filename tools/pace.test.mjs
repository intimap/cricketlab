import test from "node:test";
import assert from "node:assert/strict";
import { Pace } from "../src/engine/pace.js";

/** Play `seconds` on a machine that takes `cost(size)` ms a frame on a 60 a second screen, with a cut every 5 s. */
function play(pace, cost, seconds, hz = 60) {
  const changes = [];
  let t = 0;
  let cut = 0;
  while (t < seconds * 1000) {
    const tick = 1000 / hz;
    const gap = Math.ceil(cost(pace.size) / tick - 0.01) * tick;
    t += gap;
    const isCut = t - cut > 5000;
    if (isCut) cut = t;
    const size = pace.tick(gap, isCut);
    if (size !== null) changes.push(size);
  }
  return changes;
}

test("a slow machine gets a smaller picture, within seconds, and one it can keep up with", () => {
  const pace = new Pace(1, 5);
  const cost = (size) => [60, 40, 25, 14, 8][size];
  play(pace, cost, 8);
  assert.equal(pace.size, 3);
});

test("a machine too slow to manage 10 a second steps down too", () => {
  const pace = new Pace(0, 3);
  assert.ok(play(pace, (size) => [150, 90, 40][size], 30).length >= 2);
  assert.equal(pace.size, 2);
});

test("with time to spare the picture grows again, only on a cut, and seldom tries what was too much", () => {
  const pace = new Pace(4, 5);
  const cost = (size) => [60, 30, 14, 10, 6][size];
  play(pace, cost, 60);
  assert.equal(pace.size, 2);
  const later = play(pace, cost, 600);
  assert.ok(later.length <= 10, `${later.length} changes in ten minutes`);
  const quiet = new Pace(3, 5);
  for (let i = 0; i < 5000; i++) assert.equal(quiet.tick(16.7), null);
});

test("where a smaller picture is no quicker, it goes back to the good one and stays", () => {
  const pace = new Pace(1, 5);
  play(pace, () => 33, 30);
  assert.equal(pace.size, 1);
  assert.ok(pace.still);
});

test("a pause isn't a slow frame", () => {
  const pace = new Pace(1, 3);
  for (let i = 0; i < 200; i++) assert.equal(pace.tick(900), null);
});
