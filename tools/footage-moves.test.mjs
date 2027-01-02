import test from "node:test";
import assert from "node:assert/strict";
import { BATTER_CLIPS, sampleBatterMotion } from "../src/render/batter/batter-motion-all.js";
import { solveBatterSkeleton } from "../src/render/batter/batter-skeleton.js";
import { BATTER_POSES } from "../src/render/batter/batter-poses.js";
import { bowlerAction } from "../src/render/bowler/bowler-action.js";
import { bowlerSkeleton } from "../src/render/bowler/bowler-skeleton.js";
import { figureSpec } from "../src/render/rig/figure-poses.js";
import { TEAMS } from "../src/sim/team-list.js";
import { admires, lingering } from "../src/scenes/batter-pose.js";
import { triggerAt, triggerOf } from "../src/scenes/batter-trigger.js";
import { easingUp, isCatcher, settling } from "../src/scenes/close-catchers.js";
import { keeping } from "../src/scenes/figure-life.js";
import { strokeFrames, worstJolt } from "./batter-snaps.mjs";

/** The pulls, sweeps and triggers, and what the bowlers, keeper and slips do, all taken from footage. */
const at = (name, t) => solveBatterSkeleton(sampleBatterMotion(name, t));
const PULLS = ["pull", "pullFull", "hook"];
const SWEEPS = ["sweep", "slogSweep", "paddleSweep", "reverseSweep", "switchHit"];

test("none of them snaps", () => {
  for (const name of [...PULLS, ...SWEEPS, "frontFootPull", "squareDrive", "loftedSquareDrive", "clipOffPadsFull"]) {
    const { jolt, t, joint } = worstJolt(strokeFrames(name));
    assert.ok(jolt < 25.5, `${name}: ${jolt.toFixed(1)} at ${t.toFixed(2)} s (${joint})`);
  }
});

test("a pull comes round level from behind his ear and never dips under the ball", () => {
  for (const name of [...PULLS, "frontFootPull"]) {
    assert.ok(at(name, -0.11).batDir.y > 0.8, `${name}: the bat straight up behind him`);
    for (let t = -0.1; t <= 0.25; t += 0.01) assert.ok(at(name, t).batDir.y > -0.2, `${name}: dips at ${t.toFixed(2)}`);
    assert.ok(at(name, 0.1).batDir.x < -0.7, `${name}: round to leg`);
    assert.ok(at(name, 0.3).batDir.y > 0.6, `${name}: up over his front shoulder`);
  }
  const hard = at("pullFull", 0.13);
  assert.ok(hard.frontFoot.y > 10 && hard.backFoot.y < 6, "on his back foot, the front one off the ground");
  assert.ok(Math.abs(hard.pelvis.z - hard.backFoot.z) < Math.abs(hard.pelvis.z - hard.frontFoot.z), "over his back foot");
});

test("he kneels to sweep, and isn't sat on the ground", () => {
  for (const name of SWEEPS) {
    const hit = at(name, 0);
    assert.ok(hit.backKnee.y < 16, `${name}: back knee down (${hit.backKnee.y.toFixed(1)})`);
    assert.ok(hit.pelvis.y > hit.backKnee.y + 8, `${name}: hips well over it`);
  }
  assert.ok(at("sweep", 0.25).batDir.y > 0.5, "round his neck");
});

test("whipped off his pads, he's up on the front foot alone", () => {
  const up = at("clipOffPadsFull", 0.16);
  assert.ok(up.backFoot.y > 10 && up.frontFoot.y < 6);
  assert.ok(at("clipOffPadsFull", BATTER_CLIPS.clipOffPadsFull.end).backFoot.y < 4);
});

