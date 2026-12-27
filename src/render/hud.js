import { pitchLook } from "../sim/pitch-traits.js";
import { WIDTH, HEIGHT, COLORS, fillRect, fillCircle, fillEllipse, strokeEllipse, drawPanel, drawBar } from "../engine/screen.js";
import { drawText, textWidth, wrapText } from "../engine/text.js";
import { clamp } from "../math.js";
export { PRESSURE_BAR } from "./batter-meters.js";
import { MID_PITCH, BOUNDARY, distFromCentre } from "../sim/geometry.js";
import { viewFacing } from "./camera.js";
import { drawDisplayText, displaySize, displayHas, bannerPalette } from "./display-font.js";
import { TEXT, skipHint } from "./text-styles.js";
import { drawPanelTitle } from "./panel-title.js";
import { skinned } from "../engine/print.js";
import { drawY2kCard } from "./y2k/y2k-card.js";
import { drawY2kMoment } from "./y2k/y2k-moments.js";
import { drawY2kSaying } from "./y2k/y2k-callouts.js";
import { drawY2kRadar, drawY2kScore } from "./y2k/y2k-hud.js";

/** The announcements' size in the display font (px a cell): letters as tall as the captions' were. */
const ANNOUNCE_SCALE = 3;

// Preserve the HUD entry points while the bottom strip owns its layout.
export { HUD_Y, staminaColor, drawScoreBar, drawChase } from "./score-bar.js";

/** Width and height of the score box in the top right of the screen. */
export const SCORE_BOX = { w: 132, h: 33 };

/** The score, double size, with the overs under it, in a box in the top right corner. */
export function drawScoreBox(inn) {
  const x = WIDTH - 4 - SCORE_BOX.w;
  const y = 4;
  if (skinned()) return drawY2kScore(inn, x, y, SCORE_BOX.w, SCORE_BOX.h);
  drawPanel(x, y, SCORE_BOX.w, SCORE_BOX.h, inn.batTeam.colour, COLORS.gold2);
  drawText(`${inn.batTeam.abbr} ${inn.runs}/${inn.wkts}`, x + SCORE_BOX.w / 2, y + 5, {
    ...TEXT.bigValue,
    align: "center",
    ...TEXT.overPlay,
  });
  drawText(`OV ${inn.oversText}`, x + SCORE_BOX.w / 2, y + 22, {
    ...TEXT.highlight,
    align: "center",
    ...TEXT.overPlay,
  });
}

