import test from "node:test";
import assert from "node:assert/strict";
import { pressKey, releaseKey, endFrame } from "../src/engine/input.js";
import { setStick, clearStick, setStickPresent } from "../src/engine/analog.js";
import { GAP, swingFrom } from "../src/sim/step-swing.js";
import { stepsFor, lessonOf, judge } from "../src/sim/lessons.js";
import { NORMAL_CHARGE } from "../src/sim/batting.js";
import { updateFeet, updateButtons } from "../src/scenes/bat-controls.js";
import { controlsSetting, setControls } from "../src/scenes/bat-stick.js";
import { matchPad, BAT_STEP_PAD } from "../src/scenes/pad-bindings.js";
import { readPush, stepGauge } from "../src/scenes/step-swing.js";
import { commitSwing } from "../src/scenes/match-input.js";
import { strikerStroke } from "../src/scenes/batter-pose.js";
import { solveBatterSkeleton } from "../src/render/batter/batter-skeleton.js";
import { SWING_TIME } from "../src/sim/batting.js";
import { worstJolt } from "./batter-snaps.mjs";

const DT = 0.02;
function fakeScene(assist = "normal") {
  const scene = {
    human: "bat",
    view: "close",
    closeEnd: "bat",
    screenTurn: 1,
    assist,
    now: 0,
    commits: [],
    inn: { legal: 0 },
    cur: { delivery: { samples: [] }, t: 0 },
    clock: () => scene.cur.t,
    flash: () => {},
    arrival: () => 0.9,
    commitSwing: (t, shot, power, feet, variant, lifted, aim, gap) =>
      scene.commits.push((scene.cur.shot = { type: shot, t, power, variant, lifted, gap })),
    commitDefend: () => scene.commits.push((scene.cur.shot = { type: "defend" })),
    commitLeave: () => scene.commits.push((scene.cur.shot = { type: "leave" })),
  };
  return scene;
}
function run(scene, frames) {
  for (let i = 0; i < frames; i++) {
    updateFeet(scene);
    updateButtons(scene);
    endFrame();
    scene.cur.t += DT;
    scene.now += DT;
  }
}
/** Step (hold `way`), wait `frames`, press `button`. */
function stepThen(scene, way, frames, button = "KeyS") {
  if (way) pressKey(way);
  run(scene, frames);
  pressKey(button);
  run(scene, 1);
  releaseKey(button);
  if (way) releaseKey(way);
  endFrame();
  return scene.commits[0];
}

test("a new player bats with STEP AND SWING", () => assert.equal(controlsSetting(), "step"));

test("the bigger the gap the bigger the swing, up to a full one; then no more, and it goes loose", () => {
  let last = -1;
  for (let gap = 0; gap <= GAP.full; gap += 0.02) {
    const { charge } = swingFrom(gap);
    assert.ok(charge >= last);
    last = charge;
  }
  assert.equal(swingFrom(0).charge, 0);
  assert.ok(Math.abs(swingFrom(GAP.normal).charge - NORMAL_CHARGE) < 0.05, "the middle is the usual shot");
  assert.equal(swingFrom(1.5).charge, swingFrom(GAP.full).charge);
  assert.ok(swingFrom(0).window > swingFrom(GAP.normal).window && swingFrom(GAP.normal).window > swingFrom(GAP.full).window);
  assert.ok(swingFrom(1).window < swingFrom(GAP.stale).window);
  assert.ok(swingFrom(0).soft > 0 && swingFrom(GAP.normal).soft === 0);
});

test("the shot carries the time since the first step, any way; no step is a poke", () => {
  assert.equal(stepThen(fakeScene(), null, 10).gap, 0);
  for (const way of ["ArrowUp", "ArrowDown", "ArrowRight"]) {
    const { gap, lifted } = stepThen(fakeScene(), way, 10);
    assert.ok(Math.abs(gap - 10 * DT) < 1e-9, `${way}: ${gap}`);
    assert.equal(lifted, true);
  }
});

