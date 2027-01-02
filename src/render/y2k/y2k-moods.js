/**
 * What the faces are doing: a mood for what he's up to, eased from one to the next, and blinking. Only for
 * show, so it's timed by the clock on the wall.
 */

/** How far his mouth's open, how much he's smiling (0 to 1), and his brow (-1 raised to 1 frowning). By pose, or a name given by whoever draws him. */
const MOODS = {
  calm: {},
  proud: { smile: 0.4 },
  batting: { frown: 0.45 },
  bowling: { open: 0.25, frown: 0.8 },
  shout: { open: 1, frown: -0.6, loud: true },
  unmoved: { frown: 0.5 },
  appeal: { open: 1, frown: -0.9, loud: true },
  wicket: { open: 0.7, smile: 1, frown: -0.3, loud: true },
  celebrate: { open: 0.6, smile: 1, frown: -0.3, loud: true },
  huddle: { open: 0.35, smile: 1, loud: true },
  applaud: { smile: 0.6 },
  rueful: { open: 0.2, frown: 0.9 },
  bowed: { frown: 0.7 },
  run: { open: 0.3, frown: 0.2 },
  dive: { open: 0.4, frown: 0.7 },
  throw: { open: 0.2, frown: 0.6 },
  release: { open: 0.35, frown: 0.7 },
  catch: { open: 0.15, frown: -0.4 },
  take: { open: 0.15, frown: -0.4 },
  ready: { frown: 0.3 },
  keeper: { frown: 0.3 },
};

/** Four levels in one number, for the shader (y2k-face-shader.js moodOf): each a whole number up to 15. */
export function packed({ open = 0, smile = 0, shut = 0, frown = 0 }) {
  const level = (v) => Math.round(15 * Math.min(1, Math.max(0, v)));
  return level(open) + 16 * level(smile) + 256 * level(shut) + 4096 * level(frown * 0.5 + 0.5);
}

/** How long a blink takes, and the time between them (s). */
const BLINK = 0.16;
const BETWEEN = 3.1;
export function blinking(who, now) {
  const every = BETWEEN + (who % 17) * 0.13;
  const t = (now + (who % 101) * 0.37) % every;
  return t < BLINK ? Math.sin((Math.PI * t) / BLINK) ** 0.5 : 0;
}

/** Faces as last drawn, by whose they are. */
const faces = new Map();
const EASE = 9;

/** The face of number `who` (0: nobody in particular) in `mood`, `now` s on the clock. */
export function faceNow(mood, who, now) {
  const { open = 0, smile = 0, frown = 0, loud = false } = MOODS[mood] ?? MOODS.calm;
  const shout = loud ? 0.72 + 0.28 * Math.sin(now * 9 + who) : 1;
  const want = { open: open * shout, smile, frown };
  const last = who ? faces.get(who) : null;
  const k = last && now - last.now < 0.5 ? 1 - Math.exp(-EASE * Math.max(0, now - last.now)) : 1;
  const face = { now };
  for (const key of ["open", "smile", "frown"]) face[key] = k === 1 ? want[key] : last[key] + (want[key] - last[key]) * k;
  if (who) {
    if (faces.size > 200) faces.clear();
    faces.set(who, face);
  }
  return packed({ ...face, shut: blinking(who, now) });
}
