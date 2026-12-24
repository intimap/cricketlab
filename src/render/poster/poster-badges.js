import { shapes } from "./poster-shapes.js";

/**
 * The poster look's faces and weather: the commentators' portraits (render/booth.js, and the little heads of
 * render/call-line.js) and the weather's icon (render/weather-icon.js), in flat inks lit from the left.
 */

const PAPER = "#f8efd8";
const NAVY = "#16294e";

const FACES = {
  ashby: {
    sky: "#6fa3b4",
    jacket: "#efe2c0",
    dark: "#cdb98e",
    shirt: "#fffaf0",
    tie: "#8f3826",
    hair: "#e9e4d6",
    hairDark: "#b9b4a6",
  },
  bramley: {
    sky: "#e29a4c",
    jacket: "#2d6148",
    dark: "#1b4034",
    shirt: PAPER,
    tie: "#f0b03c",
    hair: "#4a3226",
    hairDark: "#2c2024",
  },
  hale: { sky: "#c8593f", jacket: "#2b4a80", dark: NAVY, shirt: "#cfe0e4", tie: "#d1472f", hair: "#d9a24a", hairDark: "#a8742f" },
};
const SKIN = "#eeb48a";
const SHADE = "#c77f5e";

/** A 40-unit head and shoulders, `k` px to a unit; mouth 0 (closed) to 2 (open). */
export function drawPosterPortrait(id, x, y, mouth, k = 1) {
  const s = shapes(x, y, k);
  const f = FACES[id];
  s.within(0, 0, 40, 40, () => {
    s.rect(0, 0, 40, 40, f.sky);
    // The sun behind him, for the poster of it.
    s.oval(33, 9, 15, 15, "rgba(248,239,216,0.28)");
    // Shoulders: the lit side, then the side in shade.
    s.poly([1, 41, 3, 34, 14, 30, 26, 30, 37, 34, 39, 41], f.jacket);
    s.poly([21, 41, 25, 30, 26, 30, 37, 34, 39, 41], f.dark);
    s.poly([14.5, 29.5, 25.5, 29.5, 20.5, 41], f.shirt);
    s.poly([19, 32, 22, 32, 23, 41, 18, 41], f.tie);
    // Neck.
    s.poly([15.5, 24, 24.5, 24, 24.5, 30.5, 20, 33.5, 15.5, 30.5], SHADE);
    // Ears, head, and its shaded side.
    s.oval(10.8, 18.4, 1.9, 2.8, SKIN);
    s.oval(29.2, 18.4, 1.9, 2.8, SHADE);
    const jaw = id === "bramley" ? 10.4 : id === "hale" ? 11.6 : 11;
    s.oval(20, 17.4, 9.2, jaw, SKIN);
    s.within(10.8, 17.4 - jaw, 18.4, jaw * 2, () => s.poly([24, 4, 25.4, 14, 23.6, 21, 25, 30, 34, 30, 34, 4], SHADE), true);
    hair(s, id, f);
    // Brows, eyes, nose.
    const brow = id === "bramley" ? 13.4 : 14;
    s.line([13.2, brow + 0.6, 15.6, brow, 18, brow + 0.6], 1.2, f.hairDark, "round");
    s.line([22.4, brow + 0.6, 24.8, brow, 27, brow + 0.6], 1.2, f.hairDark, "round");
    s.oval(16, 16.8, 1.05, 1.3, NAVY);
    s.oval(24.6, 16.8, 1.05, 1.3, NAVY);
    s.poly([20.2, 15.5, 22.6, 21, 19.4, 21.6], SHADE);
    // Mouth.
    if (!mouth) s.line([16.6, 24.4, 20, 25, 23.6, 24.2], 1.1, "#8a3f30", "round");
    else {
      s.oval(20.2, 24.8, 3.5, mouth === 1 ? 1.2 : 2.3, "#5c1f22");
      s.rect(17.8, mouth === 1 ? 23.8 : 22.8, 4.8, 0.9, PAPER);
    }
  });
}

function hair(s, id, f) {
  if (id === "hale") {
    // Sandy hair under a panama.
    s.rect(10.8, 9, 2, 7, f.hair);
    s.rect(27.2, 9, 2, 7, f.hairDark);
    s.poly([12, 8, 13.4, 1.6, 17, 0.6, 20, 1.6, 23.6, 0.6, 26.8, 1.6, 28, 8], "#f2dfae");
    s.poly([22, 8, 22.8, 1, 26.8, 1.6, 28, 8], "#d2b374");
    s.rect(12, 6, 16.2, 2.6, NAVY);
    s.oval(20, 9.2, 15, 1.9, "#f2dfae");
    s.oval(22, 10, 12, 0.9, "#d2b374");
    return;
  }
  // Swept back silver, or dark and receding with a parting.
  const high = id === "ashby" ? 5.2 : 6;
  s.poly([10.4, 17, 10, 10, 13, high, 20, high - 2, 27, high, 30, 10, 29.6, 17, 28, 11, 24, 8.8, 15, 9, 12, 11.4], f.hair);
  s.poly([22, high - 1.6, 27, high, 30, 10, 29.6, 17, 28, 11, 24, 8.8], f.hairDark);
}

/** The same faces, 10 px across, for the line under the score. */
export function drawPosterHead(id, x, y, open) {
  shapes(x, y).within(0, 0, 10, 10, () => drawPosterPortrait(id, x - 2, y - 0.2, open ? 2 : 0, 0.35));
}

/** The weather's icon (sim/weather.js ids), 16 x 12 units, `k` px to a unit. */
export function drawPosterWeather(id, x, y, k) {
  const s = shapes(x, y, k);
  const sun = (cx, cy, r, color) => {
    for (let i = 0; i < 12; i++) {
      const [a, b] = [((i - 0.22) * Math.PI) / 6, ((i + 0.22) * Math.PI) / 6];
      const on = (t, d) => [cx + Math.cos(t) * d, cy + Math.sin(t) * d];
      s.poly([...on(a, r + 0.8), ...on((a + b) / 2, r + 2.9), ...on(b, r + 0.8)], color);
    }
    s.oval(cx, cy, r, r, color);
  };
  const cloud = (light, dark) => {
    for (const [dy, color] of [
      [0.7, dark],
      [0, light],
    ]) {
      s.oval(4.4, 6 + dy, 3, 2.4, color);
      s.oval(7.6, 4.2 + dy, 3.4, 3.2, color);
      s.oval(11.4, 5.4 + dy, 3.2, 2.8, color);
      s.rect(4.2, 5.6 + dy, 7.6, 2.7, color);
    }
  };
  if (id === "sunny") return sun(8, 6, 3, "#f4b040");
  if (id === "hot") {
    sun(8, 5.2, 3, "#e8743a");
    s.line([1.5, 11, 4, 10.4, 6.5, 11, 9, 10.4, 11.5, 11, 14.5, 10.4], 0.8, "#f4b040");
    return;
  }
  if (id === "humid") {
    sun(9.5, 4.8, 2.6, "#f4b040");
    for (const [a, b, row] of [
      [1, 15, 7],
      [2.5, 13, 9],
      [4, 15, 11],
    ])
      s.line([a, row, b, row], 0.9, PAPER, "round");
    return;
  }
  if (id !== "rain") return cloud(PAPER, "#b9b39c");
  cloud("#9fb4c4", "#64809a");
  for (const [dx, dy] of [
    [4, 9.4],
    [7.4, 9.8],
    [10.8, 9.4],
  ])
    s.line([dx + 0.8, dy, dx, dy + 2], 0.8, "#93ccd2", "round");
}
