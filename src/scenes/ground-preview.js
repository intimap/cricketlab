import { ctx, fillRect, drawPanel, COLORS } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { TEXT } from "../render/text-styles.js";
import { GROUNDS } from "../render/grounds.js";
import { LIGHTS } from "../render/light.js";
import { weatherLight } from "../render/weather-look.js";
import { venueGround } from "../render/venue/venue-build.js";
import { ballKindFor } from "./match-light.js";

/**
 * The menu's picture of the chosen ground: the close view from the pavilion end at the chosen time, drawn a
 * slice a frame (as the match does) so choosing doesn't stall. Grounds painted rather than built from a map
 * show their painting.
 */

/** Where it sits on the setup page: half the screen's size, on the right. */
export const PREVIEW = { x: 312, y: 98, w: 320, h: 180 };

/** The last picture shown, kept while the next ground draws. */
let shown = null;
let art = null;
let artKey = "";

function pictureOf(cfg, images) {
  const ground = GROUNDS[cfg.ground];
  if (!ground) return null;
  if (!ground.venue) return images[ground.close?.scenery] ?? null;
  const key = `${cfg.ground}:${cfg.light}:${cfg.pitch}:${ballKindFor(cfg)}`;
  if (key !== artKey) {
    const look = weatherLight(LIGHTS[cfg.light] ?? LIGHTS.afternoon, "sunny", false);
    const pitch = { type: { id: cfg.pitch }, wear: 0, roughPatches: [] };
    art = venueGround(ground, images, pitch, look, { ballKind: ballKindFor(cfg) });
    artKey = key;
  }
  art.work(5, [["close", 0]]);
  return art.ready("close", 0) ? art.closeFor(0) : null;
}

/** Draw the chosen ground's picture in its frame, with its name under it. */
export function drawGroundPreview(cfg, images, now) {
  const { x, y, w, h } = PREVIEW;
  const pic = pictureOf(cfg, images);
  const fresh = !!pic;
  if (pic) shown = pic;
  drawPanel(x - 4, y - 4, w + 8, h + 20);
  if (shown) {
    // A map-built close view is drawn at 3x; a painting at the screen's size.
    ctx.drawImage(shown, 0, 0, shown.width, shown.height, x, y, w, h);
  } else fillRect(x, y, w, h, "#0d2318");
  if (!fresh && Math.floor(now * 3) % 2 === 0)
    drawText("DRAWING...", x + w / 2, y + h / 2 - 3, { align: "center", ...TEXT.secondary });
  drawText(GROUNDS[cfg.ground]?.name ?? "", x + w / 2, y + h + 5, { align: "center", color: COLORS.gold });
}
