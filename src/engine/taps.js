import { mouse } from "./input.js";

/**
 * What on the page takes a tap (or a click). Whatever draws a button says so as it draws it, so the two can't come
 * apart, and the page's update asks what was tapped. What was drawn last is on top.
 *
 *   tapZone(x, y, w, h, { row: 2, dir: 1 })   for the page's own update to read with tapped()
 *   tapZone(x, y, w, h, { key: "Enter" })     as good as the key itself (main.js presses it)
 */
let zones = [];

/** Before each frame's drawing (main.js). */
export function clearTaps() {
  zones = [];
}

export function tapZone(x, y, w, h, what) {
  zones.push({ x, y, w, h, what });
}

/** What was tapped this frame, or null. */
export const tapped = () => (mouse.pressed ? tapAt(mouse.x, mouse.y) : null);

export const tapAt = (x, y) => zones.findLast((z) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h)?.what ?? null;

/**
 * A row of a list: a tap picks it, and moves its value on, or back if it's the left half of the value (from `from`
 * to `to`, where its arrows are). Leave those out for a row that's only pressed.
 */
export function tapRow(row, x, y, w, h, from = null, to = null) {
  tapZone(x, y, w, h, { row, dir: from === null ? 0 : 1 });
  if (from !== null) tapZone(from - 16, y, (to - from) / 2 + 16, h, { row, dir: -1 });
}
