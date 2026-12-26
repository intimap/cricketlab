import { WIDTH, COLORS, ctx, printed } from "../../engine/screen.js";
import { drawText, textWidth } from "../../engine/text.js";
import { tapRow } from "../../engine/taps.js";
import { TEXT } from "../text-styles.js";
import { drawBox, drawCells, drawMetal, drawSlab, drawStripe } from "./y2k-parts.js";

/** The Y2K look's season pages, drawn from plain words and numbers (scenes/y2k-season.js gathers them). */

const TOP = 56;
const colourOf = (mine) => (mine ? COLORS.white : COLORS.cream);

/** A club's colours as a leaning chip. */
function drawChip(x, y, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x + 3, y);
  ctx.lineTo(x + 11, y);
  ctx.lineTo(x + 8, y + 8);
  ctx.lineTo(x, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.white;
  ctx.lineWidth = 0.6;
  ctx.stroke();
}

/** The ladder: rows { name, colour, mine, p, w, l, pts, nrr }, the top `through` of them going on to the finals. */
export function drawY2kLadder(title, rows, through) {
  const [x, w, step] = [14, 332, 26];
  drawBox(x, TOP, w, 38 + rows.length * step + 20, title);
  const cols = { p: x + 196, w: x + 219, l: x + 242, pts: x + 276, nrr: x + w - 10 };
  for (const [k, label] of Object.entries({ p: "P", w: "W", l: "L", pts: "PTS", nrr: "NRR" }))
    drawText(label, cols[k], TOP + 22, { align: "right", ...TEXT.header });
  rows.forEach((r, i) => {
    const y = TOP + 34 + i * step;
    drawStripe(x + 2, y, w - 4, step - 1, i, r.mine);
    const color = colourOf(r.mine);
    drawMetal(String(i + 1), x + 22, y + 18, 11, { palette: i < through ? "four" : "silver", align: "center" });
    drawChip(x + 38, y + 8, r.colour);
    drawText(r.name, x + 56, y + 9, { color });
    for (const k of ["p", "w", "l"]) drawText(String(r[k]), cols[k], y + 9, { align: "right", color });
    drawText(String(r.pts), cols.pts, y + 5, { align: "right", scale: 2, color });
    drawText((r.nrr >= 0 ? "+" : "") + r.nrr.toFixed(2), cols.nrr, y + 9, { align: "right", color: r.mine ? color : COLORS.dim });
    if (i !== through - 1) return;
    ctx.fillStyle = "#ff7a10";
    ctx.fillRect(x + 8, y + step - 1, w - 16, 1);
  });
  drawText(`TOP ${through} PLAY THE FINALS`, x + w / 2, TOP + 41 + rows.length * step, { align: "center", ...TEXT.secondary });
}

/** The next match, or how it ended: `sides` [{ name, colour }] against each other, and lines under them. */
export function drawY2kNext(title, sides, lines) {
  const [x, w] = [354, 272];
  const mid = x + w / 2;
  drawBox(x, TOP, w, 116, title);
  sides.forEach(({ name, colour }, i) => {
    const base = TOP + 38 + i * 38;
    ctx.fillStyle = colour;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(x + 1, base - 17, w - 2, 23);
    ctx.globalAlpha = 1;
    drawMetal(name, mid, base, 14, { align: "center" });
  });
  if (sides.length > 1) drawText("V", mid, TOP + 47, { align: "center", ...TEXT.highlight });
  lines.forEach((line, i) => drawText(line, mid, TOP + 88 + i * 12, { align: "center", ...TEXT.body }));
}

export function drawY2kButtons(labels, sel) {
  labels.forEach((label, i) => {
    const on = i === sel;
    drawSlab(372 - i * 3 + (on ? 6 : 0), TOP + 126 + i * 25, 246, 20, on);
    tapRow(i, 366, TOP + 124 + i * 25, 254, 25);
    drawText(label, 495 - i * 3 + (on ? 6 : 0), TOP + 133 + i * 25, { align: "center", color: on ? COLORS.white : COLORS.cream });
  });
}

/** A round's matches, two by two: { sides: [{ name, colour, score, won }], text, best (words), mine }. */
export function drawY2kResults(matches) {
  const [w, h] = [302, matches.length > 2 ? 130 : 136];
  const across = matches.length > 1 ? 2 : 1;
  matches.forEach((m, i) => {
    const x = across === 1 ? (WIDTH - w) / 2 : 14 + (i % 2) * (w + 8);
    const y = TOP + 2 + Math.floor(i / 2) * (h + 8);
    drawBox(x, y, w, h, m.mine ? "YOUR MATCH" : `MATCH ${i + 1}`);
    m.sides.forEach((s, k) => {
      const row = y + 20 + k * 27;
      drawStripe(x + 2, row, w - 4, 25, 0, m.mine && s.won);
      drawChip(x + 10, row + 8, s.colour);
      drawText(s.name, x + 28, row + 9, { color: s.won ? COLORS.white : COLORS.dim });
      drawMetal(s.score, x + w - 12, row + 18, 13, { palette: s.won ? "gold" : "silver", align: "right" });
    });
    drawText(m.text, x + w / 2, y + 82, { align: "center", ...TEXT.body });
    m.best.forEach((words, k) => drawText(words, x + w / 2, y + 97 + k * 13, { align: "center", ...TEXT.secondary }));
  });
}

/** The leading players: tables [{ title, color, rows: [{ name, club, value, more }] }], each value a bar against the most. */
export function drawY2kLeaders(tables) {
  tables.forEach(({ title, color, rows }, i) => {
    const [x, w] = [14 + i * 310, 302];
    drawBox(x, TOP, w, 274, title);
    const most = Math.max(1, ...rows.map((r) => r.value));
    rows.forEach((r, k) => {
      const y = TOP + 22 + k * 49;
      drawStripe(x + 2, y, w - 4, 47, k);
      drawMetal(String(k + 1), x + 20, y + 27, 14, { palette: k ? "silver" : "gold", align: "center" });
      drawText(r.name, x + 40, y + 7, { ...TEXT.value });
      drawText(`${r.club}   ${r.more}`, x + 40, y + 19, { ...TEXT.secondary });
      drawCells(x + 40, y + 33, 196, 7, r.value / most, { cells: 28, color });
      drawMetal(String(r.value), x + w - 12, y + 30, 16, { align: "right" });
    });
  });
}

/** Big words in the middle when there's nothing to show yet. */
export function drawY2kEmpty(words) {
  const w = textWidth(words, printed() ? 2 : 1) + 60;
  drawBox((WIDTH - w) / 2, 160, w, 40);
  drawText(words, WIDTH / 2, 173, { align: "center", ...TEXT.bigValue });
}
