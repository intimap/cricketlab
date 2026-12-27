import test from "node:test";
import assert from "node:assert/strict";
import { projectWide, unprojectWide, setWideCamera } from "../src/render/camera.js";
import { BOUNDARY, MID_PITCH } from "../src/sim/geometry.js";
import { GROUNDS, GROUND_CHOICES } from "../src/render/grounds.js";
import { FONTS, MODEL_URLS } from "../src/assets.js";
import fs from "node:fs";

test("fielder placement round-trips through every ground's wide camera within a centimetre, rope in shot", () => {
  for (const id of GROUND_CHOICES) {
    setWideCamera(GROUNDS[id].wide.camera);
    for (let degrees = 0; degrees < 360; degrees += 3)
      for (const d of [0, 5, 20, 40, BOUNDARY]) {
        const a = (degrees * Math.PI) / 180;
        const x = d * Math.sin(a);
        const z = MID_PITCH + d * Math.cos(a);
        const p = projectWide(x, 0, z);
        const q = unprojectWide(p.x, p.y);
        assert.ok(Math.hypot(q.x - x, q.z - z) < 0.01, `${id}: ${d} m at ${degrees}`);
        assert.ok(p.x > 0 && p.x < 640 && p.y > 0 && p.y < 300, `${id}: above the score bar at ${degrees}`);
      }
  }
});

test("every ground is built from a map, and every listed file is there", () => {
  for (const id of GROUND_CHOICES) assert.ok(GROUNDS[id].venue?.parts.length, id);
  for (const url of [...Object.values(MODEL_URLS), ...FONTS.map((f) => f[2])]) assert.ok(fs.existsSync(url), url.pathname);
});
