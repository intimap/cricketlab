import test from "node:test";
import assert from "node:assert/strict";
import { projectClose, setCloseEnd, setCloseLens, setFacing, viewFacing } from "../src/render/camera.js";
import {
  CLOSE_HEIGHTS,
  POSTER_LENS,
  closeLens,
  setCloseHeight,
  cameraMatrix,
  closePinhole,
  pictured,
  pinhole,
  through,
} from "../src/render/poster/lens.js";
import { INKS, inksFor } from "../src/render/poster/inks.js";
import { buildScenery, canBuild, CORNER_FLOATS } from "../src/render/poster/poster-ground.js";
import { Capsules, CAPSULE_FLOATS } from "../src/render/poster/solids.js";
import { addFigure } from "../src/render/poster/poster-figure.js";
import { figureJoints } from "../src/render/figures.js";
import { DUSKS, PLACES } from "../src/render/poster/place-inks.js";
import { PARKLANDS_MAP } from "../src/render/venue/parklands-map.js";
import { GROUNDS, GROUND_CHOICES } from "../src/render/grounds.js";
import { tvPinhole, tvWideCamera } from "../src/render/venue/venue-cameras.js";
import { GATE_GAP, gateOf } from "../src/render/venue/venue-map.js";
import { y2kInksFor } from "../src/render/y2k/y2k-inks.js";
import { y2kColour } from "../src/engine/y2k-ui.js";
import { inkFor } from "../src/engine/print.js";
import { COLORS } from "../src/engine/screen.js";
import { TEAMS, TEAM_IDS } from "../src/sim/team-list.js";
import { drawPosterFlag } from "../src/render/poster/poster-flags.js";
import { drawInto } from "../src/engine/screen.js";
import { follow, orbitCamera } from "../src/scenes/replay-cameras.js";

/** Where the poster's matrix puts a world point on the 640 x 360 screen. */
function printed(fromBowler, p) {
  const m = cameraMatrix(closePinhole(fromBowler));
  const at = (row) => m[row] * p.x + m[4 + row] * p.y + m[8 + row] * p.z + m[12 + row];
  return { x: 320 + (320 * at(0)) / at(3), y: 180 - (180 * at(1)) / at(3) };
}

test("the Y2K look has a colour for every ink at every time of day, and for each of the game's own greens and golds", () => {
  for (const time of ["midday", "afternoon", "evening", "night"]) {
    const { floats } = y2kInksFor(time, "overcast", "green");
    assert.equal(floats.length, INKS.length * 3);
    assert.ok(floats.every((v) => v >= 0 && v <= 1));
  }
  for (const name of ["green", "cream", "gold", "gold2", "red", "grey", "dim", "blue", "mint"])
    assert.notEqual(y2kColour(COLORS[name]), COLORS[name], name);
  assert.equal(y2kColour("#123456"), "#123456");
});

