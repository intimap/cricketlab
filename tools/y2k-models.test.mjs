// The Y2K look's model files (tools/blender/) and the code that wears and builds with them agree.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readGlb } from "../src/engine/glb.js";
import { BONES, POSE_FLOATS, writePose } from "../src/render/y2k/y2k-bones.js";
import { HEADS, headOf } from "../src/render/y2k/y2k-looks.js";
import { blinking, faceNow, packed } from "../src/render/y2k/y2k-moods.js";
import { playerKit } from "../src/render/kit.js";
import { teamKit } from "../src/render/skins.js";
import { TEAMS } from "../src/sim/team-list.js";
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
  for (const name of ["hand", "glove", "mitt", "bat"]) assert.ok(meshes[name], name);
  for (const [name, m] of Object.entries(meshes)) assert.ok(Math.max(...m.index) < m.count, name);
});

test("everyone has a head and hair that's in the files, always the same ones for his name", () => {
  const { meshes, images, extras } = file("y2k-heads");
  assert.deepEqual(extras.bones, BONES);
  assert.deepEqual(Object.keys(images).sort(), ["masks", "normals", "paint"]);
  const seen = new Set();
  for (let number = 0; number < 200; number++)
    for (const hairStyle of ["short", "buzz", "receding", "curly", "afro", "long", "ponytail", "bald"]) {
      const kit = { name: `P${number}`, number, hairStyle, skin: number % 2 ? "#5e3a24" : "#efc3a0", beard: "full" };
      const his = headOf(kit);
      assert.ok(meshes[his.head], his.head);
      assert.ok(HEADS.includes(his.head), his.head);
      if (his.locks) assert.ok(meshes[his.locks], his.locks);
      if (hairStyle === "bald" || hairStyle === "buzz") assert.equal(his.locks, null);
      assert.ok(his.dye >= 0 && his.beard >= 0);
      assert.deepEqual(headOf(kit), his);
      seen.add(his.head).add(his.locks);
    }
  // The commentators ask for theirs by name.
  const callers = [...source("y2k-busts").matchAll(/"((?:head|hair)[A-Z]\w+)"/g)];
  assert.equal(callers.length, 3);
  for (const [, name] of callers) assert.ok(meshes[name], name);
  for (const name of Object.keys(meshes)) assert.ok(seen.has(name), `${name} is never worn`);
});

test("no two in a side of eleven are all that alike", () => {
  for (const make of Object.values(TEAMS)) {
    const team = make();
    const looks = team.players.map((p) => {
      const { head, locks, beard } = headOf(playerKit(teamKit(team, true), p));
      return `${head} ${locks} ${beard}`;
    });
    assert.ok(new Set(looks).size >= looks.length - 2, `${team.name}: ${looks}`);
  }
});

test("a face blinks now and then, and shouts for a wicket", () => {
  const shut = Array.from({ length: 1000 }, (_, i) => blinking(7, i / 50));
  const share = shut.filter((k) => k > 0.5).length / shut.length;
  assert.ok(share > 0.01 && share < 0.08, `${share}`);
  assert.equal(packed({}) >> 12, 8);
  const open = (n) => n & 15;
  assert.equal(open(faceNow("calm", 0, 1)), 0);
  assert.ok(open(faceNow("appeal", 0, 1)) > 5);
  // Eased from one to the next.
  faceNow("calm", 9, 5);
  assert.ok(open(faceNow("appeal", 9, 5.02)) < 5);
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
