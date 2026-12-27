import { clamp } from "../math.js";
import { bigBallMood } from "./big-ball.js";

/**
 * How the crowd in the ground is behaving (render/y2k/y2k-crowd-shader.js): a few on their feet at any time, more as a
 * shot goes up, all of them for a six or a wicket, settling again after; and a Mexican wave when it's quiet.
 * Presentation only.
 */

/** Seconds to get to their feet, and to sit back down. */
const RISE = 0.3;
const SETTLE = 2.4;
/** A wave goes round in the over before every this many, once round in this long (s). */
const WAVE_EVERY = 5;
const WAVE_ROUND = 11;

let now = 0;
let excited = 0;
let wave = null;

/** How excited they'd be (0..1) if it stayed like this. */
function mood(scene) {
  const { cur, phase, phaseT } = scene;
  const rec = cur?.done?.rec;
  if (scene.replaying) return 0.3;
  const big = bigBallMood(scene);
  if (big !== null) return big;
  if (phase === "after" && rec?.wicket) return phaseT < 3.5 ? 1 : 0.6;
  if (phase === "after" && rec?.boundary) return rec.boundary === 6 ? 1 : 0.75;
  if (phase === "walkout") return 0.35;
  if (phase === "runup") return 0.12;
  const live = cur?.contactDone && cur.play?.live;
  if (!live) return 0.05;
  // In the air, or running for the rope.
  const { x, y, z } = live.ball.pos;
  if (y > 4) return clamp(0.2 + y / 40, 0, 0.6);
  return live.ball.held < 0 && Math.hypot(x, z - 10) > 45 ? 0.45 : 0.12;
}

/** { clock, excited, wave: [how far round (radians), how high (0..1)] } for the printer's view. */
export function crowdLife(scene) {
  const dt = clamp(scene.now - now, 0, 0.1);
  now = scene.now;
  const to = mood(scene);
  excited += (to - excited) * (1 - Math.exp(-dt / (to > excited ? RISE : SETTLE)));
  const over = scene.inn?.overNo ?? 0;
  if (over % WAVE_EVERY === WAVE_EVERY - 1 && wave?.over !== over && !scene.replaying) wave = { over, since: now };
  const round = wave ? (now - wave.since) / WAVE_ROUND : 1;
  // It starts and dies away in one part of the ground.
  const high = round >= 0 && round < 1 ? Math.min(1, round * 8, (1 - round) * 8) : 0;
  return { clock: now, excited, wave: [round * Math.PI * 2 - Math.PI, high] };
}
