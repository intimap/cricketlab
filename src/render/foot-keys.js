import { tapZone } from "../engine/taps.js";
import { drawText, textWidth } from "../engine/text.js";
import { HEIGHT, WIDTH } from "../engine/screen.js";
import { drawChip, reach } from "./chips.js";
import { hint, touchScreen } from "./text-styles.js";

/** A menu page's keys along its foot, as hint() words them (render/text-styles.js; or words of your own). ENTER and ESC can be tapped there too. */

const CODES = { ENTER: "Enter", ESC: "Escape", "ENTER / ESC": "Enter" };
const GAP = "  ";

export function drawFootKeys(pairs, x, y, style) {
  if (typeof pairs === "string") return void drawText(pairs, x, y, { align: "center", ...style });
  // On a touch screen, a button for what moves on, unless the page has one (going back is top left), and nothing to read.
  if (touchScreen()) {
    const next = pairs.find(([key, , touchWords]) => key === "ENTER" && touchWords !== null);
    if (next)
      drawChip({ x: WIDTH + reach() - 138, y: HEIGHT - 46, w: 128, h: 38, label: next[1], on: true, does: { key: "Enter" } });
    return;
  }
  const said = pairs.map((pair) => [CODES[pair[0]], hint(pair)]).filter(([, words]) => words);
  let left = x - textWidth(said.map(([, words]) => words).join(GAP)) / 2;
  for (const [key, words] of said) {
    const w = drawText(words, left, y, { ...style });
    if (key) tapZone(left - 8, y - 12, w + 16, 30, { key });
    left += textWidth(words + GAP);
  }
}

/** A page of rows; `next` is what ENTER does. */
export const ROW_KEYS = (next) => [
  ["UP/DOWN", "CHOOSE", null],
  ["LEFT/RIGHT", "CHANGE", "TAP A ROW"],
  ["ENTER", next, null],
  ["ESC", "BACK"],
];
/** Practice's page: rows too, with nothing among them to go on. */
export const PRACTICE_KEYS = [
  ["UP/DOWN", "CHOOSE", null],
  ["LEFT/RIGHT", "CHANGE", "TAP A ROW"],
  ["ENTER", "NEXT"],
  ["ESC", "BACK"],
];
/** The two teams. */
export const SIDE_KEYS = [
  ["LEFT/RIGHT", "SIDE", null],
  ["UP/DOWN", "TEAM", "TAP A SIDE"],
  ["ENTER", "NEXT"],
  ["ESC", "BACK"],
];
/** A page to look at. */
export const BACK_KEYS = [["ENTER / ESC", "BACK"]];
/** A page of buttons. */
export const PICK_KEYS = [
  ["UP/DOWN", "CHOOSE", null],
  ["ENTER", "PICK", null],
  ["ESC", "MENU"],
];
