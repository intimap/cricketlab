import { WIDTH, HEIGHT, ctx } from "../../engine/screen.js";
import { drawText, textWidth, wrapText } from "../../engine/text.js";
import { TEXT } from "../text-styles.js";
import { drawCells } from "./y2k-parts.js";

/**
 * The Y2K look's dashboard during a match: the score, the strip along the foot, the radar, the meters and the speed
 * gun, as an early-2000s sports game's. Each stands in for the pixel look's own drawing of the same thing and takes
 * the same numbers. Nothing here decides anything.
 */

export const ORANGE = "#ff7a10";
const CYAN = "#5fe0ff";
const LIME = "#b6ff3a";
const RED = "#ff3048";
const AMBER = "#ffa51e";
const PALE = "#93abdc";
const NAVY = "#0a1a4c";
const RIM = "rgba(214,228,255,0.85)";

/** Paint running down from y over h: [[how far (0..1), colour], ...]. */
export function down(y, h, stops) {
  const paint = ctx.createLinearGradient(0, y, 0, y + h);
  for (const [at, color] of stops) paint.addColorStop(at, color);
  return paint;
}

/** Paint running across from x over w. */
export function across(x, w, stops) {
  const paint = ctx.createLinearGradient(x, 0, x + w, 0);
  for (const [at, color] of stops) paint.addColorStop(at, color);
  return paint;
}

