import { WIDTH, COLORS, ctx } from "../../engine/screen.js";
import { drawText, textWidth, wrapText } from "../../engine/text.js";
import { tapRow } from "../../engine/taps.js";
import { TEXT } from "../text-styles.js";
import { comingIn, glide, opened } from "./y2k-motion.js";
import { drawBox, drawCells, drawSlab } from "./y2k-parts.js";

/** The Y2K look's lists of choices: the title page's buttons, and the settings pages' closer rows. */

/** Arrows either side of a value that can be changed, nudging outwards. */
function drawValue(value, x, y, on, now, align = "left") {
  const color = on ? COLORS.white : COLORS.cream;
  const w = textWidth(value);
  const left = align === "center" ? x - w / 2 : x;
  drawText(value, left, y, { color });
  const ends = [left - 6, left + w + 6];
  if (!on) return ends;
  const nudge = 1.5 + 1.5 * Math.sin(now * 7);
  drawText("<", left - 9 - nudge, y, { color });
  drawText(">", left + w + 4 + nudge, y, { color });
  return ends;
}

/** The title page's: rows [key, label, value], `isButton(key)` for those that are only pressed. */
export function drawTitleRows(rows, sel, isButton, blurb, now) {
  const [x, w, h, step] = [22, 268, 19, 23];
  const top = 304 - rows.length * step;
  const t = opened("title rows");
  const row = ([key, label, value], i) => {
    const on = i === sel;
    // The one picked slides out from the rest.
    const [left, y] = [x + glide(`title ${i}`, on ? 10 : 0, { rate: 18 }) - i * 3 + rows.length * 3, top + i * step];
    drawSlab(left, y, w, h, on);
    if (isButton(key)) {
      tapRow(i, left, y - 2, w, step);
      return void drawText(value, left + w / 2, y + 6, { align: "center", color: on ? COLORS.white : COLORS.cream });
    }
    drawText(label, left + 16, y + 6, { color: on ? COLORS.white : COLORS.dim });
    const ends = drawValue(value, left + w / 2 + 28, y + 6, on, now, "center");
    tapRow(i, left, y - 2, w, step, ...ends);
  };
  rows.forEach((one, i) => comingIn(ctx, t, i * 2, () => row(one, i), -60));
  wrapText(blurb, 62).forEach((line, i) => drawText(line, 26, 310 + i * 10, { ...TEXT.body, outline: COLORS.shade }));
}

const LEVELS = { LOW: 1, MED: 2, HIGH: 3 };

/** A settings page's, in a box at (x, y): the rows to change, a LOW, MED or HIGH one with its meter, then its buttons. */
export function drawSettingRows(rows, sel, isButton, { x, y, w, now, name }) {
  const step = 17;
  const settings = rows.filter(([key]) => !isButton(key));
  drawBox(x, y, w, 20 + settings.length * step + 3, name);
  const t = opened(`rows ${name}`);
  // The light slides from one row to the next.
  if (sel < settings.length) drawSlab(x + 5, y + 19 + glide(`picked ${name}`, sel, { rate: 22 }) * step, w - 10, step - 2, true);
  const row = ([, label, value], i) => {
    const on = i === sel;
    const ry = y + 19 + i * step;
    drawText(label, x + 16, ry + 4, { color: on ? COLORS.white : COLORS.dim });
    tapRow(i, x, ry - 1, w, step, ...drawValue(value, x + 110, ry + 4, on, now));
    if (LEVELS[value])
      drawCells(x + w - 76, ry + 4, 56, 7, glide(`level ${name} ${i}`, LEVELS[value] / 3), {
        cells: 3,
        color: on ? COLORS.white : "#5fe0ff",
      });
  };
  settings.forEach((one, i) => comingIn(ctx, t, i, () => row(one, i)));
  const foot = y + 20 + settings.length * step + 8;
  const buttons = rows.slice(settings.length);
  const each = w / buttons.length;
  buttons.forEach(([, , value], i) => {
    const on = settings.length + i === sel;
    drawSlab(x + i * each, foot, each - 4, 20, on);
    tapRow(settings.length + i, x + i * each, foot - 2, each - 4, 26);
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
