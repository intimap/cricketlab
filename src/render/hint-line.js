import { COLORS, WIDTH, drawPanel } from "../engine/screen.js";
import { drawText, textWidth } from "../engine/text.js";
import { TEXT } from "./text-styles.js";

/** One plain line for a new player (scenes/new-player.js) or a big ball (scenes/big-ball.js), on a strip of its own, under the banners and clear of the panels. */
const Y = 124;
const TONES = { do: COLORS.gold, out: COLORS.cream, miss: COLORS.cream };

export function drawHintLine({ text, tone, x = WIDTH / 2 }) {
  const w = textWidth(text) + 20;
  drawPanel(Math.round(x - w / 2), Y - 5, w, 17);
  drawText(text, x, Y, { align: "center", ...TEXT.body, color: TONES[tone] });
}