test("from every camera height, the poster draws the pitch exactly where the game's markers go", () => {
  try {
    for (const height of CLOSE_HEIGHTS.keys())
      for (const hand of [1, -1])
        for (const fromBowler of [false, true]) {
          setCloseHeight(height);
          setCloseLens(closeLens());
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
    setCloseHeight(0);
    setCloseLens(null);
    setCloseEnd(false);
    setFacing(1);
  }
});

test("each camera height makes the pitch longer on screen, with both ends still in the picture", () => {
  const spans = CLOSE_HEIGHTS.map((lens) => {
    const row = (z) => lens.horizonY + lens.depthGain / (z + lens.cameraZ);
    assert.ok(row(0) > 300 && row(0) < 335, `near stumps at ${row(0)}`);
    // The bowler's head as he lets go, clear of the top.
    assert.ok(row(20.12) - (2.3 * lens.heightGain) / (20.12 + lens.cameraZ) > 15);
    return row(1.2) - row(20.12);
  });
  for (let i = 1; i < spans.length; i++) assert.ok(spans[i] > spans[i - 1] * 1.07, spans.join());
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
      for (const pitch of ["green", "road", "dust", "cracked"]) {
        const { floats } = inksFor(time, weather, pitch);
        assert.equal(floats.length, INKS.length * 3);
        assert.ok(floats.every((v) => v >= 0 && v <= 1));
      }
});

test("every ground builds, the same every time, with room for all its shapes", () => {
  for (const id of GROUND_CHOICES) {
    const map = GROUNDS[id].venue;
    assert.ok(canBuild(map), id);
    const [a, b] = [buildScenery(map), buildScenery(map)];
    assert.equal(a.faces.length, a.corners * CORNER_FLOATS, id);
    assert.ok(a.faces.every(Number.isFinite) && a.capsules.data.every(Number.isFinite), id);
    assert.ok(a.capsules.count * CAPSULE_FLOATS < a.capsules.data.length, `${id}: ${a.capsules.count} capsules`);
    assert.deepEqual(a.capsules.data, b.capsules.data, id);
    // Parklands, the first ground built, sets how much the graphics card is asked to draw.
    assert.ok(a.corners <= 30000 && a.capsules.count <= 4400, `${id}: ${a.corners} corners, ${a.capsules.count} capsules`);
  }
  assert.ok(!canBuild(null));
});

test("each ground has inks of its own, by day and at sunset", () => {
  const names = GROUND_CHOICES.map((id) => GROUNDS[id].venue.name);
  for (const place of [...Object.keys(PLACES), ...Object.keys(DUSKS)]) assert.ok(names.includes(place), place);
  for (const time of ["midday", "evening"]) {
    const skies = names.map((name) => inksFor(time, "sunny", "dust", name).named.sky.join());
    assert.equal(new Set(skies).size, names.length, time);
  }
  for (const named of Object.values(PLACES)) for (const ink of Object.keys(named)) assert.ok(INKS.includes(ink), ink);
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

test("the poster's wide view lands where the wide camera's markers go, however it's zoomed", () => {
  const tv = pinhole({ ...tvPinhole(), near: 850, far: 1600 });
  const window = { zoom: 2.3, cx: 280, cy: 210 };
  const marks = tvWideCamera();
  const m = cameraMatrix(through(tv, window));
  for (const [x, y, z] of [
    [0, 0, 0],
    [40, 0, -20],
    [-55, 12, 60],
  ]) {
    const at = (row) => m[row] * x + m[4 + row] * y + m[8 + row] * z + m[12 + row];
    const p = marks.project(x, y, z);
    const want = { x: 320 + (p.x - window.cx) * window.zoom, y: 180 + (p.y - window.cy) * window.zoom };
    const got = { x: 320 + (320 * at(0)) / at(3), y: 180 - (180 * at(1)) / at(3) };
    assert.ok(Math.hypot(want.x - got.x, want.y - got.y) < 0.05, `${x},${y},${z}: ${JSON.stringify([want, got])}`);
  }
});

test("a free camera stays inside the ground and above the grass, looking at what it's watching", () => {
  const target = { x: 60, y: 1, z: 40 };
  for (let yaw = 0; yaw < 6.3; yaw += 0.4)
    for (const lift of [-1, 0, 0.6, 1.4]) {
      const cam = orbitCamera({ target, yaw: 0, lift: 0.2, dist: 14, f: 600 }, { yaw, lift });
      assert.ok(cam.eye.y >= 0.45);
      assert.ok(Math.hypot(cam.eye.x, cam.eye.z - 10.06) <= 69.01 || cam.eye.y >= 40);
      const p = pictured(cam, target);
      assert.ok(Math.hypot(p.x - 320, p.y - 180) < 0.01);
    }
});

test("the free camera swings the short way round to its next shot", () => {
  const shot = (yaw) => ({ target: { x: 0, y: 1, z: 0 }, yaw, lift: 0.1, dist: 10, f: 600 });
  const next = follow(shot(3), shot(-3), 0.05);
  assert.ok(next.yaw > 3 && next.yaw < 3.3);
});

test("every poster ground's fence has the players' gate in it", () => {
  for (const id of GROUND_CHOICES) {
    const map = GROUNDS[id].venue;
    const { radius, height } = map.fence;
    const { bearing } = gateOf(map);
    const { faces } = buildScenery(map);
    // Nothing of the fence's own height stands across the middle of the gap.
    const a = (bearing * Math.PI) / 180;
    const gate = { x: Math.sin(a) * radius, z: Math.cos(a) * radius + 10.06 };
    let nearest = Infinity;
    for (let i = 0; i < faces.length; i += CORNER_FLOATS) {
      if (Math.abs(faces[i + 1] - height) > 1e-3) continue;
      const off = Math.hypot(faces[i], faces[i + 2] - 10.06) - radius;
      if (Math.abs(off) < 0.02) nearest = Math.min(nearest, Math.hypot(faces[i] - gate.x, faces[i + 2] - gate.z));
    }
    assert.ok(Math.abs(nearest - GATE_GAP / 2) < 0.05, `${id}: ${nearest}`);
  }
});

test("the printed look swaps the game's own colours for inks and leaves kits and flags alone", () => {
  assert.notEqual(inkFor(COLORS.green), COLORS.green);
  assert.notEqual(inkFor(COLORS.gold), COLORS.gold);
  assert.equal(inkFor("#7b1b30"), "#7b1b30");
  assert.equal(inkFor("rgba(10,28,18,0.85)"), "rgba(18,34,68,0.85)");
  assert.equal(inkFor("rgba(255,255,255,0.95)"), "rgba(255,255,255,0.95)");
});

test("every team has a poster flag of its own", () => {
  const drawn = new Set();
  for (const id of TEAM_IDS) {
    const said = [];
    const pen = new Proxy(
      {},
      {
        get:
          (_, k) =>
          (...a) =>
            said.push([k, ...a].join()),
        set: (_, k, v) => said.push(`${k}=${v}`),
      },
    );
    drawInto(pen, () => drawPosterFlag(TEAMS[id](), 0, 0));
    drawn.add(said.join("|"));
    assert.ok(said.length > 12, id);
  }
  assert.equal(drawn.size, TEAM_IDS.length);
});

test("a player's shapes only melt into shapes of his own, and stay clear when he's far off", () => {
  const kit = { shirt: "#2456a8", pants: "#1c3a78", skin: "#c98f66", hair: "#3b2a1e", cap: "#c23b2e", height: 1.82 };
  const joints = figureJoints({ kit, pose: "run", phase: 0.3 }, 0);
  const fused = (plain) => {
    const out = new Capsules(200);
    // Someone else first, so his own don't start the list.
    for (const one of [{ umpire: true }, { plain }]) addFigure(out, { joints, kit, headwear: "cap", ...one });
    const lines = [];
    for (let i = 0; i < out.count; i++) lines.push([i, ...out.data.subarray(i * CAPSULE_FLOATS + 16, (i + 1) * CAPSULE_FLOATS)]);
    return { lines, count: out.count };
  };
  const { lines, count } = fused(false);
  const melted = lines.filter(([, , n]) => n > 0);
  assert.ok(melted.length > 30, `${melted.length} shapes melt`);
  for (const [i, from, n, over] of melted) {
    assert.ok(from <= i && i < from + n && from + n <= count && over > 0, `shape ${i} melts into ${from} to ${from + n}`);
  }
  assert.ok(fused(true).lines.filter(([, , n]) => n > 0).length < melted.length);
});
