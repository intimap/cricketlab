import test from "node:test";
import assert from "node:assert/strict";
import { buildScenery, CORNER_FLOATS } from "../src/render/poster/poster-ground.js";
import { cameraMatrix, closePinhole, lookFrom, pinhole, through } from "../src/render/poster/lens.js";
import { runsSeen, slicedCapsules, slicedFaces } from "../src/render/poster/slices.js";
import { CAPSULE_FLOATS } from "../src/render/poster/solids.js";
import { PARKLANDS_MAP } from "../src/render/venue/parklands-map.js";
import { tvPinhole } from "../src/render/venue/venue-cameras.js";
import { MID_PITCH } from "../src/sim/geometry.js";

const ground = buildScenery(PARKLANDS_MAP);
const capsules = ground.capsules.data.subarray(0, ground.capsules.count * CAPSULE_FLOATS);
const faces = ground.faces.subarray(6 * CORNER_FLOATS);
const tv = pinhole({ ...tvPinhole(), near: 850, far: 1600 });
const CAMERAS = {
  batting: closePinhole(false),
  bowling: closePinhole(true),
  whole: tv,
  play: through(tv, { zoom: 2.2, cx: 320, cy: 200 }),
  replay: lookFrom({ x: -9, y: 2.2, z: -6 }, { x: 0, y: 1.6, z: 6 }),
};

test("slicing the scenery loses nothing", () => {
  for (const [data, size, cut] of [
    [capsules, CAPSULE_FLOATS, slicedCapsules],
    [faces, CORNER_FLOATS * 3, slicedFaces],
  ]) {
    const { data: out, slices } = cut(data);
    assert.equal(
      slices.reduce((n, s) => n + s.count, 0),
      data.length / size,
    );
    const sum = (list) => list.reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum(out) - sum(data)) < 1);
  }
});

test("everything in the picture is in a slice that's drawn, from either end", () => {
  const { data, slices } = slicedCapsules(capsules);
  for (const [name, camera] of Object.entries(CAMERAS))
    for (const turned of [1, -1]) {
      const m = cameraMatrix(camera);
      const runs = runsSeen(slices, m, turned);
      const drawn = (i) => runs.some(([first, count]) => i >= first && i < first + count);
      for (let i = 0; i < data.length / CAPSULE_FLOATS; i++) {
        const [x, y, z] = data.subarray(i * CAPSULE_FLOATS);
        const p = [x * turned, y, MID_PITCH + (z - MID_PITCH) * turned];
        const [cx, cy, w] = [0, 1, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
        if (w > 0 && Math.abs(cx) < w && Math.abs(cy) < w) assert.ok(drawn(i), `${name} ${turned}: ${p}`);
      }
    }
});

test("close to the play, the wide camera leaves most of the scenery out", () => {
  const { slices } = slicedCapsules(capsules);
  const seen = runsSeen(slices, cameraMatrix(CAMERAS.play), 1).reduce((n, [, count]) => n + count, 0);
  assert.ok(seen < ground.capsules.count / 2, `${seen} of ${ground.capsules.count}`);
});
