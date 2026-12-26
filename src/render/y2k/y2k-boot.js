import { bleed, span } from "../../engine/bleed.js";
import { HEAVY, lineWidth, sizeForCaps } from "../../engine/lettering.js";
import { drawChrome } from "./chrome-text.js";
import { drawBall } from "./wipes.js";

/**
 * The Y2K look's start-up picture: a ball comes out of the dark on a tail of light, shatters three stumps of glass
 * standing in the mist, and the game's name is left in their place. Drawn from a time only (scenes/y2k-boot.js).
 */

const [W, H] = [640, 360];
/** When (s) the ball's let go, when it hits, when the letters start to land, how far apart, and when all's still. */
export const BOOT = { bowled: 1.35, hit: 2.05, name: 2.3, each: 0.075, still: 3.5 };
/** The eye: how high it is (m), where the horizon is on screen (px) and how strong its lens. */
const EYE = { y: 1.1, horizon: 172, f: 420 };
const STUMPS = { z: 5.8, apart: 0.42, high: 2.1, thick: 0.11 };
const NAME = "BITWICKET";

const clamp = (v) => Math.min(1, Math.max(0, v));
const out = (k) => 1 - (1 - clamp(k)) ** 3;
const at = (x, y, z) => ({ x: W / 2 + (x * EYE.f) / z, y: EYE.horizon + ((EYE.y - y) * EYE.f) / z, s: EYE.f / z });
/** A steady scatter: the `n`th number (0..1) of a set. */
const scatter = (n, set) => {
  const v = Math.sin(n * 127.1 + set * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export function drawBoot(g, t) {
  const lit = clamp((t - BOOT.hit) / 0.5);
  drawVoid(g, t, lit);
  drawFloor(g, t, lit);
  drawMotes(g, t);
  if (t < BOOT.hit) drawStumps(g, t);
  else drawShards(g, t - BOOT.hit);
  drawDelivery(g, t);
  drawHit(g, t - BOOT.hit);
  drawName(g, t);
}

function drawVoid(g, t, lit) {
  g.fillStyle = "#01030c";
  g.fillRect(span().x, 0, span().w, H);
  const glow = g.createRadialGradient(W / 2, EYE.horizon, 5, W / 2, EYE.horizon, 330);
  const breath = 0.5 + 0.08 * Math.sin(t * 1.4);
  glow.addColorStop(0, `rgba(48,110,255,${breath * clamp(t / 0.8) + 0.3 * lit})`);
  glow.addColorStop(0.35, `rgba(20,44,150,${0.35 * clamp(t / 0.8) + 0.2 * lit})`);
  glow.addColorStop(1, "rgba(1,3,12,0)");
  g.fillStyle = glow;
  g.fillRect(span().x, 0, span().w, H);
}

/** The ground: lines of light running away, coming slowly nearer. */
function drawFloor(g, t, lit) {
  g.save();
  g.lineWidth = 0.8;
  const seen = clamp((t - 0.2) / 0.8);
  for (let i = 0; i < 16; i++) {
    const z = 1.4 + (i - ((t * 1.1) % 1) + 1) * 1.0;
    if (z < 1.3) continue;
    const p = at(0, 0, z);
    g.strokeStyle = `rgba(95,170,255,${(0.42 + 0.3 * lit) * seen * clamp(1.15 - z / 16)})`;
    g.beginPath();
    g.moveTo(-bleed, p.y);
    g.lineTo(W + bleed, p.y);
    g.stroke();
  }
  for (let i = -14; i <= 14; i++) {
    const [near, far] = [at(i * 0.8, 0, 1.3), at(i * 0.8, 0, 17)];
    const line = g.createLinearGradient(0, near.y, 0, far.y);
    line.addColorStop(0, `rgba(95,170,255,${0.4 * seen})`);
    line.addColorStop(1, "rgba(95,170,255,0)");
    g.strokeStyle = line;
    g.beginPath();
    g.moveTo(near.x, near.y);
    g.lineTo(far.x, far.y);
    g.stroke();
  }
  g.restore();
}

/** Dust in the light, drifting up. */
function drawMotes(g, t) {
  g.save();
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 60; i++) {
    const z = 2 + scatter(i, 1) * 9;
    const y = (scatter(i, 2) * 4 + t * (0.08 + 0.16 * scatter(i, 3))) % 4;
    const p = at((scatter(i, 4) - 0.5) * 9 + Math.sin(t * 0.6 + i) * 0.1, y, z);
    const twinkle = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 2.4);
    g.fillStyle = i % 5 ? `rgba(130,190,255,${0.6 * twinkle * clamp(t)})` : `rgba(255,150,60,${0.7 * twinkle * clamp(t)})`;
    const r = Math.max(0.6, p.s * 0.009);
    g.beginPath();
    g.arc(p.x, p.y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** A bar of glass between two points on screen, `w` px thick. */
function glassBar(g, x0, y0, x1, y1, w, alpha) {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const long = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [(-dy / long) * (w / 2), (dx / long) * (w / 2)];
  const paint = g.createLinearGradient(x0 - nx, y0 - ny, x0 + nx, y0 + ny);
  for (const [k, c] of [
    [0, `rgba(230,244,255,${0.95 * alpha})`],
    [0.14, `rgba(90,160,255,${0.5 * alpha})`],
    [0.5, `rgba(30,70,200,${0.35 * alpha})`],
    [0.8, `rgba(120,200,255,${0.65 * alpha})`],
    [1, `rgba(240,250,255,${0.9 * alpha})`],
  ])
    paint.addColorStop(k, c);
  g.fillStyle = paint;
  g.beginPath();
  g.moveTo(x0 - nx, y0 - ny);
  g.lineTo(x1 - nx, y1 - ny);
  g.lineTo(x1 + nx, y1 + ny);
  g.lineTo(x0 + nx, y0 + ny);
  g.fill();
}

function drawStumps(g, t) {
  // They come up out of the floor, one after another, with their reflections under them.
  g.save();
  g.shadowColor = "#4a90ff";
  g.shadowBlur = 14;
  for (const i of [-1, 0, 1]) {
    const up = out((t - 0.35 - (i + 1) * 0.14) / 0.6);
    if (up <= 0) continue;
    const [foot, head] = [at(i * STUMPS.apart, 0, STUMPS.z), at(i * STUMPS.apart, STUMPS.high * up, STUMPS.z)];
    const w = STUMPS.thick * foot.s * 1.5;
    glassBar(g, foot.x, foot.y, head.x, head.y, w, 0.95);
    glassBar(g, foot.x, foot.y, foot.x, foot.y + (foot.y - head.y) * 0.45, w, 0.16);
  }
  const bails = clamp((t - 1.05) / 0.2);
  if (bails)
    for (const i of [-0.5, 0.5]) {
      const drop = STUMPS.high + 0.06 + 0.5 * (1 - out(bails));
      const [a, b] = [-0.2, 0.2].map((dx) => at(i * STUMPS.apart + dx, drop, STUMPS.z));
      glassBar(g, a.x, a.y, b.x, b.y, 5, bails);
    }
  g.restore();
}

/** The glass flying apart: splinters thrown at the eye, turning and falling. */
function drawShards(g, t) {
  if (t > 1.7) return;
  g.save();
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 84; i++) {
    const [side, high] = [((i % 3) - 1) * STUMPS.apart, scatter(i, 5) * STUMPS.high];
    const [vx, vy, vz] = [(scatter(i, 6) - 0.5) * 6, 0.6 + scatter(i, 7) * 3.4, -1.5 - scatter(i, 8) * 7];
    const z = STUMPS.z + vz * t;
    if (z < 0.7) continue;
    const y = high + vy * t - 3.2 * t * t;
    if (y < 0) continue;
    const p = at(side + vx * t, y, z);
    const a = scatter(i, 9) * 6 + t * (6 + scatter(i, 10) * 12);
    const long = (0.04 + 0.12 * scatter(i, 11)) * p.s;
    const w = Math.max(1, 0.035 * p.s * Math.abs(Math.cos(a * 1.3)));
    const [dx, dy] = [(Math.cos(a) * long) / 2, (Math.sin(a) * long) / 2];
    glassBar(g, p.x - dx, p.y - dy, p.x + dx, p.y + dy, w, clamp((1.7 - t) / 0.8) * 0.9);
  }
  g.restore();
}

/** The ball, from over the eye's shoulder down the pitch to the middle stump, its tail behind it. */
function drawDelivery(g, t) {
  const k = (t - BOOT.bowled) / (BOOT.hit - BOOT.bowled);
  if (k < 0 || k >= 1) return;
  const spot = (u) => {
    const v = Math.max(0, u);
    // It pitches two thirds of the way there.
    const bounce = v < 0.66 ? 1.7 - 1.62 * (v / 0.66) ** 1.7 : 0.08 + 1.3 * Math.sin(((v - 0.66) / 0.34) * 1.25);
    return at(0.9 * (1 - v) ** 1.3, bounce, 0.9 + (STUMPS.z - 0.9) * v);
  };
  g.save();
  g.globalCompositeOperation = "lighter";
  g.lineCap = "butt";
  for (let i = 0; i < 26; i++) {
    const [a, b] = [spot(k - i * 0.014), spot(k - (i + 1) * 0.014)];
    if (k - i * 0.014 < 0) break;
    const fade = 1 - i / 26;
    g.strokeStyle = i % 2 ? `rgba(255,150,50,${0.4 * fade})` : `rgba(120,180,255,${0.4 * fade})`;
    g.lineWidth = Math.max(1, 0.2 * a.s * fade);
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.stroke();
  }
  g.restore();
  const p = spot(k);
  g.save();
  g.translate(p.x, p.y);
  drawBall(g, Math.max(4, 0.13 * p.s), t * 26);
  g.restore();
}

/** The hit: white, a star across the whole picture and two rings going out along the ground. */
function drawHit(g, t) {
  if (t < 0 || t > 1.1) return;
  const p = at(0, 1.2, STUMPS.z);
  g.save();
  g.globalCompositeOperation = "lighter";
  const fade = (1 - t / 1.1) ** 2;
  const burst = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 420);
  burst.addColorStop(0, `rgba(255,255,255,${fade})`);
  burst.addColorStop(0.2, `rgba(150,200,255,${0.75 * fade})`);
  burst.addColorStop(1, "rgba(40,90,255,0)");
  g.fillStyle = burst;
  g.fillRect(span().x, 0, span().w, H);
  g.fillStyle = `rgba(255,255,255,${0.9 * fade})`;
  g.fillRect(-bleed, p.y - 2 * fade, span().w, 4 * fade);
  const floor = at(0, 0, STUMPS.z);
  for (const [late, color] of [
    [0, "255,150,50"],
    [0.12, "120,190,255"],
  ]) {
    const r = Math.max(0, t - late) * 620;
    g.strokeStyle = `rgba(${color},${0.8 * fade})`;
    g.lineWidth = 5 * fade;
    g.beginPath();
    g.ellipse(floor.x, floor.y, r, r * 0.17, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}

/** The name, a letter at a time, each flying back from the eye into its place; then a gleam now and then. */
function drawName(g, t) {
  if (t < BOOT.name) return;
  const caps = 58;
  const size = sizeForCaps(caps);
  const wide = lineWidth(NAME, size, HEAVY);
  const [left, base] = [W / 2 - wide / 2, 200];
  // Under it, its reflection in the floor.
  const settled = clamp((t - BOOT.still) / 0.5);
  if (settled > 0) {
    g.save();
    g.globalAlpha = 0.16 * settled;
    g.translate(0, base * 2 + 8);
    g.scale(1, -1);
    drawChrome(g, NAME, left, base, caps, "title");
    g.restore();
  }
  if (t >= BOOT.still) {
    drawChrome(g, NAME, left, base, caps, "title");
    drawGleam(g, left, wide, base - caps * 0.94, (t - BOOT.still) % 3.4);
    return;
  }
  [...NAME].forEach((letter, i) => {
    const k = (t - BOOT.name - i * BOOT.each) / 0.28;
    if (k <= 0) return;
    const x = left + lineWidth(NAME.slice(0, i), size, HEAVY);
    const own = lineWidth(letter, size, HEAVY);
    const grown = 1 + 4 * (1 - out(k));
    g.save();
    g.globalAlpha = clamp(k * 1.6);
    g.translate(x + own / 2 + (x + own / 2 - W / 2) * (grown - 1) * 0.5, base - caps / 2);
    g.scale(grown, grown);
    drawChrome(g, letter, -own / 2, caps / 2, caps, "title");
    g.restore();
  });
}

function drawGleam(g, left, wide, y, t) {
  const k = t / 1.1;
  if (k >= 1) return;
  const x = left + wide * k;
  const shine = Math.sin(k * Math.PI);
  g.save();
  g.globalCompositeOperation = "lighter";
  const star = g.createRadialGradient(x, y, 0, x, y, 40);
  star.addColorStop(0, `rgba(255,255,255,${shine})`);
  star.addColorStop(0.25, `rgba(130,180,255,${0.5 * shine})`);
  star.addColorStop(1, "rgba(60,110,255,0)");
  g.fillStyle = star;
  g.fillRect(x - 40, y - 40, 80, 80);
  g.fillStyle = `rgba(255,255,255,${0.85 * shine})`;
  g.fillRect(x - 90, y - 0.6, 180, 1.2);
  g.fillRect(x - 0.6, y - 34, 1.2, 68);
  g.restore();
}