test("a big gap slogs a sweep, and Shift does nothing", () => {
  assert.equal(stepThen(fakeScene(), "ArrowUp", 20, "KeyD").variant, "slog");
  assert.equal(stepThen(fakeScene(), "ArrowUp", 5, "KeyD").variant, null);
  const scene = fakeScene();
  pressKey("ShiftLeft");
  assert.equal(stepThen(scene, "ArrowUp", 5).power, false);
  releaseKey("ShiftLeft");
  endFrame();
});

test("a block needs no step, and takes nothing from one", () => {
  assert.equal(stepThen(fakeScene(), "ArrowUp", 20, "KeyA").type, "defend");
});

test("the right stick swings: up attacks, down blocks, out to a side sweeps, once from the middle", () => {
  const push = (x, y) => readPush({ centred: true }, { x, y });
  assert.deepEqual(push(0, -0.9), { button: "attack", side: 0 });
  assert.deepEqual(push(0.1, 0.9), { button: "defend", side: 0 });
  assert.deepEqual(push(-0.9, 0.2), { button: "improvise", side: -1 });
  const held = {};
  assert.equal(readPush(held, { x: 0, y: -1 }), null, "held since before the ball: nothing");
  readPush(held, { x: 0, y: 0 });
  assert.equal(readPush(held, { x: 0, y: -1 }).button, "attack");

  setStickPresent("test", true);
  const scene = fakeScene();
  pressKey("ArrowUp");
  run(scene, 10);
  setStick("test", 0, -1);
  run(scene, 1);
  clearStick("test");
  releaseKey("ArrowUp");
  endFrame();
  setStickPresent("test", false);
  assert.equal(scene.commits[0].type, "drive");
  assert.ok(Math.abs(scene.commits[0].gap - 0.2) < 1e-9);
});

test("a pad's power buttons do nothing here", () => {
  assert.equal(matchPad({ phase: "flight", human: "bat" }), BAT_STEP_PAD);
  assert.equal(BAT_STEP_PAD[5], undefined);
  assert.equal(BAT_STEP_PAD[3], "KeyW");
});

test("the committed shot is the gap's: power, timing window and soft hands", () => {
  const shotOf = (gap) => {
    const scene = {
      ...fakeScene(),
      match: { resolve: () => ({}) },
      inn: { striker: 0, bat: [{ p: {} }] },
    };
    commitSwing(scene, 0.5, "drive", false, { stride: "forward", across: 0, from: 0 }, null, true, null, gap);
    return scene.cur.shot;
  };
  const poke = shotOf(0.02);
  const full = shotOf(0.4);
  assert.ok(poke.charge < full.charge && poke.windowMult > full.windowMult && poke.soft > 0 && !full.soft);
  assert.equal(shotOf(null).charge, NORMAL_CHARGE);
});

test("the gauge fills with the gap, names the swing, and isn't there on HARD", () => {
  const easy = fakeScene("easy");
  stepThen(easy, "ArrowUp", 20);
  assert.equal(stepGauge(easy).name, "FULL SWING");
  assert.equal(stepGauge(easy).size, 1);
  const hard = fakeScene("hard");
  stepThen(hard, "ArrowUp", 20);
  assert.equal(stepGauge(hard), null);
});

test("the lesson teaches the gap, to those who bat with it", () => {
  const ids = (stepping) => stepsFor(lessonOf("batting"), false, stepping).map((s) => s.id);
  assert.ok(ids(true).includes("poke") && ids(true).includes("big"));
  assert.ok(!ids(false).includes("poke") && !ids(false).includes("big"));
  const ball = { shot: "drive", touched: true, timing: 0 };
  assert.equal(judge({ wants: "poke" }, { ...ball, gap: 0.05 }).ok, true);
  assert.equal(judge({ wants: "poke" }, { ...ball, gap: 0.4 }).why, "tooBig");
  assert.equal(judge({ wants: "big" }, { ...ball, gap: 0.1 }).why, "tooSmall");
});

