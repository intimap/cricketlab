import { bleed, span } from "../../engine/bleed.js";
import { HEIGHT, WIDTH, COLORS, ctx } from "../../engine/screen.js";
import { drawText } from "../../engine/text.js";
import { PITCH_LENGTH, STUMPS_HALF_WIDTH, STUMPS_HEIGHT, BALL_RADIUS } from "../../sim/geometry.js";
import { pictured } from "../poster/lens.js";
import { TEXT, skipHint } from "../text-styles.js";
import { drawBall } from "../y2k/wipes.js";
import { ORANGE, glass, leaning } from "../y2k/y2k-hud.js";
import { spring } from "../y2k/y2k-motion.js";
import { drawCells, drawMetal } from "../y2k/y2k-parts.js";
import { SHOW, between, clamp01 } from "./review-times.js";

/**
 * The LBW review's graphics over the picture (scenes/review-show.js): the checks down the side, the strip from stumps to
 * stumps, the scan that takes the players away, and how it met the stumps. Drawn from the time and what it's given.
 */

const TONE = { out: "#ff3048", safe: "#3fe0a0", call: "#ffa51e", wait: "#5fe0ff" };
const [X, W, H] = [12, 158, 29];
/** The first check's top; the on-field decision is above, a gap apart. */
const FIRST = 62;
const DECISION = 14;

/** A panel: its label, its value and a bar down its edge in its colour. */
function panel(y, label, value, tone, { flash = 0, waiting = 0 } = {}) {
  glass(X, y, W, H, 6, 6);
  leaning(X + 2, y + 1, 9, H - 2, 6, 6);
  ctx.fillStyle = tone;
  ctx.fill();
  drawText(label, X + 17, y + 4, { ...TEXT.secondary });
  if (value) drawText(value, X + 15, y + 15, { ...TEXT.value, color: tone });
  else drawCells(X + 15, y + 17, 84, 5, 1, { cells: 9, color: `rgba(95,224,255,${0.25 + 0.55 * waiting})` });
  if (flash <= 0) return;
  leaning(X, y, W, H, 6, 6);
  ctx.fillStyle = `rgba(255,255,255,${0.8 * flash})`;
  ctx.fill();
}

/** The checks, each turning over to its answer: `checks` from sim/ball-tracking.js trackingChecks. */
export function drawChecks(t, checks, onField) {
  const slide = (i, draw) => {
    const k = between(0, 0.35, t - SHOW.replay - 0.25 - i * 0.12);
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha *= k;
    ctx.translate(-(W + X) * (1 - k), 0);
    draw();
    ctx.restore();
  };
  slide(0, () => panel(DECISION, "ON-FIELD DECISION", onField ? "OUT" : "NOT OUT", onField ? TONE.out : TONE.safe));
  checks.forEach(({ label, value, tone }, i) =>
    slide(i + 1, () => {
      const y = FIRST + i * (H + 5);
      const since = t - SHOW.checks[i];
      // Over it goes: thin at the turn, and the answer on the other side.
      const turn = Math.cos(Math.PI * between(-0.13, 0.13, since));
      ctx.save();
      ctx.translate(0, y + H / 2);
      ctx.scale(1, Math.max(0.04, Math.abs(turn)));
      ctx.translate(0, -y - H / 2);
      if (since < 0) panel(y, label, "", TONE.wait, { waiting: 0.5 + 0.5 * Math.sin(t * 9 - i) });
      else panel(y, label, value, TONE[tone], { flash: 1 - clamp01((since - 0.1) / 0.35) });
      ctx.restore();
    }),
  );
}

/** What it is, in the corner, with the ball turning. */
export function drawTag(t) {
  const k = between(0, 0.4, t - SHOW.replay - 0.3);
  if (k <= 0) return;
  ctx.save();
  ctx.translate((1 - k) * 170, 0);
  glass(WIDTH - 158, 14, 146, 24, 6, 0);
  ctx.fillStyle = ORANGE;
  ctx.fillRect(WIDTH - 157, 38, 145, 1.6);
  drawText(t < SHOW.scan ? "REPLAY" : "BALL TRACKING", WIDTH - 40, 22, { align: "right", ...TEXT.highlight });
  ctx.translate(WIDTH - 25, 26);
  drawBall(ctx, 8, t * 5);
  ctx.restore();
}

