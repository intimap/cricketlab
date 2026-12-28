import test from "node:test";
import assert from "node:assert/strict";
import { Pace } from "../src/engine/pace.js";

/**
 * Play `seconds` on a machine that takes `cost(size, kind)` ms a frame on a 60 a second screen: balls of 6 s, the last 2 of
 * them from the moving camera, then 3 s between. Returns every change: { size, at (s), free }.
 */
function play(pace, cost, seconds, hz = 60) {
  const changes = [];
  for (let t = 0; t < seconds * 1000; ) {
    const at = (t / 1000) % 9;
    const kind = at > 4 && at < 6 ? "moving" : "still";
    const tick = 1000 / hz;
    const gap = Math.ceil(cost(pace.size, kind) / tick - 0.01) * tick;
    t += gap;
    const size = pace.tick(gap, kind, at >= 6);
    if (size !== null) changes.push({ size, at: t / 1000, free: at >= 6 });
  }
  return changes;
}

test("a slow machine gets a smaller picture, and one it can keep up with, changed only between balls", () => {
  const pace = new Pace(1, 5);
  const changes = play(pace, (size) => [60, 40, 25, 14, 8][size], 40);
  assert.equal(pace.size, 3);
  assert.ok(changes.length && changes.every((c) => c.free));
});

test("a machine too slow to manage 10 a second steps down too", () => {
  const pace = new Pace(0, 3);
  play(pace, (size) => [150, 90, 40][size], 60);
  assert.equal(pace.size, 2);
});

test("a camera that moves counts: smooth for the bowler's not enough", () => {
  const pace = new Pace(0, 4);
  play(pace, (size, kind) => (kind === "moving" ? [50, 40, 30, 15] : [15, 12, 10, 8])[size], 60);
  assert.equal(pace.size, 3);
});

test("with time to spare the picture grows again, and seldom tries what was too much", () => {
  const pace = new Pace(4, 5);
  const cost = (size) => [60, 30, 14, 10, 6][size];
  play(pace, cost, 90);
  assert.equal(pace.size, 2);
  const later = play(pace, cost, 600);
  assert.ok(later.length <= 10, `${later.length} changes in ten minutes`);
  const quiet = new Pace(3, 5);
  for (let i = 0; i < 5000; i++) assert.equal(quiet.tick(19.5), null);
});

test("a quick machine left on the smallest picture is back at the biggest within half a minute", () => {
  const pace = new Pace(3, 4);
  play(pace, () => 8, 30);
  assert.equal(pace.size, 0);
});

test("slow at every size: all of them tried, never back to the biggest, and tried again now and then", () => {
  const pace = new Pace(0, 4);
  const sizes = play(pace, () => 33, 60).map((c) => c.size);
  assert.deepEqual(sizes, [1, 2, 3, 1]);
  // Three minutes on, the phone's cooled down.
  const later = play(pace, () => 14, 400);
  assert.ok(later.length && pace.size === 0, `${pace.size}`);
});

test("slow at every size, but some less than others: the best of them", () => {
  const pace = new Pace(0, 4);
  play(pace, (size) => [90, 80, 45, 45][size], 90);
  assert.equal(pace.size, 2);
  const seldom = play(pace, () => 33, 1800).length;
  assert.ok(seldom <= 25, `${seldom} changes in half an hour`);
});

test("a pause isn't a slow frame", () => {
  const pace = new Pace(1, 3);
  for (let i = 0; i < 200; i++) assert.equal(pace.tick(900), null);
});
