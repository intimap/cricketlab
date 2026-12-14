// The camera's punch on big moments (scenes/match-feedback.js) and the close camera tilting up after a
// skied ball (scenes/close-tilt.js): presentation only, so these check the shapes, not the match.
import test from "node:test";
import assert from "node:assert/strict";
import {
  createFeedback,
  hitStop,
  kick,
  pulse,
  pulseScale,
  slowMo,
  timeFactor,
  shakeOffset,
} from "../src/scenes/match-feedback.js";
import { tiltWanted, stepTilt, tiltPx } from "../src/scenes/close-tilt.js";
import { setCloseEnd, setFacing } from "../src/render/camera.js";

const size = (o) => (o ? Math.max(Math.abs(o.x), Math.abs(o.y)) : 0);

test("shakes come in sizes: stumps flying shake harder and longer than a sweet strike, and die away", () => {
  const fb = createFeedback();
  hitStop(fb, 0);
  assert.equal(size(shakeOffset(fb, 0.01)), 1);
  assert.equal(shakeOffset(fb, 0.2), null);
  kick(fb, 1, 3);
  assert.equal(size(shakeOffset(fb, 1.0)), 3);
  assert.ok(size(shakeOffset(fb, 1.3)) < 3, "dying away");
  assert.ok(shakeOffset(fb, 1.3), "still going after the strike's would have stopped");
  // A small kick doesn't cut a big one short.
  kick(fb, 1.05, 1);
  assert.ok(size(shakeOffset(fb, 1.06)) >= 2);
});

test("a pulse pushes the picture in fast and eases back out", () => {
  const fb = createFeedback();
  assert.equal(pulseScale(fb, 0), 1);
  pulse(fb, 0, 0.05);
  const peak = pulseScale(fb, 0.06);
  assert.ok(Math.abs(peak - 1.05) < 0.002, `peak ${peak}`);
  assert.ok(pulseScale(fb, 0.03) > 1 && pulseScale(fb, 0.15) < peak && pulseScale(fb, 0.15) > 1);
  assert.equal(pulseScale(fb, 0.3), 1);
});

test("a catch slows the ball for a beat, then it's back to full speed", () => {
  const fb = createFeedback();
  assert.equal(timeFactor(fb, 0), 1);
  slowMo(fb, 0);
  const middle = timeFactor(fb, 0.35);
  assert.ok(middle < 0.4, `slowest ${middle}`);
  assert.ok(timeFactor(fb, 0.1) > middle && timeFactor(fb, 0.1) < 1);
  assert.equal(timeFactor(fb, 0.8), 1);
});

test("the close camera tilts up after a skied ball, and back down once it's come down", () => {
  setCloseEnd(false);
  setFacing(1);
  const live = { dead: false, ball: { pos: { x: 2, y: 1, z: 8 }, held: -1, throwing: null } };
  const scene = { view: "close", cur: { contactDone: true, play: { live } } };
  assert.equal(tiltWanted(scene), 0, "along the ground: no tilt");
  live.ball.pos = { x: 4, y: 26, z: 18 };
  assert.ok(tiltWanted(scene) > 20, `skied: ${tiltWanted(scene)}`);
  for (let i = 0; i < 60; i++) stepTilt(scene, 1 / 60);
  assert.ok(tiltPx(scene) > 20);
  live.dead = true;
  for (let i = 0; i < 90; i++) stepTilt(scene, 1 / 60);
  assert.equal(tiltPx(scene), 0);
});
