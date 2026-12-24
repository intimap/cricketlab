import { WIDTH, HEIGHT, COLORS, ctx, fillRect } from "../engine/screen.js";
import { drawText, textWidth } from "../engine/text.js";
import { drawDisplayText, displaySize, displayHas } from "./display-font.js";
import { drawFigure } from "./figures.js";
import { TEXT, skipHint } from "./text-styles.js";
import { skinned } from "../engine/print.js";
import { drawY2kArrival } from "./y2k/y2k-moments.js";
import { HUD_Y } from "./score-bar.js";

/**
 * The walk-outs' pictures (scenes/walk-out.js decides who and when): the batter coming out through the gate on
 * the gate camera (render/venue/venue-cameras.js gateCamera), and the caption over it, his name in the title
 * font and one stat under it (sim/walkout-stats.js), slid in like a TV lower third.
 */

/** How long the caption takes to slide in, and when it starts (s into the walk-out). */
const SLIDE = 0.25;
const CAPTION_AT = 0.5;

/**
 * The gate camera's picture with the batters walking out. Each walker: { x, z } on the map (m), `heading` (the
 * map bearing he's walking, degrees), `kit`, and how he carries himself (render/walk-out-poses.js: `pose`,
 * `phase`, `tweak`, `headwear`). `cam`: the gate camera (a pinhole).
 */
export function drawGateWalk(picture, cam, walkers) {
  ctx.save();
  ctx.imageSmoothingEnabled = picture.width !== WIDTH;
  ctx.drawImage(picture, 0, 0, WIDTH, HEIGHT);
  ctx.restore();
  const scale = WIDTH / cam.w;
  const placed = walkers
    .map((w) => ({ w, feet: cam.project({ x: w.x, y: 0, z: w.z }) }))
    .filter((p) => p.feet)
    .sort((a, b) => b.feet.depth - a.feet.depth);
  for (const { w, feet } of placed) {
    const height = w.kit.height ?? 1.82;
    drawFigure(feet.x * scale, feet.y * scale, ((height * cam.fx) / feet.depth) * scale, {
      kit: w.kit,
      pose: w.pose,
      phase: w.phase,
      tweak: w.tweak,
      headwear: w.headwear,
      bat: true,
      facing: facingOnCamera(cam, w.heading),
    });
  }
}

/**
 * The way he faces as the figures count it (render/figures.js: 0 to the camera, 180 away, -90 to the right of
 * the screen), for walking on map bearing `heading` seen through `cam`.
 */
export function facingOnCamera(cam, heading) {
  const a = (heading * Math.PI) / 180;
  const dir = { x: Math.sin(a), z: Math.cos(a) };
  // How much of his walk is towards the camera, and how much to the screen's right.
  const towards = -(dir.x * cam.forward.x + dir.z * cam.forward.z);
  const right = dir.x * cam.right.x + dir.z * cam.right.z;
  return (Math.atan2(-right, towards) * 180) / Math.PI;
}

/**
 * The caption: the name in the title font (the text font for a letter it lacks), the stat under it, and the
 * skip hint. Centred at the top, dropping in `t` s into the walk-out.
 * `tag`: a word on a gold chip under it (NIGHTWATCHMAN, DEBUT), or null. `bust`: his portrait, for the Y2K look.
 */
export function drawWalkOutCaption(name, stat, t, skippable, tag = null, bust = null) {
  if (skinned()) {
    drawY2kArrival(name, stat, t - CAPTION_AT, { bust, tag });
    if (skippable) drawSkip();
    return;
  }
  const k = Math.min(1, Math.max(0, (t - CAPTION_AT) / SLIDE));
  if (k <= 0) return;
  const ease = 1 - (1 - k) * (1 - k);
  const display = displayHas(name);
  const nameW = display ? displaySize(name, 2).w : textWidth(name, 2);
  const w = Math.max(nameW, textWidth(stat)) + 20;
  const x = Math.round((WIDTH - w) / 2);
  const y = Math.round(-50 + 62 * ease);
  const mid = WIDTH / 2;
  // A dark strip behind it, so it reads over the crowd; a gold edge along its foot.
  fillRect(x, y, w, 38, "rgba(8, 20, 14, 0.82)");
  fillRect(x, y + 36, w, 2, "#e8b931");
  if (display) drawDisplayText(name, mid, y + 4, { scale: 2, palette: "title", align: "center" });
  else drawText(name, mid, y + 5, { scale: 2, align: "center", ...TEXT.highlight });
  drawText(stat, mid, y + 26, { align: "center", ...TEXT.body });
  if (tag) {
    const tw = textWidth(tag) + 12;
    fillRect(Math.round(mid - tw / 2), y + 38, tw, 12, COLORS.gold);
    drawText(tag, mid, y + 41, { align: "center", color: COLORS.black });
  }
  if (skippable && k >= 1) drawSkip();
}

const drawSkip = () => drawText(skipHint(), WIDTH - 8, HUD_Y - 12, { align: "right", ...TEXT.hint, ...TEXT.overPlay });
