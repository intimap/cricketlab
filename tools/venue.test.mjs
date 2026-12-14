// Grounds built from a map (render/venue/): the cameras agree with the game's, things land where the map
// puts them in every view, the views turn with the bowling, and it's quick enough to draw.
import test from "node:test";
import assert from "node:assert/strict";
import { projectFromStriker, closeRowDepth, CLOSE_CAMERA } from "../src/render/camera.js";
import { MID_PITCH, BOUNDARY } from "../src/sim/geometry.js";
import { closeCamera, tvCamera, tvWideCamera } from "../src/render/venue/venue-cameras.js";
import { mapToWorld, worldToMap, bowlingEndOf, polar, fingerprint } from "../src/render/venue/venue-map.js";
import { PARKLANDS_MAP } from "../src/render/venue/parklands-map.js";
import { CITY_BOWL_MAP } from "../src/render/venue/city-bowl-map.js";
import { BAYSIDE_MAP } from "../src/render/venue/bayside-map.js";
import { venuePicture, clearVenueCache } from "../src/render/venue/venue-build.js";
import { LAYER } from "../src/render/venue/venue-raster.js";
import { turnLight, sunOf } from "../src/render/venue/venue-light.js";
import { PART_KINDS } from "../src/render/venue/venue-parts.js";
import { PAL } from "../src/render/venue/venue-materials.js";
import { GROUNDS } from "../src/render/grounds.js";
import { LIGHTS } from "../src/render/light.js";

const ground = GROUNDS.parklandsNew;
const pitch = { type: { id: "green" }, wear: 0, roughPatches: [] };
const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const pixel = (pic, x, y) => Array.from(pic.rgba.slice((y * pic.w + x) * 4, (y * pic.w + x) * 4 + 3));

test("the close camera draws scenery where the game's close camera puts it", () => {
  for (const far of [0, 1]) {
    const cam = closeCamera(far);
    // Scenery starts past the rope; the game widens the stumps by 9 cm either side, under a pixel out there.
    for (const [x, y, depth] of [
      [5, 0, 82],
      [-20, 3, 80],
      [30, 8, 120],
      [-12, 1, 76],
    ]) {
      // A point `depth` m from the camera's stumps, x to its right: the game's projection, in its own rows.
      const game = projectFromStriker(x, y, depth);
      const map = far === 0 ? { x, y, z: depth - MID_PITCH } : { x: -x, y, z: MID_PITCH - depth };
      const p = cam.project(map);
      assert.ok(Math.abs(p.x - game.x) < 1.2, `far ${far}: x ${p.x} vs ${game.x}`);
      assert.ok(Math.abs(p.y - 24 - game.y) < 0.01, `far ${far}: y ${p.y - 24} vs ${game.y}`);
    }
  }
});

test("the rope is at true distance in the close view: about row 72 on screen", () => {
  const ropeRow = CLOSE_CAMERA.horizonY + CLOSE_CAMERA.depthGain / (MID_PITCH + BOUNDARY + CLOSE_CAMERA.cameraZ) - 24;
  assert.ok(Math.abs(ropeRow - 71.8) < 0.5);
  clearVenueCache();
  for (const far of [0, 1]) {
    const pic = venuePicture(PARKLANDS_MAP, ground, pitch, "close", far);
    // Down a column clear of the sightscreen: the rope's colour, at the row the camera gives.
    let found = -1;
    for (let y = 80; y < 110; y++) if (same(pixel(pic, 160, y), [244, 240, 214])) found = y;
    const expect =
      CLOSE_CAMERA.horizonY +
      CLOSE_CAMERA.depthGain / (Math.sqrt(66 ** 2 - (((160.5 - 320) / 836) * 84) ** 2) + MID_PITCH + CLOSE_CAMERA.cameraZ);
    assert.ok(found > 0 && Math.abs(found - expect) <= 1.5, `far ${far}: rope at row ${found}, camera says ${expect.toFixed(1)}`);
    // The fence's foot just above it: field below the fence, scenery above.
    const fenceRow = Math.round(CLOSE_CAMERA.horizonY + CLOSE_CAMERA.depthGain / (72 + MID_PITCH + CLOSE_CAMERA.cameraZ));
    assert.equal(pic.layer[(fenceRow + 2) * pic.w + 160], LAYER.field);
    assert.notEqual(pic.layer[(fenceRow - 3) * pic.w + 160], LAYER.field);
    assert.ok(closeRowDepth(fenceRow + 2 - 24) < 72 + MID_PITCH);
  }
});

