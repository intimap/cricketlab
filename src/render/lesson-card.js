import { COLORS, HEIGHT, WIDTH, drawPanel, fillRect, strokeEllipse } from "../engine/screen.js";
import { drawText, textWidth, wrapText } from "../engine/text.js";
import { capHeight, capWidth, drawKeyCap } from "./key-cap.js";
import { drawPanelTitle } from "./panel-title.js";
import { drawStrip, HUD_Y } from "./score-bar.js";
import { TEXT } from "./text-styles.js";

/**
 * What a lesson puts over the match: the coach's card on the left with the step and its controls, the word and the
 * key at the moment itself, the strip along the bottom, and the page at the end. Drawn from what it's given.
 */

const CARD = { x: 6, y: 50, w: 196, right: 438 };
const LINE = 11;

/** `card`: { title, words, caps: [{ cap, down, done }], result: { text, ok } or null, offer (words), right (which side) }. */
export function drawLessonCard({ title, words, caps, result, offer, right }) {
  const lines = wrapText(words, 30);
  const rows = capRows(caps);
  const h = 30 + lines.length * LINE + rows.length * 23 + (result ? 17 : 0) + (offer ? 14 : 0);
  const { y, w } = CARD;
  const x = right ? CARD.right : CARD.x;
  drawPanel(x, y, w, h, "rgba(10,28,18,0.92)", result ? (result.ok ? COLORS.mint : COLORS.red) : COLORS.gold2);
  drawPanelTitle(title, x + 9, y + 7, { align: "left" });
  let top = y + 27;
  for (const line of lines) {
    drawText(line, x + 9, top, { ...TEXT.body });
    top += LINE;
  }
  top += 2;
  for (const row of rows) {
    let left = x + 9;
    for (const c of row) {
      drawKeyCap(c.cap, left, top, c);
      left += capWidth(c.cap) + 6;
    }
    top += 23;
  }
  if (result) {
    drawText(result.text, x + 9, top + 3, { ...(result.ok ? TEXT.good : TEXT.bad) });
    top += 17;
  }
  if (offer) drawText(offer, x + 9, top + 2, { ...TEXT.cta });
}

/** The caps in rows that fit the card. */
function capRows(caps) {
  const rows = [];
  let left = Infinity;
  for (const c of caps) {
    const w = capWidth(c.cap) + 6;
    if (left + w > CARD.w - 12) {
      rows.push([]);
      left = 0;
    }
    rows[rows.length - 1].push(c);
    left += w;
  }
  return rows;
}

const CUE_Y = 72;
/** The ring starts closing on the key this long (s) before its moment, from this far out (px). */
export const RING_FROM = 0.6;
const RING_OUT = 46;

/**
 * The moment: `word` and the key over the play. `due` (s) before it a ring closes on the key; `held`, play has stopped
 * for it. `t` blinks it.
 */
export function drawLessonCue({ word, cap, due, held, down }, t) {
  if (due > RING_FROM) return;
  const x = WIDTH / 2 + 30;
  const [w, h] = [capWidth(cap, 2), capHeight(2)];
  if (held) {
    drawText(word, x, CUE_Y - 24, { align: "center", scale: 2, outline: COLORS.shade, color: COLORS.gold });
    const beat = 3 + 3 * Math.sin(t * 7);
    ring(x, CUE_Y + h / 2, w / 2 + 6 + beat, h / 2 + 6 + beat, COLORS.gold);
  } else {
    const k = Math.max(0, due) / RING_FROM;
    ring(x, CUE_Y + h / 2, w / 2 + 4 + k * RING_OUT, h / 2 + 4 + k * RING_OUT, k > 0.12 ? COLORS.cream : COLORS.gold);
  }
  drawKeyCap(cap, x - w / 2, CUE_Y, { scale: 2, down });
}

function ring(x, y, rx, ry, color) {
  strokeEllipse(x, y, rx + 1, ry + 1, COLORS.shade);
  strokeEllipse(x, y, rx, ry, color);
}

/** Where to aim: a ring round `p` on the pitch, `s` its size there; lit once the cross is in it. */
export function drawAimRing(p, s, on, t) {
  const r = (on ? 1 : 1 + 0.12 * Math.sin(t * 5)) * s;
  ring(p.x, p.y, r, r * 0.42, on ? COLORS.mint : COLORS.gold);
}

/** Along the bottom: the lesson, a pip for each step (and the goes at this one), and the way out. */
export function drawLessonStrip({ name, step, steps, hits, need, line, menu }) {
  drawStrip();
  const y = HUD_Y + 6;
  drawText(name, 10, y, { ...TEXT.highlight });
  const [size, gap] = [9, 5];
  let x = WIDTH / 2 - (steps * (size + gap) - gap) / 2;
  for (let i = 0; i < steps; i++) {
    fillRect(x, y, size, 6, i < step ? COLORS.mint : i === step ? COLORS.gold : COLORS.grey);
    x += size + gap;
  }
  if (need > 1) drawText(`${hits} OF ${need}`, x + 8, y, { ...TEXT.secondary });
  drawText(menu, WIDTH - 10, y, { align: "right", ...TEXT.hint });
  drawText(line, WIDTH / 2, HUD_Y + 24, { align: "center", ...TEXT.body });
}

/** The lesson's over: what was done, and what's next. `rows`: [label, picked]. */
export const END_BOX = { x: 160, y: 96, w: 320, row: 20 };
export function drawLessonEnd({ title, words, rows, foot }) {
  fillRect(0, 0, WIDTH, HEIGHT, "rgba(0,0,0,0.5)");
  const { x, y, w, row } = END_BOX;
  const lines = wrapText(words, 48);
  const top = y + 40 + lines.length * LINE;
  drawPanel(x, y, w, top - y + rows.length * row + 24, COLORS.green, COLORS.gold2);
  drawPanelTitle(title, WIDTH / 2, y + 12);
  lines.forEach((line, i) => drawText(line, WIDTH / 2, y + 36 + i * LINE, { align: "center", ...TEXT.body }));
  drawChoices(rows, top);
  drawText(foot, WIDTH / 2, top + rows.length * row + 10, { align: "center", ...TEXT.hint });
}

/** A choice to a row, down the middle; the picked one lit. Shared with the first-visit box (scenes/welcome.js). */
export function drawChoices(rows, top) {
  rows.forEach(([label, on], i) => {
    const w = Math.max(150, textWidth(label) + 30);
    fillRect(WIDTH / 2 - w / 2, top + i * END_BOX.row, w, END_BOX.row - 3, on ? "#24563a" : "#14301f");
    drawText(label, WIDTH / 2, top + 5 + i * END_BOX.row, { align: "center", color: on ? COLORS.gold : COLORS.cream });
  });
}

/** Which of `n` choices from `top` is under (x, y), or -1. */
export function choiceAt(x, y, top, n) {
  if (Math.abs(x - WIDTH / 2) > 90) return -1;
  const i = Math.floor((y - top) / END_BOX.row);
  return i >= 0 && i < n ? i : -1;
}
/** Where the end page's choices start, for its words. */
export const endChoicesTop = (words) => END_BOX.y + 40 + wrapText(words, 48).length * LINE;
