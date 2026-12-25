import { COLORS, WIDTH } from "../engine/screen.js";
import { drawText, textWidth } from "../engine/text.js";
import { HUD_Y } from "./score-bar.js";
import { TEXT } from "./text-styles.js";

/**
 * The coach's word on the last ball in practice: one line at the batter's feet, read while the next bowler's running
 * in. `line`: { title, detail, grade: "good", "ok" or "poor" }.
 */
const Y = HUD_Y - 14;
const GAP = 12;

/** The colour of a grade, here and on the coach's card (render/coach-card.js). */
export const gradeColour = (grade) => (grade === "good" ? COLORS.mint : grade === "poor" ? COLORS.red : COLORS.gold);

export function drawNetsLine({ title, detail, grade }) {
  const w = textWidth(title) + (detail ? GAP + textWidth(detail) : 0);
  const x = Math.round((WIDTH - w) / 2);
  drawText(title, x, Y, { ...TEXT.overPlay, color: gradeColour(grade) });
  if (detail) drawText(detail, x + w, Y, { ...TEXT.body, ...TEXT.overPlay, align: "right" });
}
