// The striker opens up to a ball on his legs, before he plays it, and stays side-on for the rest.
import test from "node:test";
import assert from "node:assert/strict";
import { linedUp, lineSeen, openTo } from "../src/scenes/batter-line.js";
import { solveBatterSkeleton } from "../src/render/batter/batter-skeleton.js";
import { BATTER_POSES } from "../src/render/batter/batter-rig.js";

const ARRIVE = 0.5;
const scene = { arrival: () => ARRIVE };
/** A ball let go at `from` (m, + off), heading for `line`; from `turnsAt` s it heads for `then` instead. */
function ball(line, { from = 0.3, turnsAt = Infinity, then = line } = {}) {
  const at = (t) => from + ((line - from) * t) / ARRIVE;
  const samples = Array.from({ length: 61 }, (_, i) => {
    const t = i / 100;
    const x = t <= turnsAt ? at(t) : at(turnsAt) + ((then - at(turnsAt)) * (t - turnsAt)) / (ARRIVE - turnsAt);
    return { t, x, y: 0.5, z: 20 - (18.1 * t) / ARRIVE };
  });
  return { delivery: { samples } };
}

test("outside off or at the stumps he keeps his stance; on his legs he's opened up before it gets there", () => {
  for (const line of [0.5, 0.2, 0]) for (const t of [0.1, 0.3, 0.5]) assert.equal(openTo(scene, ball(line), t), 0);
  assert.equal(openTo(scene, ball(-0.35), 0), 0, "not before it's bowled");
  assert.ok(openTo(scene, ball(-0.35), 0.35) > 0.95);
  assert.ok(openTo(scene, ball(-0.15), 0.35) > 0.1 && openTo(scene, ball(-0.15), 0.35) < 0.9, "part of the way to one between");
  assert.equal(openTo(scene, ball(-0.35), 1.5), 0, "back in his stance after");
});

test("he goes on what he can see: one that ducks in late is read late", () => {
  const late = ball(0.1, { turnsAt: 0.32, then: -0.4 });
  assert.ok(Math.abs(lineSeen(late.delivery.samples, 0.2) - 0.1) < 0.02);
  assert.equal(openTo(scene, late, 0.3), 0);
  assert.ok(openTo(scene, late, 0.48) > 0.9);
});

test("moving a long way across to leg, the same ball isn't on his legs", () => {
  const cur = { ...ball(-0.3), footwork: -0.4 };
  assert.ok(openTo(scene, cur, 0.4) < openTo(scene, ball(-0.3), 0.4));
});

test("his front foot steps across, off the ground on the way and planted once he's there", () => {
  assert.ok(linedUp(scene, ball(-0.35), 0.17).openLift > 2);
  for (const t of [0, 0.3, 0.5, 0.8, 1.5]) assert.ok(linedUp(scene, ball(-0.35), t).openLift < 0.01, `planted at ${t}`);
  const pose = { ...BATTER_POSES.trigger, open: 0.5 };
  assert.ok(solveBatterSkeleton({ ...pose, openLift: 5 }).frontFoot.y > solveBatterSkeleton(pose).frontFoot.y + 4);
});

test("a sweep gets round its own way", () => {
  assert.equal(openTo(scene, { ...ball(-0.35), swingType: "sweep", swingAt: 0.35 }, 0.5), 0);
});

test("opened up, his hips, chest and front foot come round, on legs the same length", () => {
  const shut = solveBatterSkeleton(BATTER_POSES.trigger);
  const open = solveBatterSkeleton({ ...BATTER_POSES.trigger, open: 1 });
  assert.ok(shut.hipTurn - open.hipTurn > 0.8 && shut.shoulderTurn - open.shoulderTurn > 0.5);
  assert.ok(open.frontFoot.x < shut.frontFoot.x - 15 && open.frontToeYaw > 0.8);
  assert.ok(Math.abs(open.backFoot.x - shut.backFoot.x) < 0.01, "the back foot turns where it is");
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  assert.ok(Math.abs(far(open.frontHip, open.frontKnee) - far(shut.frontHip, shut.frontKnee)) < 0.01);
});
