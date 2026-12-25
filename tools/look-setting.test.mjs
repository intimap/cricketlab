// Which looks are offered, and what someone who'd chosen the parked PIXEL look gets.
import test from "node:test";
import assert from "node:assert/strict";

const kept = new Map();
globalThis.localStorage = {
  getItem: (k) => kept.get(k) ?? null,
  setItem: (k, v) => void kept.set(k, String(v)),
  removeItem: (k) => void kept.delete(k),
};
const { save } = await import("../src/engine/storage.js");
let loads = 0;
/** The setting as a fresh page finds it, with `look` already saved. */
const opened = (look) => {
  if (look) save("look", look);
  return import(`../src/scenes/look-setting.js?${loads++}`);
};

test("a new player, or one who had PIXEL, gets Y2K; POSTER stays as chosen", async () => {
  assert.equal((await opened()).lookLabel(), "Y2K");
  assert.equal((await opened("PIXEL")).lookLabel(), "Y2K");
  assert.equal((await opened("POSTER")).lookLabel(), "POSTER");
});

test("the menu goes between the two, and never to PIXEL", async () => {
  const look = await opened("Y2K");
  assert.deepEqual([look.cycleLook(), look.cycleLook(), look.cycleLook()], ["POSTER", "Y2K", "POSTER"]);
});

test("a browser that can't draw them still gets the pixels", async () => {
  const look = await opened("Y2K");
  assert.ok(look.posterWanted() && look.y2kWanted());
  look.posterFailed();
  assert.ok(!look.posterWanted() && !look.y2kWanted());
});
