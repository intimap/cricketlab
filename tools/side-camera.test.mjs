// The side-on replay camera (render/venue/venue-cameras.js sideCamera) and when replays use it
// (scenes/replay-side.js): the pitch across the frame, the ground drawn through it, the parts it picks.
import test from "node:test";
import assert from "node:assert/strict";
import { sidePart, sideBroken } from "../src/scenes/replay-side.js";

/** A taped ball: frames each 1/30 s with the sim's time, the release at 0.5 s and `events` as the sim emitted them. */
function tape(events, { throwing = null } = {}) {
  const frames = [];
  const live = { events, ball: { pos: { x: 0, y: 0.5, z: 10 } } };
  for (let i = 0; i < 150; i++) {
    const t = i / 30;
    const ball = {
      pos: { x: 0, y: 0.5, z: Math.max(0, 18 - t * 8) },
      throwing: throwing && t > throwing[0] && t < throwing[1] ? {} : null,
    };
    frames.push({ now: 100 + t, phase: t < 0.5 ? "runup" : "flight", cur: { play: { live: { ...live, t, ball } } } });
  }
  return frames;
}

test("replays go side on for the line decisions and the lbws, not for a six", () => {
  const runout = sidePart(tape([{ t: 3, type: "runout", end: 1 }]), { wicket: { how: "runout" } });
  assert.equal(runout.focus.end, 1);
  assert.ok(runout.from < 103 && runout.to > 103);
  assert.deepEqual(sideBroken(runout, 102.9), [false, false]);
  assert.deepEqual(sideBroken(runout, 103.1), [false, true]);

  const near = sidePart(tape([{ t: 2, type: "throw", end: 0 }], { throwing: [2, 2.7] }), { nearRunout: { shy: true } });
  assert.equal(near.focus.end, 0);
  assert.ok(Math.abs(near.focus.at - 102.7) < 0.05, String(near.focus.at));
  assert.deepEqual(sideBroken(near, 104), [false, false], "a near miss leaves them standing");

  const lbw = sidePart(tape([{ t: 1.2, type: "lbw" }]), { wicket: { how: "lbw" } });
  assert.ok(lbw.focus.ball && lbw.from < 100.5 && lbw.to > 101.2);

  assert.equal(sidePart(tape([{ t: 2, type: "six" }]), { boundary: 6 }), null);
  assert.equal(sidePart(tape([{ t: 2, type: "dead" }]), { wicket: { how: "caught" } }), null);
});