/** Everyone on that map, for the Y2K look's: { x, y, kind }. */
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
  if (skinned()) return drawY2kRadar(cx, cy, 40, 30, blipsOn(cx, cy, { fielders, runners, ball, keeper }));
  fillEllipse(cx, cy, 42, 32, "rgba(10,20,10,0.55)");
  fillEllipse(cx, cy, 40, 30, "rgba(40,110,60,0.75)");
  strokeEllipse(cx, cy, 40, 30, COLORS.cream);
  fillRect(cx - 1, cy - 6, 2, 12, "#c8b07a");
  // Positions come in the striker's frame; the map shows the world, like the views (mirrored for a left-hander).
  const toMap = (p) => ({ x: cx + ((p.x * viewFacing()) / BOUNDARY) * 40, y: cy + ((MID_PITCH - p.z) / BOUNDARY) * 30 });
  for (const f of fielders) {
    const p = toMap(f);
    fillRect(p.x - 1, p.y - 1, 2, 2, COLORS.cream);
  }
  if (keeper) {
    const p = toMap(keeper);
    fillRect(p.x - 1, p.y - 1, 2, 2, COLORS.gold);
  }
  for (const r of runners) {
    const p = toMap(r);
    fillRect(p.x - 1, p.y - 1, 2, 2, COLORS.blue);
  }
  if (ball && distFromCentre(ball.x, ball.z) < 70) {
    const p = toMap(ball);
    fillCircle(p.x, p.y, 1.5, COLORS.red);
  }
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
    const y = skinned() ? clearOf(taken, b.y ?? 110, (b.scale ?? 5) * 8 + (b.sub ? 12 : 0)) : (b.y ?? 110);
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
  if (skinned()) return drawY2kCard(inn, x, y, w, h, title);
  drawPanel(x, y, w, h);
  drawPanelTitle(title, x + w / 2, y + 7);
  let row = y + 26;
  const dec = inn.declared ? " DEC" : "";
  drawText(
    `${inn.batTeam.name} ${inn.runs}/${inn.wkts}${dec}  (${inn.oversText} OV, RR ${inn.runRate.toFixed(2)})`,
    x + 10,
    row,
    {
      ...TEXT.value,
    },
  );
  row += 12;
  const dim = { color: COLORS.dim };
  const dimRight = { color: COLORS.dim, align: "right" };
  drawText("BATTER", x + 10, row, dim);
  drawText("R", x + 300, row, dimRight);
  drawText("B", x + 330, row, dimRight);
  drawText("4S", x + 352, row, dimRight);
  drawText("6S", x + 374, row, dimRight);
  row += 9;
  for (const [i, b] of inn.bat.entries()) {
    if (!b.batted) continue;
    const notOut = !b.out && (i === inn.striker || i === inn.nonStriker);
    const color = notOut ? COLORS.gold : COLORS.cream;
    drawText(`${b.p.name.toUpperCase()}${notOut ? "*" : ""}`, x + 10, row, { color });
    // The dismissal has to fit before the runs column.
    const how = b.out ? b.how.toUpperCase() : notOut ? "NOT OUT" : "";
    drawText(how.length > 19 ? how.slice(0, 18) + "." : how, x + 170, row, dim);
    drawText(String(b.runs), x + 300, row, { color, align: "right" });
    drawText(String(b.balls), x + 330, row, dimRight);
    drawText(String(b.fours), x + 352, row, dimRight);
    drawText(String(b.sixes), x + 374, row, dimRight);
    row += 9;
  }
  const e = inn.extras;
  drawText(`EXTRAS ${e.b + e.lb + e.w + e.nb} (B ${e.b}, LB ${e.lb}, W ${e.w}, NB ${e.nb})`, x + 10, row + 2, dim);
  row += 14;
  if (inn.fow.length) {
    // Kept to the batting side of the card, clear of the bowling figures and conditions.
    const lines = wrapText("FOW: " + inn.fow.map((f) => `${f.score}-${f.wkt} (${f.name})`).join(", "), Math.floor(380 / 6));
    for (const line of lines.slice(0, 3)) {
      drawText(line, x + 10, row, dim);
      row += 9;
    }
  }

  const bx = x + 400;
  let by = y + 38;
  drawText("BOWLER", bx, by, dim);
  drawText("O", bx + 130, by, dimRight);
  drawText("M", bx + 148, by, dimRight);
  drawText("R", bx + 172, by, dimRight);
  drawText("W", bx + 190, by, dimRight);
  by += 9;
  for (const b of inn.bowl) {
    if (!b.balls) continue;
    drawText(b.p.short.toUpperCase(), bx, by, { ...TEXT.body });
    drawText(inn.bowlerOvers(b), bx + 130, by, { ...TEXT.body, align: "right" });
    drawText(String(b.maidens), bx + 148, by, dimRight);
    drawText(String(b.runs), bx + 172, by, { ...TEXT.body, align: "right" });
    drawText(String(b.wkts), bx + 190, by, { ...TEXT.highlight, align: "right" });
    by += 9;
  }
  by += 8;
  const ball = inn.ball;
  drawText("CONDITIONS", bx, by, { ...TEXT.section });
  by += 10;
  drawText(`PITCH: ${inn.pitch.type.name}`, bx, by, dim);
  by += 9;
  drawText(pitchLook(inn.pitch), bx, by, dim);
  by += 9;
  drawText(`WEAR ${(inn.pitch.wear * 100).toFixed(0)}%`, bx, by, dim);
  by += 9;
  drawText(`BALL ${ball.number}: ${ball.overs.toFixed(1)} OV, ${ball.label}`, bx, by, dim);
  by += 9;
  drawText(`HARD ${(ball.hardness * 100).toFixed(0)} SHINE ${(ball.shine * 100).toFixed(0)}`, bx, by, dim);
  by += 9;
  drawText(`ROUGH ${(ball.rough * 100).toFixed(0)} REVERSE ${(ball.reverse * 100).toFixed(0)}`, bx, by, dim);
}

