import test from "node:test";
import assert from "node:assert/strict";
import { projectClose, setCloseEnd, setCloseLens, setFacing, viewFacing } from "../src/render/camera.js";
import { POSTER_LENS, posterMatrix } from "../src/render/poster/lens.js";
import { INKS, inksFor } from "../src/render/poster/inks.js";
import { buildScenery, canBuild, CORNER_FLOATS } from "../src/render/poster/poster-ground.js";
import { Capsules, CAPSULE_FLOATS } from "../src/render/poster/solids.js";
import { addFigure } from "../src/render/poster/poster-figure.js";
import { figureJoints } from "../src/render/figures.js";
import { PARKLANDS_MAP } from "../src/render/venue/parklands-map.js";

/** Where the poster's matrix puts a world point on the 640 x 360 screen. */
function printed(fromBowler, p) {
  const m = posterMatrix(fromBowler, 0, 360);
  const at = (row) => m[row] * p.x + m[4 + row] * p.y + m[8 + row] * p.z + m[12 + row];
  return { x: 320 + (320 * at(0)) / at(3), y: 180 - (180 * at(1)) / at(3) };
}

test("the poster draws the pitch exactly where the game's markers go", () => {
  try {
    setCloseLens(POSTER_LENS);
    for (const hand of [1, -1])
      for (const fromBowler of [false, true]) {
        setFacing(hand);
        setCloseEnd(fromBowler);
        for (const [x, y, z] of [
          [0, 0, 0],
          [0.4, 1.1, 6],
          [-1.3, 0, 20.12],
          [0.2, 2.4, 14],
        ]) {
          const marker = projectClose(x, y, z);
          const print = printed(fromBowler, { x: x * viewFacing(), y, z });
          assert.ok(Math.hypot(marker.x - print.x, marker.y - print.y) < 0.01, `${hand} ${fromBowler} ${x},${y},${z}`);
        }
      }
  } finally {
    setCloseLens(null);
    setCloseEnd(false);
    setFacing(1);
  }
});

test("putting the pixel look's lens back leaves its camera as it was", () => {
  const before = projectClose(0.3, 1, 5);
  setCloseLens(POSTER_LENS);
  assert.notEqual(projectClose(0.3, 1, 5).y, before.y);
  setCloseLens(null);
  assert.deepEqual(projectClose(0.3, 1, 5), before);
});

test("every time and weather has a full set of inks", () => {
  for (const time of ["midday", "afternoon", "evening", "night"])
    for (const weather of ["sunny", "hot", "humid", "overcast", "rain"])
      for (const pitch of ["green", "dust", "cracked"]) {
        const { floats } = inksFor(time, weather, pitch);
        assert.equal(floats.length, INKS.length * 3);
        assert.ok(floats.every((v) => v >= 0 && v <= 1));
      }
});

test("Parklands builds, the same every time", () => {
  assert.ok(canBuild(PARKLANDS_MAP));
  const [a, b] = [buildScenery(PARKLANDS_MAP), buildScenery(PARKLANDS_MAP)];
  assert.equal(a.faces.length, a.corners * CORNER_FLOATS);
  assert.ok(a.faces.every(Number.isFinite) && a.capsules.data.every(Number.isFinite));
  assert.ok(a.capsules.count > 200 && a.capsules.count * CAPSULE_FLOATS < a.capsules.data.length);
  assert.deepEqual(a.capsules.data, b.capsules.data);
  assert.ok(!canBuild(null));
});

test("players differ in outline: a helmet, a hat, a beard and a build all change the shapes", () => {
  const kit = { shirt: "#f2c230", pants: "#1e6b3a", cap: "#1e6b3a", skin: "#c89070", hair: "#3b2a1e", height: 1.82 };
  const shape = (more = {}, headwear = "cap") => {
    const out = new Capsules(200);
    const own = { ...kit, ...more };
    addFigure(out, { joints: figureJoints({ kit: own, pose: "stand", phase: 0 }, 0), kit: own, headwear });
    const used = out.data.subarray(0, out.count * CAPSULE_FLOATS);
    assert.ok(used.every(Number.isFinite));
    return used.join();
  };
  const all = [
    shape(),
    shape({}, "helmet"),
    shape({}, "hat"),
    shape({}, "bare"),
    shape({ beard: "full" }),
    shape({ build: "stocky" }),
  ];
  assert.equal(new Set(all).size, all.length);
});
