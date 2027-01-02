import test from "node:test";
import assert from "node:assert/strict";
import { appealNow, bowlerPose } from "../src/render/bowler-motion.js";
import { figureJoints } from "../src/render/figures.js";
import { figureSkeleton } from "../src/render/rig/figure-poses.js";
import { bodyFor } from "../src/render/rig/body.js";
import { JOINTS } from "../src/render/rig/skeleton.js";
import { length3, sub3 } from "../src/render/rig/vec3.js";
import { answer, goUp, shouting, unmoved } from "../src/scenes/appeals.js";
import { signalled } from "../src/scenes/umpire-signals.js";
import { keeping } from "../src/scenes/figure-life.js";
import { bowlingGeometry } from "../src/sim/bowling-side.js";

const PAD = 0.6;
const fielder = (idx, role, x, z) => ({ idx, role, pos: { x, z }, curSpeed: 0 });
const keeper = fielder(0, "keeper", 0.2, -12);
const slip = fielder(2, "slip", 1.6, -12);
const point = fielder(3, "point", 22, 3);
const deep = fielder(4, "long on", -20, 70);

/** A shout `t` s after the pad was hit, answered (if `out` isn't null) 2 s after it. */
function shoutAt(t, { out = null, arm = "right", phase = "decision", side = "over" } = {}) {
  const res = { padHit: true, lbw: true, start: { t: PAD } };
  const scene = { now: 10, phase, phaseT: 0, spinner: false, inn: { bowler: { p: { bowl: { style: "fast", arm } } } } };
  scene.cur = { t: Math.min(PAD + t, 2), runupDur: 2.4, tRun: 2.4, delivery: {}, intent: { wicketSide: side }, play: { res } };
  goUp(scene);
  if (out !== null) {
    scene.now = 12;
    answer(scene, out);
  }
  scene.now = 10 + t;
  return scene;
}

test("the close men and the keeper go up one after another, facing the umpire; nobody out deep does", () => {
  const upAt = (f) => {
    for (let t = 0; t < 2; t += 0.01) if (shouting(shoutAt(t), f)?.pose === "shout") return t;
    return null;
  };
  const times = [keeper, slip, point].map(upAt);
  for (const t of times) assert.ok(t > 0.08 && t < 0.9, `up at ${t}`);
  assert.equal(new Set(times).size, 3, "each in his own time");
  assert.equal(upAt(deep), null);
  assert.ok(shouting(shoutAt(1), keeper).way.z > 30, "towards the far end");
  assert.equal(shouting(shoutAt(1), fielder(1, "bowler", 0, 16)), null);
  const plain = shoutAt(1);
  plain.cur.play.res.lbw = false;
  assert.equal(shouting(plain, keeper), null, "only for an LBW shout");
});

test("the answer: the umpire's unmoved and they're cross, or the finger goes up and they're delighted", () => {
  assert.equal(unmoved(shoutAt(2.2, { out: false })), null, "it takes him a moment");
  assert.equal(unmoved(shoutAt(3, { out: false })).pose, "unmoved");
  assert.equal(unmoved(shoutAt(3, { out: true })), null);
  const after = (f, out) => shouting(shoutAt(3, { out }), f)?.pose;
  assert.equal(after(point, false), "rueful");
  assert.equal(after(keeper, false), "stand");
  assert.equal(after(keeper, true), "celebrate");
  assert.equal(shouting(shoutAt(6, { out: false }), slip), null, "and they get on with it");
  // A review turned it round.
  const scene = shoutAt(3, { out: false });
  answer(scene, true);
  scene.now += 1;
  assert.equal(appealNow(scene).no, null);
  assert.ok(appealNow(scene).yes > 0);
});

