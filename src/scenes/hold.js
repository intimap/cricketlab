import { away } from "../engine/away.js";
import { keys, mouse } from "../engine/input.js";
import { COLORS, HEIGHT, WIDTH, ctx, fillRect } from "../engine/screen.js";
import { bleed } from "../engine/bleed.js";
import { drawText } from "../engine/text.js";
import { TEXT, hint, touchScreen } from "../render/text-styles.js";
import { drawChrome } from "../render/y2k/chrome-text.js";
import { HEAVY, lineWidth, sizeForCaps } from "../engine/lettering.js";

/**
 * A match standing still because the player's been away (engine/away.js): the picture stays as it was under TAP TO CARRY
 * ON, and if a ball was on its way there's a 3, 2, 1 to get set. The clock of the match doesn't move for any of it.
 */

/** Something's coming that has to be timed. */
const COUNTED = new Set(["runup", "flight", "appeal"]);
/** Each number of the count (s). */
export const COUNT = 0.7;

export class Hold {
  /** null (playing), "waiting" for a tap, or "counting". */
  state = null;
  left = 0;

  /** The player's gone: stop `scene`, if it's a match being played (not a menu, nor one paused already). */
  start(scene) {
    if (scene?.inn && scene.phase !== "pause") this.state = "waiting";
  }

  /** One frame, `dt` s of real time since the last. True while the match should stand still. */
  update(dt, scene) {
    if (!this.state) return false;
    if (away()) this.state = "waiting";
    else if (this.state === "waiting") {
      if (!keys.any() && !mouse.pressed) return true;
      this.left = COUNTED.has(scene.phase) ? 3 * COUNT : 0;
      this.state = this.left ? "counting" : null;
      // (The tap that did it isn't one for the game, so the match starts from the next frame.)
      return true;
    } else if ((this.left -= dt) <= 0) this.state = null;
    return !!this.state;
  }

  draw() {
    const waiting = this.state === "waiting";
    fillRect(-bleed, 0, WIDTH + 2 * bleed, HEIGHT, waiting ? "rgba(2,6,24,0.6)" : "rgba(2,6,24,0.25)");
    const words = waiting ? "PAUSED" : String(Math.ceil(this.left / COUNT));
    const caps = waiting ? 26 : 56;
    drawChrome(ctx, words, WIDTH / 2 - lineWidth(words, sizeForCaps(caps), HEAVY) / 2, 176, caps, "silver");
    if (waiting)
      drawText(touchScreen() ? "TAP TO CARRY ON" : hint(["SPACE", "CARRY ON"]), WIDTH / 2, 204, {
        align: "center",
        ...TEXT.cta,
        outline: COLORS.shade,
      });
  }
}
