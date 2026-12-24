// The ball through the air (sim/ball-flight.js): what spin and drag do to a hit ball.
import { test } from "node:test";
import assert from "node:assert/strict";
import { stepBall } from "../src/sim/ball-roll.js";
import { rollWeather } from "../src/sim/weather.js";
import { windInOver, windKmh } from "../src/sim/wind.js";
import { Rng } from "../src/sim/rng.js";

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

test("a wind behind a lofted shot carries it on, one in its face holds it up", () => {
  const still = carry().z;
  const gain = carry({ wind: { x: 0, z: 4 } }).z - still;
  const loss = still - carry({ wind: { x: 0, z: -4 } }).z;
  assert.ok(gain > 1.5 && gain < 10 && loss > 1.5 && loss < 10, `${gain} ${loss}`);
  assert.ok(carry({ wind: { x: 4, z: 0 } }).x > 1.5);
});

test("the wind is rolled with the day, turns round with the ends, and is still without weather", () => {
  const w = rollWeather(new Rng(3), "tussock");
  const kmh = windKmh(w.wind);
  assert.ok(kmh >= 0 && kmh < 40, `${kmh}`);
  const [first, second] = [windInOver(w, 0), windInOver(w, 1)];
  assert.ok(first.x === -second.x && first.z === -second.z);
  assert.equal(windInOver(null, 0), null);
});
