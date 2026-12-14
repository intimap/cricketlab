// Fielders, keeper, umpires and runners on the shared skeleton (render/rig/figure-poses.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { bodyFor } from "../src/render/rig/body.js";
import { JOINTS } from "../src/render/rig/skeleton.js";
import { length3, sub3 } from "../src/render/rig/vec3.js";
import { FIGURE_POSES, figureSkeleton, figureSpec } from "../src/render/rig/figure-poses.js";

const dist = (a, b) => length3(sub3(a, b));
const near = (a, b, tol = 1e-6) => Math.abs(a - b) < tol;
const PHASES = Array.from({ length: 41 }, (_, i) => i / 40);

test("every figure pose has every joint, with its bones true and nothing under the turf", () => {
  for (const build of ["slim", "average", "stocky"]) {
    const body = bodyFor(1.78, build);
    for (const name of FIGURE_POSES) {
      for (const phase of PHASES) {
        for (const facing of [0, 90, 180]) {
          const s = figureSkeleton(name, phase, body, facing);
          for (const j of JOINTS) assert.ok(Number.isFinite(s[j].x + s[j].y + s[j].z), `${name} ${j}`);
          for (const [a, b, len] of [
            ["hipL", "kneeL", body.thigh],
            ["kneeL", "ankleL", body.shin],
            ["hipR", "kneeR", body.thigh],
            ["kneeR", "ankleR", body.shin],
            ["shoulderL", "elbowL", body.upperArm],
            ["elbowL", "handL", body.forearm],
            ["shoulderR", "elbowR", body.upperArm],
            ["elbowR", "handR", body.forearm],
          ])
            assert.ok(near(dist(s[a], s[b]), len), `${name} at ${phase}: ${a}-${b}`);
          for (const j of JOINTS) assert.ok(s[j].y > -0.02, `${name} at ${phase}: ${j} below ground`);
        }
      }
    }
  }
});

test("moves flow: no joint jumps between neighbouring moments of a throw, dive, catch or stride", () => {
  const body = bodyFor(1.85);
  for (const name of ["throw", "fieldDive", "catch", "walk", "run", "sprint"]) {
    let last = null;
    for (const phase of Array.from({ length: 201 }, (_, i) => i / 200)) {
      const s = figureSkeleton(name, phase, body);
      // Knees and elbows move no faster than what they hang between, so they never flip.
      if (last)
        for (const [joint, ends] of [
          ["kneeL", ["hipL", "ankleL"]],
          ["kneeR", ["hipR", "ankleR"]],
          ["elbowL", ["shoulderL", "handL"]],
          ["elbowR", ["shoulderR", "handR"]],
        ]) {
          const moved = dist(s[joint], last[joint]);
          const ends_ = Math.max(...ends.map((e) => dist(s[e], last[e])));
          assert.ok(moved < 1.5 * ends_ + 0.03, `${name} at ${phase}: ${joint} jumped ${moved.toFixed(3)} m`);
        }
      last = s;
    }
  }
});

test("turning a figure turns every joint about the ground under him, and a mirrored dive goes the other way", () => {
  const body = bodyFor();
  const front = figureSkeleton("throw", 0.3, body, 0);
  const back = figureSkeleton("throw", 0.3, body, 180);
  for (const j of JOINTS) assert.ok(near(front[j].x, -back[j].x) && near(front[j].z, -back[j].z) && near(front[j].y, back[j].y));
  const right = figureSkeleton("fieldDive", 1, body, 0, 1);
  const left = figureSkeleton("fieldDive", 1, body, 0, -1);
  assert.ok(right.handR.x > 1 && left.handL.x < -1, "stretched out to the side he dives");
  assert.ok(near(right.handR.x, -left.handL.x) && near(right.kneeL.y, left.kneeR.y));
});

test("figures' planted feet stay on the turf, and walking or running shifts the weight over the foot that's down", () => {
  const body = bodyFor(1.9, "stocky");
  for (const name of ["stand", "walk", "run", "sprint", "keeper", "ready", "throw", "catch", "appeal", "outFinger"]) {
    for (const phase of PHASES) {
      const spec = figureSpec(name, phase);
      const s = figureSkeleton(name, phase, body);
      spec.feet.forEach(([, up], i) => {
        const ankle = i ? s.ankleR : s.ankleL;
        if (up === 0) assert.ok(ankle.y - body.ankle < 0.01, `${name} at ${phase}: foot ${i} off the turf`);
      });
    }
  }
  // Left foot down and moving back under him (a quarter-cycle past its reach forward): his pelvis is to the left.
  assert.ok(figureSkeleton("walk", 0.5, body).pelvis.x < -0.02 && figureSkeleton("walk", 0, body).pelvis.x > 0.02);
});
