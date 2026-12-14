import { WIDTH, HEIGHT, COLORS, fillRect, fillCircle } from "../engine/screen.js";
import { drawText } from "../engine/text.js";

/** The replay's frame: black bars top and bottom, a blinking REPLAY tag, the angle and how to skip. */
const BAR = 20;

/** The one wording for skipping anything (a replay, a caption, an announcement). */
export const SKIP_HINT = "SPACE / ENTER / TAP = SKIP";

/** The REPLAY tag: the replay frame's, and the review's before ball tracking. */
export function drawReplayTag(x, y, align = "left") {
  drawText("REPLAY", x, y, { scale: 2, color: COLORS.cream, outline: COLORS.black, bevel: true, align });
}

export function drawReplayOverlay(now, angle) {
  fillRect(0, 0, WIDTH, BAR, "#000000");
  fillRect(0, HEIGHT - BAR, WIDTH, BAR, "#000000");
  if (Math.floor(now * 2) % 2 === 0) fillCircle(14, BAR / 2, 3, COLORS.red);
  drawReplayTag(22, 5);
  drawText(angle, WIDTH - 10, 7, { align: "right", color: COLORS.dim });
  drawText(SKIP_HINT, WIDTH / 2, HEIGHT - BAR + 7, { align: "center", color: COLORS.dim });
}
