import { clamp } from "../math.js";
import { CONTACT_Z_FRONT } from "../sim/batting.js";
import { turnedBy } from "../sim/strokes.js";
import { smooth } from "./batter-blend.js";

/**
 * The striker lining up with the ball as it comes: outside off or at the stumps he stays side-on in his stance; down
 * leg he opens up, hips, shoulders and front foot (render/batter/batter-skeleton.js `open`), so the stroke through the
 * leg side has somewhere to go. The picture only: the shot's worked out from the ball and his feet (sim/).
 */

/** The ball's line (m, + the off side) where he starts to open, and where he's opened all the way: on his pads. */
const OPENS_FROM = -0.06;
const OPEN_BY = -0.27;
/** He's watched it this long (s) before he moves, and is there this long after. */
const WATCH = 0.06;
const SETTLE = 0.2;
/** He goes on what he's seen over this long (s), so a ball that jags off the pitch doesn't make him jump. */
const LOOK = 0.12;
const LOOKS = 5;
/** Open from the shot until this long after the ball's reached him (s), then back to his stance over this long. */
const HOLD = 0.35;
const BACK = 0.3;
/** Down on one knee, or facing it square: these have their own way of getting round. */
const OWN_WAY = new Set(["sweep", "reverseSweep", "ramp"]);
const OWN_WAY_FADE = 0.12;

/** Where the ball looks to be heading at ball time t: its line carried on to the bat, so one that moves late can fool him. */
export function lineSeen(samples, t) {
  let i = samples.findIndex((s) => s.t > t);
  if (i < 0) i = samples.length - 1;
  i = Math.max(1, i);
  // Past him, it's the line it came on.
  while (i > 1 && samples[i].z < CONTACT_Z_FRONT) i--;
  const [a, b] = [samples[i - 1], samples[i]];
  const along = a.z - b.z;
  return along > 0 ? a.x + ((b.x - a.x) * (a.z - CONTACT_Z_FRONT)) / along : b.x;
}

/** The front foot's lift (rig units) halfway through a full step across to leg, or back from it. */
const STEP_LIFT = 6;

/** How he's lined up at ball time t, for his pose: `open` (0 side-on, 1 all the way) and the stepping foot's lift. */
export function linedUp(scene, cur, t) {
  const open = openTo(scene, cur, t);
  if (!open) return { open, openLift: 0 };
  // Off the ground while it's moving across, or back, and down for good once he's there.
  const [out, back] = [clamp((t - WATCH) / SETTLE), clamp((t - scene.arrival("drive") - HOLD) / BACK)];
  const arc = (k) => 4 * k * (1 - k);
  return { open, openLift: STEP_LIFT * Math.min(1, open * 2) * Math.max(arc(out), arc(back)) };
}

/** How far he's opened up at ball time t: 0 side-on, 1 all the way. */
export function openTo(scene, cur, t) {
  const samples = cur?.delivery?.samples;
  if (!samples || samples.length < 2 || !(t > WATCH)) return 0;
  let line = 0;
  for (let k = 0; k < LOOKS; k++) line += lineSeen(samples, Math.max(0, t - (LOOK * k) / (LOOKS - 1))) / LOOKS;
  // Across his crease, he meets it from there.
  line -= turnedBy(cur.shot?.footwork ?? cur.footwork ?? 0);
  const ends = scene.arrival("drive") + HOLD;
  const back = 1 - smooth(clamp((t - ends) / BACK));
  const own = OWN_WAY.has(cur.swingType) ? 1 - smooth(clamp((t - cur.swingAt) / OWN_WAY_FADE)) : 1;
  return smooth(clamp((OPENS_FROM - line) / (OPENS_FROM - OPEN_BY))) * smooth(clamp((t - WATCH) / SETTLE)) * back * own;
}
