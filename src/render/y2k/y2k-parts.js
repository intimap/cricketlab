import { WIDTH, HEIGHT, COLORS, ctx, drawPanel } from "../../engine/screen.js";
import { drawText } from "../../engine/text.js";
import { HEAVY, lineWidth, sizeForCaps } from "../../engine/lettering.js";
import { TEXT } from "../text-styles.js";
import { drawFootKeys } from "../foot-keys.js";
import { drawChrome } from "./chrome-text.js";
import { opened, settle } from "./y2k-motion.js";

/**
 * What the Y2K look's pages are built from (y2k-menu.js, y2k-teams.js, y2k-season.js, y2k-scores.js): the metal
 * heading, leaning buttons, meters in cells, and a table's stripes. Drawn from the numbers they're given.
 */

/** How far things lean, as a share of their height. */
const SLANT = 0.35;

/** A leaning plate's outline on the frame. */
function plate(x, y, w, h, slant = SLANT) {
  const d = h * slant;
  ctx.beginPath();
  ctx.moveTo(x + d, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - d, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

const upright = (y, h, stops) => {
  const paint = ctx.createLinearGradient(0, y, 0, y + h);
  for (const [at, color] of stops) paint.addColorStop(at, color);
  return paint;
};

const OFF = [
  [0, "rgba(70,108,200,0.85)"],
  [0.48, "rgba(24,46,116,0.85)"],
  [0.5, "rgba(10,22,70,0.88)"],
  [1, "rgba(20,40,106,0.88)"],
];
const ON = [
  [0, "#ff9a30"],
  [0.48, "#e85a00"],
  [0.5, "#c04000"],
  [1, "#e06a10"],
];

/** How often (s) a light runs across the button that's picked, and how long it takes. */
const GLINT = { every: 2.4, time: 0.5 };

/** A button: a leaning plate, lit orange when it's the one picked; `slant` leans it more or less than usual. */
export function drawSlab(x, y, w, h, on, slant) {
  ctx.save();
  if (on) {
    ctx.shadowColor = "#ff7a10";
    ctx.shadowBlur = 8;
  }
  plate(x, y, w, h, slant);
  ctx.fillStyle = upright(y, h, on ? ON : OFF);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = on ? "#ffe2b0" : "rgba(170,196,240,0.6)";
  ctx.lineWidth = on ? 1 : 0.6;
  ctx.stroke();
  const k = on ? ((performance.now() / 1000) % GLINT.every) / GLINT.time : 1;
  if (k < 1) {
    ctx.clip();
    plate(x - 40 + (w + 40) * k, y, 34, h, 0.7);
    ctx.fillStyle = "rgba(255,255,255,0.38)";
    ctx.fill();
  }
  ctx.restore();
}

/** Metal words with their middle, left or right end at x and their feet at `base`; returns how wide they are. */
export function drawMetal(words, x, base, caps, { palette = "silver", align = "left" } = {}) {
  const wide = lineWidth(words, sizeForCaps(caps), HEAVY);
  drawChrome(ctx, words, align === "center" ? x - wide / 2 : align === "right" ? x - wide : x, base, caps, palette);
  return wide;
}

/** A page's heading along the top: its name in metal, what it's about on the right, and a rule under both. */
export function drawHeading(title, about = "") {
  // The name comes in from the side as the rule under it runs out across the page.
  const k = settle(opened(`heading ${title}`), 0.35);
  drawMetal(title, 18 - 90 * (1 - k), 37, 20, { palette: "title" });
  if (about) drawText(about, WIDTH - 18, 30, { align: "right", ...TEXT.body });
  ctx.save();
  plate(12, 44, 64, 4);
  ctx.fillStyle = "#ff7a10";
  ctx.fill();
  plate(78, 44, Math.max(4, (WIDTH - 90) * k), 4);
  const fade = ctx.createLinearGradient(78, 0, WIDTH, 0);
  fade.addColorStop(0, "#dfeaff");
  fade.addColorStop(1, "rgba(63,124,224,0.35)");
  ctx.fillStyle = fade;
  ctx.fill();
  ctx.restore();
}

/** The keys (render/foot-keys.js), along the strip at the foot of the page. */
export const drawKeys = (pairs) => drawFootKeys(pairs, WIDTH / 2, HEIGHT - 14, TEXT.body);

/** A meter in leaning cells, `value` (0..1) of them lit. */
export function drawCells(x, y, w, h, value, { cells = 12, color = "#5fe0ff" } = {}) {
  const pitch = w / cells;
  const lit = Math.max(0, Math.min(1, value)) * cells;
  for (let i = 0; i < cells; i++) {
    plate(x + i * pitch, y, pitch - 0.8, h);
    ctx.fillStyle = "rgba(2,6,24,0.7)";
    ctx.fill();
    if (i >= lit) continue;
    ctx.globalAlpha = Math.min(1, lit - i) * (0.55 + (0.45 * i) / cells);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/** A table's row: every other one a shade lighter, and one's own lit. */
export function drawStripe(x, y, w, h, i, mine = false) {
  if (!mine && i % 2) return;
  const paint = ctx.createLinearGradient(x, 0, x + w, 0);
  paint.addColorStop(0, mine ? "rgba(232,90,0,0.95)" : "rgba(110,150,240,0.2)");
  paint.addColorStop(1, mine ? "rgba(160,50,0,0.25)" : "rgba(110,150,240,0.03)");
  ctx.fillStyle = paint;
  ctx.fillRect(x, y, w, h);
}

/** A glass box with its name on a tab along the top. */
export function drawBox(x, y, w, h, name = "") {
  drawPanel(x, y, w, h, "#0d2318");
  if (!name) return;
  ctx.fillStyle = upright(y, 15, OFF);
  ctx.fillRect(x + 1, y + 1, w - 2, 14);
  ctx.fillStyle = "#ff7a10";
  ctx.fillRect(x + 1, y + 1, 4, 14);
  drawText(name, x + 12, y + 4, { ...TEXT.value });
}

/** Little marks at a picture's corners, as a viewfinder has. */
export function drawCorners(x, y, w, h) {
  ctx.fillStyle = COLORS.white;
  for (const [cx, dx] of [
    [x, 1],
    [x + w, -1],
  ])
    for (const [cy, dy] of [
      [y, 1],
      [y + h, -1],
    ]) {
      ctx.fillRect(Math.min(cx, cx + dx * 10), Math.min(cy, cy + dy * 1.5), 10, 1.5);
      ctx.fillRect(Math.min(cx, cx + dx * 1.5), Math.min(cy, cy + dy * 10), 1.5, 10);
    }
}
