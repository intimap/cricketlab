// The ball through the air (sim/ball-flight.js): what spin and drag do to a hit ball.
import { test } from "node:test";
import assert from "node:assert/strict";
import { stepBall } from "../src/sim/ball-roll.js";

/** Where a shot lands: { x, z }, hit at `kmh` and `up` degrees with this spin. */
function carry({ kmh = 115, up = 35, spin = 0, side = 0, wind } = {}) {
  const v = kmh / 3.6;
  const a = (up * Math.PI) / 180;
  const b = { pos: { x: 0, y: 1, z: 0 }, vel: { x: 0, y: v * Math.sin(a), z: v * Math.cos(a) }, spin, side, bounced: false };
  for (let i = 0; i < 2000 && !b.bounced; i++) stepBall(b, 0.01, 1, wind);
  return b.pos;
}

test("backspin holds a lofted shot up and topspin drops it short, by metres not tens of them", () => {
  const plain = carry().z;
  const back = carry({ spin: -60 }).z;
  const top = carry({ spin: 60 }).z;
  assert.ok(back > plain + 1 && back < plain + 12, `${back} v ${plain}`);
  assert.ok(top < plain - 1 && top > plain - 14, `${top} v ${plain}`);
});

test("sidespin curls it, the same amount either way", () => {
  const right = carry({ side: 60 }).x;
  assert.ok(right > 1 && right < 15, `${right}`);
  assert.ok(Math.abs(right + carry({ side: -60 }).x) < 1e-6);
});
