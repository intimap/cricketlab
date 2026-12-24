import { ctx, fillRect, drawPanel, COLORS } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { TEXT } from "../render/text-styles.js";
import { GROUNDS } from "../render/grounds.js";
import { LIGHTS } from "../render/light.js";
import { weatherLight } from "../render/weather-look.js";
import { venueGround } from "../render/venue/venue-build.js";
import { ballKindFor } from "./match-light.js";
import { posterWanted } from "./look-setting.js";
import { coverFor } from "./poster-cover.js";

/**
 * The menu's picture of the chosen ground: the close view from the pavilion end at the chosen time, drawn a
 * slice a frame (as the match does) so choosing doesn't stall.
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
  drawPanel(x - 4, y - 4, w + 8, h + 20);
  drawPreviewAt(cfg, images, now, PREVIEW);
  drawText(GROUNDS[cfg.ground]?.name ?? "", x + w / 2, y + h + 5, { align: "center", color: COLORS.gold });
}

/** Just the picture, filling { x, y, w, h }. */
export function drawPreviewAt(cfg, images, now, { x, y, w, h }) {
  // The poster look's is printed with the menu's backdrop.
  const print = posterWanted() ? coverFor(cfg) : null;
  const pic = print ? null : pictureOf(cfg, images);
  const fresh = !!pic || !!print?.fresh;
  if (pic) shown = pic;
  const picture = print?.preview ?? shown;
  if (picture) {
    ctx.save();
    ctx.imageSmoothingEnabled = !!print;
    ctx.drawImage(picture, 0, 0, picture.width, picture.height, x, y, w, h);
    ctx.restore();
  } else fillRect(x, y, w, h, "#0d2318");
  if (!fresh && Math.floor(now * 3) % 2 === 0)
    drawText("DRAWING...", x + w / 2, y + h / 2 - 3, { align: "center", ...TEXT.secondary });
}