/** Comic speech bubble whose tail points down at (x, y). */
export function drawSpeechBubble(text, x, y) {
  if (skinned()) return drawY2kSaying(text, x, y);
  const lines = wrapText(text, 28, "field");
  const w = Math.max(...lines.map((l) => textWidth(l, 1, "field"))) + 8;
  const h = lines.length * 9 + 5;
  const left = Math.round(clamp(x - w / 2, 3, WIDTH - w - 3));
  const top = Math.round(Math.max(3, y - h - 4));
  const ink = "#101010";
  const paper = "#fbfbf4";
  fillRect(left - 1, top - 1, w + 2, h + 2, ink);
  fillRect(left, top, w, h, paper);
  // Tail.
  const tx = Math.round(clamp(x, left + 4, left + w - 6));
  const ty = top + h;
  fillRect(tx - 1, ty, 5, 1, paper);
  fillRect(tx, ty + 1, 3, 1, paper);
  fillRect(tx + 1, ty + 2, 1, 1, paper);
  fillRect(tx - 2, ty, 1, 1, ink);
  fillRect(tx + 4, ty, 1, 1, ink);
  fillRect(tx - 1, ty + 1, 1, 1, ink);
  fillRect(tx + 3, ty + 1, 1, 1, ink);
  fillRect(tx, ty + 2, 1, 1, ink);
  fillRect(tx + 2, ty + 2, 1, 1, ink);
  fillRect(tx + 1, ty + 3, 1, 1, ink);
  lines.forEach((line, i) => drawText(line, left + 4, top + 3 + i * 9, { color: COLORS.ink, shadow: null, font: "field" }));
}

/** The Y2K look's banners stand clear of each other: where each goes, given what's `taken` ([top, bottom] px) already. */
function clearOf(taken, y, h) {
  let top = y;
  for (const [from, to] of [...taken].sort((a, b) => a[0] - b[0])) if (top < to && top + h > from) top = to + 3;
  taken.push([top, top + h]);
  return top;
}

/**
 * The big announcements (FOUR!, SIX!, WICKET!, LBW!, OUT, NOT OUT) in the display font (render/display-font.js)
 * and its palette for each, near the top with the same pop as a caption, the line and the skip hint under them.
 * For the Y2K look's: `t` s since it began, and a `bust` of whoever it's about (render/y2k/y2k-moments.js).
 */
export function drawDisplayBanner(title, palette, sub, pop = 1, skippable = false, { t, bust } = {}) {
  if (skinned()) return drawY2kMoment(title, palette, sub, { t, bust, skippable });
  const scale = Math.min(ANNOUNCE_SCALE, Math.max(1, Math.floor(584 / displaySize(title, 1).w)));
  const y = 40 + Math.round((1 - pop) * 8);
  drawDisplayText(title, WIDTH / 2, y, { scale, palette, align: "center" });
  const below = y + displaySize(title, scale).h + 3;
  if (sub) drawText(sub, WIDTH / 2, below, { align: "center", ...TEXT.body, ...TEXT.overPlay });
  if (skippable) drawText(skipHint(), WIDTH / 2, below + 12, { align: "center", ...TEXT.hint, ...TEXT.overPlay });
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
