import { span, bleed } from "../engine/bleed.js";
import { WIDTH, HEIGHT, ctx } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { groundFor } from "../render/grounds.js";
import { addStumps } from "../render/poster/poster-props.js";
import { TEXT } from "../render/text-styles.js";
import { PITCH_LENGTH } from "../sim/geometry.js";
import { pressFor, viewFor } from "./poster-press.js";

/** The setup page's picture of the chosen ground at the chosen time, drawn once and kept till the choice changes. */

/** A new choice is drawn once it's stood this long (ms), so flicking through grounds doesn't stall. */
const SETTLED = 160;

/** The last one drawn, { key, picture }, and the one wanted. */
let print = null;
let wanted = { key: "", since: 0 };

/** A copy of a picture, without what a wide screen shows either side. */
function kept(canvas) {
  const width = Math.round((canvas.width * WIDTH) / span().w);
  const copy = Object.assign(document.createElement("canvas"), { width, height: canvas.height });
  copy.getContext("2d").drawImage(canvas, (width - canvas.width) / 2, 0);
  return copy;
}

function drawn(cfg, key) {
  const map = groundFor(cfg).venue;
  const poster = pressFor(map);
  if (!poster) return null;
  poster.people.clear();
  poster.casting = null;
  addStumps(poster.people, 0, false);
  addStumps(poster.people, PITCH_LENGTH, false);
  const view = viewFor(map, { time: cfg.light, pitch: cfg.pitch });
  return { key, picture: kept(poster.draw({ ...view, fromBowler: false, way: 1, turned: false, rows: HEIGHT })) };
}

/** The menu's choices `cfg`, filling { x, y, w, h }. */
export function drawPreviewAt(cfg, now, { x, y, w, h }) {
  const key = [groundFor(cfg).name, cfg.light, cfg.pitch, bleed].join();
  const at = performance.now();
  if (key !== wanted.key) wanted = { key, since: at };
  if (print?.key !== key && (!print || at - wanted.since > SETTLED)) print = drawn(cfg, key) ?? print;
  if (!print) return;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(print.picture, x, y, w, h);
  ctx.restore();
  if (print.key !== key && Math.floor(now * 3) % 2 === 0)
    drawText("DRAWING...", x + w / 2, y + h / 2 - 3, { align: "center", ...TEXT.secondary });
}
