// The game draws into an offscreen canvas, 640x360 and whatever a wide screen shows either side (engine/bleed.js),
// which is scaled up onto the visible canvas once per frame.
import { inkFor, overprint, printPanel, smoothEllipse, smoothLine, smoothPolygon, smoothRing, skinBar } from "./print.js";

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
/** Buffer pixels to each of the frame's: 1, or more for the printed look (engine/print.js). */
let fine = 1;
let screen;
let screenCtx;
/** Fit the picture to the window, set by initScreen. */
let fitToWindow = () => {};
/** The element shown, with the canvas in it. */
let frame;

export function initScreen(container) {
  buffer = document.createElement("canvas");
  buffer.width = WIDTH;
  buffer.height = HEIGHT;
  ctx = bufferCtx = buffer.getContext("2d");
  ctx.imageSmoothingEnabled = false;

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
    // The pixel look's grounds are painted 640 wide: only the printed ones reach further.
    const more = fine > 1 ? bleedFor(availW, availH) : 0;
    if (more !== bleed) {
      setBleed(more);
      sizeBuffer();
    }
    const wide = span().w;
    let scale = Math.min(availW / wide, availH / HEIGHT);
    // Prefer a whole-device-pixel scale when it doesn't waste too much room.
    if (scale >= 1 && fine === 1) {
      const snapped = Math.max(1, Math.floor(scale * dpr) / dpr);
      if (snapped >= scale * 0.85) scale = snapped;
    }
    const cssW = Math.round(wide * scale);
    const cssH = Math.round(HEIGHT * scale);
    frame.style.width = cssW + "px";
    frame.style.height = cssH + "px";
    screen.width = Math.round(cssW * dpr);
    screen.height = Math.round(cssH * dpr);
    screenCtx.imageSmoothingEnabled = false;
  };
  window.addEventListener("resize", resize);
  fitToWindow = resize;
  resize();
  return frame;
}

function sizeBuffer() {
  buffer.width = span().w * fine;
  buffer.height = HEIGHT * fine;
  bufferCtx.setTransform(fine, 0, 0, fine, bleed * fine, 0);
  bufferCtx.imageSmoothingEnabled = false;
}

/**
 * Printed (engine/print.js) or pixels, from the next thing drawn. The sheet is as fine as the window shows, between
 * twice and `most` times the frame.
 */
export function setPrinted(on, most = 3) {
  const wanted = on ? Math.min(most, Math.max(2, Math.ceil(screen.width / span().w - 0.05))) : 1;
  if (wanted === fine) return;
  const looked = fine > 1;
  fine = wanted;
  sizeBuffer();
  if (looked !== fine > 1) fitToWindow();
}
/** How many of the window's own pixels the 640-wide frame is across. */
export const shownWidth = () => (screen ? (screen.width * WIDTH) / span().w : WIDTH);
/** Is what's drawn now being printed? (Not on a scratch canvas: those are pixel art.) */
export const printed = () => fine > 1 && ctx === bufferCtx;

/**
 * Run `draw` with every drawing call going to `target` (a 2D context) instead of the frame buffer, e.g. to
 * draw a sprite into a scratch canvas for its silhouette. Nested calls restore the outer target.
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

let scratch = null;
/**
 * Run `draw` (within `box`, in screen pixels) on a scratch canvas, cut the polygons `cuts` out of what it drew,
 * then lay the rest down. Cut once, the edge is soft by at most a pixel's coverage of one colour, where a
 * clip round each of many layers would leave a seam.
 */
export function drawCut(draw, box, cuts) {
  if (typeof document === "undefined") return draw();
  const x = Math.floor(box.x);
  const y = Math.floor(box.y);
  const w = Math.ceil(box.x + box.w) - x;
  const h = Math.ceil(box.y + box.h) - y;
  if (w <= 0 || h <= 0) return;
  if (!scratch || scratch.width < w || scratch.height < h) {
    scratch = document.createElement("canvas");
    scratch.width = Math.max(w, scratch?.width ?? 0);
    scratch.height = Math.max(h, scratch?.height ?? 0);
  }
  const g = scratch.getContext("2d");
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.translate(-x, -y);
  drawInto(g, draw);
  g.globalCompositeOperation = "destination-out";
  for (const points of cuts) {
    g.beginPath();
    points.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.closePath();
    g.fill();
  }
  g.globalCompositeOperation = "source-over";
  ctx.drawImage(scratch, 0, 0, w, h, x, y, w, h);
}

