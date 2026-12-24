// The Y2K look's model files (tools/blender/) and the code that wears and builds with them agree.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readGlb } from "../src/engine/glb.js";
import { BONES, POSE_FLOATS, writePose } from "../src/render/y2k/y2k-bones.js";
import { figureJoints } from "../src/render/figures.js";
import { dressed } from "../src/render/rig/cloth.js";

const file = (name) => {
  const b = readFileSync(new URL(`../assets/models/${name}.glb`, import.meta.url));
  return readGlb(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const source = (name) => readFileSync(new URL(`../src/render/y2k/${name}.js`, import.meta.url), "utf8");
const POSES = ["stand", "ready", "run", "throw", "catch", "dive"];
const KIT = { shirt: "#c8433a", pants: "#c8433a", skin: "#a06a44", height: 1.9, build: "stocky" };

test("the players' models have the game's bones, and every piece the wardrobe asks for", () => {
  const { meshes, images, extras } = file("y2k-people");
  assert.deepEqual(extras.bones, BONES);
  assert.deepEqual(Object.keys(images).sort(), ["masks", "normals"]);
  for (const [, name] of source("y2k-wardrobe").matchAll(/wear\("(\w+)"/g)) assert.ok(meshes[name], name);
  for (const name of ["hairShort", "hairLong", "hairCurly", "hand", "glove", "mitt", "bat"]) assert.ok(meshes[name], name);
  for (const [name, m] of Object.entries(meshes)) assert.ok(Math.max(...m.index) < m.count, name);
});

test("every piece the buildings ask for is in the ground's file", () => {
  const { meshes, extras } = file("y2k-ground");
  const asked = source("y2k-buildings") + source("y2k-crowd");
  const wanted = [...asked.matchAll(/"((?:pav|stand|fan)[A-Z]\w+|scoreboard)"/g)].map((m) => m[1]);
  assert.ok(wanted.length > 10);
  for (const name of wanted) assert.ok(meshes[name], name);
  for (const { attributes } of Object.values(meshes)) assert.ok(Math.max(...attributes._PAINT.data) < extras.paints.length);
});

test("a pose never stretches a bone out of shape, whichever way he faces", () => {
  const out = new Float32Array(POSE_FLOATS);
  for (const pose of POSES)
    for (const way of [0, 90, 200])
      for (let phase = 0; phase < 1; phase += 0.25) {
        writePose(out, 0, dressed(KIT, figureJoints({ kit: KIT, pose, phase }, way)), 1.04, 1.08);
        for (let b = 0; b < BONES.length; b++)
          for (let axis = 0; axis < 3; axis++) {
            const long = Math.hypot(...[0, 1, 2].map((r) => out[b * 12 + r * 4 + axis]));
            assert.ok(long > 0.5 && long < 1.8, `${pose} ${way} ${phase} ${BONES[b]}: ${long}`);
          }
      }
});
