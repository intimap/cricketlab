import { WIDTH, COLORS } from "../../engine/screen.js";
import { drawText, textWidth, wrapText } from "../../engine/text.js";
import { TEXT } from "../text-styles.js";
import { drawBox, drawCells, drawSlab } from "./y2k-parts.js";

/** The Y2K look's lists of choices: the title page's buttons, and the settings pages' closer rows. */

/** Arrows either side of a value that can be changed, nudging outwards. */
function drawValue(value, x, y, on, now, align = "left") {
  const color = on ? COLORS.white : COLORS.cream;
  const w = textWidth(value);
  const left = align === "center" ? x - w / 2 : x;
  drawText(value, left, y, { color });
  if (!on) return;
  const nudge = 1.5 + 1.5 * Math.sin(now * 7);
  drawText("<", left - 9 - nudge, y, { color });
  drawText(">", left + w + 4 + nudge, y, { color });
}

/** The title page's: rows [key, label, value], `isButton(key)` for those that are only pressed. */
export function drawTitleRows(rows, sel, isButton, blurb, now) {
  const [x, w, h, step] = [22, 268, 19, 23];
  const top = 304 - rows.length * step;
  rows.forEach(([key, label, value], i) => {
    const on = i === sel;
    const [left, y] = [x + (on ? 10 : 0) - i * 3 + rows.length * 3, top + i * step];
    drawSlab(left, y, w, h, on);
    if (isButton(key))
      return void drawText(value, left + w / 2, y + 6, { align: "center", color: on ? COLORS.white : COLORS.cream });
    drawText(label, left + 16, y + 6, { color: on ? COLORS.white : COLORS.dim });
    drawValue(value, left + w / 2 + 28, y + 6, on, now, "center");
  });
  wrapText(blurb, 62).forEach((line, i) => drawText(line, 26, 310 + i * 10, { ...TEXT.body, outline: COLORS.shade }));
}

const LEVELS = { LOW: 1, MED: 2, HIGH: 3 };

/** A settings page's, in a box at (x, y): the rows to change, a LOW, MED or HIGH one with its meter, then its buttons. */
export function drawSettingRows(rows, sel, isButton, { x, y, w, now, name }) {
  const step = 17;
  const settings = rows.filter(([key]) => !isButton(key));
  drawBox(x, y, w, 20 + settings.length * step + 3, name);
  settings.forEach(([, label, value], i) => {
    const on = i === sel;
    const ry = y + 19 + i * step;
    if (on) drawSlab(x + 5, ry, w - 10, step - 2, true);
    drawText(label, x + 16, ry + 4, { color: on ? COLORS.white : COLORS.dim });
    drawValue(value, x + 110, ry + 4, on, now);
    if (LEVELS[value])
      drawCells(x + w - 76, ry + 4, 56, 7, LEVELS[value] / 3, { cells: 3, color: on ? COLORS.white : "#5fe0ff" });
  });
  const foot = y + 20 + settings.length * step + 8;
  const buttons = rows.slice(settings.length);
  const each = w / buttons.length;
  buttons.forEach(([, , value], i) => {
    const on = settings.length + i === sel;
    drawSlab(x + i * each, foot, each - 4, 20, on);
    drawText(value, x + i * each + each / 2 - 2, foot + 7, { align: "center", color: on ? COLORS.white : COLORS.cream });
  });
}

/** What the picked row does, in a box. */
export function drawBlurb(words, x, y, w) {
  const lines = wrapText(words, Math.floor((w - 24) / 6));
  drawBox(x, y, w, 12 + lines.length * 11);
  lines.forEach((line, i) => drawText(line, x + w / 2, y + 7 + i * 11, { align: "center", ...TEXT.body }));
}

/** Under everything on the title page: when this version was made. */
export const drawVersion = (words) => drawText(words, WIDTH / 2, 346, { align: "center", ...TEXT.secondary });
