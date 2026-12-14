// A stroke chosen late, once the striker has started lifting his bat out of the way, carries on from that lift:
// the bat doesn't drop back to the stance and come up again (it read as two swings in the slow-motion replay).
import test from "node:test";
import assert from "node:assert/strict";
import { strikerStroke, LEAVE_LIFT } from "../src/scenes/batter-pose.js";
import { solveBatterSkeleton } from "../src/render/batter/batter-skeleton.js";
import { NORMAL_CHARGE } from "../src/sim/batting.js";
import { BACKLIFT_TIME } from "../src/sim/shot-timing.js";
import { worstJolt } from "./batter-snaps.mjs";

const ARRIVE = 0.47;
const JOINTS = ["head", "chest", "pelvis", "topHand", "batToe", "frontFoot", "backFoot", "frontKnee", "backKnee", "frontElbow"];

/** The player's drive pressed at `press` (ball time, s): the striker's joints frame by frame at 60 fps. */
export function lateDrive(press) {
  const scene = { human: "bat", now: 0, arrival: () => ARRIVE, inn: { striker: 0, bat: [{ p: { bat: { footwork: 0.5 } } }] } };
  const ball = [
    { x: 0, y: 0.7, z: 20 },
    { x: 0, y: 0.5, z: 0 },
  ];
  const cur = {
    delivery: { pitchedAt: { z: 5 }, samples: ball, speed: 36 },
    lineAtBat: 0,
    swingAt: null,
    backliftAt: null,
    swingType: null,
  };
  Object.assign(cur, { defendAt: null, leaveAt: null, stickLift: 0, feet: null, shot: null });
  const frames = [];
  for (let t = 0; t <= 1; t += 1 / 60) {
    if (!cur.shot && t >= press) {
      cur.swingType = "drive";
      cur.backliftAt = press;
      cur.swingAt = press + BACKLIFT_TIME;
      cur.shot = { type: "drive", charge: NORMAL_CHARGE, feet: { stride: "forward", across: 0, from: press } };
    }
    scene.now = t;
    const s = solveBatterSkeleton(strikerStroke(scene, cur, t, false).pose);
    frames.push({ t, joints: JOINTS.map((j) => s[j]) });
  }
  return frames;
}

test("a drive pressed while the bat's lifting out of the way doesn't jolt back to the stance", () => {
  const before = worstJolt(lateDrive(0.1)).jolt;
  for (const into of [0.03, 0.06, 0.1, 0.15]) {
    const { jolt, t, joint } = worstJolt(lateDrive(ARRIVE - LEAVE_LIFT + into));
    assert.ok(
      jolt < Math.max(25, before * 1.5),
      `pressed ${into}s into the lift: jolt ${jolt.toFixed(1)} at ${t.toFixed(2)}s (${joint})`,
    );
  }
});
