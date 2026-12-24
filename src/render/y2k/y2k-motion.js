/**
 * What makes the Y2K look's screens move: a value that glides to its new place, and how long ago something appeared or
 * changed. Each is kept by name (`key`) for as long as it's on screen; seen again after a while away, it starts afresh.
 * Drawing only, on the real clock, so a paused match's panels still settle.
 */

/** Longer than this (s) between frames and it's been off the screen. */
const AWAY = 0.3;

const kept = new Map();
const clock = () => performance.now() / 1000;
const clamp = (v) => Math.min(1, Math.max(0, v));

/** What's kept for `key`, `fresh(now)` if it wasn't on just now. */
function keep(key, fresh) {
  const now = clock();
  let one = kept.get(key);
  if (!one || now - one.seen > AWAY || now < one.seen) kept.set(key, (one = { ...fresh(now), seen: now }));
  const gap = now - one.seen;
  one.seen = now;
  return { one, now, gap };
}

/** `to`, or on its way there: it closes on it by `rate` a second, starting from `from` if given. */
export function glide(key, to, { rate = 14, from = to } = {}) {
  const { one, gap } = keep(key, () => ({ value: from }));
  one.value += (to - one.value) * (1 - Math.exp(-rate * gap));
  if (Math.abs(to - one.value) < 0.001) one.value = to;
  return one.value;
}

/** How long `key` has been on the screen (s). */
export function opened(key) {
  const { one, now } = keep(key, (now) => ({ since: now }));
  return now - one.since;
}

/** `value`'s last change: { t (s ago, Infinity if it hasn't since it's been on), was }. */
export function changed(key, value) {
  const { one, now } = keep(key, () => ({ value, was: value, at: -Infinity }));
  if (one.value !== value) Object.assign(one, { was: one.value, value, at: now });
  return { t: now - one.at, was: one.was };
}

/** 0 to 1 over `time` s, quick then settling. */
export const settle = (t, time) => 1 - (1 - clamp(t / time)) ** 3;
/** 0 to 1 over `time` s, going a little past it on the way. */
export function spring(t, time) {
  const k = clamp(t / time) - 1;
  return 1 + 2.7 * k * k * k + 1.7 * k * k;
}

/** Draw a list's row `i`, the list `t` s on: each comes in from `from` px to the side and up out of nothing, just after the last. */
export function comingIn(g, t, i, draw, from = -18) {
  const k = settle(t - i * 0.028, 0.22);
  if (k >= 1) return draw();
  if (k <= 0) return;
  g.save();
  g.globalAlpha *= k;
  g.translate(from * (1 - k), 0);
  draw();
  g.restore();
}