const ARRIVE = 0.5;
const JOINTS = ["head", "chest", "pelvis", "topHand", "batToe", "frontFoot", "backFoot", "frontKnee", "backKnee", "frontElbow"];
/** The striker's joints through a ball played `gap` s after the step (null: none), as it's played or as it's replayed. */
function strokeFrames(type, gap, replay, stride = "forward") {
  const inn = { striker: 0, bat: [{ p: { bat: { footwork: 0.5 } } }] };
  const scene = { human: "bat", now: 0, arrival: () => ARRIVE, inn };
  const press = type === "leave" ? ARRIVE + 0.05 : ARRIVE - (SWING_TIME[type] ?? 0.12);
  const loadedAt = gap === null ? undefined : press - gap;
  const samples = [
    { x: 0, y: 0.7, z: 20 },
    { x: 0, y: 0.5, z: 0 },
  ];
  const cur = { delivery: { pitchedAt: { z: 5 }, samples, speed: 36 }, lineAtBat: 0, stickLift: 0, shot: null, feet: null };
  Object.assign(cur, { swingAt: null, backliftAt: null, swingType: null, defendAt: null, leaveAt: null, stepping: true });
  const feet = { stride, across: 0, from: loadedAt ?? press };
  const step = () => Object.assign(cur, { loadedAt, feet });
  const commit = () => {
    if (type === "leave") Object.assign(cur, { leftAt: press, leaveAt: ARRIVE - 0.22 });
    else if (type === "defend") cur.defendAt = press;
    else Object.assign(cur, { swingType: type, swingAt: press, backliftAt: press - 0.14, stepped: { gap: gap ?? 0 } });
    cur.shot = { type, charge: swingFrom(gap ?? 0).charge, feet };
  };
  if (replay) [step, commit].forEach((f) => f());
  const frames = [];
  for (let t = 0; t <= 1.1; t += 1 / 60) {
    if (t >= loadedAt && cur.loadedAt === undefined) step();
    if (t >= press && !cur.shot) commit();
    scene.now = t;
    const s = solveBatterSkeleton(strikerStroke(scene, cur, t, false).pose);
    frames.push({ t, joints: JOINTS.map((j) => s[j]) });
  }
  return frames;
}

test("every shot comes down from where the step took the bat, with no jump, and replays as it was played", () => {
  const strokes = [
    ["drive"],
    ["loft"],
    ["cutpull", "back"],
    ["sweep"],
    ["reverseSweep"],
    ["ramp", "back"],
    ["defend"],
    ["leave"],
  ];
  for (const [type, stride] of strokes)
    for (const gap of [null, 0.04, 0.1, 0.2, 0.4]) {
      const live = strokeFrames(type, gap, false, stride);
      const { jolt, t, joint } = worstJolt(live);
      assert.ok(jolt < 85, `${type} ${gap}: jolt ${jolt.toFixed(1)} at ${t.toFixed(2)}s (${joint})`);
      if (gap !== null) assert.deepEqual(strokeFrames(type, gap, true, stride), live, `${type} ${gap}`);
    }
});

test("the bat goes higher the longer he's had, and a poke stops short after", () => {
  const toe = (frames, at) => frames[Math.round(at * 60)].joints[4].y;
  const height = (gap) =>
    Math.min(
      ...strokeFrames("drive", gap, false)
        .slice(0, 25)
        .map((f) => f.joints[4].y),
    );
  assert.ok(height(0.4) > height(0.2) && height(0.2) > height(0.06));
  assert.ok(toe(strokeFrames("drive", 0.4, false), 0.8) > toe(strokeFrames("drive", 0.02, false), 0.8) + 40);
});

test.after(() => setControls("step"));
