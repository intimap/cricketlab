import test from "node:test";
import assert from "node:assert/strict";
import { BATTER_CLIPS, sampleBatterMotion } from "../src/render/batter/batter-motion-all.js";
import { BATTER_POSES } from "../src/render/batter/batter-poses.js";
import {
  solveBatterSkeleton,
  batterJointToWorld,
  UNITS_PER_METRE,
  BATTER_BONES,
  HEEL_ANKLE_RISE,
} from "../src/render/batter/batter-skeleton.js";
import { solveBatterRig, projectBatterJoint } from "../src/render/batter/batter-projection.js";
import { batMesh } from "../src/render/batter/bat-mesh.js";
import { solveTwoBone3, length3, sub3 } from "../src/render/batter/rig-3d.js";

const near = (a, b, tolerance = 1e-7) => assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);
const distance = (a, b) => length3(sub3(a, b));
function checkBones(r) {
  for (const side of ["front", "back"]) {
    for (const [a, b, length] of [
      ["Hip", "Knee", BATTER_BONES.thigh],
      ["Knee", "Foot", BATTER_BONES.shin],
      ["Shoulder", "Elbow", BATTER_BONES.upperArm],
      ["Elbow", "Wrist", BATTER_BONES.forearm],
    ]) {
      near(distance(r[side + a], r[side + b]), length);
    }
  }
  // The spine is two parts, meeting at the bottom of his ribs.
  near(distance(r.pelvis, r.mid) + distance(r.mid, r.chest), BATTER_BONES.spine);
  near(distance(r.chest, r.head), BATTER_BONES.neck);
  near(distance(r.topHand, r.bottomHand), 4.5);
  near(distance(r.topHand, r.batToe), 36);
}

test("all 28 clips have finite XYZ joints, fixed bone lengths and rigid grips", () => {
  for (const [name, clip] of Object.entries(BATTER_CLIPS)) {
    for (let i = 0; i <= 120; i++) {
      const pose = sampleBatterMotion(name, clip.start + ((clip.end - clip.start) * i) / 120);
      const r = solveBatterSkeleton(pose);
      checkBones(r);
      for (const p of Object.values(r)) {
        if (p && typeof p === "object")
          for (const axis of ["x", "y", "z"]) assert.ok(Number.isFinite(p[axis]), `${name}: ${axis}`);
      }
      // The leg solve may lower the pelvis but must keep the authored ankle goals.
      near(r.frontFoot.x, pose.frontFootX);
      near(r.frontFoot.y, 3 + Math.max(pose.frontLift, pose.frontHeel * HEEL_ANKLE_RISE));
      near(r.frontFoot.z, pose.frontFootZ);
      near(r.backFoot.x, pose.backFootX);
      near(r.backFoot.y, 3 + Math.max(pose.backLift, pose.backHeel * HEEL_ANKLE_RISE));
      near(r.backFoot.z, pose.backFootZ);
    }
  }
});

test("legacy stances and transitions also solve in 3D without shortening limbs", () => {
  for (const pose of Object.values(BATTER_POSES)) checkBones(solveBatterSkeleton(pose));
  for (const [name, clip] of Object.entries(BATTER_CLIPS)) {
    for (let i = 0; i <= 20; i++) {
      const pose = sampleBatterMotion(name, clip.start + 0.04);
      checkBones(solveBatterSkeleton({ ...pose, from: BATTER_POSES.stance, fromK: i / 20 }));
    }
  }
});

test("both cameras project the same canonical skeleton and reverse depth", () => {
  const a = sampleBatterMotion("straightDrive", 0.05, { view: "batter" });
  const b = sampleBatterMotion("straightDrive", 0.05, { view: "bowler" });
  assert.deepEqual(a, b);
  const nearView = solveBatterRig(a);
  const farView = solveBatterRig(b, true);
  assert.deepEqual(nearView.skeleton, farView.skeleton);
  assert.notEqual(nearView.frontFoot.y, farView.frontFoot.y);
  for (const [rig, front] of [
    [nearView, false],
    [farView, true],
  ]) {
    const p = projectBatterJoint(rig.skeleton.batToe, front);
    near(rig.topHand.x + rig.dir.x * 36, p.x);
    near(rig.topHand.y + rig.dir.y * 36, p.y);
    for (let i = 1; i < rig.bat.faces.length; i++) assert.ok(rig.bat.faces[i - 1].depth >= rig.bat.faces[i].depth);
  }
});

