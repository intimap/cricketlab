// The figures' drawing (render/rig/figure-draw.js, figure-body.js, figure-head.js, figure-light.js): every pose
// drawn at every size and from every side without a slip, the trunk's shell turned outwards round the spine,
// the light from the sun's side of the screen, and each colour's tones in order.
import { test } from "node:test";
import assert from "node:assert/strict";
import { drawInto } from "../src/engine/screen.js";
import { drawFigure } from "../src/render/figures.js";
import { drawBowlerRig } from "../src/render/bowler/bowler-draw.js";
import { bowlerSkeleton } from "../src/render/bowler/bowler-skeleton.js";
import { bowlerAction } from "../src/render/bowler/bowler-action.js";
import { BOWLER_STYLES } from "../src/render/bowler/bowler-styles.js";
import { FIGURE_POSES, figureSkeleton } from "../src/render/rig/figure-poses.js";
import { bodyFor } from "../src/render/rig/body.js";
import { trunkShells } from "../src/render/rig/figure-body.js";
import { lightingFor, mixColour, setFigureLight, setFigureStyle, toneFacing, tones } from "../src/render/rig/figure-light.js";
import { darken } from "../src/render/kit.js";
import { dot3, length3, mix3, sub3 } from "../src/render/rig/vec3.js";

const KIT = {
  shirt: "#f7f2e2",
  shade: "#cdc4a5",
  pants: "#eee6cf",
  skin: "#d8a27a",
  hair: "#3b2a1e",
  cap: "#172a50",
  cap2: "#c9a227",
  number: 8,
  height: 1.82,
};
const LOOKS = [
  {},
  { beard: "full", hairStyle: "long", extras: ["sunglasses", "sweatbands"], build: "stocky" },
  { beard: "stubble", hairStyle: "bald", extras: ["zinc"], build: "slim", height: 1.97 },
];

/** A stand-in canvas: counts the pixels' rectangles and fails on any that isn't a number. */
let rects = 0;
const canvas = new Proxy(
  {},
  {
    get: (t, k) =>
      k === "fillRect"
        ? (...xywh) => {
            assert.ok(xywh.every(Number.isFinite), `a rectangle at ${xywh}`);
            rects++;
          }
        : k in t
          ? t[k]
          : () => {},
    set: (t, k, v) => ((t[k] = v), true),
  },
);
// Text and the outline's scratch canvases draw into it too.
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => canvas }) };

const drawn = (draw) => {
  rects = 0;
  drawInto(canvas, draw);
  return rects;
};

test("every pose draws, at every size, face on, from behind and side on, as fielder, keeper, batter or umpire", () => {
  const roles = [{}, { keeper: true }, { bat: true }, { umpire: true }, { umpire: true, finger: true }];
  for (const pose of FIGURE_POSES)
    for (const phase of [0, 0.35, 0.7, 1])
      for (const height of [12, 30, 60, 110])
        for (const back of [false, true])
          for (const [i, role] of roles.entries()) {
            const kit = { ...KIT, ...LOOKS[i % LOOKS.length] };
            const n = drawn(() =>
              drawFigure(200, 300, height, { kit, pose, phase, back, flip: i % 2 === 1, lookAt: { x: 260, y: 200 }, ...role }),
            );
            assert.ok(n > 20, `${pose} at ${phase}, ${height}px: only ${n} rectangles`);
          }
});

test("the bowler draws through his whole action, either arm, from either end", () => {
  for (const style of Object.keys(BOWLER_STYLES))
    for (const t of [0, 0.3, 0.55, 0.7, 0.85, 1])
      for (const mirror of [1, -1])
        for (const away of [1, -1]) {
          const action = bowlerAction(style, t);
          const skeleton = bowlerSkeleton(action, 1.88, "average");
          const view = { root: { x: 320, y: 300 }, ppm: 50, line: 0, sx: 1, away, mirror };
          const n = drawn(() => drawBowlerRig(skeleton, KIT, view, { ball: "#b3262b" }));
          assert.ok(n > 50, `${style} at ${t}: only ${n} rectangles`);
        }
});

test("the trunk's shell faces out from the spine in every pose", () => {
  const body = bodyFor(1.85);
  // The nearest point to `p` on the spine, pelvis to chest to neck.
  const onSpine = (s, p) => {
    let best = null;
    for (const [a, b] of [
      [s.pelvis, s.chest],
      [s.chest, s.neck],
    ]) {
      const ab = sub3(b, a);
      const k = Math.max(0, Math.min(1, dot3(sub3(p, a), ab) / dot3(ab, ab)));
      const q = mix3(a, b, k);
      if (!best || length3(sub3(p, q)) < length3(sub3(p, best))) best = q;
    }
    return best;
  };
  for (const pose of FIGURE_POSES)
    for (const phase of [0, 0.5, 1]) {
      const s = figureSkeleton(pose, phase, body);
      for (const umpire of [false, true]) {
        const { pants, shirt } = trunkShells(s, body.k, umpire);
        for (const face of [...pants, ...shirt].filter((f) => f.pts.length === 4)) {
          assert.ok(dot3(face.n, sub3(face.mid, onSpine(s, face.mid))) > 0, `${pose} at ${phase}: a face turned in`);
          assert.ok(Math.abs(length3(face.round) - 1) < 1e-9, `${pose}: its tone's normal`);
        }
      }
    }
});

