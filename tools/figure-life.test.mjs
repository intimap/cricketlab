// People between the action: still poses that breathe, celebrations, running styles, easing and loose cloth.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bodyFor } from "../src/render/rig/body.js";
import { JOINTS } from "../src/render/rig/skeleton.js";
import { length3, sub3, v3 } from "../src/render/rig/vec3.js";
import { figureSkeleton } from "../src/render/rig/figure-poses.js";
import { PLAIN_STRIDE, strideOf } from "../src/render/rig/figure-gait.js";
import { eased, strideCount } from "../src/render/rig/figure-blend.js";
import { dressed, wearing } from "../src/render/rig/cloth.js";
import { figureJoints } from "../src/render/figures.js";
import { bowlerPose } from "../src/render/bowler-motion.js";
import { keeping } from "../src/scenes/figure-life.js";

const body = bodyFor(1.82);
const dist = (a, b) => length3(sub3(a, b));
const most = (a, b) => Math.max(...JOINTS.map((j) => dist(a[j], b[j])));
const LIVING = ["stand", "ready", "keeper", "celebrate", "wicket", "appeal", "outFinger"];

test("nobody stands frozen: every waiting, shouting and celebrating pose moves", () => {
  for (const name of LIVING) {
    const start = figureSkeleton(name, 0, body);
    const moved = Math.max(...[0.3, 0.8, 1.5, 2.5].map((t) => most(start, figureSkeleton(name, t, body))));
    assert.ok(moved > 0.02, `${name} moves ${moved.toFixed(3)} m`);
  }
});

test("they move smoothly: no joint goes faster than an arm can be thrown", () => {
  const dt = 1 / 120;
  for (const name of LIVING)
    for (const rest of name === "celebrate" ? [0, 1, 2] : name === "stand" ? ["sides", "hips", "front"] : [undefined]) {
      let last = null;
      for (let t = 0; t < 4; t += dt) {
        const s = figureSkeleton(name, t, body, 0, 1, null, PLAIN_STRIDE, rest);
        for (const j of JOINTS) assert.ok(s[j].y > -0.02, `${name} at ${t.toFixed(2)}: ${j} below ground`);
        if (last) assert.ok(most(last, s) < 16 * dt, `${name} at ${t.toFixed(2)}: ${(most(last, s) / dt).toFixed(1)} m/s`);
        last = s;
      }
    }
});

test("players run in their own ways, the same each time, a heavy man shorter and flatter", () => {
  const kit = (name, build, height) => ({ name, build, height });
  const heavy = strideOf(kit("A. Name", "stocky", 1.75));
  const tall = strideOf(kit("A. Name", "slim", 1.95));
  assert.ok(heavy.stride < tall.stride && heavy.spring < tall.spring && heavy.roll > tall.roll);
  assert.deepEqual(strideOf(kit("A. Name", "stocky", 1.75)), heavy);
  assert.notDeepEqual(strideOf(kit("B. Name", "stocky", 1.75)), heavy);
  assert.equal(strideOf({}), PLAIN_STRIDE);
  for (const own of [heavy, tall]) for (const n of Object.values(own)) assert.ok(Math.abs(n) < 2.2, `${n}`);
});

test("one pose eases into the next, and a cut in time doesn't", () => {
  const show = (now, pose, phase = now) => {
    const one = eased("someone", now, { pose, phase, own: PLAIN_STRIDE });
    return figureSkeleton(one.pose, one.phase, body, 0, one.side, one.tweak);
  };
  const dt = 1 / 60;
  let last = show(10, "sprint", 0.3);
  for (let i = 1; i < 20; i++) {
    const next = show(10 + i * dt, "ready");
    assert.ok(most(last, next) < 0.2, `frame ${i}: ${most(last, next).toFixed(2)} m`);
    last = next;
  }
  assert.ok(most(last, figureSkeleton("ready", 10 + 19 * dt, body)) < 1e-9, "settled");
  assert.ok(most(show(3, "stand"), figureSkeleton("stand", 3, body)) < 1e-9, "fresh after a cut");
});

test("a change of pace never spins a runner's legs", () => {
  let last = strideCount("runner", 600, 1.8);
  for (let i = 1; i < 60; i++) {
    const next = strideCount("runner", 600 + i / 60, 1.8 + i * 0.02);
    assert.ok(next > last && next - last < 0.06);
    last = next;
  }
});

test("the keeper comes up with the ball", () => {
  const samples = Array.from({ length: 61 }, (_, i) => ({ t: i / 240, x: 0, y: 1, z: 18 - i * 0.3 }));
  const at = (t, contactDone = false) => {
    const one = keeping({ now: 1, phase: "flight", cur: { t, contactDone, delivery: { samples } } });
    return figureSkeleton(one.pose, one.phase, body, 0, 1, one.tweak).head.y;
  };
  assert.ok(at(0) < 1.3 && at(0.2) > at(0.14) && at(0.14) > at(0.02));
  assert.ok(at(0.25, true) > at(0) + 0.2);
});

test("the bowler breaks out of his action into his celebration or appeal without a jump", () => {
  const res = { padHit: true, lbw: true, start: { t: 0.6 } };
  const scene = (t, more = {}) => ({
    phase: "flight",
    phaseT: 0,
    spinner: false,
    inn: { bowler: { p: { bowl: { style: "medium" } } } },
    cur: { t, runupDur: 2.4, tRun: 2.4, delivery: {}, play: { res }, ...more },
  });
  const kit = { height: 1.82 };
  const world = (b) => {
    const s = figureJoints({ kit, pose: b.pose, phase: b.phase, from: b.from }, 0);
    return (j) => v3(b.x - s[j].x, s[j].y, b.z + s[j].z);
  };
  const plays = {
    appeal: (t) => scene(t),
    wicket: (t) => ({ ...scene(t, { play: { res: {} }, done: { rec: { wicket: {} } }, wonAt: 0.6 }), phase: "after" }),
  };
  for (const [name, play] of Object.entries(plays)) {
    let last = null;
    for (let t = 0.601; t < 3; t += 1 / 60) {
      const b = bowlerPose(play(t), "over");
      assert.equal(b.pose, name);
      const at = world(b);
      if (last) for (const j of JOINTS) assert.ok(dist(at(j), last(j)) < 0.3, `${name} at ${t.toFixed(2)}: ${j}`);
      last = at;
    }
  }
});

test("cloth trails a runner, never far, and hangs still when nobody's said who's wearing it", () => {
  const joints = figureSkeleton("stand", 0, body);
  const moved = (z) => Object.fromEntries(Object.entries(joints).map(([k, p]) => [k, v3(p.x, p.y, p.z + z)]));
  let worn = null;
  for (let i = 0; i < 60; i++) worn = dressed(wearing({}, "runner", i / 60), moved((i / 60) * 6));
  assert.ok(worn.cloth.hem.z < -0.02 && length3(worn.cloth.hem) <= 0.0651, `${worn.cloth.hem.z}`);
  assert.equal(dressed({}, joints), joints);
  const cut = dressed(wearing({}, "runner", 0.2), joints);
  assert.equal(length3(cut.cloth.hem), 0);
});