test("authored joint depths change projection and convert to world metres", () => {
  const pose = sampleBatterMotion("straightDrive", 0);
  const r = solveBatterSkeleton({ ...pose, frontFootZ: pose.frontFootZ - 8 });
  near(r.frontFoot.z, pose.frontFootZ - 8);
  const world = batterJointToWorld({ x: UNITS_PER_METRE, y: 2 * UNITS_PER_METRE, z: 3 * UNITS_PER_METRE }, { x: 5, y: 0, z: 1 });
  assert.deepEqual(world, { x: 6, y: 2, z: 4 });
});

test("elbows and knees remain continuous through each stroke", () => {
  for (const [name, clip] of Object.entries(BATTER_CLIPS)) {
    let previous;
    for (let i = 0; i <= 600; i++) {
      const r = solveBatterSkeleton(sampleBatterMotion(name, clip.start + ((clip.end - clip.start) * i) / 600));
      if (previous)
        for (const key of ["frontElbow", "backElbow", "frontKnee", "backKnee"]) {
          assert.ok(distance(r[key], previous[key]) < 3, `${name}: ${key} jumped`);
        }
      previous = r;
    }
  }
});

test("the 3D blade retains physical width and thickness throughout a swing", () => {
  for (const [name, clip] of Object.entries(BATTER_CLIPS))
    for (let i = 0; i <= 20; i++) {
      const mesh = batMesh(solveBatterSkeleton(sampleBatterMotion(name, clip.start + ((clip.end - clip.start) * i) / 20)));
      const toe = mesh.faces.find((f) => f.kind === "toe").points;
      near(distance(toe[0], toe[1]), 6);
      near(distance(toe[1], toe[2]), 2.1);
    }
});

test("unreachable and coincident IK goals stay finite without stretching", () => {
  const origin = { x: 0, y: 0, z: 0 };
  for (const target of [origin, { x: 100, y: -100, z: 50 }, { x: 0, y: 0, z: 100 }, { x: 0, y: 0, z: -100 }]) {
    const r = solveTwoBone3(origin, target, 19, 18, { x: 0.8, y: 0.6, z: 0 });
    near(distance(origin, r.joint), 19);
    near(distance(r.joint, r.end), 18);
  }
});

/** Degrees round from the bowler towards the off side that his shoulders really face. */
const chestAt = (r) => {
  const across = sub3(r.frontShoulder, r.backShoulder);
  return (Math.atan2(across.z, -across.x) * 180) / Math.PI;
};

test("his front shoulder is the one to the bowler: side-on in his guard, never turned round to the keeper", () => {
  const guard = chestAt(solveBatterSkeleton(sampleBatterMotion("straightDrive", BATTER_CLIPS.straightDrive.start)));
  assert.ok(guard > 65 && guard < 95, `${guard}`);
  for (const [name, clip] of Object.entries(BATTER_CLIPS))
    for (let i = 0; i <= 60; i++) {
      const chest = chestAt(solveBatterSkeleton(sampleBatterMotion(name, clip.start + ((clip.end - clip.start) * i) / 60)));
      assert.ok(chest > -80 && chest < 118, `${name}: chest at ${chest.toFixed(0)}`);
    }
});

test("every defence turns his shoulders and reads apart from the stance", () => {
  const guard = solveBatterSkeleton(sampleBatterMotion("forwardDefence", BATTER_CLIPS.forwardDefence.start));
  for (const name of ["forwardDefence", "smother", "backFootDefence", "jab", "fend"]) {
    const { start } = BATTER_CLIPS[name];
    const turns = Array.from({ length: 30 }, (_, i) =>
      chestAt(solveBatterSkeleton(sampleBatterMotion(name, start - (start * i) / 29))),
    );
    assert.ok(Math.max(...turns) - Math.min(...turns) > 25, `${name}: ${turns.map(Math.round)}`);
    assert.ok(distance(solveBatterSkeleton(sampleBatterMotion(name, 0)).head, guard.head) > 4, name);
  }
});

test("his knees, and the toe of his bat, stay out of the ground", () => {
  for (const [name, clip] of Object.entries(BATTER_CLIPS))
    for (let i = 0; i <= 60; i++) {
      const r = solveBatterSkeleton(sampleBatterMotion(name, clip.start + ((clip.end - clip.start) * i) / 60));
      assert.ok(Math.min(r.frontKnee.y, r.backKnee.y) > 3.9, `${name}: knee`);
      assert.ok(r.batToe.y > 0.5, `${name}: bat ${r.batToe.y}`);
    }
});
