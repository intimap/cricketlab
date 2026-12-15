// Replays: which balls get one, and which stretch of the tape is shown.
import { test } from "node:test";
import assert from "node:assert/strict";
import { replayWorthy, replayOrReturn } from "../src/scenes/replay.js";

/** A tape of `secs` seconds: run-up for the first second, then the flight, the ball dead at `deadAt`. */
function scene(rec, secs, deadAt) {
  const cur = { done: { rec } };
  const frames = [];
  for (let t = 0; t <= secs; t += 1 / 60) {
    const phase = t < 1 ? "runup" : "flight";
    frames.push({ now: t, phase, view: "close", cur: { contactDone: t > 1.6, play: { live: { dead: t >= deadAt } } } });
  }
  let phase = "after";
  return {
    cur,
    view: "close",
    tape: { cur, frames },
    setPhase: (p) => (phase = p),
    get phase() {
      return phase;
    },
  };
}

test("wickets, sixes, drops and near run-outs are replayed; a single isn't", () => {
  assert.ok(replayWorthy({ wicket: { how: "bowled" } }));
  assert.ok(replayWorthy({ boundary: 6 }));
  assert.ok(replayWorthy({ dropped: true }));
  assert.ok(replayWorthy({ nearRunout: {} }));
  assert.ok(!replayWorthy({ boundary: 4 }));
  assert.ok(!replayWorthy({ runsBat: 1 }));
});

test("the replay runs from just before the release to just after the ball's dead", () => {
  const s = scene({ wicket: { how: "bowled" } }, 4, 2.2);
  replayOrReturn(s);
  assert.equal(s.phase, "replay");
  const [[from, to]] = s.replay.parts;
  assert.ok(Math.abs(from - 0.4) < 0.05 && Math.abs(to - 2.9) < 0.05);
});

test("a long chase is cut to the delivery and its end; nothing worth it goes straight on", () => {
  const s = scene({ boundary: 6 }, 12, 11);
  replayOrReturn(s);
  assert.equal(s.replay.parts.length, 2);
  const quiet = scene({ runsBat: 1 }, 4, 2);
  replayOrReturn(quiet);
  assert.equal(quiet.phase, "return");
});
