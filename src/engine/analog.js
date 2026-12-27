import { shareSince } from "./input.js";

/**
 * A second analog stick, for a scene that wants how far as well as which way: a gamepad's right stick
 * (engine/gamepad.js) or the touch screen's second stick (engine/touch.js). Unlike the arrows it isn't
 * turned into keys. x is right and y is down, each -1..1; the source pushed furthest wins.
 */

const sources = new Map();
const present = new Set();

/** Where the stick's been since the last frame, [{ x, y, at (ms) }]: a flick can be out and back between two. */
let trail = [];
/** (No screen's so slow it needs more.) */
const LONGEST = 200;
function moved(at) {
  const now = secondStick();
  const last = trail.at(-1);
  if (trail.length < LONGEST && !(last && last.x === now.x && last.y === now.y)) trail.push({ ...now, at });
}

/** A source's stick, as it is at `at` (engine/input.js eventTime). */
export function setStick(source, x, y, at = performance.now()) {
  sources.set(source, { x, y });
  moved(at);
}

/** A source let go (or gone). */
export function clearStick(source, at = performance.now()) {
  if (sources.delete(source)) moved(at);
}

/** The second stick through this frame, oldest first, ending as it is now: [{ x, y, share }] (share: shareSince). */
export const stickTrail = () => [
  ...trail.map(({ x, y, at }) => ({ x, y, share: shareSince(at) })),
  { ...secondStick(), share: 0 },
];
export const endStickFrame = () => (trail = []);

/** Whether a source with a second stick is there (a pad with a right stick, the touch stick). */
export function setStickPresent(source, on) {
  if (on) present.add(source);
  else present.delete(source);
}

export const hasSecondStick = () => present.size > 0;

/** The second stick now: { x, y }, centred when nothing's pushing it. */
export function secondStick() {
  let best = { x: 0, y: 0 };
  for (const s of sources.values()) if (Math.hypot(s.x, s.y) > Math.hypot(best.x, best.y)) best = s;
  return best;
}
