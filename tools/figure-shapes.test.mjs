// Every pose, stroke and bowling action makes a whole figure: solid shapes, all of them somewhere sensible.
import test from "node:test";
import assert from "node:assert/strict";
import { figureJoints } from "../src/render/figures.js";
import { addFigure } from "../src/render/y2k/y2k-figure.js";
import { Capsules, CAPSULE_FLOATS } from "../src/render/poster/solids.js";
import { FIGURE_POSES } from "../src/render/rig/figure-poses.js";
import { BATTER_CLIPS, sampleGameBatterMotion } from "../src/render/batter/batter-motion-all.js";
import { UNITS_PER_METRE } from "../src/render/batter/batter-skeleton.js";
import { bowlerAction } from "../src/render/bowler/bowler-action.js";
import { bowlerSkeleton } from "../src/render/bowler/bowler-skeleton.js";
import { BOWLER_STYLES } from "../src/render/bowler/bowler-styles.js";
import { addBatting } from "../src/scenes/poster-people.js";

const KIT = {
  shirt: "#f7f2e2",
  shade: "#cdc4a5",
  pants: "#eee6cf",
  skin: "#d8a27a",
  hair: "#3b2a1e",
  cap: "#172a50",
  cap2: "#c9a227",
  grip: "#2b2b33",
  hand: "right",
  height: 1.82,
};

function whole(add, what) {
  const people = new Capsules(300);
  add(people);
  assert.ok(people.count > 12, `${what}: ${people.count} shapes`);
  const n = people.data.subarray(0, people.count * CAPSULE_FLOATS);
  assert.ok(
    n.every((v) => Number.isFinite(v)),
    what,
  );
}

test("every pose makes a whole figure, as fielder, keeper, batter or umpire, from any side", () => {
  for (const pose of Object.keys(FIGURE_POSES))
    for (const phase of [0, 0.4, 1])
      for (const facing of [0, 90, 200])
        for (const role of [{}, { keeper: true }, { batter: true, headwear: "helmet" }, { umpire: true, headwear: "hat" }])
          whole(
            (out) => addFigure(out, { joints: figureJoints({ kit: KIT, pose, phase }, facing), kit: KIT, ...role }),
            `${pose} at ${phase}`,
          );
});

test("the striker is whole through every stroke, either hand", () => {
  const place = { x: 0, z: 1, size: 1 / UNITS_PER_METRE };
  for (const [name, clip] of Object.entries(BATTER_CLIPS))
    for (const k of [0, 0.3, 0.5, 0.7, 1])
      for (const way of [1, -1]) {
        const pose = sampleGameBatterMotion(name, clip.start + (clip.end - clip.start) * k);
        whole((out) => addBatting(out, { pose, kit: KIT, place }, way), `${name} at ${k}`);
      }
});

test("the bowler is whole through his whole action, every style", () => {
  for (const id of Object.keys(BOWLER_STYLES))
    for (let t = -1; t <= 1; t += 0.1) {
      const joints = bowlerSkeleton(bowlerAction(id, t, 2.4), KIT.height, "average");
      whole((out) => addFigure(out, { joints, kit: KIT }), `${id} at ${t.toFixed(1)}`);
    }
});
