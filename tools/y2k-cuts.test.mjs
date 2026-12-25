import test from "node:test";
import assert from "node:assert/strict";
import { cutBetween, replayHold } from "../src/scenes/y2k-cuts.js";
import { cycleLook, lookLabel } from "../src/scenes/look-setting.js";

test("the Y2K look wipes between screens and views, with the logo only before a replay", () => {
  const menu = { page: "game" };
  const match = {};
  assert.equal(cutBetween(null, { scene: menu, part: "game" }), null, "nothing to wipe off at the start");
  assert.equal(cutBetween({ scene: match, part: "" }, { scene: match, part: "" }), null);
  assert.equal(cutBetween({ scene: menu, part: "game" }, { scene: match, part: "" }).kind, "sweep");
  assert.equal(cutBetween({ scene: match, part: "" }, { scene: match, part: "replay" }).kind, "logo");
  assert.equal(cutBetween({ scene: match, part: "replay" }, { scene: match, part: "walkout" }).kind, "sweep");
  assert.ok(
    cutBetween({ scene: menu, part: "game" }, { scene: menu, part: "teams" }).time <
      cutBetween({ scene: menu, part: "teams" }, { scene: match, part: "" }).time,
    "the menu's own pages turn quicker",
  );
});

test("replays only wait for the logo in the Y2K look", () => {
  assert.ok(lookLabel() === "Y2K" && replayHold() > 0);
  cycleLook();
  assert.equal(replayHold(), 0);
});
