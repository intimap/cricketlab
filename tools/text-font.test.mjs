// The text font (engine/font-glyphs.js): every glyph is whole, figures line up in columns, and text is
// measured by its letters' own widths.
import test from "node:test";
import assert from "node:assert/strict";
import { GLYPHS, GAP } from "../src/engine/font-glyphs.js";

// engine/text.js draws to the screen's canvas; only its measuring is used here.
globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }), getElementById: () => null };
const { textWidth, wrapText } = await import("../src/engine/text.js");

test("figures are all one width, so columns of numbers line up; letters take their own", () => {
  const widths = new Set([..."0123456789"].map((d) => GLYPHS[d].w));
  assert.equal(widths.size, 1);
  assert.ok(GLYPHS.I.w < GLYPHS.O.w && GLYPHS.O.w < GLYPHS.M.w);
  assert.equal(textWidth("IM"), GLYPHS.I.w + GAP + GLYPHS.M.w);
  assert.equal(textWidth("im"), textWidth("IM"), "small letters are drawn as capitals");
  assert.equal(textWidth("AB", 2), textWidth("AB") * 2);
  assert.equal(textWidth(""), 0);
});

test("ordinary sentences take about the room the old six-pixel letters did, and wrapping fits the box", () => {
  const line = "WOAKESLEY IN FROM THE MEMBERS END -- A GOOD AREA, FOURTH STUMP -- INSIDE EDGE ONTO THE PAD";
  const was = line.length * 6 - 1;
  assert.ok(Math.abs(textWidth(line) - was) < was * 0.08, `${textWidth(line)} against ${was}`);
  const lines = wrapText(line, 30);
  assert.ok(lines.length >= 3 && lines.every((l) => textWidth(l) <= 30 * 6));
  assert.equal(lines.join(" "), line);
});

test("the PRESSURE meter: the eye pulls it to BAT, pressure (counting more) to BALL, level in the middle", async () => {
  const { batVsBall, PRESSURE_WEIGHT } = await import("../src/render/batter-meters.js");
  assert.equal(batVsBall(0, 0), 0);
  assert.equal(batVsBall(1, 0), 1);
  assert.equal(batVsBall(0, 1), -1);
  assert.ok(Math.abs(batVsBall(0.6, 0.4) - (0.6 - 0.4 * PRESSURE_WEIGHT)) < 1e-9);
  assert.equal(batVsBall(0.5, null), 0.5, "the nets: no pressure");
});
