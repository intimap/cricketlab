import test from "node:test";
import assert from "node:assert/strict";
import { cutaway } from "../src/scenes/cutaways.js";

const ball = (rec = {}, o = {}) => ({
  cam: "auto",
  phase: "after",
  phaseT: 0.9,
  human: "bowl",
  inn: { chart: new Array(20), bat: [] },
  cur: {
    t: 5,
    play: { striker: 0, res: { start: { t: 1 } } },
    done: { rec: { total: 0, runsBat: 0, ...rec }, applied: { milestones: [] } },
  },
  ...o,
});
const always = (t) => t.mock.method(Math, "random", () => 0);

test("a quiet ball can bring the bowler, and the batter's four the crowd", (t) => {
  always(t);
  assert.equal(cutaway(ball()), "bowler");
  assert.equal(cutaway(ball({ boundary: 4, runsBat: 4, total: 4 })), "fans");
  assert.equal(cutaway(ball({ boundary: 4, runsBat: 0, total: 5 })), null);
});

test("never over anything that matters, in the nets, or off the automatic camera", (t) => {
  always(t);
  for (const rec of [{ wicket: { how: "bowled" } }, { dropped: "slip" }, { nearRunout: true }])
    assert.equal(cutaway(ball(rec)), null);
  for (const o of [{ nets: true }, { lesson: {} }, { cam: "wide" }, { phase: "ready" }, { phase: "setup" }, { phase: "runup" }])
    assert.equal(cutaway(ball({}, o)), null);
});

test("not two close together", (t) => {
  always(t);
  const scene = ball();
  assert.equal(cutaway(scene), "bowler");
  scene.cur = ball().cur;
  scene.inn.chart.push({});
  assert.equal(cutaway(scene), null);
});