test("the sightscreen stands straight behind the bowler's stumps at both ends", () => {
  for (const far of [0, 1]) {
    const pic = venuePicture(PARKLANDS_MAP, ground, pitch, "close", far, "white");
    const row = 88;
    const cols = [];
    for (let x = 0; x < pic.w; x++) if (same(pixel(pic, x, row), PAL.screenBlack)) cols.push(x);
    const middle = (cols[0] + cols[cols.length - 1]) / 2;
    assert.ok(cols.length > 80, `far ${far}: ${cols.length} px of screen`);
    assert.ok(Math.abs(middle - 320) < 3, `far ${far}: screen centred at ${middle}`);
  }
  // White for the red ball.
  const red = venuePicture(PARKLANDS_MAP, ground, pitch, "close", 0, "red");
  assert.ok(same(pixel(red, 320, 88), PAL.screenWhite) || same(pixel(red, 321, 88), PAL.screenWhite));
});

test("each end shows its own end of the ground", () => {
  const count = (pic, colour) => {
    let n = 0;
    for (let i = 0; i < pic.w * pic.h; i++) if (same(pic.rgba.slice(i * 4, i * 4 + 3), colour)) n++;
    return n;
  };
  const pavilion = venuePicture(PARKLANDS_MAP, ground, pitch, "close", 0);
  const scoreboard = venuePicture(PARKLANDS_MAP, ground, pitch, "close", 1);
  // The pavilion's clock face, the scoreboard's board.
  assert.ok(count(pavilion, PAL.clockFace) > 10 && count(scoreboard, PAL.clockFace) === 0);
  assert.ok(count(scoreboard, PAL.board) > 400 && count(pavilion, PAL.board) === 0);
});

test("the map turns with the bowling end each over", () => {
  assert.deepEqual([0, 1, 2, 3].map(bowlingEndOf), [0, 1, 0, 1]);
  for (const end of [0, 1]) {
    const w = mapToWorld(12, 30, end);
    assert.deepEqual(worldToMap(w.x, w.z, end), { x: 12, z: 30 });
  }
  // The pavilion is behind the bowler's stumps (world z beyond 20.12) when he bowls from end 0.
  assert.ok(mapToWorld(0, 100, 0).z > 20.12 && mapToWorld(0, 100, 1).z < 0);
  // The players' shadows turn with the world; the sun stays fixed to the ground.
  const cast = LIGHTS.evening.hd.casts[0];
  assert.deepEqual(turnLight(LIGHTS.evening, 1).hd.casts[0], { ...cast, x: -cast.x, z: -cast.z });
  assert.equal(turnLight(LIGHTS.evening, 0), LIGHTS.evening);
  assert.ok(sunOf(LIGHTS.evening).dir.z > 0, "the evening sun is over the pavilion end");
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
  // The map's camera is the game's: the same point lands in the same place (2x picture, halved).
  const pic = tvCamera(0, 2);
  const g = cam.project(20, 4, MID_PITCH + 30);
  const m = pic.project({ x: 20, y: 4, z: 30 });
  assert.ok(Math.abs(m.x / 2 - g.x) < 1e-6 && Math.abs(m.y / 2 - g.y) < 1e-6);
});

test("the map: every part is a kind the kit draws; the fingerprint changes with the layout", () => {
  for (const p of PARKLANDS_MAP.parts) assert.ok(PART_KINDS.includes(p.kind), p.kind);
  const a = fingerprint(PARKLANDS_MAP, { close: CLOSE_CAMERA });
  const moved = { ...PARKLANDS_MAP, parts: PARKLANDS_MAP.parts.map((p, i) => (i === 0 ? { ...p, radius: p.radius + 1 } : p)) };
  assert.notEqual(fingerprint(moved, { close: CLOSE_CAMERA }), a);
  assert.equal(fingerprint({ ...PARKLANDS_MAP, name: "ELSEWHERE" }, { close: CLOSE_CAMERA }), a);
});

test("drawing a close view is quick (a guard against it getting slow)", () => {
  clearVenueCache();
  venuePicture(PARKLANDS_MAP, ground, pitch, "close", 0);
  clearVenueCache();
  const t0 = performance.now();
  venuePicture(PARKLANDS_MAP, ground, pitch, "close", 1);
  const ms = performance.now() - t0;
  assert.ok(ms < 400, `${ms.toFixed(0)} ms`);
});

