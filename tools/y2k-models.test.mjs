// The Y2K look's model files (tools/blender/) and the code that wears and builds with them agree.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readGlb } from "../src/engine/glb.js";
import { BONES, POSE_FLOATS, writePose } from "../src/render/y2k/y2k-bones.js";
import { headOf } from "../src/render/y2k/y2k-wardrobe.js";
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
  for (const name of ["hairLong", "hand", "glove", "mitt", "bat"]) assert.ok(meshes[name], name);
  for (const [name, m] of Object.entries(meshes)) assert.ok(Math.max(...m.index) < m.count, name);
});

test("everyone has a head and hair that's in the files, always the same ones for his name", () => {
  const { meshes, images, extras } = file("y2k-heads");
  const people = file("y2k-people").meshes;
  assert.deepEqual(extras.bones, BONES);
  assert.deepEqual(Object.keys(images).sort(), ["masks", "normals", "paint"]);
  const seen = new Set();
  for (let number = 0; number < 60; number++)
    for (const style of ["short", "swept", "curly", "afro", "long", "bald"]) {
      const kit = { name: `P${number}`, number };
      const { head, locks, made } = headOf(kit, style);
      assert.ok(meshes[head], head);
      assert.equal(locks === null, style === "bald");
      if (locks) assert.ok((made === "locks" ? meshes : people)[locks], locks);
      assert.deepEqual(headOf(kit, style), { head, locks, made });
      seen.add(head).add(locks);
    }
  for (const name of Object.keys(meshes)) assert.ok(seen.has(name), `${name} is never worn`);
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