/** The strip between the wickets, faint, lit from the far end as it comes. */
export function drawPitchStrip(camera, k) {
  if (k <= 0) return;
  const far = PITCH_LENGTH * k;
  const steps = 40;
  ctx.save();
  ctx.fillStyle = "rgba(70,110,255,0.3)";
  ctx.beginPath();
  for (let i = 0; i < steps; i++) {
    const z = [(far * i) / steps, (far * (i + 1)) / steps];
    const corner = (x, at) => pictured(camera, { x: x * STUMPS_HALF_WIDTH, y: 0.01, z: at });
    const four = [corner(-1, z[0]), corner(1, z[0]), corner(1, z[1]), corner(-1, z[1])];
    if (four.some((p) => !p)) continue;
    ctx.moveTo(four[0].x, four[0].y);
    for (const p of four.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

/** A ring going out from a point on the ground or in the air, `since` s ago. */
export function drawPing(camera, at, since, color) {
  const p = since >= 0 && since < 0.6 ? pictured(camera, at) : null;
  if (!p) return;
  const k = since / 0.6;
  ctx.save();
  ctx.globalAlpha = 1 - k;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4 * (1 - k) + 0.4;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 4 + 26 * Math.sqrt(k), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** The players scanned away: the picture before (`held`) still ahead of the bar of light, `k` of the way across. */
export function drawScan(held, k) {
  if (k >= 1 || !held) return;
  const lean = 70;
  const x = -bleed - lean + (span().w + lean * 2) * k;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + lean, 0);
  ctx.lineTo(WIDTH + bleed + lean, 0);
  ctx.lineTo(WIDTH + bleed + lean, HEIGHT);
  ctx.lineTo(x, HEIGHT);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(held, span().x, 0, span().w, HEIGHT);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const [wide, color] of [
    [46, "rgba(40,110,255,0.25)"],
    [16, "rgba(95,224,255,0.5)"],
    [3, "rgba(255,255,255,1)"],
  ]) {
    ctx.fillStyle = color;
    // It trails: the light's behind the bar, over what it's just uncovered.
    ctx.beginPath();
    ctx.moveTo(x + lean - wide, 0);
    ctx.lineTo(x + lean, 0);
    ctx.lineTo(x, HEIGHT);
    ctx.lineTo(x - wide, HEIGHT);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Everything but the pitch a shade darker, once the players have gone: `k` how much. */
export function drawStudio(k) {
  if (k <= 0) return;
  const dark = ctx.createRadialGradient(WIDTH / 2, 190, 90, WIDTH / 2, 190, 400);
  dark.addColorStop(0, "rgba(4,10,40,0)");
  dark.addColorStop(1, `rgba(4,10,40,${0.72 * k})`);
  ctx.fillStyle = dark;
  ctx.fillRect(span().x, 0, span().w, HEIGHT);
}

/** How it met the stumps, `since` s ago: a burst of light, a ring round the edge it clipped, or the gap it left. */
export function drawMeeting(camera, path, w, since) {
  if (since < 0) return;
  const { end, at, gap } = path;
  const spot = { x: at.x * w, y: at.y, z: 0.04 };
  const p = pictured(camera, spot);
  if (!p) return;
  if (end === "miss") return drawGap(camera, at, gap, w, since);
  const tone = end === "hit" ? TONE.out : TONE.call;
  const k = clamp01(since / 0.45);
  ctx.save();
  if (k < 1) {
    ctx.globalCompositeOperation = "lighter";
    const r = 30 + 150 * k;
    const burst = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    burst.addColorStop(0, `rgba(255,240,210,${0.95 * (1 - k)})`);
    burst.addColorStop(0.3, end === "hit" ? `rgba(255,70,30,${0.6 * (1 - k)})` : `rgba(255,170,40,${0.5 * (1 - k)})`);
    burst.addColorStop(1, "rgba(255,60,20,0)");
    ctx.fillStyle = burst;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  }
  ctx.restore();
  if (end !== "clip") return;
  const grown = spring(since - 0.2, 0.35);
  if (since < 0.2) return;
  const r = Math.max(9, (camera.f / p.depth) * 0.075) * grown;
  ctx.save();
  ctx.strokeStyle = tone;
  ctx.lineWidth = 2;
  ctx.setLineDash([r * 0.5, r * 0.285]);
  ctx.lineDashOffset = -since * 14;
  ctx.beginPath();
  ctx.arc(p.x, p.y, Math.max(1, r), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  label(p.x, p.y - r - 20, "CLIPPING", "center", since - 0.35, 13);
}

/** The gap between the ball and the nearest stump or the top of them, measured. */
function drawGap(camera, at, gap, w, since) {
  const k = between(0.25, 0.7, since);
  if (k <= 0) return;
  const over = gap.way === "over";
  const x = at.x * w;
  const side = gap.side * w;
  const from = over ? { x, y: STUMPS_HEIGHT, z: 0 } : { x: side * STUMPS_HALF_WIDTH, y: at.y, z: 0 };
  const to = over ? { x, y: at.y - BALL_RADIUS, z: 0 } : { x: x - side * BALL_RADIUS, y: at.y, z: 0 };
  const [a, far] = [pictured(camera, from), pictured(camera, to)];
  if (!a || !far) return;
  const b = { x: a.x + (far.x - a.x) * k, y: a.y + (far.y - a.y) * k };
  const long = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const [nx, ny] = [(-(b.y - a.y) / long) * 7, ((b.x - a.x) / long) * 7];
  const ball = pictured(camera, { x, y: at.y, z: 0 });
  ctx.save();
  ctx.strokeStyle = TONE.safe;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  for (const e of [a, b]) {
    ctx.moveTo(e.x - nx, e.y - ny);
    ctx.lineTo(e.x + nx, e.y + ny);
  }
  // Where the ball went by.
  ctx.moveTo(ball.x + (camera.f / ball.depth) * BALL_RADIUS, ball.y);
  ctx.arc(ball.x, ball.y, (camera.f / ball.depth) * BALL_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  const left = ball.x < WIDTH / 2;
  const cm = `${Math.max(1, Math.round(gap.metres * 100))} CM`;
  label(ball.x + (left ? -20 : 20), ball.y - 20, cm, left ? "right" : "left", since - 0.6, 18);
}

/** A word by the stumps, coming up out of nothing; set by its point as `align` says. */
function label(x, y, words, align, since, caps) {
  if (since <= 0) return;
  const grown = spring(since, 0.3);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(Math.max(0.05, grown), Math.max(0.05, grown));
  drawMetal(words, 0, 8, caps, { align });
  ctx.restore();
}

/** The reviews each side has left along the foot: `sides` [{ name, left, lost (one's just gone) }]. */
export function drawReviewsLeft(sides, asking, t, top) {
  const k = between(0, 0.35, t - 0.15);
  ctx.save();
  ctx.beginPath();
  ctx.rect(span().x, top, span().w, HEIGHT - top);
  ctx.clip();
  ctx.translate(0, (1 - k) * 40);
  glass(span().x - 10, top, span().w + 20, HEIGHT - top + 4, 0, 0);
  ctx.fillStyle = ORANGE;
  ctx.fillRect(span().x, top, span().w, 1.6);
  drawText(asking, 16, top + 9, { ...TEXT.highlight });
  let x = WIDTH - 16;
  for (const { name, left, lost } of [...sides].reverse()) {
    // A light for each review: one that's just been lost goes red, and out.
    const all = left + (lost ? 1 : 0);
    for (let i = all - 1; i >= 0; i--) {
      const going = lost && i === all - 1 ? between(SHOW.words, SHOW.words + 0.6, t) : 0;
      x -= 12;
      leaning(x, top + 9, 11, 8, 3, 3);
      ctx.fillStyle = going > 0 && going < 1 ? TONE.out : going >= 1 ? "rgba(2,6,24,0.7)" : ORANGE;
      ctx.fill();
    }
    x -= 7 + drawText(name, x - 7, top + 9, { align: "right", ...TEXT.value }) + 18;
  }
  drawText("REVIEWS LEFT", x, top + 9, { align: "right", ...TEXT.secondary });
  ctx.restore();
}

/** How to get on with it. */
export const drawSkip = () => drawText(skipHint(), WIDTH - 14, 312, { align: "right", ...TEXT.hint, ...TEXT.overPlay });
/** The colours of what's marked on the pitch. */
export const PINGS = { pitched: COLORS.white, struck: TONE.out };
