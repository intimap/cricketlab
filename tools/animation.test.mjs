import test from "node:test";
import assert from "node:assert/strict";
import * as signals from "../src/render/rig/figure-signals.js";
import { cadenceAt, gait } from "../src/render/rig/figure-gait.js";
import { bowlerAction, actionTimes } from "../src/render/bowler/bowler-action.js";
import { newBatterLook, outBatterLook, PACE } from "../src/render/walk-out-poses.js";
import { waitingPose } from "../src/scenes/batter-pose.js";
import { crowdLife } from "../src/scenes/crowd-life.js";
import { settle, spring } from "../src/render/y2k/y2k-motion.js";

/** Animation that runs by the clock: nothing jumps from one frame to the next, and feet keep up with the ground. */

const FRAME = 1 / 60;
const apart = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

/** The furthest either hand goes between two frames of `at(t)` over `time` s (m). */
function worstHand(at, time) {
  let [worst, last] = [0, at(0)];
  for (let t = FRAME; t < time; t += FRAME) {
    const now = at(t);
    for (const i of [0, 1]) worst = Math.max(worst, apart(now.hands[i], last.hands[i]));
    last = now;
  }
  return worst;
}

test("umpires' signals and players' reactions never snap", () => {
  const byClock = [
    "signalFour",
    "signalSix",
    "signalWide",
    "signalNoBall",
    "signalBye",
    "signalLegBye",
    "rueful",
    "huddle",
    "raiseBat",
  ];
  for (const name of byClock) {
    const worst = worstHand(signals[name], 5);
    assert.ok(worst < 0.2, `${name}: a hand goes ${worst.toFixed(2)} m in a frame`);
  }
  assert.ok(worstHand(signals.applaud, 4) < 0.2);
});

test("a foot on the ground goes back at just the speed he's walking or running", () => {
  for (const speed of [1.45, 3.2, 6]) {
    // Under him, once it's landed and before it leaves: just either side of his weight being over it.
    const cadence = cadenceAt(speed);
    const foot = (phase) => gait(phase, speed).feet[0];
    let over = 0;
    for (let p = 0; p < 1; p += 0.005) if (foot(p)[1] < 0.01 && Math.abs(foot(p)[2]) < Math.abs(foot(over)[2])) over = p;
    const [ahead, behind] = [foot(over - 0.02), foot(over + 0.02)];
    assert.ok(foot(over)[1] < 0.01, `never on the ground at ${speed} m/s`);
    const back = ((ahead[2] - behind[2]) / 0.04) * cadence;
    assert.ok(Math.abs(back - speed) < speed * 0.02, `at ${speed} m/s his foot goes back at ${back.toFixed(2)}`);
  }
});

test("the walk-outs' arms go up and come down smoothly", () => {
  const kit = { name: "A. BATTER", build: "average", height: 1.8 };
  const time = 4.2;
  const seen = (look) => (t) => {
    const { phase, own, tweak } = look(t);
    const spec = gait(phase, PACE, own);
    return tweak ? tweak(spec) : spec;
  };
  assert.ok(
    worstHand(
      seen((t) => newBatterLook(kit, t / time, t)),
      time,
    ) < 0.2,
  );
  for (const runs of [4, 80])
    assert.ok(
      worstHand(
        seen((t) => outBatterLook(kit, t / time, t, runs)),
        time,
      ) < 0.2,
    );
});

test("the batter's and bowler's habits come round without a jump, and stop for the ball", () => {
  const wrap = 5.6;
  for (let t = 0; t < wrap * 2; t += FRAME) {
    const [a, b] = [waitingPose(t), waitingPose(t + FRAME)];
    assert.ok(Math.abs(a.angle - b.angle) < 3 && Math.abs(a.drop - b.drop) < 0.2 && Math.abs(a.lean - b.lean) < 0.1);
  }
  assert.deepEqual(waitingPose(0.65, 0), waitingPose(3.6, 0));
  const at = (now) => bowlerAction("fast", -3, 1.8, now).arm.hand;
  for (let t = 0; t < 14; t += FRAME) {
    const [a, b] = [at(t), at(t + FRAME)];
    assert.ok(Math.hypot(a.r - b.r, a.up - b.up, a.fwd - b.fwd) < 0.04, `the ball jumps at ${t.toFixed(2)}`);
  }
  // Once he's running the clock makes no difference: his action's his action.
  const running = actionTimes("fast").takeoff - 0.5;
  assert.deepEqual(bowlerAction("fast", running, 1.8, 1), bowlerAction("fast", running, 1.8, 5));
});

test("the crowd gets up for a wicket and settles down again", () => {
  const scene = { now: 0, phase: "ready", phaseT: 0, cur: null, inn: { overNo: 0 } };
  const watch = (time, more) => {
    let life;
    for (let t = 0; t < time; t += FRAME) {
      Object.assign(scene, more, { now: scene.now + FRAME, phaseT: t });
      life = crowdLife(scene);
      assert.ok(life.excited >= 0 && life.excited <= 1);
    }
    return life.excited;
  };
  const calm = watch(8, {});
  const wild = watch(2, { phase: "after", cur: { done: { rec: { wicket: { how: "bowled" } } } } });
  const after = watch(12, { phase: "ready", cur: null });
  assert.ok(calm < 0.1 && wild > 0.9 && after < 0.12, `${calm} ${wild} ${after}`);
});

test("what comes onto the screen starts from nothing and ends in its place", () => {
  for (const ease of [settle, spring]) {
    assert.ok(Math.abs(ease(0, 0.3)) < 1e-9);
    assert.equal(ease(0.3, 0.3), 1);
    assert.equal(ease(9, 0.3), 1);
  }
});
