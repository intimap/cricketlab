import { WIDTH } from "../engine/screen.js";
import { drawText, textWidth } from "../engine/text.js";
import { COMMENTATORS } from "../sim/commentators.js";
import { sentenceCase } from "./commentary-case.js";
import { TEXT } from "./text-styles.js";
import { callerBust, drawBustHead } from "./y2k/y2k-busts.js";
import { drawPosterHead } from "./poster/poster-badges.js";

/**
 * The HUD's bottom line: the over's caller calling the ball as it happens (scenes/booth-beats.js), with his
 * little head and surname in front. `call` = { who, text, from, t0 }: `from` characters were already on
 * screen at time t0, and the rest type themselves out.
 */

const X = 4;
const HEAD = 10;
/** Characters a second: brisk enough to keep up with the ball. */
export const CALL_RATE = 60;

export const surnameOf = (who) => COMMENTATORS[who].name.split(" ").pop();
const textX = (who) => X + HEAD + 4 + textWidth(surnameOf(who)) + 6;
/** Room for the call itself, after the longest surname. */
const ROOM = WIDTH - 4 - Math.max(...COMMENTATORS.map((_, who) => textX(who)));

/** Does this call fit the line? */
export const fitsHud = (text) => textWidth(String(text).toUpperCase()) <= ROOM;

/** How much of the call is on screen at `now`. */
export const shownOf = (call, now) =>
  Math.min(call.text.length, (call.from ?? 0) + Math.max(0, Math.floor((now - call.t0) * CALL_RATE)));

/** A 10x10 head from the commentator's portrait colours; the mouth moves while he talks. */
function drawHead(id, x, y, talking, now) {
  const open = talking && Math.sin(now * 31) + Math.sin(now * 19.7) > 0;
  if (drawBustHead(callerBust(id), x, y, HEAD, open ? 2 : 0)) return;
  return drawPosterHead(id, x, y, open);
}

/** Draw the call on the line at height y. */
export function drawCallLine(call, now, y) {
  const shown = shownOf(call, now);
  drawHead(COMMENTATORS[call.who].id, X, y - 2, shown < call.text.length, now);
  drawText(surnameOf(call.who), X + HEAD + 4, y, { ...TEXT.highlight });
  drawText(sentenceCase(call.text).slice(0, shown), textX(call.who), y, { ...TEXT.body, cased: true });
}

/**
 * The box's chat on the same line, a stretch at a time as it's said, as subtitles are: the piece of `call` on air after
 * `spoken` of its characters, as a call for drawCallLine at `now`.
 */
export function captionOf(call, spoken, now) {
  let from = 0;
  let piece = "";
  for (const word of call.text.split(" ")) {
    const longer = piece ? `${piece} ${word}` : word;
    if (piece && !fitsHud(longer)) {
      if (spoken < from + piece.length + 1) break;
      from += piece.length + 1;
      piece = word;
    } else piece = longer;
  }
  // (As much of it shown as has been said.)
  return { who: call.who, text: piece, from: Math.max(0, spoken - from), t0: now };
}
