// The game draws into an offscreen canvas, 640x360 and whatever a wide screen shows either side (engine/bleed.js),
// which is scaled up onto the visible canvas once per frame.
import { inkFor, printBar, printPanel, smoothEllipse, smoothLine, smoothPolygon, smoothRing } from "./print.js";

import { WIDTH, HEIGHT } from "./frame-size.js";
import { bleed, span, bleedFor, setBleed } from "./bleed.js";
export { WIDTH, HEIGHT };

export const COLORS = {
  green: "#0f2a1c",
  cream: "#f4ecd0",
  gold: "#e8b931",
  gold2: "#b8862a",
  red: "#c8302e",
  white: "#ffffff",
  black: "#0a0a0a",
  // Unavailable or disabled: darker than dim, so it never reads as plain secondary text.
  grey: "#6a7068",
  dim: "#9fb39b",
  // Reads and advice, and the cool side of a meter.
  blue: "#9fd0ff",
  // A decision or a mark that goes the batter's (or the player's) way.
  mint: "#66d890",
  // PERFECT timing and the brightest highlights.
  yellow: "#ffe066",
  // The outline under small words over the play (banners use plain black).
  shade: "rgba(0,0,0,0.8)",
  // Ink on paper: the fielders' speech bubbles.
  ink: "#151515",
};

/** 2D context of the offscreen frame buffer. Every draw call goes here. */
export let ctx;
let buffer;
let bufferCtx;
/** Buffer pixels to each of the frame's (setFineness). */
let fine = 2;
let screen;
let screenCtx;
/** The element shown, with the canvas in it. */
let frame;

export function initScreen(container) {
  buffer = document.createElement("canvas");
  ctx = bufferCtx = buffer.getContext("2d");
  sizeBuffer();

  frame = document.createElement("div");
  frame.id = "screen";
  container.appendChild(frame);
  screen = document.createElement("canvas");
  frame.appendChild(screen);
  screenCtx = screen.getContext("2d");

  const resize = () => {
    const dpr = window.devicePixelRatio || 1;
    const availW = container.clientWidth || window.innerWidth;
    const availH = container.clientHeight || window.innerHeight;
    const more = bleedFor(availW, availH);
    if (more !== bleed) {
      setBleed(more);
      sizeBuffer();
    }
    const wide = span().w;
    const scale = Math.min(availW / wide, availH / HEIGHT);
    const cssW = Math.round(wide * scale);
    const cssH = Math.round(HEIGHT * scale);
    frame.style.width = cssW + "px";
    frame.style.height = cssH + "px";
    screen.width = Math.round(cssW * dpr);
    screen.height = Math.round(cssH * dpr);
  };
  window.addEventListener("resize", resize);
  resize();
  return frame;
}

function sizeBuffer() {
  buffer.width = span().w * fine;
  buffer.height = HEIGHT * fine;
  bufferCtx.setTransform(fine, 0, 0, fine, bleed * fine, 0);
  bufferCtx.imageSmoothingEnabled = false;
}

/** How fine the frame's sheet is, from the next thing drawn: as fine as the window shows, between twice and `most` times. */
export function setFineness(most = 3) {
  const wanted = Math.min(most, Math.max(2, Math.ceil(screen.width / span().w - 0.05)));
  if (wanted === fine) return;
  fine = wanted;
  sizeBuffer();
}
/** How many of the window's own pixels the 640-wide frame is across. */
export const shownWidth = () => (screen ? (screen.width * WIDTH) / span().w : WIDTH);

/**
 * Run `draw` with every drawing call going to `target` (a 2D context) instead of the frame buffer (the tests
 * and tools/sheets/ do). Nested calls restore the outer target.
 */
export function drawInto(target, draw) {
  const previous = ctx;
  ctx = target;
  try {
    draw();
  } finally {
    ctx = previous;
  }
}

/** A picture of any size to show behind this frame (the 3D scene), and how the frame was shaken when it was laid. */
let under = null;
/** Both together, for screenshots. */
let joined = null;

/**
 * Show `canvas` (the frame's shape, any resolution) behind this frame, which is wiped clear for what's drawn
 * next to sit on top. It moves with the shake or zoom in force now. Lasts until the frame is presented.
 */
