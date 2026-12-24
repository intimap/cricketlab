import test from "node:test";
import assert from "node:assert/strict";
import { MENU_SONG } from "../src/scenes/y2k-song.js";

test("the menu music is a full loop with a beat, a bass line and notes in range", () => {
  const voices = new Map();
  for (let step = 0; step < MENU_SONG.steps; step++) {
    let loud = 0;
    for (const n of MENU_SONG.notes(step)) {
      voices.set(n.voice, (voices.get(n.voice) ?? 0) + 1);
      assert.ok(n.gain > 0 && n.gain < 1, `${n.voice} at ${step}`);
      if (!["kick", "snare", "hat"].includes(n.voice)) assert.ok(n.note >= 28 && n.note <= 96, `${n.voice} plays ${n.note}`);
      loud += n.gain;
    }
    assert.ok(loud < 2.2, `step ${step} is too loud (${loud})`);
  }
  for (const v of ["kick", "snare", "hat", "bass", "pad", "bell"]) assert.ok(voices.get(v) > 0, `no ${v}`);
});