test("the bowler turns to the umpire, and with no joint jumping through any of it", () => {
  for (const arm of ["right", "left"])
    for (const side of ["over", "around"])
      for (const out of [true, false]) {
        const { umpireX } = bowlingGeometry(false, side, arm === "left" ? -1 : 1);
        let last = null;
        for (let t = 0.001; t < 7.5; t += 1 / 60) {
          const b = bowlerPose(shoutAt(t, { out: t > 2 ? out : null, arm }), side);
          const way = b.way;
          if (t > 0.7 && t < 2) {
            const to = { x: umpireX - b.x, z: 22.5 - b.z };
            const off = (way.x * to.x + way.z * to.z) / Math.hypot(to.x, to.z);
            assert.ok(off > 0.99, `${arm} ${side}: facing him`);
          }
          const s = figureJoints(
            { kit: { height: 1.82 }, pose: b.pose, phase: b.phase, from: b.from, tweak: b.tweak, side: b.side },
            (Math.atan2(-way.x, -way.z) * 180) / Math.PI,
          );
          const at = (j) => ({ x: b.x - s[j].x, y: s[j].y, z: b.z + s[j].z });
          if (last)
            for (const j of JOINTS) {
              const moved = length3(sub3(at(j), last[j]));
              assert.ok(moved < 0.3, `${arm} ${side} ${out ? "out" : "not out"} at ${t.toFixed(2)}: ${j} ${moved.toFixed(2)} m`);
            }
          last = Object.fromEntries(JOINTS.map((j) => [j, at(j)]));
          assert.ok(Math.hypot(b.x - umpireX, b.z - 22.5) > 0.9, "he doesn't walk into him");
        }
      }
});

test("the umpire's finger goes up once, and stays up into the celebrations", () => {
  let last = 0;
  for (let t = 2; t < 5; t += 1 / 60) {
    const scene = shoutAt(t, { out: true, phase: t < 3 ? "decision" : "after" });
    scene.phaseT = t < 3 ? t - 2 : t - 3;
    scene.cur.onField = true;
    if (t >= 3) scene.cur.done = { rec: { wicket: { how: "lbw" } } };
    const now = signalled(scene);
    assert.equal(now.pose, "outFinger");
    assert.ok(now.phase >= last, `never starts again (${t.toFixed(2)})`);
    last = now.phase;
  }
});

test("over a review the shouting's done", () => {
  const b = bowlerPose(shoutAt(4, { out: false, phase: "review" }), "over");
  assert.equal(b.pose, "stand");
  assert.equal(shouting(shoutAt(4, { out: false, phase: "review" }), slip), null);
});

test("the keeper's on his feet between balls, and down in good time for the next", () => {
  const body = bodyFor();
  const hips = (scene) => {
    const k = keeping(scene);
    return figureSkeleton(k.pose, k.phase, body, 0, 1, k.tweak).pelvis.y;
  };
  const run = (tRun, runupDur = 2.4) => ({ now: 5, phase: "runup", phaseT: tRun, spinner: false, cur: { tRun, runupDur } });
  const standing = hips({ now: 5, phase: "ready", phaseT: 1, cur: null });
  assert.ok(standing > 0.85, `standing: hips at ${standing.toFixed(2)} m`);
  assert.ok(hips(run(0.2)) > 0.85);
  const down = hips(run(1.65));
  assert.ok(down < 0.6, `down 0.75 s before it's bowled: ${down.toFixed(2)} m`);
  assert.ok(Math.abs(hips(run(2.4)) - down) < 0.05, "and he stays there");
});

test("one at head height is taken with the hands cupped over the brow, and brought down past the face", () => {
  const body = bodyFor();
  const at = (t) => figureSkeleton("catch", t, body, 0, 1, null, undefined, 1.84);
  const start = at(0);
  for (const side of ["L", "R"]) assert.ok(start[`hand${side}`].y > start.head.y, "hands above his eyes");
  assert.ok(length3(sub3(start.handL, start.handR)) < 0.25, "together");
  const wide = (s) => length3(sub3(s.elbowL, s.elbowR));
  assert.ok(wide(start) > 0.5, `elbows out: ${wide(start).toFixed(2)} m`);
  for (let t = 0; t <= 1; t += 0.02) {
    const s = at(t);
    for (const side of ["L", "R"]) {
      const gap = length3(sub3(s[`hand${side}`], s.head));
      assert.ok(gap > 0.14, `hand ${gap.toFixed(2)} m from his head at ${t.toFixed(2)}`);
    }
  }
});
