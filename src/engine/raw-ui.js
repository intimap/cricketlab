/**
 * The Y2K look's panels and colours: the same 640 x 360 drawing calls as the pixel look (engine/screen.js), its greens
 * and golds swapped for a console menu's electric blue, silver, orange and lime. Which look is on is the
 * caller's choice (screen.js setRaw).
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
export function rawFor(color) {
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

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const towards = (c, to, k) => `rgb(${c.map((v, i) => Math.round(v + (to[i] - v) * k)).join()})`;

/** A panel: `fill` shaded down in hard bands, a silver edge raised off the screen, one corner cut and grips along its foot. */
export function rawPanel(g, x, y, w, h, fill) {
  const c = /^#[0-9a-f]{6}$/i.test(fill) ? channels(fill) : [12, 28, 80];
  const cut = Math.min(8, Math.floor(Math.min(w, h) / 4));
  const inset = (row) => Math.max(0, row - (h - cut));
  const bands = Math.min(10, Math.max(2, Math.floor(h / 5)));
  for (let i = 0; i < bands; i++) {
    const k = i / (bands - 1);
    const [y0, y1] = [Math.round((h * i) / bands), Math.round((h * (i + 1)) / bands)];
    g.fillStyle =
      k < 0.35 ? towards(c, [120, 160, 255], 0.28 * (1 - k / 0.35)) : towards(c, [2, 4, 14], (0.62 * (k - 0.35)) / 0.65);
    for (let row = y0; row < y1; row++) g.fillRect(x, y + row, w - inset(row), 1);
  }
  const edge = (color, px, py, pw, ph) => {
    g.fillStyle = color;
    g.fillRect(px, py, pw, ph);
  };
  edge("#eef4ff", x, y, w, 1);
  edge("#c0ccea", x, y, 1, h);
  edge("#56669a", x + w - 1, y + 1, 1, h - cut - 1);
  edge("#38447a", x + 1, y + h - 1, w - cut - 1, 1);
  for (let i = 0; i <= cut; i++) edge("#7c90b8", x + w - 1 - i, y + h - 1 - cut + i, 1, 1);
  if (h < 40 || w < 150) return;
  for (let i = 0; i < 3; i++) edge("#ff7a10", x + w - cut - 8 - i * 5, y + h - 4, 3, 2);
}
