// The shared skeleton (render/rig/): one body, limbs that never stretch, the bowler built on it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { BODY, bodyFor, REF_HEIGHT } from "../src/render/rig/body.js";
import { JOINTS, trunk, leg, arm } from "../src/render/rig/skeleton.js";
import { length3, sub3 } from "../src/render/rig/vec3.js";
import { bowlerSkeleton } from "../src/render/bowler/bowler-skeleton.js";
import { bowlerAction } from "../src/render/bowler/bowler-action.js";
import { BOWLER_STYLES } from "../src/render/bowler/bowler-styles.js";

const dist = (a, b) => length3(sub3(a, b));
const near = (a, b, tol = 1e-6) => Math.abs(a - b) < tol;

test("the body scales with height, and build widens only the hips and shoulders", () => {
  const ref = bodyFor();
  for (const [k, v] of Object.entries(BODY)) assert.ok(near(ref[k], v), k);
  const tall = bodyFor(2.0);
  assert.ok(near(tall.thigh, BODY.thigh * (2.0 / REF_HEIGHT)));
  const stocky = bodyFor(REF_HEIGHT, "stocky");
  const slim = bodyFor(REF_HEIGHT, "slim");
  assert.ok(stocky.shoulderHalf > ref.shoulderHalf && slim.shoulderHalf < ref.shoulderHalf);
  assert.ok(near(stocky.thigh, ref.thigh) && near(slim.forearm, ref.forearm));
});

test("legs and arms keep their bone lengths, even reaching for something too far away", () => {
  const body = bodyFor(1.9, "stocky");
  const t = trunk({ pelvis: { x: 0, y: 0.95, z: 0 }, hips: 30, shoulders: 60, pitch: 20, roll: -10 }, body);
  for (const foot of [{ x: 0.1, y: 0, z: -0.3 }, { x: 0.4, y: 0, z: -2 }, { x: 0, y: 0.6, z: 0 }]) {
    const l = leg(t, t.hipR, foot, 1, body);
    assert.ok(near(dist(t.hipR, l.knee), body.thigh) && near(dist(l.knee, l.ankle), body.shin));
  }
  const a = arm(t.shoulderR, { x: 3, y: 3, z: 3 }, { x: 0, y: 0, z: 1 }, body);
  assert.ok(near(dist(t.shoulderR, a.elbow), body.upperArm) && near(dist(a.elbow, a.hand), body.forearm));
  assert.ok(dist(t.shoulderR, a.hand) < body.upperArm + body.forearm, "never quite locked straight");
});

test("the bowler is built on the shared skeleton: every joint named, bones true through every action", () => {
  for (const id of Object.keys(BOWLER_STYLES)) {
    const body = bodyFor(1.8, "slim");
    let last = null;
    for (let t = -2.2; t <= 1.2; t += 0.005) {
      const s = bowlerSkeleton(bowlerAction(id, t, 2), 1.8, "slim");
      for (const j of JOINTS) assert.ok(s[j] && Number.isFinite(s[j].x + s[j].y + s[j].z), `${id} ${j}`);
      assert.ok(near(dist(s.hipL, s.kneeL), body.thigh) && near(dist(s.elbowR, s.handR), body.forearm));
      // The knee never flips to the other side of the leg: it moves no faster than the hip and ankle carry it.
      if (last) {
        const carried = dist(last.ankleL, s.ankleL) + dist(last.pelvis, s.pelvis);
        assert.ok(dist(last.kneeL, s.kneeL) < 1.5 * carried + 0.03, `${id} knee jumps at ${t.toFixed(3)}`);
      }
      last = s;
    }
  }
});