/** A picture of any size to show behind this frame (the poster look), and how the frame was shaken when it was laid. */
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

/** Is there a picture behind this frame? */
export const underlaid = () => under !== null;

/** Draw the picture behind, if there is one, then the frame, on `g`'s w x h canvas. */
function lay(g, w, h) {
  if (under) {
    const { canvas, a, d, e, f } = under;
    g.imageSmoothingEnabled = true;
    // Shaken or zoomed, it's drawn still first, so no edge of it shows a gap.
    if (a !== 1 || e || f) g.drawImage(canvas, 0, 0, w, h);
    g.drawImage(canvas, (e * w) / span().w, (f * h) / HEIGHT, w * a, h * d);
  }
  if (fine > 1) overprint(bufferCtx, buffer.width, buffer.height);
  g.imageSmoothingEnabled = fine > 1;
  g.drawImage(buffer, 0, 0, w, h);
}

/** The whole frame as one canvas: the buffer itself, or it over the picture behind. */
export function framePicture() {
  if (!under && fine === 1) return buffer;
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
  ctx.fillStyle = printed() ? inkFor(color) : color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function plot(x, y, color) {
  fillRect(x, y, 1, 1, color);
}

/** Pixel line drawn as a run of size x size squares. */
export function drawLine(x0, y0, x1, y1, size, color) {
  if (printed()) return smoothLine(ctx, x0, y0, x1, y1, size, inkFor(color));
  ctx.fillStyle = color;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  const half = Math.floor(size / 2);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    ctx.fillRect(x - half, y - half, size, size);
  }
}

export function fillCircle(cx, cy, radius, color) {
  if (printed()) return smoothEllipse(ctx, cx, cy, radius, radius, inkFor(color));
  ctx.fillStyle = color;
  const r = Math.max(0.5, radius);
  for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
    if (half === 0 && Math.abs(dy) > r - 0.5) continue;
    ctx.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2 + 1, 1);
  }
}

export function fillEllipse(cx, cy, rx, ry, color) {
  if (printed()) return smoothEllipse(ctx, cx, cy, rx, ry, inkFor(color));
  ctx.fillStyle = color;
  for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
    const k = 1 - (dy * dy) / (ry * ry || 1);
    if (k < 0) continue;
    const half = Math.round(rx * Math.sqrt(k));
    ctx.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2 + 1, 1);
  }
}

/** Scanline fill of a polygon given as [{x, y}], snapped to the pixel grid. */
export function fillPolygon(points, color) {
  if (printed()) return smoothPolygon(ctx, points, inkFor(color));
  ctx.fillStyle = color;
  const ys = points.map((p) => p.y);
  const top = Math.round(Math.min(...ys));
  const bottom = Math.round(Math.max(...ys));
  for (let y = top; y < bottom; y++) {
    const cy = y + 0.5;
    const xs = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      if (a.y <= cy !== b.y <= cy) xs.push(a.x + ((cy - a.y) * (b.x - a.x)) / (b.y - a.y));
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x0 = Math.round(xs[i]);
      const x1 = Math.round(xs[i + 1]);
      if (x1 > x0) ctx.fillRect(x0, y, x1 - x0, 1);
    }
  }
}

export function strokeEllipse(cx, cy, rx, ry, color) {
  if (printed()) return smoothRing(ctx, cx, cy, rx, ry, inkFor(color));
  ctx.fillStyle = color;
  const steps = Math.ceil((rx + ry) * 3);
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), 1, 1);
  }
}

/** Framed box: gold border, black inner line, filled body. */
export function drawPanel(x, y, w, h, fill = COLORS.green, border = COLORS.gold) {
  if (printed()) return printPanel(ctx, x, y, w, h, inkFor(fill), inkFor(border));
  fillRect(x, y, w, h, border);
  fillRect(x + 1, y + 1, w - 2, h - 2, COLORS.black);
  fillRect(x + 2, y + 2, w - 4, h - 4, fill);
}

/** The bar behind the row that's picked. */
export function drawChosen(x, y, w, h) {
  if (!printed() || !skinBar(ctx, x, y, w, h)) fillRect(x, y, w, h, "#24563a");
}

/** Horizontal meter filled to `value` (0..1). */
export function drawBar(x, y, w, h, value, color, background = "#203a2a") {
  fillRect(x, y, w, h, background);
  fillRect(x, y, Math.max(0, Math.min(1, value)) * w, h, color);
}
