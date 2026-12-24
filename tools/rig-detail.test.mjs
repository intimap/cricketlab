// The skeleton's finer parts (render/rig/skeleton.js, rig/extremities.js): the spine in two, the head kept
// up, shoulders on their collarbones, the hands' fingers and each foot's heel, ball and toes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bodyFor, CHEST_SHARE } from "../src/render/rig/body.js";
import { length3, sub3, dot3 } from "../src/render/rig/vec3.js";
import { FIGURE_POSES, figureSkeleton, figureSpec } from "../src/render/rig/figure-poses.js";
import { bowlerSkeleton } from "../src/render/bowler/bowler-skeleton.js";
import { bowlerAction } from "../src/render/bowler/bowler-action.js";
import { BOWLER_STYLES } from "../src/render/bowler/bowler-styles.js";

const dist = (a, b) => length3(sub3(a, b));
const near = (a, b, tol = 1e-6) => Math.abs(a - b) < tol;
const PHASES = Array.from({ length: 21 }, (_, i) => i / 20);

test("the spine bends in two, its parts true: rounding as he crouches, straight standing", () => {
  const body = bodyFor(1.85, "average");
  for (const name of FIGURE_POSES)
    for (const phase of PHASES) {
      const s = figureSkeleton(name, phase, body);
      assert.ok(near(dist(s.pelvis, s.chest), body.spine * CHEST_SHARE), `${name} lower back`);
      assert.ok(near(dist(s.chest, s.neck), body.spine * (1 - CHEST_SHARE)), `${name} upper back`);
    }
  // Crouched, the chest sits behind the straight line from the pelvis to the neck: the back rounds.
  const bowed = (s) => {
    // How far behind the line from the pelvis to the neck the chest is, square to that line.
    const line = sub3(s.neck, s.pelvis);
    const u = { x: line.x / length3(line), y: line.y / length3(line), z: line.z / length3(line) };
    const c = sub3(s.chest, s.pelvis);
    const along = dot3(c, u);
    return -dot3(sub3(c, { x: u.x * along, y: u.y * along, z: u.z * along }), s.facing);
  };
  assert.ok(bowed(figureSkeleton("keeper", 0, body)) > 0.015, "the keeper's back rounds");
  assert.ok(Math.abs(bowed(figureSkeleton("stand", 0, body))) < 0.005, "standing, it's all but straight");
});

test("bent over, he keeps his head up: the neck and head take back the lean", () => {
  const body = bodyFor();
  for (const name of ["keeper", "ready", "fieldDive"]) {
    const s = figureSkeleton(name, name === "fieldDive" ? 0.5 : 0, body);
    assert.ok(s.headUp.y > s.chestUp.y + 0.05, `${name}: head ${s.headUp.y.toFixed(2)} vs chest ${s.chestUp.y.toFixed(2)}`);
  }
});

test("a shoulder rides up its collarbone as its arm goes overhead, the collarbone keeping its length", () => {
  const body = bodyFor();
  const stand = figureSkeleton("stand", 0, body);
  const appeal = figureSkeleton("appeal", 0.3, body);
  const finger = figureSkeleton("outFinger", 1, body);
  const lift = (s, side) => s[`shoulder${side}`].y - s.neck.y;
  assert.ok(lift(appeal, "L") > lift(stand, "L") + 0.025, "the appealing arm's shoulder up");
  assert.ok(lift(finger, "R") > lift(finger, "L") + 0.025, "the umpire's finger shoulder up, the other down");
  for (const name of FIGURE_POSES)
    for (const phase of PHASES) {
      const s = figureSkeleton(name, phase, body);
      for (const side of ["L", "R"]) assert.ok(near(dist(s.neck, s[`shoulder${side}`]), body.shoulderHalf), `${name} collarbone`);
    }
});

test("feet: planted flat on the turf, never through it, every foot its own length", () => {
  for (const build of ["slim", "stocky"]) {
    const body = bodyFor(1.9, build);
    for (const name of FIGURE_POSES)
      for (const phase of PHASES) {
        const spec = figureSpec(name, phase);
        const s = figureSkeleton(name, phase, body);
        ["L", "R"].forEach((side, i) => {
          for (const part of ["heel", "ball", "toe"]) assert.ok(s[`${part}${side}`].y > -1e-6, `${name} ${part} under the turf`);
          assert.ok(near(dist(s[`heel${side}`], s[`ball${side}`]), body.heel + body.ball, 1e-6), `${name} foot length`);
          if (spec.feet[i][1] === 0 && !spec.toes[i]) {
            assert.ok(s[`heel${side}`].y < 0.006 && s[`ball${side}`].y < 0.006, `${name} at ${phase}: planted foot not flat`);
          }
        });
      }
  }
});

test("the fingers go on from the wrist, a hand's length less the curl, and never into the turf", () => {
  const body = bodyFor();
  for (const name of FIGURE_POSES)
    for (const phase of PHASES) {
      const s = figureSkeleton(name, phase, body);
      for (const side of ["L", "R"]) {
        const reach = dist(s[`hand${side}`], s[`fingers${side}`]);
        assert.ok(reach <= body.hand + 1e-9 && reach > body.hand * 0.5, `${name} fingers ${reach.toFixed(3)}`);
        assert.ok(s[`fingers${side}`].y >= 0, `${name} fingers in the turf`);
      }
    }
});

test("the bowler's feet stay out of the turf through every action, and his bowling shoulder rises over the top", () => {
  for (const id of Object.keys(BOWLER_STYLES)) {
    let highest = -1;
    for (let t = -2.2; t <= 1.2; t += 0.01) {
      const s = bowlerSkeleton(bowlerAction(id, t, 2), 1.85);
      for (const j of ["heelL", "ballL", "toeL", "heelR", "ballR", "toeR"]) assert.ok(s[j].y > -1e-6, `${id} ${j} at ${t}`);
      highest = Math.max(highest, s.shoulderR.y - s.neck.y);
    }
    assert.ok(highest > 0.02, `${id}: shoulder up ${highest.toFixed(3)} m at the most`);
  }
});
