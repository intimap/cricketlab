import test from "node:test";
import assert from "node:assert/strict";
import { AIM, bowlingChips, groundAt } from "../src/scenes/bowling-controls.js";
import { hudPlan } from "../src/scenes/hud-plan.js";
import { updateRunup } from "../src/scenes/match-input.js";
import { ASSIST } from "../src/scenes/assists.js";
import { projectClose } from "../src/render/camera.js";
import { planRunup } from "../src/sim/runup.js";
import { pressKey, releaseKey, endFrame } from "../src/engine/input.js";

test("dragging the aim lands it on the spot under the finger, and never past its reach", () => {
  for (const [line, length] of [
    [0.2, 6.5],
    [-0.4, 3],
    [0.9, 11],
  ]) {
    const p = projectClose(line, 0, length);
    const at = groundAt(p.x, p.y);
    assert.ok(Math.abs(at.line - line) < 0.02 && Math.abs(at.length - length) < 0.02, `${line}, ${length}`);
  }
  const far = groundAt(-900, -900);
  assert.ok(far.line >= AIM.line[0] && far.line <= AIM.line[1]);
  assert.ok(far.length >= AIM.length[0] && far.length <= AIM.length[1]);
});

const bowler = { stamina: 1, p: { bowl: { style: "fast", repertoire: ["seam", "outswing", "yorker"] } } };
const setting = (more) => ({
  human: "bowl",
  phase: "setup",
  inn: { bowler, currentBowler: 0, newBallAvailable: false },
  effort: "med",
  deliveryType: "seam",
  target: { line: 0.2, length: 6.5 },
  ...more,
});
const labels = (scene) => bowlingChips(scene).map((c) => c.label);

test("setting up: BOWL, the effort and the ball; its list opens by name; the new ball and the keeper only when there's something", () => {
  assert.deepEqual(labels(setting()), ["BOWL", "MEDIUM", "SEAM"]);
  assert.deepEqual(labels(setting({ fanOpen: true })), ["BOWL", "MEDIUM", "SEAM", "OUTSWING", "YORKER", "GO AROUND"]);
  const more = setting({ advice: { short: "YORKER", intent: { type: "yorker", effort: "high", line: 0, length: 1 } } });
  more.inn.newBallAvailable = true;
  assert.deepEqual(labels(more), ["BOWL", "MEDIUM", "SEAM", "NEW BALL", "KEEPER: YORKER"]);
  Object.assign(more, { deliveryType: "yorker", effort: "high", target: { line: 0, length: 1 } });
  assert.ok(!labels(more).some((l) => l.startsWith("KEEPER")), "taken");
});

test("a second beat tapped too late is only a missed beat: the ball isn't let go halfway in", () => {
  const runup = planRunup("fast", "med", 1);
  const beats = [0.5, 0.6].map((k) => ({ at: runup.dur * k, error: null }));
  const actions = [];
  const scene = setting({ phase: "runup", actions, screenTurn: 1, assist: "normal" });
  scene.cur = { runup, runupDur: runup.dur, beats, tRun: beats[1].at + 0.2, intent: { effort: "med" } };
  pressKey("Space");
  updateRunup(scene, 0);
  releaseKey("Space");
  endFrame();
  assert.equal(scene.cur.releaseMark, undefined);
});

test("never let go: on EASY a poor ball, otherwise a no-ball (past 0.14 s: sim/delivery.js)", () => {
  assert.ok(Math.max(...ASSIST.easy.forgotten) < 0.14);
  assert.ok(Math.min(...ASSIST.normal.forgotten) > 0.14 && Math.min(...ASSIST.hard.forgotten) > 0.14);
});

test("while the ball's live there's only the score and the play", () => {
  const scene = { inn: { bat: [{ eye: 0.3 }], striker: 0, pressure: 0 }, human: "bat" };
  const live = hudPlan({ ...scene, phase: "flight" });
  assert.deepEqual([live.score, live.strip, live.field, live.weather, live.face], [true, false, false, false, false]);
  const ready = hudPlan({ ...scene, phase: "ready" });
  assert.deepEqual([ready.score, ready.strip, ready.field, ready.face], [true, true, true, false]);
});
