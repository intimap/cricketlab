import { WIDTH, HEIGHT, COLORS, fillRect, fillCircle } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { drawDisplayText } from "./display-font.js";
import { TEXT, hint, skipHint } from "./text-styles.js";

/** The replay's frame: black bars top and bottom, a blinking REPLAY tag, the angle and how to skip (and to turn a `free` camera). */
const BAR = 20;

/** The REPLAY tag: the replay frame's, and the review's before ball tracking. */
export function drawReplayTag(x, y, align = "left") {
  drawDisplayText("REPLAY", x, y, { scale: 2, palette: "cream", align });
}

export function drawReplayOverlay(now, angle, free = false) {
  fillRect(0, 0, WIDTH, BAR, "#000000");
  fillRect(0, HEIGHT - BAR, WIDTH, BAR, "#000000");
  if (Math.floor(now * 2) % 2 === 0) fillCircle(14, BAR / 2, 3, COLORS.red);
  drawReplayTag(20, 0);
  drawText(angle, WIDTH - 10, 7, { align: "right", ...TEXT.secondary });
  const turn = free ? `${hint(["ARROWS", "TURN THE CAMERA", "DRAG"])}  ` : "";
  drawText(turn + skipHint(), WIDTH / 2, HEIGHT - BAR + 7, { align: "center", ...TEXT.hint });
}
