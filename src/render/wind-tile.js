import { fillRect, drawPanel, COLORS } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { TEXT } from "./text-styles.js";
import { groundDirection } from "./camera.js";

/** The wind tile's size (px): as tall as the weather's, which it sits beside. */
export const WIND_TILE = { w: 34, h: 18 };

/** Arrows as rows of dots, pointing up and up-right; the rest are these turned. */
const UP = ["....#....", "...###...", "..#####..", ".#..#..#.", "....#....", "....#....", "....#....", "....#....", "........."];
const UP_RIGHT = [
  "...#####.",
  "....####.",
  ".....###.",
  "....#.##.",
  "...#...#.",
  "..#......",
  ".#.......",
  ".........",
  ".........",
];

/** A quarter turn clockwise. */
const turn = (rows) => rows.map((_, y) => rows.map((_, x) => rows[rows.length - 1 - x][y]).join(""));
const ARROWS = [UP, UP_RIGHT];
for (let i = 2; i < 8; i++) ARROWS.push(turn(ARROWS[i - 2]));

/**
 * Which way the wind blows across the picture and how hard (km/h), with its top left at x, y. `wind` is
 * { x, z } in the world, `view` "close" or "wide": the arrow turns with the camera.
 */
export function drawWindTile(wind, kmh, view, x, y) {
  drawPanel(x, y, WIND_TILE.w, WIND_TILE.h, "rgba(10,28,18,0.85)", "#8a6d1f");
  const d = groundDirection(view, wind.x, wind.z);
  const rows = ARROWS[((Math.round((Math.atan2(d.right, d.up) * 4) / Math.PI) % 8) + 8) % 8];
  rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) if (row[dx] === "#") fillRect(x + 4 + dx, y + 5 + dy, 1, 1, COLORS.blue);
  });
  drawText(String(kmh), x + WIND_TILE.w - 4, y + 5, { align: "right", ...TEXT.value });
}