test("the light comes from the sun's side of the screen, whichever way the figure is drawn", () => {
  // His +x is the screen's left drawn square on (sx 1, mirror 1).
  setFigureLight(-1);
  assert.ok(lightingFor({ sx: 1, away: 1, mirror: 1 }, 0.22).light.x > 0.5);
  assert.ok(lightingFor({ sx: 1, away: 1, mirror: -1 }, 0.22).light.x < -0.5);
  assert.ok(lightingFor({ sx: -1, away: 1, mirror: 1 }, 0.22).light.x < -0.5);
  setFigureLight(1);
  assert.ok(lightingFor({ sx: 1, away: 1, mirror: 1 }, 0.22).light.x < -0.5);
  // Always from above, and from the camera's side of him.
  for (const away of [1, -1]) {
    const { light, toCamera } = lightingFor({ sx: 1, away, mirror: 1 }, 0.22);
    assert.ok(light.y > 0.5);
    assert.ok(Math.sign(light.z) === Math.sign(toCamera.z) && Math.sign(toCamera.z) === -away);
  }
  setFigureLight(-1);
});

test("each colour's tones run lit, as it is, shade, deep shade; and a surface's tone goes by how it faces the light", () => {
  // Brightness of any colour the tones take (#rgb, #rrggbb or rgb(), made #rrggbb by mixing it with itself).
  const luma = (colour) => {
    const n = parseInt(mixColour(colour, colour, 0).slice(1), 16);
    return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255);
  };
  for (const [colour, shade] of [
    ["#f7f2e2", "#cdc4a5"],
    ["#2a64c4", null],
    ["#d8a27a", darken("#d8a27a", 30)],
    ["#1b1b1b", "#0b0b0b"],
  ]) {
    const t = tones(colour, shade);
    assert.ok(luma(t.lit) >= luma(t.base), `${colour} lit`);
    assert.ok(luma(t.base) > luma(t.shade), `${colour} shade`);
    assert.ok(luma(t.shade) > luma(t.deep), `${colour} deep`);
  }
  assert.equal(mixColour("#abc", "#000000", 0), "#aabbcc");
  assert.equal(mixColour("rgb(10, 20, 30)", "#ffffff", 0), "#0a141e");
  const t = tones("#2a64c4");
  const light = { x: 0, y: 1, z: 0 };
  assert.equal(toneFacing({ x: 0, y: 1, z: 0 }, light, t), t.lit);
  assert.equal(toneFacing({ x: 0.7, y: 0.3, z: 0 }, light, t), t.base);
  assert.equal(toneFacing({ x: 0, y: -1, z: 0 }, light, t), t.deep);
  // In sprite style a face side-on to the light is in shade; drawn the old way it kept its colour.
  assert.equal(toneFacing({ x: 1, y: 0, z: 0 }, light, t), t.shade);
  setFigureStyle("classic");
  assert.equal(toneFacing({ x: 1, y: 0, z: 0 }, light, tones("#2a64c4")), tones("#2a64c4").base);
  setFigureStyle("sprite");
});

import { drawBatter } from "../src/render/batter/batter-rig.js";
import { batterFigure } from "../src/render/batter/batter-figure.js";
import { BATTER_CLIPS, sampleBatterMotion } from "../src/render/batter/batter-motion-all.js";
import { solveBatterSkeleton } from "../src/render/batter/batter-skeleton.js";

test("the striker draws through every stroke, from either end, either hand, at game size and zoomed", () => {
  for (const [name, clip] of Object.entries(BATTER_CLIPS))
    for (const k of [0, 0.3, 0.5, 0.7, 1]) {
      const pose = sampleBatterMotion(name, clip.start + (clip.end - clip.start) * k);
      for (const front of [false, true])
        for (const hand of ["right", "left"])
          for (const scale of [0.4, 1, 2]) {
            const n = drawn(() => drawBatter(320, 300, scale, pose, { ...KIT, hand, grip: "#2b2b33" }, 8, front));
            assert.ok(n > 40, `${name} at ${k}: only ${n} rectangles`);
          }
    }
});

test("in his guard the striker shows his back from behind, his gloves round the handle", () => {
  const sk = solveBatterSkeleton(sampleBatterMotion("straightDrive", BATTER_CLIPS.straightDrive.start));
  const f = batterFigure(sk);
  // The camera behind him looks up the pitch (+z): his back is towards it.
  assert.ok(f.facing.z > 0.3);
  // Each glove's middle is on the handle, where his hand grips it.
  const U = 94 / 1.8;
  const grip = { x: -sk.topHand.x / U, y: sk.topHand.y / U, z: sk.topHand.z / U };
  assert.ok(length3(sub3(mix3(f.handL, f.fingersL, 0.45), grip)) < 0.01);
});
