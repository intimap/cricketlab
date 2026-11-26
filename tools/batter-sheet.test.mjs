// The batter's sprite sheet sandbox (render/batter/batter-sheet.js): its layout, and which frame a stroke shows.
import test from "node:test";
import assert from "node:assert/strict";

globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }), getElementById: () => null };
const { SHEET_ANIMS, SHEET_SIZE, CELL, ANCHOR, frameTimes, sheetFrame, sheetClipFor } =
  await import("../src/render/batter/batter-sheet.js");
const { BATTER_CLIPS } = await import("../src/render/batter/batter-motion-all.js");

test("the sheet: a row per animation, frames through each clip from its start to its end, feet inside the cell", () => {
  assert.equal(SHEET_SIZE.h, CELL.h * SHEET_ANIMS.length);
  assert.ok(ANCHOR.x > 0 && ANCHOR.x < CELL.w && ANCHOR.y > 0 && ANCHOR.y < CELL.h);
  for (const a of SHEET_ANIMS.filter((x) => x.clip)) {
    const t = frameTimes(a);
    assert.equal(t.length, a.frames);
    assert.equal(t[0], BATTER_CLIPS[a.clip].start);
    assert.ok(Math.abs(t.at(-1) - BATTER_CLIPS[a.clip].end) < 1e-9);
    assert.ok(a.frames * CELL.w <= SHEET_SIZE.w);
  }
});

test("a stroke shows its nearest frame; similar strokes borrow one; the rest are left to the rig", () => {
  assert.deepEqual(sheetFrame(null, 0), { row: 0, col: 0 }, "no stroke: the stance");
  const row = SHEET_ANIMS.findIndex((a) => a.clip === "pull");
  const times = frameTimes(SHEET_ANIMS[row]);
  assert.deepEqual(sheetFrame("pull", times[3] + 0.001), { row, col: 3 });
  assert.equal(sheetClipFor("coverDrive"), "straightDrive");
  assert.equal(sheetClipFor("hook"), "pull");
  assert.equal(sheetFrame("reverseSweep", 0), null);
});
