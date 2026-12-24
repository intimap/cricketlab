/**
 * The printed frame, for a look that isn't pixels: the same 640 x 360 drawing calls (engine/screen.js, engine/text.js)
 * laid on a finer sheet, with smooth shapes, a typeface (engine/lettering.js), and the pixel look's colours
 * swapped for a small pot of inks. Which look is on is the caller's choice (screen.js setPrinted).
 */

/** The inks: what each of the pixel look's own colours is printed in. Anything else (a kit, a flag) keeps its own. */
const NAVY = "#16294e";
const DEEP = "#0f1d3c";
const BLUE = "#22406e";
const PAPER = "#f8efd8";
const RUST = "#8f3826";
const SWAPS = {
  // Panels, and the rows picked out on them.
  "#0f2a1c": NAVY,
  "#0d2318": NAVY,
  "#10241a": NAVY,
  "#14301f": BLUE,
  "#12321f": BLUE,
  "#24563a": RUST,
  "#5a4a12": "#7d5526",
  "#1b4630": "#74301f",
  "#2c6b45": "#4a78a0",
  "#203a2a": DEEP,
  "#34543f": "#3d5a86",
  // Words.
  "#f4ecd0": PAPER,
  "#ffffff": "#fffaf0",
  "#e8b931": "#f4b040",
  "#b8862a": "#d9973c",
  "#8a6d1f": "#d9973c",
  "#c8302e": "#e2553a",
  "#9fb39b": "#a8bccb",
  "#6a7068": "#647aa0",
  "#9fd0ff": "#93ccd2",
  "#66d890": "#9ccb68",
  "#ffe066": "#fbd86a",
  "#0a0a0a": DEEP,
  "#151515": NAVY,
  // Speech bubbles.
  "#101010": NAVY,
  "#fbfbf4": PAPER,
};

/** Another look's own colours and panels in place of the inks (engine/y2k-ui.js), or null: { colour, panel, bar }. */
let skin = null;
export const setSkin = (other) => (skin = other);
export const skinned = () => skin !== null;
/** The picked row's bar as the skin draws it; false if there's no skin. */
export const skinBar = (...at) => (skin ? (skin.bar(...at), true) : false);

const known = new Map();
/** A colour as it's printed. */
export function inkFor(color) {
  if (skin) return skin.colour(color);
  if (typeof color !== "string") return color;
  let ink = known.get(color);
  if (ink === undefined) known.set(color, (ink = SWAPS[color.toLowerCase()] ?? glaze(color)));
  return ink;
}

/** The pixel look's see-through blacks and dark greens, over the play and behind boxes, are see-through navy here. */
function glaze(color) {
  const m = /^rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\s*\)$/.exec(color);
  if (!m) return color;
  const [r, g, b, a] = m.slice(1).map(Number);
  return r <= 20 && g <= 40 && b <= 30 ? `rgba(18,34,68,${a})` : color;
}

let grain = null;
/** The paper's grain over everything drawn on `g` (w x h): flecks where the ink didn't take. */
export function overprint(g, w, h) {
  if (skin) return;
  if (!grain) {
    const tile = Object.assign(document.createElement("canvas"), { width: 256, height: 256 });
    const t = tile.getContext("2d");
    let seed = 7;
    const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // Faint strokes along the roller's way, then the flecks.
    for (let i = 0; i < 260; i++) {
      t.fillStyle = dice() < 0.5 ? "rgba(248,239,216,0.035)" : "rgba(10,16,40,0.05)";
      t.fillRect(dice() * 256 - 20, dice() * 256, 20 + dice() * 90, 1);
    }
    for (let i = 0; i < 420; i++) {
      t.fillStyle = `rgba(248,239,216,${0.05 + dice() * 0.12})`;
      const size = dice() < 0.85 ? 1 : 2;
      t.fillRect(dice() * 256, dice() * 256, size, 1);
    }
    grain = tile;
  }
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = g.createPattern(grain, "repeat");
  g.fillRect(0, 0, w, h);
  g.restore();
}

// --- engine/screen.js's shapes, smooth. ---

export function smoothEllipse(g, cx, cy, rx, ry, color) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(cx + 0.5, cy + 0.5, Math.max(0.3, rx + 0.3), Math.max(0.3, ry + 0.3), 0, 0, Math.PI * 2);
  g.fill();
}

export function smoothRing(g, cx, cy, rx, ry, color) {
  g.strokeStyle = color;
  g.lineWidth = 1;
  g.beginPath();
  g.ellipse(cx + 0.5, cy + 0.5, rx, ry, 0, 0, Math.PI * 2);
  g.stroke();
}

export function smoothPolygon(g, points, color) {
  g.fillStyle = color;
  g.beginPath();
  points.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  g.fill();
}

export function smoothLine(g, x0, y0, x1, y1, size, color) {
  g.strokeStyle = color;
  g.lineWidth = size;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(x0 + 0.5, y0 + 0.5);
  g.lineTo(x1 + 0.5, y1 + 0.5);
  g.stroke();
}

/** A panel: one flat ink with a fine rule set in from its edge, stepped at the corners. */
export function printPanel(g, x, y, w, h, fill, rule) {
  if (skin) return skin.panel(g, x, y, w, h, fill);
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  const small = Math.min(w, h) < 30;
  const [m, step] = small ? [1, 0] : [1.5, 2];
  const [l, t, r, b] = [x + m, y + m, x + w - m, y + h - m];
  g.strokeStyle = rule;
  g.lineWidth = small ? 0.8 : 1;
  g.beginPath();
  if (!step) g.rect(l, t, r - l, b - t);
  else {
    g.moveTo(l + step, t);
    for (const [px, py] of [
      [r - step, t],
      [r - step, t + step],
      [r, t + step],
      [r, b - step],
      [r - step, b - step],
      [r - step, b],
      [l + step, b],
      [l + step, b - step],
      [l, b - step],
      [l, t + step],
      [l + step, t + step],
    ])
      g.lineTo(px, py);
    g.closePath();
  }
  g.stroke();
}
