// The shared skeleton (render/rig/): one body, limbs that never stretch, the bowler built on it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { BODY, bodyFor, REF_HEIGHT } from "../src/render/rig/body.js";
import { JOINTS, trunk, leg, arm, plantedPelvis } from "../src/render/rig/skeleton.js";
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
  for (const foot of [
    { x: 0.1, y: 0, z: -0.3 },
    { x: 0.4, y: 0, z: -2 },
    { x: 0, y: 0.6, z: 0 },
  ]) {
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

import { solveBatterSkeleton, batterJoints } from "../src/render/batter/batter-skeleton.js";
import { BATTER_CLIPS, sampleBatterMotion } from "../src/render/batter/batter-motion-all.js";

test("the striker is on the shared skeleton: every stroke, every build, the shared joints and bone lengths", () => {
  for (const build of ["slim", "average", "stocky"]) {
    const body = bodyFor(undefined, build, "batter");
    for (const [name, clip] of Object.entries(BATTER_CLIPS)) {
      for (let i = 0; i <= 40; i++) {
        const pose = { ...sampleBatterMotion(name, clip.start + ((clip.end - clip.start) * i) / 40), build };
        const s = batterJoints(solveBatterSkeleton(pose));
        for (const j of JOINTS) assert.ok(s[j] && Number.isFinite(s[j].x + s[j].y + s[j].z), `${name} ${j}`);
        for (const side of ["L", "R"]) {
          assert.ok(near(dist(s[`hip${side}`], s[`knee${side}`]), body.thigh, 1e-9), `${name} thigh`);
          assert.ok(near(dist(s[`knee${side}`], s[`ankle${side}`]), body.shin, 1e-9), `${name} shin`);
          assert.ok(near(dist(s[`shoulder${side}`], s[`elbow${side}`]), body.upperArm, 1e-9), `${name} upper arm`);
          assert.ok(near(dist(s[`elbow${side}`], s[`hand${side}`]), body.forearm, 1e-9), `${name} forearm`);
        }
        assert.ok(
          near(dist(s.hipL, s.hipR), body.hipHalf * 2, 1e-9) &&
            near(dist(s.pelvis, s.chest) + dist(s.chest, s.neck), body.spine, 1e-9),
        );
      }
    }
  }
});

test("a left-handed striker is the right-hander mirrored, his sides swapped", () => {
  const sk = solveBatterSkeleton(sampleBatterMotion("straightDrive", 0));
  const r = batterJoints(sk, "right");
  const l = batterJoints(sk, "left");
  assert.ok(near(l.handR.x, -r.handL.x) && near(l.handR.y, r.handL.y) && near(l.kneeL.z, r.kneeR.z));
});

test("a planted foot stays on the turf: the pelvis drops to reach it, through the run-up, delivery and follow-through", () => {
  for (const id of Object.keys(BOWLER_STYLES)) {
    for (let t = -2.4; t <= 1.6; t += 0.01) {
      const pose = bowlerAction(id, t, 1.8);
      const s = bowlerSkeleton(pose, 1.85);
      for (const [foot, ankle] of [
        [pose.left, s.ankleL],
        [pose.right, s.ankleR],
      ])
        if (foot.y < 0.005)
          assert.ok(ankle.y - BODY.ankle - foot.y < 0.01, `${id} at ${t.toFixed(2)}: foot ${(ankle.y - 0.07).toFixed(3)} m up`);
    }
  }
});

test("the pelvis drop eases in and out with the foot, and never more than a bend can give", () => {
  const body = bodyFor();
  const pelvis = { x: 0, y: 1.0, z: 0 };
  const far = (y) => [[{ x: -0.1, y, z: -0.5 }, -1]];
  const drops = [0, 0.03, 0.06, 0.1, 0.2].map((y) => pelvis.y - plantedPelvis(pelvis, 0, far(y), body).y);
  assert.ok(drops[0] > 0.05 && drops[0] <= 0.15, `drop ${drops[0]}`);
  for (let i = 1; i < drops.length; i++) assert.ok(drops[i] <= drops[i - 1] + 1e-9);
  assert.equal(drops.at(-1), 0);
  // A foot well out of reach doesn't drag him down.
  assert.equal(pelvis.y - plantedPelvis(pelvis, 0, [[{ x: 0, y: 0, z: -2 }, -1]], body).y, 0);
});