/** A plate leaning by `left` and `right` px at its two ends. */
export function leaning(x, y, w, h, left = 0, right = left) {
  ctx.beginPath();
  ctx.moveTo(x + left, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - right, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

const GLASS = [
  [0, "rgba(58,88,172,0.86)"],
  [0.46, "rgba(18,34,92,0.86)"],
  [0.5, "rgba(6,12,42,0.9)"],
  [1, "rgba(14,28,80,0.9)"],
];

/** Dark glass with a bright top edge. */
export function glass(x, y, w, h, left = 0, right = left, edge = RIM) {
  leaning(x, y, w, h, left, right);
  ctx.fillStyle = down(y, h, GLASS);
  ctx.fill();
  ctx.strokeStyle = down(y, h, [
    [0, edge],
    [1, "rgba(90,120,190,0.55)"],
  ]);
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

/** A side's colour lit from above, for a plate. */
const enamel = (y, h, color) => {
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = down(y, h, [
    [0, "rgba(255,255,255,0.5)"],
    [0.48, "rgba(255,255,255,0.08)"],
    [0.52, "rgba(0,0,0,0.22)"],
    [1, "rgba(255,255,255,0.12)"],
  ]);
  ctx.fill();
};

/** The score, top right: the side on its own colour, the score in metal, the overs beneath. */
export function drawY2kScore(inn, x, y, w, h) {
  ctx.save();
  glass(x, y, w, h, 7, 0);
  leaning(x, y, 41, h, 7, 7);
  enamel(y, h, inn.batTeam.colour);
  ctx.fillStyle = ORANGE;
  ctx.fillRect(x + 1, y + h, w - 1, 1.6);
  ctx.restore();
  drawText(inn.batTeam.abbr, x + 21, y + 13, { align: "center", ...TEXT.value, ...TEXT.overPlay });
  const score = `${inn.runs}/${inn.wkts}`;
  const middle = x + 41 + (w - 41) / 2;
  // Plain bright figures: metal is hard to read at a glance this small.
  const scale = textWidth(score, 2) > w - 50 ? 1.6 : 2;
  drawText(score, middle, y + 5 + (2 - scale) * 4, { align: "center", ...TEXT.value, ...TEXT.overPlay, scale });
  const more = inn.target !== null ? `  T ${inn.target}` : "";
  drawText(`OV ${inn.oversText}${more}`, middle, y + 23, { align: "center", ...TEXT.highlight });
}

/** Behind the strip along the foot of the picture (render/score-bar.js, practice-bar.js). */
export function drawY2kStrip(top) {
  const h = HEIGHT - top;
  ctx.save();
  ctx.fillStyle = down(top, h, [
    [0, "#2a4cac"],
    [0.3, "#12266c"],
    [0.32, "#0a1748"],
    [0.72, "#0c1c58"],
    [0.73, "#030716"],
    [1, "#060d2a"],
  ]);
  ctx.fillRect(0, top, WIDTH, h);
  // Fine lines across it, and the edge's light with a gleam running along.
  ctx.fillStyle = "rgba(150,185,255,0.05)";
  for (let y = top + 2; y < top + 28; y += 2) ctx.fillRect(0, y, WIDTH, 0.8);
  ctx.fillStyle = "#b9cdf4";
  ctx.fillRect(0, top, WIDTH, 1);
  const gleam = ((performance.now() / 1000) * 160) % (WIDTH + 700);
  ctx.fillStyle = across(gleam - 160, 160, [
    [0, "rgba(255,122,16,0)"],
    [0.85, ORANGE],
    [1, "#fff4d8"],
  ]);
  ctx.fillRect(gleam - 160, top - 0.4, 160, 1.8);
  ctx.fillStyle = "rgba(120,160,240,0.4)";
  ctx.fillRect(0, top + 29, WIDTH, 0.7);
  ctx.restore();
}

/** Who's on strike, picked out on the strip: a lit plate from x, w wide. */
export function drawY2kStriker(x, y, w) {
  ctx.save();
  leaning(x - 3, y - 2.5, w + 9, 12, 4);
  ctx.fillStyle = across(x, w, [
    [0, "rgba(255,122,16,0.95)"],
    [1, "rgba(200,74,0,0.35)"],
  ]);
  ctx.fill();
  ctx.restore();
}

/** The over's balls as lit studs, right-aligned as render/over-balls.js lays them out. */
export function drawY2kBalls(entries, x, y, step) {
  ctx.save();
  entries.forEach((label, i) => {
    const [cx, cy] = [x + i * step + 7.5, y + 3];
    const big = label === "4" || label === "6";
    const extra = label === "WD" || label === "NB";
    const color = !label
      ? null
      : label === "W"
        ? RED
        : label === "6"
          ? "#d048ff"
          : label === "4"
            ? "#20a8ff"
            : extra
              ? "#e08a10"
              : "#3c62c4";
    ctx.beginPath();
    ctx.arc(cx, cy, 6.6, 0, Math.PI * 2);
    ctx.fillStyle = "#030716";
    ctx.fill();
    if (color) {
      const lit = ctx.createRadialGradient(cx - 2, cy - 3, 0.5, cx, cy, 6.6);
      lit.addColorStop(0, "#ffffff");
      lit.addColorStop(0.3, color);
      lit.addColorStop(1, "rgba(0,0,20,0.75)");
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = big || label === "W" ? 0.65 : 0.5;
      ctx.fillStyle = lit;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = color ? "#dfeaff" : "rgba(120,160,240,0.55)";
    ctx.lineWidth = 0.8;
    ctx.stroke();
    if (label === ".") {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, cy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (extra) {
      // Two letters, small enough to keep inside.
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(0.7, 0.8);
      drawText(label, 0, -3.5, { align: "center", ...TEXT.value, shadow: null });
      ctx.restore();
    } else if (label) drawText(label, cx, y - 0.4, { align: "center", ...TEXT.value, shadow: null });
  });
  ctx.restore();
}

/** Bat against ball, top left: a needle on two rows of cells, orange to the bat's end and red to the ball's. */
export function drawY2kPressure({ x, top, w, h, balance, atBat, atBall, pulse, tag }) {
  ctx.save();
  const edge = atBat ? ORANGE : atBall ? RED : RIM;
  glass(x, top, w, h, 0, 7, edge);
  ctx.fillStyle = atBall ? RED : ORANGE;
  ctx.fillRect(x, top + h, w - 7, 1.6);
  const [bx, by, half] = [x + 7, top + 15, (w - 14) / 2];
  const cells = 9;
  for (const [side, color] of [
    [-1, AMBER],
    [1, RED],
  ]) {
    // The bat's end is on the left: a positive balance lights cells from the middle that way.
    const lit = Math.max(0, balance * -side) * cells;
    for (let i = 0; i < cells; i++) {
      const cx = bx + half + (side > 0 ? i : -i - 1) * (half / cells);
      leaning(cx, by, half / cells - 0.9, 8, 1.5);
      ctx.fillStyle = "rgba(2,6,24,0.85)";
      ctx.fill();
      ctx.globalAlpha = i < lit ? Math.min(1, lit - i) : 0.24;
      ctx.fillStyle = (side < 0 ? atBat : atBall) && pulse ? "#ffffff" : color;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  const at = bx + half - balance * half;
  ctx.shadowColor = "#ffffff";
  ctx.shadowBlur = 5;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(at - 0.9, by - 1);
  ctx.lineTo(at + 0.9, by - 1);
  ctx.lineTo(at + 0.9, by + 9);
  ctx.lineTo(at + 3, by + 12);
  ctx.lineTo(at - 3, by + 12);
  ctx.lineTo(at - 0.9, by + 9);
  ctx.fill();
  ctx.restore();
  drawText("PRESSURE", x + w / 2, top + 3.5, { align: "center", ...TEXT.body });
  drawText("BAT", bx, by + 11.5, { color: balance > 0.05 ? AMBER : PALE });
  drawText("BALL", x + w - 10, by + 11.5, { align: "right", color: balance < -0.05 ? RED : PALE });
  if (!tag) return;
  ctx.save();
  leaning(x, top + h + 4, w - 4, 12, 0, 5);
  ctx.fillStyle = across(x, w, [
    [0, "rgba(200,20,40,0.95)"],
    [1, "rgba(120,0,30,0.6)"],
  ]);
  ctx.fill();
  ctx.restore();
  drawText(tag, x + (w - 6) / 2, top + h + 6.5, { align: "center", ...TEXT.value });
}

/** The radar: the ground from above on a lit dial, a beam sweeping round it. `blips`: { x, y, kind }, already placed on it. */
export function drawY2kRadar(cx, cy, rx, ry, blips) {
  const now = performance.now() / 1000;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + 3.5, ry + 3.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(3,8,30,0.72)";
  ctx.fill();
  ctx.strokeStyle = down(cy - ry, ry * 2, [
    [0, "#eef5ff"],
    [1, "#46649f"],
  ]);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  const dial = ctx.createRadialGradient(cx, cy - ry * 0.3, 2, cx, cy, rx);
  dial.addColorStop(0, "rgba(40,170,110,0.75)");
  dial.addColorStop(1, "rgba(6,52,60,0.78)");
  ctx.fillStyle = dial;
  ctx.fill();
  ctx.clip();
  // The beam, trailing off behind.
  const beam = now * 1.7;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = `rgba(150,255,200,${0.12 * (1 - i / 9)})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, rx, beam - (i + 1) * 0.09, beam - i * 0.09);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(170,255,215,0.28)";
  ctx.lineWidth = 0.7;
  for (const k of [0.41, 0.72]) {
    ctx.beginPath();
    ctx.arc(0, 0, rx * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-rx, 0);
  ctx.lineTo(rx, 0);
  ctx.moveTo(0, -rx);
  ctx.lineTo(0, rx);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#f0d08c";
  ctx.fillRect(cx - 0.9, cy - 5, 1.8, 10);
  ctx.restore();
  ctx.save();
  for (const { x, y, kind } of blips) {
    const color = { field: "#ffffff", keeper: ORANGE, bat: CYAN, ball: RED }[kind];
    const r = kind === "ball" ? 2.2 : 1.5;
    ctx.fillStyle = "rgba(0,8,20,0.6)";
    ctx.beginPath();
    ctx.arc(x, y + 0.5, r + 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (kind !== "ball") continue;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 0.8;
    ctx.globalAlpha = 1 - ((now * 2) % 1);
    ctx.beginPath();
    ctx.arc(x, y, r + ((now * 2) % 1) * 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** How fast (km/h) fills the speed gun's cells. */
const FLAT_OUT = 160;

/** The speed gun: the figure in metal, a row of cells like a rev counter's, and what the ball did under it. */
export function drawY2kSpeed(kmh, lines, x, y, w, h) {
  ctx.save();
  glass(x, y, w, h, 7, 0);
  ctx.fillStyle = ORANGE;
  ctx.fillRect(x + 1, y + h, w - 1, 1.6);
  ctx.restore();
  drawText(`${kmh} KM/H`, x + w / 2 + 2, y + 3, { align: "center", ...TEXT.highlight, scale: 2 });
  drawCells(x + 9, y + 19, w - 16, 4, Math.max(0.04, (kmh - 40) / (FLAT_OUT - 40)), {
    cells: 18,
    color: kmh > 140 ? RED : kmh > 110 ? AMBER : LIME,
  });
  lines.forEach((line, i) => drawText(line, x + w / 2 + 2, y + 26 + i * 9, { align: "center", ...TEXT.body }));
}

/** What someone in the middle says: a lit caption with its tail on him. */
export function drawY2kSaying(text, x, y) {
  const lines = wrapText(text, 28, "field");
  const w = Math.max(...lines.map((l) => textWidth(l, 1, "field"))) + 18;
  const h = lines.length * 9 + 6;
  const left = Math.max(3, Math.min(WIDTH - w - 3, x - w / 2));
  const top = Math.max(3, y - h - 6);
  const tail = Math.max(left + 12, Math.min(left + w - 14, x));
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left + 5, top);
  ctx.lineTo(left + w, top);
  ctx.lineTo(left + w - 5, top + h);
  ctx.lineTo(tail + 4, top + h);
  ctx.lineTo(tail, top + h + 5);
  ctx.lineTo(tail - 4, top + h);
  ctx.lineTo(left, top + h);
  ctx.closePath();
  ctx.fillStyle = down(top, h, [
    [0, "rgba(240,246,255,0.96)"],
    [0.5, "rgba(206,220,246,0.94)"],
    [0.52, "rgba(182,200,236,0.94)"],
    [1, "rgba(226,236,255,0.95)"],
  ]);
  ctx.fill();
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  leaning(left + 1.5, top + 1, 6, h - 2, 4.6, 3);
  ctx.fillStyle = ORANGE;
  ctx.fill();
  ctx.restore();
  lines.forEach((line, i) => drawText(line, left + 11, top + 3.5 + i * 9, { color: NAVY, shadow: null, font: "field" }));
}
