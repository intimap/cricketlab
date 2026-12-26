import { keys, mouse } from "../engine/input.js";
import { sfx } from "../engine/audio.js";
import { choiceAt, drawLessonEnd, endChoicesTop } from "../render/lesson-card.js";
import { hint } from "../render/text-styles.js";

/** A question over a menu page: a title, a few words and two or three choices, by keys or by tapping one. */

let box = null;
export const asking = () => box !== null;

/** `rows`: [label, what it does (nothing: just closes the box)]. Esc takes the last, so make that the safe one. */
export function ask(title, words, rows) {
  box = { title, words, rows, sel: 0 };
}

/** Input while it's open: it takes every key. */
export function updateAsk() {
  const { words, rows } = box;
  const step = (keys.pressed("ArrowDown") ? 1 : 0) - (keys.pressed("ArrowUp") ? 1 : 0);
  if (step) {
    box.sel = (box.sel + step + rows.length) % rows.length;
    sfx.click();
  }
  const tap = mouse.pressed ? choiceAt(mouse.x, mouse.y, endChoicesTop(words), rows.length) : -1;
  const go = keys.pressed("Enter") || keys.pressed("Space");
  const pick = keys.pressed("Escape") ? rows.length - 1 : tap >= 0 ? tap : go ? box.sel : -1;
  if (pick < 0) return;
  sfx.click();
  box = null;
  rows[pick][1]?.();
}

export function drawAsk() {
  const { title, words, rows, sel } = box;
  const foot = hint(["UP/DOWN", "CHOOSE", "TAP"], ["ENTER", "OK", null], ["ESC", "BACK", null]);
  drawLessonEnd({ title, words, rows: rows.map(([label], i) => [label, i === sel]), foot });
}
