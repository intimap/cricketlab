import { WIDTH, HEIGHT, COLORS, fillRect, fillCircle } from "../engine/screen.js";
import { drawText } from "../engine/text.js";

/** The replay's frame: black bars top and bottom, a blinking REPLAY tag, the angle and how to skip. */
const BAR = 20;

export function drawReplayOverlay(now, angle) {
  fillRect(0, 0, WIDTH, BAR, "#000000");
  fillRect(0, HEIGHT - BAR, WIDTH, BAR, "#000000");
  if (Math.floor(now * 2) % 2 === 0) fillCircle(14, BAR / 2, 3, COLORS.red);
  drawText("REPLAY", 22, 5, { scale: 2, color: COLORS.cream, outline: COLORS.black, bevel: true });
  drawText(angle, WIDTH - 10, 7, { align: "right", color: COLORS.dim });
  drawText("SPACE / TAP = SKIP", WIDTH / 2, HEIGHT - BAR + 7, { align: "center", color: COLORS.dim });
}
