import { COLORS, WIDTH, drawChosen, drawPanel } from "../engine/screen.js";
import { skinned } from "../engine/print.js";
import { drawText, wrapText } from "../engine/text.js";
import { drawDisplayText } from "./display-font.js";
import { TEXT } from "./text-styles.js";
import { drawHeading, drawKeys, drawSlab } from "./y2k/y2k-parts.js";

/** The HOW TO PLAY page (scenes/lessons-page.js): the lessons down the left, what the picked one teaches on the right. */

const LIST = { x: 30, y: 78, w: 260, row: 32 };
const ABOUT = { x: 316, y: 78, w: 294 };

/** `rows`: [{ label, done }]; `about`: the picked one's; `controls`: which device's it shows; `keys`: the hint. */
export function drawLessonList({ rows, sel, about, controls, keys }) {
  if (skinned()) drawHeading("HOW TO PLAY", "LEARN BY PLAYING");
  else drawDisplayText("HOW TO PLAY", WIDTH / 2, 18, { scale: 4, palette: "title", align: "center" });
  rows.forEach(({ label, done }, i) => {
    const y = LIST.y + i * LIST.row;
    const on = i === sel;
    if (skinned()) drawSlab(LIST.x, y, LIST.w, LIST.row - 6, on);
    else {
      drawPanel(LIST.x, y, LIST.w, LIST.row - 6, COLORS.green, COLORS.gold2);
      if (on) drawChosen(LIST.x + 3, y + 3, LIST.w - 6, LIST.row - 12);
    }
    drawText(label, LIST.x + 20, y + 10, { color: on ? COLORS.white : COLORS.cream });
    if (done) drawText("DONE", LIST.x + LIST.w - 20, y + 10, { align: "right", ...TEXT.good });
  });
  const lines = wrapText(about, 44);
  drawPanel(ABOUT.x, ABOUT.y, ABOUT.w, 40 + lines.length * 12, COLORS.green, COLORS.gold2);
  lines.forEach((line, i) => drawText(line, ABOUT.x + 14, ABOUT.y + 13 + i * 12, { ...TEXT.body }));
  drawText(controls, ABOUT.x + 14, ABOUT.y + 22 + lines.length * 12, { ...TEXT.read });
  if (skinned()) drawKeys(keys);
  else drawText(keys, WIDTH / 2, 340, { align: "center", ...TEXT.hint });
}

/** The row under (x, y), or -1. */
export function lessonRowAt(x, y, n) {
  const i = Math.floor((y - LIST.y) / LIST.row);
  return x >= LIST.x && x < LIST.x + LIST.w && i >= 0 && i < n ? i : -1;
}