test("a batter's trigger is his own for good, and only a few go for the big one", () => {
  const count = { still: 0, press: 0, high: 0 };
  for (const make of Object.values(TEAMS))
    for (const p of make().players.slice(0, 7)) {
      assert.equal(triggerOf(p), triggerOf({ ...p }));
      count[triggerOf(p)]++;
    }
  assert.ok(
    Object.values(count).every((n) => n > 5),
    JSON.stringify(count),
  );
  assert.ok(count.high < count.still + count.press);
  assert.equal(
    triggerAt("high", -1, () => BATTER_POSES.stance),
    null,
  );
});

test("a trigger moves smoothly, and the player's bat waits for his step", () => {
  for (const name of ["still", "press", "high"]) {
    let last = null;
    for (let t = -0.61; t < 0.3; t += 1 / 60) {
      const now = triggerAt(name, t, () => BATTER_POSES.stance);
      if (now && last)
        assert.ok(Math.abs(now.pose.angle - last.pose.angle) < 12 && Math.abs(now.backLift - last.backLift) < 1.5, name);
      last = now;
    }
  }
  const high = (held) => triggerAt("high", 0.1, () => BATTER_POSES.stance, held).pose.angle;
  assert.ok(high(false) > 120 && high(true) < 90);
});

test("a quick's back leg kicks up behind him; a spinner stays up and settles to field", () => {
  const foot = (id) => bowlerSkeleton(bowlerAction(id, 0.12, 1.8)).ankleR.y;
  for (const id of ["fast", "express", "sling", "whip"]) assert.ok(foot(id) > 0.75, `${id} ${foot(id)}`);
  assert.ok(foot("offspin") < 0.5);
  const pelvis = (id) => bowlerAction(id, 2, 1.8).pelvis.y;
  assert.ok(pelvis("legspin") < 0.85 && pelvis("fast") > 0.95);
});

test("the slips go down as it's bowled and up again; a man on the rope doesn't", () => {
  const scene = (t) => ({ spinner: false, clock: () => t });
  const slip = { x: 2.2, z: -14.5 };
  assert.ok(isCatcher(scene(0), slip) && !isCatcher(scene(0), { x: 40, z: 40 }));
  const low = (one) => (one.tweak ? one.tweak(figureSpec("ready", 0)) : figureSpec("ready", 0)).pelvis[1];
  assert.ok(low(settling(scene(0.3), slip, {})) < low(settling(scene(-0.5), slip, {})) - 0.08);
  assert.ok(easingUp(scene(0), slip, 0, {}).tweak && !easingUp(scene(0), slip, 1, {}).tweak);
});

test("up to the stumps, the keeper stays down till it pitches, then goes to its line", () => {
  const ball = (z) => {
    const samples = [
      { t: 0, x: 0, y: 2, z: 18 },
      { t: 1, x: 0.9, y: 0.6, z: 0 },
    ];
    return keeping({
      now: 0,
      spinner: true,
      phase: "flight",
      cur: { t: (18 - z) / 18, delivery: { samples, pitchedAt: { z: 5 } } },
    });
  };
  assert.equal(ball(6).tweak, null);
  const up = ball(1).tweak(figureSpec("keeper", 0));
  const down = figureSpec("keeper", 0);
  assert.ok(up.pelvis[1] > down.pelvis[1] + 0.1 && Math.abs(up.hands[0][0] - down.hands[0][0]) > 0.2);
});

test("a six over the top is admired: he holds the pose, then comes out of it as usual", () => {
  const cur = (kind) => ({
    shot: { type: "loft", charge: 1 },
    play: { res: { contact: { kind } } },
  });
  assert.ok(admires(cur("middle")) > 1);
  assert.equal(admires(cur("edge")), 0);
  const stroke = { name: "loftedStraightDrive", admire: 1.8 };
  const hold = BATTER_CLIPS[stroke.name].frames.find((f) => f.phase === "Hold").time;
  assert.equal(lingering(stroke, hold + 1), hold);
  assert.ok(Math.abs(lingering(stroke, hold + 2) - (hold + 0.2)) < 1e-9);
  assert.equal(lingering(stroke, 0.1), 0.1);
});
