import test from "node:test";
import assert from "node:assert/strict";
import { reviewOutcome, trackedPath, trackingChecks, missedBy, alongPath } from "../src/sim/ball-tracking.js";
import { inPicture } from "../src/scenes/review-show.js";
import { SHOW } from "../src/render/review/review-times.js";

/** A straight ball: from `x0` at the bowler's end to `x1` at the stumps, `y` high there. */
function play({ x0 = 0.3, x1 = 0, y = 0.4, note = "", pitched = { x: 0.05, z: 6 }, struckX = 0, type = "drive" }) {
  const samples = [];
  for (let i = 0; i <= 70; i++) {
    const z = 18 - i * 0.29;
    samples.push({ t: i / 100, x: x1 + ((x0 - x1) * z) / 18, y: Math.max(0.04, y + z * 0.05), z });
  }
  const struck = samples.findIndex((s) => s.z < 1.5);
  return {
    delivery: { samples, pitchedAt: pitched, bounceIndex: 40 },
    res: { lbwNote: note, start: { t: samples[struck].t, pos: { ...samples[struck], x: struckX } } },
    shot: { type },
  };
}
const words = (p, verdict = "notOut") => trackingChecks(p, { verdict }).map((c) => `${c.value} ${c.tone}`);

test("a plumb one reads in line, in line, hitting", () => {
  assert.deepEqual(words(play({}), "out"), ["IN LINE out", "IN LINE out", "HITTING out"]);
});

test("each thing that saves the batter is shown as what saved them", () => {
  assert.equal(words(play({ pitched: { x: -0.4, z: 6 }, note: "pitched outside leg" }))[0], "OUTSIDE LEG safe");
  assert.equal(words(play({ struckX: 0.3, note: "outside the line" }))[1], "OUTSIDE OFF safe");
  assert.equal(words(play({ struckX: 0.3, type: "leave" }), "out")[1], "OUTSIDE, NO SHOT out");
  assert.equal(words(play({ note: "too far down the pitch" }))[1], "TOO FAR DOWN safe");
  assert.equal(words(play({ y: 1.1, note: "going over the top" }))[2], "GOING OVER safe");
  assert.equal(words(play({ x1: -0.4, note: "missing" }))[2], "MISSING safe");
  assert.equal(words(play({ x1: 0.12 }), "umpiresCall")[2], "UMPIRE'S CALL call");
  assert.equal(words(play({ pitched: null }))[0], "FULL TOSS out");
});

test("the path stops in the stumps when it hits, and goes on past them when it misses", () => {
  const hit = trackedPath(play({}), { verdict: "out" });
  assert.equal(hit.end, "hit");
  assert.ok(hit.points.at(-1).z > 0 && hit.gap === null);
  const clip = trackedPath(play({ x1: 0.12 }), { verdict: "umpiresCall" });
  assert.equal(clip.end, "clip");
  const miss = trackedPath(play({ x1: -0.4 }), { verdict: "notOut" });
  assert.equal(miss.end, "miss");
  assert.ok(miss.points.at(-1).z < -0.5);
  for (const { points, struck, ends } of [hit, clip, miss]) {
    assert.ok(points.every((p, i) => i === 0 || (p.t > points[i - 1].t && p.z < points[i - 1].z)));
    assert.ok(points[0].t < struck && struck < ends);
  }
  assert.ok(Math.abs(alongPath(miss, miss.at.t).z) < 0.05);
});

test("a miss is measured edge to edge, whichever way it went", () => {
  const past = missedBy({ x: -0.25, y: 0.3 });
  assert.equal(past.way, "past");
  assert.equal(past.side, -1);
  assert.ok(Math.abs(past.metres - 0.1) < 1e-9);
  const over = missedBy({ x: 0, y: 0.9 });
  assert.equal(over.way, "over");
  assert.ok(Math.abs(over.metres - 0.153) < 1e-9);
});

test("reviews: won, lost, and kept on umpire's call", () => {
  const is = (onField, by, verdict) => reviewOutcome({ onField, by, verdict });
  assert.deepEqual(is(true, "bat", "notOut"), { out: false, changed: true, won: true, lost: false });
  assert.deepEqual(is(true, "bat", "out"), { out: true, changed: false, won: false, lost: true });
  assert.deepEqual(is(false, "bowl", "out"), { out: true, changed: true, won: true, lost: false });
  assert.deepEqual(is(false, "bowl", "notOut"), { out: false, changed: false, won: false, lost: true });
  assert.deepEqual(is(true, "bat", "umpiresCall"), { out: true, changed: false, won: false, lost: false });
  assert.deepEqual(is(false, "bowl", "umpiresCall"), { out: false, changed: false, won: false, lost: false });
});

test("the camera never loses the ball once it's off from the pad, either way round", () => {
  for (const [p, verdict] of [
    [{}, "out"],
    [{ x1: 0.12 }, "umpiresCall"],
    [{ x1: -0.4 }, "notOut"],
    [{ y: 0.95 }, "notOut"],
  ])
    for (const w of [1, -1]) {
      const path = trackedPath(play(p), { verdict });
      const show = { path, w, side: Math.sign(path.at.x * w) || 1 };
      for (let t = SHOW.off; t < SHOW.arrives + 0.6; t += 0.05) assert.ok(inPicture(show, t), JSON.stringify([p, w, t]));
    }
});
