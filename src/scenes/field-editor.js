import { WIDTH } from "../engine/screen.js";
import { reach } from "../render/chips.js";
import { PRESET_LABELS, PRESET_ORDER } from "../sim/field.js";
import { ringLine } from "./captain-notes.js";

/** Setting the field, over the wide view: the ready-made fields by name along the top, the fielders to drag, and DONE. */

const [ACROSS, W, H, GAP] = [5, 120, 27, 5];
export const FIELD_WORDS_AT = { x: WIDTH / 2, y: 76 };

/** The buttons: see render/chips.js. (Batting, it's only to look at.) */
export function fieldChips(scene) {
  const done = { x: WIDTH + reach() - 92, y: 240, w: 82, h: 82, round: true, label: "DONE", letter: "V", does: { key: "KeyV" } };
  if (scene.human !== "bowl") return [done];
  const { inn } = scene;
  const left = (WIDTH - ACROSS * (W + GAP) + GAP) / 2;
  const fields = PRESET_ORDER.map((preset, i) => ({
    x: left + (i % ACROSS) * (W + GAP),
    y: 6 + Math.floor(i / ACROSS) * (H + GAP),
    w: W,
    h: H,
    label: PRESET_LABELS[preset],
    on: !inn.customField && inn.preset === preset,
    does: { preset },
  }));
  return [...fields, done];
}

/** One line under them. */
export function fieldWords(scene) {
  if (scene.human !== "bowl") return "THEIR FIELD";
  const ring = ringLine(scene.inn);
  return ring ? `DRAG TO MOVE.  ${ring}` : "DRAG TO MOVE";
}
