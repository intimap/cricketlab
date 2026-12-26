import { bleed, span } from "../../engine/bleed.js";
import { HEAVY, lineWidth, sizeForCaps } from "../../engine/lettering.js";
import { drawChrome } from "./chrome-text.js";

/**
 * The Y2K look's television graphics: leaning blades that sweep one picture off another, and the logo that spins up
 * before a replay. Drawn from a time only; when they play is scenes/y2k-cuts.js.
 */

const [W, H] = [640, 360];
/** The whole of the picture before, sides and all. */
const drawOld = (g, old) => g.drawImage(old, span().x, 0, span().w, H);
/** How far the blades lean across the height of the frame (px). */
const LEAN = 120;
/** The blades, leading one first: [width (px), top colour, foot colour]. */
const BLADES = [
  [10, "#ffffff", "#9fb4d8"],
  [26, "#ffb020", "#c04800"],
  [6, "#02040e", "#02040e"],
  [70, "#5a8cf0", "#0c1c50"],
  [6, "#e8f2ff", "#7c90b8"],
];
const THICK = BLADES.reduce((sum, [w]) => sum + w, 0);

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (k) => k * k * (3 - 2 * k);

/** The frame's part to the right of a leaning edge whose foot is at `x`, or to the left of it. */
function side(g, x, right) {
  const far = right ? W + bleed + LEAN + 10 : -bleed - LEAN - 10;
  g.beginPath();
  g.moveTo(x + LEAN, 0);
  g.lineTo(far, 0);
  g.lineTo(far, H);
  g.lineTo(x, H);
  g.closePath();
}

/** Where the blades' leading foot is, `k` (0..1) of the way across: off one side to off the other. */
const edgeAt = (k) => -bleed - LEAN + ease(clamp(k)) * (span().w + LEAN + THICK);

function drawBlades(g, k) {
  let x = edgeAt(k);
  for (const [w, top, foot] of BLADES) {
    x -= w;
    const paint = g.createLinearGradient(0, 0, 0, H);
    paint.addColorStop(0, top);
    paint.addColorStop(1, foot);
    g.fillStyle = paint;
    g.beginPath();
    g.moveTo(x + LEAN, 0);
    g.lineTo(x + w + LEAN + 0.5, 0);
    g.lineTo(x + w + 0.5, H);
    g.lineTo(x, H);
    g.closePath();
    g.fill();
  }
}

/** The picture before (`old`, any size) swept off by the blades, `k` of the way through. */
export function drawSweep(g, old, k) {
  g.save();
  side(g, edgeAt(k) - THICK / 2, true);
  g.clip();
  drawOld(g, old);
  g.restore();
  drawBlades(g, k);
}

/** The replay logo's times (s): the blades bring it on, it spins, they take it off. */
export const LOGO = { on: 0.32, off: 0.95, over: 1.27 };

/** The logo before a replay, `t` s in, over the picture before (`old`) and then the replay already under it. */
export function drawReplayLogo(g, old, t) {
  const coming = t < LOGO.off;
  const k = coming ? t / LOGO.on : (t - LOGO.off) / (LOGO.over - LOGO.off);
  if (t < LOGO.on) drawOld(g, old);
  g.save();
  side(g, edgeAt(k) - THICK / 2, !coming);
  g.clip();
  drawBackdrop(g, t);
  // It spins up fast and settles, then goes off bigger.
  const grown = 0.55 + 0.45 * ease(clamp(t / 0.5)) + 0.5 * clamp((t - LOGO.off) / 0.3) ** 2;
  g.translate(W / 2, 156);
  g.scale(grown, grown);
  drawRings(g, t);
  drawBall(g, 58, 9 * (1 - Math.exp(-t * 2.4)));
  g.restore();
  g.save();
  side(g, edgeAt(k) - THICK / 2, !coming);
  g.clip();
  drawWord(g, "REPLAY", 284 + 40 * (1 - ease(clamp((t - 0.15) / 0.3))), 34);
  g.restore();
  if (k < 1) drawBlades(g, k);
}

function drawWord(g, word, base, caps) {
  const wide = lineWidth(word, sizeForCaps(caps), HEAVY);
  drawChrome(g, word, W / 2 - wide / 2, base, caps, "silver");
}

/** Deep blue, lit from behind the ball, with fine lines running past. */
function drawBackdrop(g, t) {
  const glow = g.createRadialGradient(W / 2, 156, 20, W / 2, 156, 380);
  glow.addColorStop(0, "#3f7ce0");
  glow.addColorStop(0.35, "#12286a");
  glow.addColorStop(1, "#02040e");
  g.fillStyle = glow;
  g.fillRect(span().x, 0, span().w, H);
  for (let i = 0; i < 14; i++) {
    const y = 14 + i * 25.5;
    const long = 60 + ((i * 53) % 110);
    const x = ((i * 137 + t * (260 + ((i * 71) % 240))) % (span().w + 200)) - 180 - bleed;
    g.fillStyle = i % 4 === 1 ? "rgba(255,122,16,0.5)" : "rgba(160,200,255,0.22)";
    g.fillRect(x, y, long, 1.5);
  }
}

/** Two broken rings round the ball, turning against each other and tilted away. */
function drawRings(g, t) {
  g.lineCap = "butt";
  for (const [r, parts, speed, wide, color] of [
    [92, 3, 3.2, 5, "#dfeaff"],
    [106, 2, -2.3, 3, "#ff7a10"],
  ]) {
    g.strokeStyle = color;
    g.lineWidth = wide;
    for (let i = 0; i < parts; i++) {
      const a = t * speed + (i / parts) * Math.PI * 2;
      g.beginPath();
      g.ellipse(0, 0, r, r * 0.86, -0.25, a, a + (Math.PI * 1.35) / parts);
      g.stroke();
    }
  }
}

/** A cricket ball of radius r at the origin, its seam turned `spin` (rad) about a leaning axis. */
export function drawBall(g, r, spin) {
  const skin = g.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.05, 0, 0, r * 1.05);
  skin.addColorStop(0, "#ff9a88");
  skin.addColorStop(0.25, "#d8283a");
  skin.addColorStop(0.75, "#7c0c1c");
  skin.addColorStop(1, "#2a0208");
  g.fillStyle = skin;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.lineCap = "round";
  // The seam: three rings of stitches, each shown where it's on the near side.
  for (const across of [-0.1, 0, 0.1]) {
    for (let i = 0; i < 72; i++) {
      const [p, q] = [i / 72, (i + (across ? 0.45 : 1)) / 72].map((k) => seamAt(k * Math.PI * 2, across, spin));
      if (p.z < 0.02 || q.z < 0.02) continue;
      g.strokeStyle = `rgba(255,240,214,${0.35 + 0.65 * p.z})`;
      g.lineWidth = across ? 2.2 : 1.4;
      g.beginPath();
      g.moveTo(p.x * r, p.y * r);
      g.lineTo(q.x * r, q.y * r);
      g.stroke();
    }
  }
}

/** A point on the unit ball: `a` round the seam, `across` it, the ball turned by `spin` and leaning. */
function seamAt(a, across, spin) {
  const flat = Math.sqrt(1 - across * across);
  const [x, y, z] = [across, Math.sin(a) * flat, Math.cos(a) * flat];
  const [tx, tz] = [x * Math.cos(spin) + z * Math.sin(spin), z * Math.cos(spin) - x * Math.sin(spin)];
  return { x: tx * 0.94 - y * 0.34, y: tx * 0.34 + y * 0.94, z: tz };
}
