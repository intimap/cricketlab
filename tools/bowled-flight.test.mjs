// A bowled ball through the air (sim/bowled-flight.js): slowing, late swing and dip.
import { test } from "node:test";
import assert from "node:assert/strict";
import { simulateFlight, releaseFor, crossingAtZ, airTime, RELEASE_Z } from "../src/sim/bowled-flight.js";

const hand = { x: 0.4, y: 2.1, z: RELEASE_Z };
const still = { bounce: 0.5, paceKept: 0.9 };
const bowl = (move, speed = 36, line = 0.2, length = 6) => simulateFlight(releaseFor(hand, speed, line, length, move), move);

test("whatever is on it, the ball pitches where it was aimed", () => {
  for (const move of [still, { ...still, swing: 5, late: 0.6 }, { ...still, dip: 3 }, { ...still, dip: -1, swing: -4 }])
    for (const [speed, length] of [
      [23, 5],
      [36, 6],
      [40, 11],
      [36, 1],
    ]) {
      const at = bowl(move, speed, 0.2, length).pitchedAt;
      assert.ok(Math.abs(at.x - 0.2) < 0.02 && Math.abs(at.z - length) < 0.2, `${at.x} ${at.z} for ${length}`);
    }
});

test("the air slows it, and airTime agrees with the flight", () => {
  const { samples, bounceIndex, pitchedAt } = bowl(still);
  assert.ok(Math.abs(samples[bounceIndex - 1].vz) < 34);
  assert.ok(Math.abs(samples[bounceIndex].t - airTime(36, RELEASE_Z - pitchedAt.z)) < 0.01);
});

test("late swing holds its line, then goes: less by half way, as much by the pitch", () => {
  const moved = (late, z) => {
    const f = simulateFlight({ t: 0, ...hand, vx: 0, vy: 0.5, vz: -36 }, { ...still, swing: 5, late });
    return crossingAtZ(f.samples, z).x - hand.x;
  };
  assert.ok(moved(0.6, 13) < 0.7 * moved(0, 13));
  assert.ok(Math.abs(moved(0.6, 6.7) - moved(0, 6.7)) < 0.25 * moved(0, 6.7));
});

test("a ball with overspin is tossed higher for the same length, and comes down steeper", () => {
  const top = (f) => Math.max(...f.samples.slice(0, f.bounceIndex).map((s) => s.y));
  const down = (f) => f.samples[f.bounceIndex - 1].vy;
  const plain = bowl(still, 23, 0.2, 5);
  const dipper = bowl({ ...still, dip: 2 }, 23, 0.2, 5);
  assert.ok(top(dipper) > top(plain) && down(dipper) < down(plain));
});
