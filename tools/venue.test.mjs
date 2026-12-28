// The grounds' maps (render/venue/): where things land, the ends, and the wide TV camera.
import test from "node:test";
import assert from "node:assert/strict";
import { MID_PITCH, BOUNDARY } from "../src/sim/geometry.js";
import { canBuild } from "../src/render/poster/poster-ground.js";
import { DEFAULT_GROUND, GROUND_CHOICES, GROUNDS } from "../src/render/grounds.js";
import { CITY_BOWL_MAP } from "../src/render/venue/city-bowl-map.js";
import { PARKLANDS_MAP } from "../src/render/venue/parklands-map.js";
import { tvWideCamera } from "../src/render/venue/venue-cameras.js";
import { bowlingEndOf, mapToWorld, polar, worldToMap } from "../src/render/venue/venue-map.js";

test("the map turns with the bowling end each over", () => {
  assert.deepEqual([0, 1, 2, 3].map(bowlingEndOf), [0, 1, 0, 1]);
  for (const end of [0, 1]) {
    const w = mapToWorld(12, 30, end);
    assert.deepEqual(worldToMap(w.x, w.z, end), { x: 12, z: 30 });
  }
  // The pavilion is behind the bowler's stumps (world z beyond 20.12) when he bowls from end 0.
  assert.ok(mapToWorld(0, 100, 0).z > 20.12 && mapToWorld(0, 100, 1).z < 0);
});

test("the wide TV camera: true perspective, the whole ground in shot, field placing round-trips", () => {
  const cam = tvWideCamera();
  const near = cam.project(0, 0, MID_PITCH - BOUNDARY);
  const far = cam.project(0, 0, MID_PITCH + BOUNDARY);
  const middle = cam.project(0, 0, MID_PITCH);
  const ratio = (middle.y - far.y) / (near.y - middle.y);
  assert.ok(ratio > 0.85 && ratio < 0.95, `far rope ${ratio.toFixed(2)} the size of the near`);
  assert.ok(near.y < 300, "the near rope clears the score bar");
  for (let deg = 0; deg < 360; deg += 5) {
    const p = polar(deg, BOUNDARY);
    const s = cam.project(p.x, 0, p.z + MID_PITCH);
    assert.ok(s.x > 40 && s.x < 600 && s.y > 100 && s.y < 300, `rope at ${deg} in shot`);
    const q = cam.unproject(s.x, s.y);
    assert.ok(Math.hypot(q.x - p.x, q.z - (p.z + MID_PITCH)) < 0.01);
  }
  // The stands round the sides are in shot at the whole-ground frame.
  for (const part of PARKLANDS_MAP.parts.filter((p) => p.kind === "stand" || p.kind === "bank")) {
    const b = part.bearing ?? part.from + ((part.to - part.from + 360) % 360) / 2;
    const front = polar(b, part.radius ?? part.r0);
    const w = mapToWorld(front.x, front.z, 0);
    const s = cam.project(w.x, 0, w.z);
    assert.ok(s.x > 0 && s.x < 640, `${part.kind} at ${b} in shot (${s.x.toFixed(0)})`);
  }
});

test("Parklands comes first on the menu and is where a new player starts; every choice can be built", () => {
  assert.equal(GROUNDS.parklands.venue, PARKLANDS_MAP);
  assert.equal(GROUNDS.cityBowl.venue, CITY_BOWL_MAP);
  assert.equal(GROUNDS.parklands.name, "PARKLANDS OVAL");
  assert.deepEqual(GROUND_CHOICES.slice(0, 3), ["parklands", "cityBowl", "bayside"]);
  assert.equal(DEFAULT_GROUND, "parklands");
  for (const id of GROUND_CHOICES) assert.ok(canBuild(GROUNDS[id].venue), id);
});