test("painting over: a painted layer replaces the drawn colours; one painted for an older map is left out", async () => {
  const { applyPainted, viewFingerprint, staleLayers } = await import("../src/render/venue/venue-paint-over.js");
  const { makePicture, putPixel, LAYER: L } = await import("../src/render/venue/venue-raster.js");
  const pic = makePicture({ ...closeCamera(0), w: 4, h: 1 });
  putPixel(pic, 0, 0, 100, [10, 20, 30], { x: 0, y: 1, z: 0 }, L.buildings);
  // The painted layer: red over the building and over the sky next to it, nothing over the rest.
  const painted = new Uint8ClampedArray([200, 0, 0, 255, 200, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0, 0]);
  const img = { width: 4, height: 1 };
  const map = {
    ...PARKLANDS_MAP,
    painted: { "close-0-buildings": { asset: "x", fingerprint: viewFingerprint(PARKLANDS_MAP, "close") } },
  };
  applyPainted(pic, map, { x: img }, "close", 0, () => painted);
  assert.deepEqual(Array.from(pic.rgba.slice(0, 8)), [200, 0, 0, 255, 200, 0, 0, 255]);
  assert.equal(pic.layer[1], L.buildings, "paint over the sky joins the layer");
  assert.equal(pic.rgba[11], 0, "unpainted pixels stay clear");
  // The map moved since: left out, and the checks say so.
  const moved = { ...map, parts: map.parts.map((p, i) => (i === 0 ? { ...p, radius: p.radius + 2 } : p)) };
  const fresh = makePicture({ ...closeCamera(0), w: 4, h: 1 });
  const warn = console.warn;
  console.warn = () => {};
  applyPainted(fresh, moved, { x: img }, "close", 0, () => painted);
  console.warn = warn;
  assert.equal(fresh.rgba[3], 0);
  assert.equal(staleLayers(moved).length, 1);
  assert.notEqual(viewFingerprint(PARKLANDS_MAP, "close"), viewFingerprint(PARKLANDS_MAP, "wide"));
});

test("the grounds' painted layers exist, fit their maps, and stay under 3 MB a ground", async () => {
  const fs = await import("node:fs");
  const { ASSET_URLS } = await import("../src/assets.js");
  const { staleLayers } = await import("../src/render/venue/venue-paint-over.js");
  for (const [id, g] of Object.entries(GROUNDS)) {
    if (!g.venue) continue;
    assert.deepEqual(staleLayers(g.venue), [], `${id} has stale paint`);
    let bytes = 0;
    for (const [key, entry] of Object.entries(g.venue.painted ?? {})) {
      const url = ASSET_URLS[entry.asset];
      assert.ok(url, `${id} ${key}: ${entry.asset} is listed in src/assets.js`);
      bytes += fs.statSync(url).size;
    }
    assert.ok(bytes <= 3 * 1024 * 1024, `${id}: ${Math.round(bytes / 1024)} KB of painted layers`);
  }
});

test("signed off: Parklands (new) has taken over the old Parklands' id and name; the map-built grounds are the menu", async () => {
  const { signOffParklands } = await import("../src/render/grounds.js");
  const grounds = { ...GROUNDS };
  signOffParklands(grounds);
  assert.equal(grounds.parklands.venue, PARKLANDS_MAP);
  assert.equal(grounds.parklands.name, GROUNDS.parklands.name);
  assert.ok(grounds.parklandsNew.hidden);
  assert.ok(!grounds.parklands.hidden);
  // Signed off: Parklands is the one built from the map, and the menu offers the grounds built from maps.
  const { GROUND_CHOICES, DEFAULT_GROUND } = await import("../src/render/grounds.js");
  assert.equal(GROUNDS.parklands.venue, PARKLANDS_MAP);
  assert.equal(GROUNDS.parklands.name, "PARKLANDS OVAL");
  assert.deepEqual(GROUND_CHOICES.slice(0, 3), ["parklands", "cityBowl", "bayside"]);
  assert.equal(DEFAULT_GROUND, "parklands");
});

