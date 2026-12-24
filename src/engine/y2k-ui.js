/**
 * The Y2K look's panels and colours, put over the printed frame's (engine/print.js setSkin): the pixel look's greens
 * and golds swapped for a console menu's deep blue, silver, orange and lime.
 */
const SWAPS = {
  // Panels, and the rows picked out on them.
  "#0f2a1c": "#0c1c50",
  "#0d2318": "#081234",
  "#10241a": "#081234",
  "#14301f": "#12286a",
  "#12321f": "#12286a",
  "#24563a": "#9c3600",
  "#5a4a12": "#7a3000",
  "#1b4630": "#7a2a00",
  "#2c6b45": "#3f7ce0",
  "#203a2a": "#050b22",
  "#34543f": "#2c4c9c",
  // Words.
  "#f4ecd0": "#e6eeff",
  "#e8b931": "#ffb020",
  "#b8862a": "#9fb4d8",
  "#8a6d1f": "#7c90b8",
  "#c8302e": "#ff3048",
  "#9fb39b": "#93abdc",
  "#6a7068": "#56669a",
  "#9fd0ff": "#5fe0ff",
  "#66d890": "#b6ff3a",
  "#ffe066": "#fff23c",
  "#0a0a0a": "#02040e",
  "#151515": "#081234",
};

const known = new Map();
/** A pixel-look colour as this look shows it. Anything that isn't the game's own (a kit, a flag) is kept. */
export function y2kColour(color) {
  if (typeof color !== "string") return color;
  let c = known.get(color);
  if (c === undefined) known.set(color, (c = SWAPS[color.toLowerCase()] ?? glaze(color)));
  return c;
}

/** See-through blacks and dark greens are see-through midnight blue. */
function glaze(color) {
  const m = /^rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\s*\)$/.exec(color);
  if (!m) return color;
  const [r, g, b, a] = m.slice(1).map(Number);
  return r <= 20 && g <= 40 && b <= 30 && r + g + b > 0 ? `rgba(4,10,36,${a})` : color;
}

/** A panel: tinted glass, lit along the top, with a fine silver edge and one corner cut. */
function y2kPanel(g, x, y, w, h, fill) {
  const cut = Math.min(9, Math.min(w, h) / 4);
  g.save();
  g.beginPath();
  g.moveTo(x + 0.5, y + 0.5);
  g.lineTo(x + w - 0.5, y + 0.5);
  g.lineTo(x + w - 0.5, y + h - cut);
  g.lineTo(x + w - cut, y + h - 0.5);
  g.lineTo(x + 0.5, y + h - 0.5);
  g.closePath();
  g.globalAlpha = 0.9;
  g.fillStyle = fill;
  g.fill();
  g.globalAlpha = 1;
  const glass = g.createLinearGradient(0, y, 0, y + h);
  glass.addColorStop(0, "rgba(170,205,255,0.34)");
  glass.addColorStop(0.42, "rgba(110,150,240,0.08)");
  glass.addColorStop(0.44, "rgba(0,2,14,0.12)");
  glass.addColorStop(1, "rgba(0,2,14,0.5)");
  g.fillStyle = glass;
  g.fill();
  const rim = g.createLinearGradient(0, y, 0, y + h);
  rim.addColorStop(0, "#e8f2ff");
  rim.addColorStop(1, "#4a68a8");
  g.strokeStyle = rim;
  g.lineWidth = 1;
  g.stroke();
  g.restore();
}

/** The picked row's bar: orange, brightest at its left, fading away. */
function y2kBar(g, x, y, w, h) {
  const paint = g.createLinearGradient(x, 0, x + w, 0);
  paint.addColorStop(0, "#c84a00");
  paint.addColorStop(0.7, "#7a2c00");
  paint.addColorStop(1, "rgba(122,44,0,0.35)");
  g.fillStyle = paint;
  g.fillRect(x, y, w, h);
  g.fillStyle = "#ffb860";
  g.fillRect(x, y, 3, h);
  g.fillStyle = "rgba(255,220,170,0.4)";
  g.fillRect(x, y, w, 0.8);
}

/** For engine/print.js setSkin. */
export const Y2K_SKIN = { colour: y2kColour, panel: y2kPanel, bar: y2kBar };
