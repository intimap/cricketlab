import { WIDTH } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { TEXT, skipHint } from "./text-styles.js";
import { drawY2kArrival } from "./y2k/y2k-moments.js";
import { HUD_Y } from "./score-bar.js";

/**
 * The walk-outs' pictures (scenes/walk-out.js decides who and when): the batter coming out through the gate on
 * the gate camera (render/venue/venue-cameras.js gateCamera), and the caption over it, his name in the title
 * font and one stat under it (sim/walkout-stats.js), slid in like a TV lower third.
 */

const CAPTION_AT = 0.5;

/**
 * The caption: the name in the title font (the text font for a letter it lacks), the stat under it, and the
 * skip hint. Centred at the top, dropping in `t` s into the walk-out.
 * `tag`: a word on a gold chip under it (NIGHTWATCHMAN, DEBUT), or null. `bust`: his portrait.
 */
export function drawWalkOutCaption(name, stat, t, skippable, tag = null, bust = null) {
  drawY2kArrival(name, stat, t - CAPTION_AT, { bust, tag });
  if (skippable) drawSkip();
  return;
}

const drawSkip = () => drawText(skipHint(), WIDTH - 8, HUD_Y - 12, { align: "right", ...TEXT.hint, ...TEXT.overPlay });