test("the City Bowl: a stadium all the way round that never covers the field, with its screen in shot", () => {
  for (const p of CITY_BOWL_MAP.parts) assert.ok(PART_KINDS.includes(p.kind), p.kind);
  const bowl = GROUNDS.cityBowl;
  assert.equal(bowl.venue, CITY_BOWL_MAP);
  clearVenueCache();
  // The TV camera looks over the near side of the bowl: everything inside the rope is still the field.
  for (const end of [0, 1]) {
    const pic = venuePicture(CITY_BOWL_MAP, bowl, pitch, "wide", end);
    const cam = tvCamera(end, pic.w / 640);
    for (let deg = 0; deg < 360; deg += 10) {
      // (The near sightscreen stands in front of the rope, as at any ground.)
      if (deg % 180 === 0) continue;
      const at = polar(deg, BOUNDARY - 2);
      const s = cam.project({ x: at.x, y: 0, z: at.z });
      const layer = pic.layer[Math.round(s.y) * pic.w + Math.round(s.x)];
      assert.equal(layer, LAYER.field, `the field at ${deg} from end ${end}`);
    }
  }
  // From each end the close camera sees stands, not sky, straight ahead above the fence.
  for (const far of [0, 1]) {
    const pic = venuePicture(CITY_BOWL_MAP, bowl, pitch, "close", far);
    const s = closeCamera(far).project({ ...polar(far * 180 + 20, 82), y: 3 });
    const layer = pic.layer[Math.round(s.y) * pic.w + Math.round(s.x)];
    assert.ok(layer === LAYER.buildings || layer === LAYER.crowd, `stands at end ${far}`);
  }
});

test("soft shade: a shadow is full inside, clear outside and banded at its edge; things darken the ground at their foot", async () => {
  const { footDistances, contactShade, softShadow } = await import("../src/render/venue/venue-shade.js");
  const square = [
    { x: -10, z: -10 },
    { x: 10, z: -10 },
    { x: 10, z: 10 },
    { x: -10, z: 10 },
  ];
  const foot = footDistances([square], []);
  // A shadow lying from the square out to x = 60.
  const cover = softShadow((x, z) => x > -10 && x < 60 && Math.abs(z) < 10, foot);
  assert.equal(cover(25, 0), 1);
  assert.equal(cover(25, 40), 0);
  const edge = [8, 9.5, 10.5, 12].map((z) => cover(40, z));
  assert.ok(edge.every((v, i) => i === 0 || v <= edge[i - 1]) && edge[0] > edge[3], `fades across the edge: ${edge}`);
  assert.ok(cover(40, 9.9) > 0 && cover(40, 9.9) < 1, "a band at the edge, inside the exact shadow");
  const contact = contactShade(foot);
  assert.ok(contact(11, 0) < contact(13, 0) && contact(13, 0) < 1);
  assert.equal(contact(30, 0), 1);
});

test("Bayside Oval: the bay end is open to the water, and nothing on land stands in the sea", () => {
  for (const p of BAYSIDE_MAP.parts) assert.ok(PART_KINDS.includes(p.kind), p.kind);
  clearVenueCache();
  // From the clubhouse end, beside the sightscreen and just under the horizon: the sea, bluer than it's green.
  const pic = venuePicture(BAYSIDE_MAP, GROUNDS.bayside, pitch, "close", 1);
  const cam = closeCamera(1);
  for (const x of [-40, -22]) {
    const s = cam.project({ x, y: 0, z: -150 });
    const [r, g, b] = pixel(pic, Math.round(s.x), Math.round(s.y));
    assert.ok(b > g && b > r, `the sea at ${x}: ${[r, g, b]}`);
  }
  // Everything that stands on land is short of the sand (86 m out towards the bay).
  const shore = BAYSIDE_MAP.parts.find((p) => p.kind === "shore");
  const afloat = ["shore", "pier", "yachts", "path"];
  for (const p of BAYSIDE_MAP.parts.filter((q) => !afloat.includes(q.kind))) {
    const reach = p.top ?? p.r1 ?? (p.radius ?? 0) + (p.depth ?? 4);
    for (const b of p.bearing !== undefined ? [p.bearing] : [p.from, p.to]) {
      const out = -polar(b, reach).z;
      const between = p.from !== undefined && (180 - p.from + 360) % 360 < (p.to - p.from + 360) % 360;
      assert.ok(out < shore.sand && !between, `${p.kind} at ${b} is ${out.toFixed(0)} m towards the bay`);
    }
  }
});
