import { COLORS, drawPanel } from "../engine/screen.js";
import { drawText, wrapText } from "../engine/text.js";
import { gradeColour } from "./nets-line.js";

/** Everything the coach had to say about the last ball (sim/coach.js), for the Esc menu's PRACTICE screen. */

const linesOf = (feedback) => feedback.lines.flatMap((line) => wrapText(line, 62));

export const coachCardHeight = (feedback) => 34 + linesOf(feedback).length * 10;

export function drawCoachCard(feedback, x, y, w) {
  const accent = gradeColour(feedback.grade);
  drawPanel(x, y, w, coachCardHeight(feedback), "rgba(10,28,18,0.92)", accent);
  drawText("LAST BALL", x + 8, y + 7, { color: accent });
  drawText(feedback.title, x + w - 8, y + 7, { color: accent, align: "right" });
  linesOf(feedback).forEach((line, i) =>
    drawText(line, x + 8, y + 22 + i * 10, { color: line.startsWith("COACH:") ? COLORS.gold : COLORS.cream }),
  );
}
