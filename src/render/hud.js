import { WIDTH, COLORS } from "../engine/screen.js";
import { drawText, textWidth } from "../engine/text.js";
export { PRESSURE_BAR } from "./batter-meters.js";
import { MID_PITCH, BOUNDARY, distFromCentre } from "../sim/geometry.js";
import { viewFacing } from "./camera.js";
import { drawDisplayText, displaySize, displayHas, bannerPalette } from "./display-font.js";
import { TEXT, skipHint } from "./text-styles.js";
import { drawY2kCard } from "./y2k/y2k-card.js";
import { drawY2kMoment } from "./y2k/y2k-moments.js";
import { drawY2kSaying } from "./y2k/y2k-callouts.js";
import { drawY2kRadar, drawY2kScore, drawY2kTag } from "./y2k/y2k-hud.js";

// Preserve the HUD entry points while the bottom strip owns its layout.
export { HUD_Y, staminaColor, drawScoreBar, drawChase, drawMood } from "./score-bar.js";

/** Width and height of the score box in the top right of the screen. */
export const SCORE_BOX = { w: 132, h: 33 };
const SCORE_TAG = { w: 84, h: 15 };

/** The score, double size, with the overs under it, in a box in the top right corner. */
export function drawScoreBox(inn) {
  const x = WIDTH - 4 - SCORE_BOX.w;
  const y = 4;
  return drawY2kScore(inn, x, y, SCORE_BOX.w, SCORE_BOX.h);
}

/** What's left of it while the ball's live, coming down as the box goes up (`up`: 1 there, 0 gone). */
export const drawScoreTag = (inn, up) => drawY2kTag(inn, WIDTH - 4 - SCORE_TAG.w, 4 - 24 * up, SCORE_TAG.w, SCORE_TAG.h);

/** Everyone on that map: { x, y, kind }. */
function blipsOn(cx, cy, { fielders, runners, ball, keeper }) {
  const blip = (kind) => (p) => ({
    kind,
    x: cx + ((p.x * viewFacing()) / BOUNDARY) * 40,
    y: cy + ((MID_PITCH - p.z) / BOUNDARY) * 30,
  });
  const blips = [...fielders.map(blip("field")), ...(keeper ? [blip("keeper")(keeper)] : []), ...runners.map(blip("bat"))];
  if (ball && distFromCentre(ball.x, ball.z) < 70) blips.push(blip("ball")(ball));
  return blips;
}

/** Top-down ground map: fielders, keeper, batters and the ball. */
export function drawMiniMap(left, top, fielders, runners, ball, keeper) {
  const cx = left + 40;
  const cy = top + 30;
  return drawY2kRadar(cx, cy, 40, 30, blipsOn(cx, cy, { fielders, runners, ball, keeper }));
}

/**
 * Banner messages ("FOUR!", "OUT!"...). Each: { text, sub?, color, t0, dur, scale?, x? (its centre), y? }.
 * They pop in over the first 0.15s and vanish in the last 0.25s.
 */
export function drawBanners(banners, now) {
  const taken = [];
  for (const b of banners) {
    const age = now - b.t0;
    if (age < 0 || age > b.dur) continue;
    const grow = age < 0.15 ? 0.6 + (age / 0.15) * 0.4 : 1;
    const scale = Math.max(2, Math.round((b.scale ?? 5) * grow));
    const y = clearOf(taken, b.y ?? 110, (b.scale ?? 5) * 8 + (b.sub ? 12 : 0));
    const x = b.x ?? WIDTH / 2;
    const fade = age > b.dur - 0.25 ? (b.dur - age) / 0.25 : 1;
    if (fade <= 0.05) continue;
    // The words only, outlined: no strip behind them to hide the play. An announcement (b.display, a palette) and
    // a big banner, callout or flash notice (b.big, its colour's palette) are in the display font, when it has every letter.
    const palette = b.display ?? (b.big && displayHas(b.text) ? bannerPalette(b.color) : null);
    if (palette) {
      const fit = Math.max(2, Math.min(scale, Math.floor(584 / displaySize(b.text, 1).w)));
      drawDisplayText(b.text, x, y - fit, { scale: fit, palette, align: "center" });
      if (b.sub)
        drawText(b.sub, x, y + displaySize(b.text, fit).h + 2, {
          align: "center",
          ...TEXT.body,
          ...TEXT.overPlay,
        });
      continue;
    }
    drawText(b.text, x, y, { scale, color: b.color, outline: COLORS.black, align: "center", bevel: true });
    if (b.sub) drawText(b.sub, x, y + 7 * scale + 10, { align: "center", ...TEXT.body, ...TEXT.overPlay });
  }
}

/** Full scorecard panel: batting card, bowling figures and conditions. */
export function drawScorecard(inn, x, y, w, h, title) {
  return drawY2kCard(inn, x, y, w, h, title);
}

/** Comic speech bubble whose tail points down at (x, y). */
export function drawSpeechBubble(text, x, y) {
  return drawY2kSaying(text, x, y);
}

/** The banners stand clear of each other: where each goes, given what's `taken` ([top, bottom] px) already. */
function clearOf(taken, y, h) {
  let top = y;
  for (const [from, to] of [...taken].sort((a, b) => a[0] - b[0])) if (top < to && top + h > from) top = to + 3;
  taken.push([top, top + h]);
  return top;
}

/**
 * The big announcements (FOUR!, SIX!, WICKET!, LBW!, OUT, NOT OUT) in the display font (render/display-font.js)
 * and its palette for each, near the top with the same pop as a caption, the line and the skip hint under them.
 * `t` s since it began, and a `bust` of whoever it's about (render/y2k/y2k-moments.js).
 */
export function drawDisplayBanner(title, palette, sub, pop = 1, skippable = false, { t, bust } = {}) {
  return drawY2kMoment(title, palette, sub, { t, bust, skippable });
}

/**
 * A broadcast caption near the top, with a short arcade pop: the title in outlined letters and a line under
 * it, and no card behind them, so the picture (the walk-off, the fielders' chirps) stays in view.
 * `skippable` adds the skip hint under them.
 */
export function drawBroadcastBanner(title, color, sub, pop = 1, skippable = false) {
  // In the display font, in its colour's palette, like the announcements; the text font only for what it lacks.
  if (displayHas(title)) return drawDisplayBanner(title, bannerPalette(color), sub, pop, skippable);
  const scale = Math.min(3, Math.max(1, Math.floor(584 / Math.max(1, textWidth(title, 1)))));
  const y = 46 + Math.round((1 - pop) * 8);
  drawText(title, WIDTH / 2, y, { scale, align: "center", color, outline: COLORS.black });
  if (sub) drawText(sub, WIDTH / 2, y + 7 * scale + 6, { align: "center", ...TEXT.body, ...TEXT.overPlay });
  if (skippable) drawText(skipHint(), WIDTH / 2, y + 7 * scale + 18, { align: "center", ...TEXT.hint, ...TEXT.overPlay });
}
