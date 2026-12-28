import { safeBoothCalls } from "../sim/booth-policy.js";
import { drawPanel } from "../engine/screen.js";
import { drawText, wrapText } from "../engine/text.js";
import { COMMENTATORS } from "../sim/commentators.js";
import { HUD_Y } from "./hud.js";
import { sentenceCase } from "./commentary-case.js";
import { TEXT } from "./text-styles.js";
import { callerBust, drawBust } from "./y2k/y2k-busts.js";
import { drawPosterPortrait } from "./poster/poster-badges.js";

const BOX_W = 252;
const BOX_H = 52;
const BOX_X = 4;
const BOX_Y = HUD_Y - BOX_H - 2;
const SLIDE = 0.22;
/** Characters spoken per second; the mouth moves while the text is still coming. */
const TALK_RATE = 30;
const HOLD = 1.6;
const LINE_CHARS = 32;

/** A 40x40 head-and-shoulders portrait; mouth 0 = closed, 1 = half, 2 = open. */
export function drawPortrait(id, x, y, mouth) {
  if (drawBust(callerBust(id), x, y, 40, mouth)) return;
  return drawPosterPortrait(id, x, y, mouth);
}

/**
 * How long a scheduled call stays up. A call can carry on one already on screen (`cont`: no slide in,
 * and `from` characters already said), or stay `open`, held until the rest of the sentence arrives.
 */
export function callDuration(call) {
  if (call.open) return Infinity;
  return (call.cont ? 0 : SLIDE) + (call.text.length - (call.from ?? 0)) / TALK_RATE + HOLD + SLIDE;
}

/** The commentary popup, bottom-left above the HUD. `call` = { who, text, t0 }. */
function drawCall(call, now) {
  const t = now - call.t0;
  const total = callDuration(call);
  if (t < 0 || t > total) return;
  const slideIn = call.cont ? 1 : Math.min(1, t / SLIDE);
  const slideOut = Math.min(1, (total - t) / SLIDE);
  const ease = (k) => 1 - (1 - k) * (1 - k);
  const x = Math.round(BOX_X - (BOX_W + 8) * (1 - ease(Math.min(slideIn, slideOut))));
  const y = BOX_Y;
  const voice = COMMENTATORS[call.who];

  drawPanel(x, y, BOX_W, BOX_H, "#10241a");
  const spoken = (call.from ?? 0) + Math.max(0, Math.floor((t - (call.cont ? 0 : SLIDE)) * TALK_RATE));
  const talking = spoken < call.text.length;
  // Jaw flaps irregularly while talking, closed once he's finished.
  const flap = Math.sin(t * 31) + Math.sin(t * 19.7);
  const mouth = !talking || (!call.cont && t < SLIDE) ? 0 : flap > 0.6 ? 2 : flap > -0.4 ? 1 : 0;
  drawPortrait(voice.id, x + 6, y + 6, mouth);

  // The name in plain white, so the gold and green stay with the big calls.
  drawText(voice.name, x + 52, y + 5, { ...TEXT.value });
  // Wrap the whole line first so words don't jump about as they're revealed.
  let left = spoken;
  wrapText(sentenceCase(call.text), LINE_CHARS, true)
    .slice(0, 4)
    .forEach((line, i) => {
      const shown = line.slice(0, Math.max(0, left));
      left -= line.length + 1;
      if (shown) drawText(shown, x + 52, y + 16 + i * 9, { ...TEXT.body, cased: true });
    });
}

/** Does this line fit the box without being cut off? */
export const fitsBox = (text) => wrapText(sentenceCase(text), LINE_CHARS, true).length <= 4;

/** Lay a list of { who, text } calls end to end from time `t0`. */
export function scheduleCalls(calls, t0) {
  let at = t0;
  return calls.map((c) => {
    const call = { ...c, t0: at };
    at += callDuration(call);
    return call;
  });
}

/** Whichever of them is on air, and how many characters of it have been said: { call, spoken }, or null. */
export function onAir(calls, now, hpd = "") {
  const call = safeBoothCalls(calls ?? [], hpd, fitsBox).find((c) => now >= c.t0 && now - c.t0 <= callDuration(c));
  if (!call) return null;
  const spoken = Math.floor((now - call.t0 - (call.cont ? 0 : SLIDE)) * TALK_RATE);
  return { call, spoken: Math.min(call.text.length, (call.from ?? 0) + Math.max(0, spoken)) };
}

/** Draw whichever of the scheduled calls is on air. */
export function drawBooth(calls, now, hpd = "") {
  for (const call of safeBoothCalls(calls, hpd, fitsBox)) drawCall(call, now);
}

/** Whether any scheduled call is on screen. */
export function boothShowing(calls, now) {
  return !!calls && calls.some((c) => now >= c.t0 && now - c.t0 <= callDuration(c));
}
