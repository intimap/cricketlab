import { span } from "../../engine/bleed.js";
import { WIDTH, ctx } from "../../engine/screen.js";
import { drawText, textWidth } from "../../engine/text.js";
import { HEAVY, lineWidth, sizeForCaps } from "../../engine/lettering.js";
import { TEXT, skipHint } from "../text-styles.js";
import { drawChrome } from "./chrome-text.js";
import { drawBust } from "./y2k-busts.js";
import { across, leaning } from "./y2k-hud.js";

/**
 * The Y2K look's announcements (FOUR!, OUT, a walk-out's name): a blade of light cuts across, the word slams in from
 * the front and a gleam runs over it, with whoever it's about beside it. Drawn from a time only.
 */

/** Each palette's own light. */
const LIGHTS = {
  four: [0, 150, 255],
  six: [214, 60, 255],
  out: [255, 34, 60],
  lbw: [255, 34, 60],
  notOut: [120, 220, 30],
  gold: [255, 140, 20],
};
const PLAIN = [60, 120, 255];

const clamp = (v) => Math.min(1, Math.max(0, v));
const out = (k) => 1 - (1 - clamp(k)) ** 3;
const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${a})`;

/** The band behind: y to y + h, opening from the left as `k` goes 0..1, with streaks racing along it. */
function drawBand(y, h, k, light, t) {
  const wide = (span().w + 80) * k;
  ctx.save();
  leaning(span().x - 40, y, wide, h, 26);
  ctx.fillStyle = across(span().x, span().w, [
    [0, "rgba(3,8,30,0.25)"],
    [0.25, "rgba(3,8,30,0.86)"],
    [0.75, "rgba(3,8,30,0.86)"],
    [1, "rgba(3,8,30,0.25)"],
  ]);
  ctx.fill();
  ctx.clip();
  const glow = ctx.createRadialGradient(WIDTH / 2, y + h / 2, 5, WIDTH / 2, y + h / 2, 260);
  glow.addColorStop(0, rgba(light, 0.55));
  glow.addColorStop(1, rgba(light, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(span().x, y, span().w, h);
  for (let i = 0; i < 12; i++) {
    const long = 50 + ((i * 61) % 130);
    const x = ((i * 173 + t * (420 + ((i * 97) % 520))) % (span().w + 260)) - 200 + span().x;
    ctx.fillStyle = across(x, long, [
      [0, rgba(light, 0)],
      [1, i % 3 ? rgba(light, 0.75) : "rgba(255,255,255,0.6)"],
    ]);
    ctx.fillRect(x, y + 3 + ((i * 29) % (h - 6)), long, i % 3 ? 1 : 1.6);
  }
  ctx.restore();
  for (const [at, from] of [
    [y - 1.4, 1],
    [y + h, -1],
  ]) {
    const long = span().w * k;
    const x = from > 0 ? span().x : span().x + span().w - long;
    ctx.fillStyle = across(x, long, [
      [0, rgba(light, 0)],
      [0.5, "#ffffff"],
      [1, rgba(light, 0)],
    ]);
    ctx.fillRect(x, at, long, 1.6);
  }
}

/** The word, from big and faint to its own size, with a ghost flying off it; then the gleam. */
function drawWord(words, x, base, caps, palette, t) {
  const wide = lineWidth(words, sizeForCaps(caps), HEAVY);
  const k = out(t / 0.16);
  const middle = base - caps / 2;
  const at = (grown, alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, middle);
    ctx.scale(grown, grown);
    drawChrome(ctx, words, -wide / 2, caps / 2, caps, palette);
    ctx.restore();
  };
  at(1 + 1.5 * (1 - k), k);
  const ghost = clamp((t - 0.14) / 0.35);
  if (ghost > 0 && ghost < 1) at(1 + ghost * 0.7, 0.4 * (1 - ghost));
  // The gleam: a flare crossing along the top edge of the letters, again every few seconds.
  const gleam = ((t - 0.35) % 2.6) / 0.7;
  if (gleam <= 0 || gleam >= 1) return wide;
  const [gx, gy] = [x - wide / 2 + wide * gleam, base - caps * 0.92];
  const shine = Math.sin(gleam * Math.PI);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const star = ctx.createRadialGradient(gx, gy, 0, gx, gy, 14);
  star.addColorStop(0, `rgba(255,255,255,${0.95 * shine})`);
  star.addColorStop(1, "rgba(120,170,255,0)");
  ctx.fillStyle = star;
  ctx.fillRect(gx - 14, gy - 14, 28, 28);
  ctx.fillStyle = `rgba(255,255,255,${0.8 * shine})`;
  for (const [w, h] of [
    [44, 0.9],
    [0.9, 26],
  ])
    ctx.fillRect(gx - w / 2, gy - h / 2, w, h);
  ctx.restore();
  return wide;
}

/** An announcement `t` s in: its words, a line under them, and a `bust` (y2k-busts.js) of whoever it's about. */
export function drawY2kMoment(title, palette, sub, { t = 9, bust = null, skippable = false } = {}) {
  // (Leaning metal makes an I of an exclamation mark.)
  const words = title.toUpperCase().replace(/!$/, "");
  const light = LIGHTS[palette] ?? PLAIN;
  const [top, h] = [48, 62];
  ctx.save();
  drawBand(top, h, out(t / 0.22), light, t);
  const room = bust ? 380 : 540;
  const caps = Math.min(31, (31 * room) / lineWidth(words, sizeForCaps(31), HEAVY));
  const x = WIDTH / 2 + (bust ? 34 : 0);
  const wide = drawWord(words, x, top + 21.5 + caps / 2, caps, palette, t);
  ctx.restore();
  if (t < 0.12) return;
  if (sub) drawText(sub, x, top + 45, { align: "center", ...TEXT.value, ...TEXT.overPlay });
  if (bust) {
    const left = x - Math.max(wide, textWidth(sub ?? "")) / 2 - 78;
    drawBust(bust, left - 60 * (1 - out((t - 0.1) / 0.2)), top - 4, 68);
  }
  if (skippable) drawText(skipHint(), x, top + h + 5, { align: "center", ...TEXT.hint, ...TEXT.overPlay });
}

/** A walk-out's caption: who's coming, a line about them, their portrait, and a word on a plate under it (`tag`). */
export function drawY2kArrival(name, stat, t, { bust = null, tag = null }) {
  if (t <= 0) return;
  ctx.save();
  const [top, h] = [48, 44];
  drawBand(top, h, out(t / 0.3), bust ? LIGHTS.gold : PLAIN, t);
  const words = name.toUpperCase();
  const caps = Math.min(17, (17 * 380) / lineWidth(words, sizeForCaps(17), HEAVY));
  const x = WIDTH / 2 + (bust ? 30 : 0);
  const wide = drawWord(words, x, top + 22, caps, "silver", t);
  ctx.restore();
  drawText(stat, x, top + 30, { align: "center", ...TEXT.value, ...TEXT.overPlay });
  const left = x - Math.max(wide, textWidth(stat)) / 2 - 74;
  if (bust) drawBust(bust, left - 60 * (1 - out(t / 0.25)), top - 6, 62);
  if (!tag) return;
  const w = textWidth(tag) + 20;
  ctx.save();
  leaning(x - w / 2, top + h + 3, w, 13, 5);
  ctx.fillStyle = "#ff7a10";
  ctx.fill();
  ctx.restore();
  drawText(tag, x, top + h + 6, { align: "center", ...TEXT.value });
}
