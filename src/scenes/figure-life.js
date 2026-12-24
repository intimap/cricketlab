import { clamp } from "../math.js";
import { eased, strideCount } from "../render/rig/figure-blend.js";
import { strideOf } from "../render/rig/figure-gait.js";
import { risen, RUN_ON } from "../render/rig/figure-life.js";
import { wearing } from "../render/rig/cloth.js";
import { sampleAtTime } from "../sim/delivery.js";

/**
 * What time it is for each figure on the ground: his own place in his breathing, how many strides he's run, how far
 * up the keeper has come with the ball. Presentation only, shared by the poster (scenes/wide-cast.js, close-cast.js,
 * poster-view.js) and the pixel wide view (scenes/match-wide.js).
 */

/** How the fielders stand about, by where they are in the side: mostly arms by their sides, some hands on hips. */
const RESTS = ["sides", "hips", "sides", "sides", "hips"];

/** Someone not going anywhere: `i` is his number, so no two breathe or shift their weight together. */
export const idling = (scene, i) => ({ phase: scene.now + i * 2.37, rest: RESTS[i % RESTS.length] });

/** A fielder with the ball in play, eased out of what he was doing before (render/rig/figure-blend.js). */
export function flowing(scene, f, one) {
  const key = `fielder${f.idx}`;
  return eased(key, scene.now, { ...one, own: strideOf(one.kit), kit: wearing(one.kit, key, scene.now) });
}

/** Strides run by now, in his own rhythm: about two a second, a touch quicker flat out. */
export function stridesOf(scene, f, kit) {
  const rate = (1.8 + 0.06 * (f.curSpeed ?? 0)) * strideOf(kit).cadence;
  return strideCount(`fielder${f.idx}`, scene.now, rate, f.idx * 0.37);
}

/** A batter's strides running between the wickets. */
export const runnerStrides = (scene, i, kit) => strideCount(`runner${i}`, scene.now, 3.5 * strideOf(kit).cadence, i);

/** How a fielder enjoys a wicket, and since when: the bowler (who's had his run by now) leaps, the rest vary. */
export function celebrating(scene, f, since) {
  if (f.role === "bowler") return { pose: "wicket", phase: RUN_ON + since };
  return { pose: "celebrate", phase: scene.now + f.idx * 0.21, rest: f.idx % 3 };
}

/** The ball this far (m) from the stumps, the keeper starts to rise; this near, he's up. Less for a spinner's. */
const RISE_FROM = 11;
const RISE_BY = 1.5;
const TO_SPIN = 0.55;

/** The keeper: down behind the stumps, coming up with the ball as it arrives, and up while it's in play. */
export function keeping(scene, i = 0) {
  const { cur } = scene;
  let up = 0;
  if (cur?.delivery && scene.phase !== "runup") {
    if (cur.contactDone) up = 1;
    else {
      const { samples } = cur.delivery;
      const { z } = sampleAtTime(samples, Math.min(cur.t, samples.at(-1).t));
      up = clamp((RISE_FROM - z) / (RISE_FROM - RISE_BY));
      up *= up * (3 - 2 * up);
    }
  }
  return { pose: "keeper", phase: scene.now + i, tweak: risen(up * (scene.spinner ? TO_SPIN : 1)) };
}
