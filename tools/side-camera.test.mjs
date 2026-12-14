// The side-on replay camera (render/venue/venue-cameras.js sideCamera) and when replays use it
// (scenes/replay-side.js): the pitch across the frame, the ground drawn through it, the parts it picks.
import test from "node:test";
import assert from "node:assert/strict";
import { sideCamera, sideWideCamera, tvCamera, SIDE } from "../src/render/venue/venue-cameras.js";
import { makePicture, drawGround } from "../src/render/venue/venue-raster.js";
import { sidePart, sideWindow, sideBroken } from "../src/scenes/replay-side.js";
import { PITCH_LENGTH } from "../src/sim/geometry.js";

test("side on, the pitch runs across the frame: the striker's end on the left, its middle where the camera aims", () => {
  const cam = sideWideCamera();
  const near = cam.project(0, 0, 0);
  const far = cam.project(0, 0, PITCH_LENGTH);
  const mid = cam.project(0, 0, PITCH_LENGTH / 2);
  assert.ok(near.x > 40 && near.x < 320 && far.x > 320 && far.x < 600, `${near.x} ${far.x}`);
  assert.ok(Math.abs(near.y - far.y) < 2, "level with each other");
  assert.ok(Math.abs(mid.y - SIDE.cy) < 0.5 && Math.abs(mid.x - SIDE.cx) < 0.5);
  // A batter (1.8 m) is tall enough at the replay's zoom for the jointed figure.
  assert.ok(near.s * 11.6 * 2 > 14);
  // And back again from the screen to the ground.
  const back = cam.unproject(far.x, far.y);
  assert.ok(Math.abs(back.z - PITCH_LENGTH) < 0.05 && Math.abs(back.x) < 0.5, JSON.stringify(back));
});

test("the ground is drawn through the side camera where each pixel really looks, and the TV camera's as before", () => {
  for (const cam of [sideCamera(0, 0.25), sideCamera(1, 0.25), tvCamera(0, 0.25)]) {
    const pic = makePicture(cam);
    let checked = 0;
    drawGround(pic, (x, z, footX, footZ, px, py, out) => {
      assert.ok(footX > 0 && footZ > 0);
      if ((px * 7 + py * 3) % 97 === 0) {
        const p = cam.project({ x, y: 0, z });
        assert.ok(Math.abs(p.x - (px + 0.5)) < 0.01 && Math.abs(p.y - (py + 0.5)) < 0.01, `${px},${py} -> ${p.x},${p.y}`);
        checked++;
      }
      out[0] = 1;
      return true;
    });
    assert.ok(checked > 20);
  }
});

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

test("the side-on window stays inside the frame and follows the ball down the pitch", () => {
  const frames = tape([{ t: 1.2, type: "bowled" }]);
  const part = sidePart(frames, { wicket: { how: "bowled" } });
  const xs = [];
  for (const f of frames) {
    const w = sideWindow(part, f, 1);
    const hw = 320 / w.zoom;
    const hh = 180 / w.zoom;
    assert.ok(w.cx - hw >= -1e-9 && w.cx + hw <= 640 + 1e-9 && w.cy - hh >= -1e-9 && w.cy + hh <= 360 + 1e-9);
    xs.push(w.cx);
  }
  assert.ok(xs[20] > xs[120], "from the bowler's end towards the striker's");
  const crease = sidePart(tape([{ t: 3, type: "runout", end: 0 }]), { wicket: { how: "runout" } });
  const w = sideWindow(crease, frames[0], 1);
  const stumps = sideWideCamera().project(0, 0, 0);
  assert.ok(Math.abs(stumps.x - w.cx) < 320 / w.zoom - 20, "the crease is in the picture");
});
