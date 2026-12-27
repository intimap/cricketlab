import test from "node:test";
import assert from "node:assert/strict";
import { endFrame, mouse } from "../src/engine/input.js";
import { away, watchAway } from "../src/engine/away.js";
import { persist } from "../src/engine/fetching.js";
import { FrameLog } from "../src/engine/frame-log.js";
import { COUNT, Hold } from "../src/scenes/hold.js";

/** Tap, then how long (s) it is till play goes on. */
function backAfter(phase) {
  const hold = new Hold();
  const scene = { inn: {}, phase };
  hold.start(scene);
  for (let i = 0; i < 100; i++) assert.ok(hold.update(0.05, scene), "waits as long as it takes");
  mouse.pressed = true;
  assert.ok(hold.update(0.05, scene), "the tap itself is not for the game");
  endFrame();
  let t = 0;
  while (hold.update(0.05, scene)) t += 0.05;
  return t;
}

test("back from another app the match waits for a tap, and counts down if a ball's on its way", () => {
  assert.ok(Math.abs(backAfter("flight") - 3 * COUNT) < 0.11);
  assert.ok(Math.abs(backAfter("runup") - 3 * COUNT) < 0.11);
  assert.equal(backAfter("ready"), 0);
});

test("a menu, or a match already paused, isn't held", () => {
  for (const scene of [{}, { inn: {}, phase: "pause" }, null]) {
    const hold = new Hold();
    hold.start(scene);
    assert.equal(hold.update(0.05, scene), false);
  }
});

test("a file that fails is asked for again, and gives up in the end", async () => {
  let asked = 0;
  const got = await persist(() => (++asked < 3 ? Promise.reject(new Error("no signal")) : Promise.resolve("here")), [1, 1]);
  assert.equal(got, "here");
  await assert.rejects(persist(() => Promise.reject(new Error("gone")), [1]));
});

test("the readout's numbers: frames a second, the late ones, by view and minute", () => {
  const log = new FrameLog();
  for (let i = 0; i < 3600; i++) log.add(1000 / 60, 4, "close view", 1280);
  for (let i = 0; i < 1800; i++) log.add(1000 / 30, 9, "moving camera", 854);
  log.add(5000, 1, "close view", 1280);
  const { by, minutes } = log.report();
  assert.deepEqual([by["close view"].fps, by["close view"].late, by["moving camera"].fps, by["854 wide"].late], [60, 0, 30, 100]);
  assert.equal(by["moving camera"].work, 9);
  assert.equal(log.fps, 30);
  assert.ok(minutes.length >= 2 && minutes[0] === 60 && minutes[1] === 30, minutes.join());
});

test("put away by a phone that never says it's back: the first touch is enough", () => {
  const page = Object.assign(new EventTarget(), { hidden: false });
  Object.assign(globalThis, { document: page, window: new EventTarget(), matchMedia: () => ({ matches: false }) });
  const said = [];
  watchAway(
    () => said.push("left"),
    () => said.push("back"),
  );
  window.dispatchEvent(new Event("pagehide"));
  assert.ok(away());
  window.dispatchEvent(new Event("pointerdown"));
  assert.ok(!away());
  assert.deepEqual(said, ["left", "back"]);
  for (const name of ["document", "window", "matchMedia"]) delete globalThis[name];
});
