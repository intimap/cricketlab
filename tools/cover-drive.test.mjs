import test from "node:test";
import assert from "node:assert/strict";
import { sampleBatterMotion } from "../src/render/batter/batter-motion-all.js";
import { solveBatterSkeleton } from "../src/render/batter/batter-skeleton.js";
import { rigStroke } from "../src/scenes/batter-stroke.js";

const at = (name, t) => solveBatterSkeleton(sampleBatterMotion(name, t));
const OFF_SIDE = ["offDrive", "coverDrive", "coverDriveFull", "loftedOffDrive", "loftedCoverDrive"];

test("drives through the off side follow the ball there, never across him to leg", () => {
  for (const name of OFF_SIDE)
    for (let t = 0.03; t <= 0.45; t += 0.02) {
      const { batDir, batToe, head } = at(name, t);
      assert.ok(batDir.x > -0.05, `${name}: blade to leg at ${t.toFixed(2)}`);
      assert.ok(batToe.x > head.x - 3, `${name}: bat across him at ${t.toFixed(2)}`);
    }
});

test("a cover drive finishes tall behind a high front elbow, gloves in front of his face, and holds it", () => {
  for (const name of ["coverDrive", "coverDriveFull"]) {
    const contact = at(name, 0);
    const finish = at(name, 0.2);
    assert.ok(finish.frontElbow.y > finish.frontShoulder.y + 5, `${name}: elbow`);
    assert.ok(Math.abs(finish.topHand.y - finish.head.y) < 14, `${name}: gloves`);
    assert.ok(finish.topHand.z > finish.head.z + 5, `${name}: in front`);
    assert.ok(finish.head.y > contact.head.y + 2, `${name}: rises`);
    assert.ok(Math.abs(at(name, 0.45).batToe.y - finish.batToe.y) < 4, `${name}: held`);
  }
  assert.ok(at("coverDrive", 0.2).batToe.y < at("coverDrive", 0.2).topHand.y - 15, "timed, the bat hangs from his hands");
  assert.ok(at("coverDriveFull", 0.2).batToe.y > at("coverDriveFull", 0.2).topHand.y, "hit hard, it goes on up");
});

test("the hands lead the bat down", () => {
  const { topHand, batToe, head } = at("coverDrive", -0.042);
  assert.ok(topHand.y < head.y - 18 && batToe.y > topHand.y - 10);
});

test("strokes hit hard get their flourish, and a yorker slogged to leg is the helicopter", () => {
  const played = (charge, shotName, type = "drive", pitchZ = 5) => {
    const cur = { delivery: { pitchedAt: { z: pitchZ }, samples: [] }, swingAt: 0.6, backliftAt: 0.4, swingType: type };
    cur.shot = { type, charge, feet: { stride: type === "cutpull" ? "back" : "forward", across: 0 } };
    cur.play = { res: { contact: { kind: "middle", shotName, at: { x: 0.4, y: 0.4 } } } };
    return rigStroke({}, cur).name;
  };
  const strokes = [
    ["cover drive", "drive", "coverDrive"],
    ["straight drive", "drive", "straightDrive"],
    ["clip off the pads", "drive", "clipOffPads"],
    ["cut", "cutpull", "cut"],
  ];
  for (const [shotName, type, clip] of strokes) {
    assert.equal(played(0.25, shotName, type), clip);
    assert.equal(played(0.95, shotName, type), `${clip}Full`);
  }
  assert.equal(played(0.95, "off drive"), "offDrive");
  assert.equal(played(0.95, "slog over midwicket", "loft", 1.8), "helicopter");
  assert.equal(played(0.5, "slog over midwicket", "loft", 1.8), "slogMidwicket", "not hit hard enough");
  assert.equal(played(0.95, "slog over midwicket", "loft", 5), "slogMidwicket", "not full enough");
});
