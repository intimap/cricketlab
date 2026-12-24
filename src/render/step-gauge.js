import { COLORS, fillRect } from "../engine/screen.js";
import { drawText } from "../engine/text.js";

/** STEP AND SWING's gauge: a bar that fills as the bat goes back, marked at a poke and a normal shot, and what it made. */
const H = 60;
export function drawStepGauge(x, y, { size, name, ms, colour, marks }) {
  fillRect(x - 2, y - H - 2, 12, H + 4, "rgba(10, 30, 18, 0.7)");
  fillRect(x, y - Math.round(H * size), 8, Math.round(H * size), colour);
  for (const m of marks) fillRect(x - 2, y - Math.round(H * m), 12, 1, COLORS.cream);
  if (name) drawText(name, x + 4, y + 7, { align: "center", color: colour, outline: COLORS.shade });
  if (ms) drawText(ms, x + 4, y + 18, { align: "center", color: COLORS.cream, outline: COLORS.shade });
}

/** What to do, while the bowler's getting ready. */
export function drawStepHelp(x, y, touch) {
  const lines = touch
    ? ["STEP WITH THE LEFT STICK, UP OR DOWN. THE BAT GOES BACK.", "THEN HIT WITH ATTACK OR LOFT.", "BIGGER GAP, BIGGER SWING."]
    : [
        "STEP WITH THE UP OR DOWN ARROW. THE BAT GOES BACK.",
        "THEN HIT WITH S, OR W IN THE AIR.",
        "BIGGER GAP, BIGGER SWING. J SWAPS TO THE USUAL CONTROLS.",
      ];
  lines.forEach((line, i) => drawText(line, x, y + i * 12, { align: "center", color: COLORS.cream, outline: COLORS.shade }));
}