export function layUnder(canvas) {
  const { a, d, e, f } = ctx.getTransform();
  // (Its own left edge, once shaken or zoomed.)
  under = { canvas, a: a / fine, d: d / fine, e: e / fine - (bleed * a) / fine, f: f / fine };
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, buffer.width, buffer.height);
  ctx.restore();
}

/**
 * `draw` onto the empty frame, moved down `dy` but not shaken, and hand the frame over: for a picture that wants
 * those marks under what stands in it. Laying that picture (layUnder) wipes the frame clear again.
 */
export function drawUnderfoot(dy, draw) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, buffer.width, buffer.height);
  ctx.setTransform(fine, 0, 0, fine, bleed * fine, dy * fine);
  draw();
  ctx.restore();
  return buffer;
}

/** Draw the picture behind, if there is one, then the frame, on `g`'s w x h canvas. */
function lay(g, w, h) {
  if (under) {
    const { canvas, a, d, e, f } = under;
    g.imageSmoothingEnabled = true;
    // Shaken or zoomed, it's drawn still first, so no edge of it shows a gap.
    if (a !== 1 || e || f) g.drawImage(canvas, 0, 0, w, h);
    g.drawImage(canvas, (e * w) / span().w, (f * h) / HEIGHT, w * a, h * d);
  }
  g.imageSmoothingEnabled = true;
  g.drawImage(buffer, 0, 0, w, h);
}

/** The whole frame as one canvas: what's drawn, over the picture behind. */
export function framePicture() {
  if (!joined) joined = Object.assign(document.createElement("canvas"), {});
  const wide = span().w * 2;
  if (joined.width !== wide) Object.assign(joined, { width: wide, height: HEIGHT * 2 });
  lay(joined.getContext("2d"), joined.width, joined.height);
  return joined;
}

/** The last frame shown, until the next is presented. */
export const lastPicture = () => screen;

function fillAll(g, w, h) {
  g.fillStyle = "#01030c";
  g.fillRect(0, 0, w, h);
}

/** Copy the frame buffer to the visible canvas. */
export function present() {
  // (Where there's no picture, the sides are dark.)
  if (bleed) fillAll(screenCtx, screen.width, screen.height);
  lay(screenCtx, screen.width, screen.height);
  under = null;
  // What only covers the frame leaves nothing of the last one at its sides.
  if (bleed) for (const x of [-bleed, WIDTH]) bufferCtx.clearRect(x, 0, bleed, HEIGHT);
}

/** Convert a mouse event to frame-buffer coordinates. */
export function toGameCoords(event) {
  const rect = frame.getBoundingClientRect();
  const u = (event.clientX - rect.left) / rect.width;
  const v = (event.clientY - rect.top) / rect.height;
  return { x: u * span().w - bleed, y: v * HEIGHT };
}

/** (As wide as the frame means as wide as the picture.) */
export function fillRect(x, y, w, h, color) {
  if (x <= 0 && x + w >= WIDTH) [x, w] = [Math.min(x, -bleed), Math.max(w, span().w)];
  ctx.fillStyle = inkFor(color);
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Pixel line drawn as a run of size x size squares. */
export function drawLine(x0, y0, x1, y1, size, color) {
  return smoothLine(ctx, x0, y0, x1, y1, size, inkFor(color));
}

export function fillCircle(cx, cy, radius, color) {
  return smoothEllipse(ctx, cx, cy, radius, radius, inkFor(color));
}

/** Scanline fill of a polygon given as [{x, y}], snapped to the pixel grid. */
export function fillPolygon(points, color) {
  return smoothPolygon(ctx, points, inkFor(color));
}

export function strokeEllipse(cx, cy, rx, ry, color) {
  return smoothRing(ctx, cx, cy, rx, ry, inkFor(color));
}

/** Framed box: gold border, black inner line, filled body. */
export function drawPanel(x, y, w, h, fill = COLORS.green, border = COLORS.gold) {
  return printPanel(ctx, x, y, w, h, inkFor(fill), inkFor(border));
}

/** The bar behind the row that's picked. */
export function drawChosen(x, y, w, h) {
  printBar(ctx, x, y, w, h);
}

/** Horizontal meter filled to `value` (0..1). */
export function drawBar(x, y, w, h, value, color, background = "#203a2a") {
  fillRect(x, y, w, h, background);
  fillRect(x, y, Math.max(0, Math.min(1, value)) * w, h, color);
}
