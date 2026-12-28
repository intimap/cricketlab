import test from "node:test";
import assert from "node:assert/strict";
import { endFrame, eventTime, keys, pressKey, releaseKey, shareSince, startFrame } from "../src/engine/input.js";
import { clearStick, endStickFrame, setStick, setStickPresent } from "../src/engine/analog.js";
import { updateButtons, updateFeet } from "../src/scenes/bat-controls.js";
import { controlsSetting, setControls } from "../src/scenes/bat-stick.js";
import { updateRunup } from "../src/scenes/match-input.js";
import { planRunup } from "../src/sim/runup.js";
import { act } from "../src/scenes/player-actions.js";

const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a}, not ${b}`);

/** Facing a ball, with frames `ms` long. `events`: [time (ms), what to do then]. Returns the shot. */
function face(ms, events, control = "buttons") {
  const was = controlsSetting();
  setControls(control);
  const cur = { delivery: { samples: [] }, t: 0 };
  const scene = {
    human: "bat", view: "close", closeEnd: "bat", screenTurn: 1, assist: "normal", now: 0, cur, inn: { legal: 0 },
    clock: () => cur.t, flash() {}, arrival: () => 0.9,
    commitSwing: (t, type, power, feet, variant, lifted, aim, gap) => (cur.shot = { t, type, feet, gap }),
    commitDefend: (t, foot, feet) => (cur.shot = { t, type: "defend", feet }),
    commitLeave() {},
  }; // prettier-ignore
  const left = [...events];
  for (let at = ms; at < 800 && !cur.shot; at += ms) {
    while (left.length && left[0][0] <= at) left.shift()[1]();
    startFrame(at, ms);
    cur.step = scene.dt = ms / 1000;
    cur.t += cur.step;
    scene.now += scene.dt;
    updateFeet(scene);
    updateButtons(scene);
    endFrame();
    endStickFrame();
  }
  for (const code of ["ArrowUp", "KeyS"]) releaseKey(code);
  endFrame();
  setControls(was);
  return cur.shot;
}

test("a shot is timed from the finger, not the frame: the same at 60, 30 and 20 a second", () => {
  for (const ms of [16.7, 33.3, 50]) {
    const shot = face(ms, [
      [121, () => pressKey("ArrowUp", 121)],
      [404, () => pressKey("KeyS", 404)],
    ]);
    near(shot.t, 0.404);
    near(shot.feet.from, 0.121);
    assert.equal(shot.feet.stride, "forward");
  }
});

test("stepping and swinging, the time between the two is the fingers' too", () => {
  for (const ms of [16.7, 50]) {
    const events = [
      [121, () => pressKey("ArrowUp", 121)],
      [404, () => pressKey("KeyS", 404)],
    ];
    near(face(ms, events, "step").gap, 0.283);
  }
});

test("a flick of the stick, out and back inside one slow frame, is still a shot", () => {
  setStickPresent("touch", true);
  const flick = [
    [210, () => setStick("touch", 0.1, -0.2, 210)],
    [222, () => setStick("touch", 0.1, -0.9, 222)],
    [234, () => clearStick("touch", 234)],
  ];
  const shot = face(50, flick, "step");
  assert.equal(shot.type, "drive");
  near(shot.t, 0.222);
  // The bat on the stick: back, then through.
  const swing = [
    [150, () => setStick("touch", 0, 0.7, 150)],
    [310, () => setStick("touch", 0, -0.6, 310)],
    [320, () => clearStick("touch", 320)],
  ];
  near(face(50, swing, "stick").t, 0.31);
  setStickPresent("touch", false);
});

test("bowling: a beat and a release land where the finger did", () => {
  const release = (ms, press) => {
    const runup = { ...planRunup("fast", "med", 1, () => 0.5), dur: 2 };
    const cur = { tRun: 0, intent: { effort: "med" }, runup, runupDur: 2, beats: [{ at: 1.2, error: null }] };
    const scene = {
      human: "bowl", assist: "normal", cur, inn: { legal: 0, bowler: { stamina: 1 } }, screenTurn: 1, now: 0, flash() {},
      match: { rng: { range: () => 0.2 } }, release: (error) => (cur.released = error),
    }; // prettier-ignore
    for (let at = ms; cur.released === undefined; at += ms) {
      for (const time of press) if (time > at - ms && time <= at) pressKey("Space", time);
      startFrame(at, ms);
      updateRunup(scene, ms / 1000);
      releaseKey("Space");
      endFrame();
    }
    return cur;
  };
  for (const ms of [16.7, 33.3, 50]) {
    const cur = release(ms, [1230, 2003]);
    near(cur.beats[0].error, 0.03, 1e-3);
    assert.equal(cur.released, 0, `${ms} ms a frame: ${cur.released}`);
  }
});

test("a press for a catch carries its own time", () => {
  const live = { t: 1.5 };
  act({ cur: { play: { live } }, now: 0, inn: { legal: 0 } }, { type: "catchPress", t: 1.47 });
  assert.equal(live.catchPressAt, 1.47);
});

test("an event that can't say when it was is taken as now, and one from before the last frame as a frame ago", () => {
  const now = performance.now();
  assert.ok(eventTime({ timeStamp: 1e15 }) >= now && eventTime({}) >= now && eventTime() >= now);
  startFrame(1000, 20);
  assert.equal(shareSince(900), 1);
  assert.equal(shareSince(1010), 0);
  assert.equal(shareSince(995), 0.25);
  assert.equal(keys.since("KeyQ"), 0);
});
