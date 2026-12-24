import { add3, cross3, dot3, length3, mul3, sub3, unit3, v3 } from "../rig/vec3.js";
import { CHEST_SHARE } from "../rig/body.js";
import { shoulderFor } from "../rig/skeleton.js";

/**
 * The striker's trunk and arms, in his rig's frame (x to the off side, y up, z up the pitch to the bowler). A
 * turn is how far round from facing the bowler he is, towards the off side: 90 is side-on, front shoulder to
 * the bowler, 0 is square to him, and below 0 he has swung round to leg.
 */

/** Which way a chest, or hips, turned `turn` (radians) faces, and which way its front shoulder, or hip, points. */
export const facingAt = (turn) => v3(Math.sin(turn), 0, Math.cos(turn));
export const frontSideAt = (turn) => v3(-Math.cos(turn), 0, Math.sin(turn));

/** The spine rounds this much of the way he leans over his toes, up to a limit, and arches a little leaning back (radians). */
const ROUND = 0.55;
const MOST_ROUND = 0.5;
const MOST_ARCH = 0.2;

/** `dir` without the part of it along `axis`, as a unit vector. */
const squareTo = (dir, axis) => unit3(sub3(dir, mul3(axis, dot3(dir, axis))), dir);

/**
 * The spine from his pelvis along `lean` (a unit vector), bending in two as the shared skeleton's does: more
 * upright below the ribs, further over above them. Gives its middle (`mid`), the base of the neck, and how the
 * chest lies: `chestUp`, `facing` and `side` (towards his front shoulder).
 */
export function batterTrunk(pelvis, lean, turn, size) {
  const ahead = squareTo(facingAt(turn), lean);
  const over = Math.asin(Math.max(-1, Math.min(1, dot3(lean, facingAt(turn)))));
  const bend = Math.max(-MOST_ARCH, Math.min(MOST_ROUND, over * ROUND));
  const tilt = (a) => unit3(add3(mul3(lean, Math.cos(a)), mul3(ahead, Math.sin(a))));
  const mid = add3(pelvis, mul3(tilt(-bend / 2), size.spine * CHEST_SHARE));
  const chestUp = tilt(bend / 2);
  const neck = add3(mid, mul3(chestUp, size.spine * (1 - CHEST_SHARE)));
  return { mid, neck, chestUp, facing: squareTo(facingAt(turn), chestUp), side: squareTo(frontSideAt(turn), chestUp) };
}

/** Both shoulders, each riding on its collarbone towards its hand as the shared skeleton's do. */
export function batterShoulders(t, topHand, bottomHand, size) {
  const across = mul3(t.side, -1);
  const shared = {
    neck: t.neck,
    chestUp: t.chestUp,
    facing: t.facing,
    across,
    shoulderL: add3(t.neck, mul3(t.side, size.shoulderHalf)),
    shoulderR: add3(t.neck, mul3(across, size.shoulderHalf)),
  };
  const body = { k: size.metre, shoulderHalf: size.shoulderHalf };
  return { front: shoulderFor(shared, -1, topHand, body), back: shoulderFor(shared, 1, bottomHand, body) };
}

/** How much room his body takes up round the spine (rig units): a wrist stays this far in front of it. */
const GIRTH = 8;

/** A wrist brought clear of his own chest and stomach: pushed out the way he's facing if it would be inside. */
export function clearOfBody(t, pelvis, wrist) {
  const spine = sub3(t.neck, pelvis);
  const k = Math.max(0, Math.min(1, dot3(sub3(wrist, pelvis), spine) / dot3(spine, spine)));
  const off = sub3(wrist, add3(pelvis, mul3(spine, k)));
  const inside = GIRTH - length3(off);
  if (inside <= 0) return wrist;
  return add3(wrist, mul3(t.facing, inside));
}

/** `d` turned by the shortest rotation that takes the unit vector `from` to `to`. */
function carried(d, from, to) {
  const axis = cross3(from, to);
  const once = cross3(axis, d);
  return add3(add3(d, once), mul3(cross3(axis, once), 1 / Math.max(0.05, 1 + dot3(from, to))));
}

/** Where an arm hangs easily in front of him, in his chest's frame: [towards his front side, up, ahead]. */
const EASY = [0, -0.55, 0.83];
/** Which way the elbows point there: the front one out to the bowler and up, the back one tucked in and down. */
const FRONT_ELBOW = [0.9, 0.36, 0.24];
const BACK_ELBOW = [-0.75, -0.55, -0.36];

/**
 * Which way each elbow points for arms reaching along `frontReach` and `backReach`: as it does with the arm hung
 * easily in front of him, turned as the arm turns from there. So an elbow never whips round as his hands cross
 * him (it could only do so with an arm straight up behind his back).
 */
export function elbowWays(t, frontReach, backReach) {
  const inChest = ([side, up, ahead]) => add3(add3(mul3(t.side, side), mul3(t.chestUp, up)), mul3(t.facing, ahead));
  const easy = unit3(inChest(EASY));
  return {
    front: carried(inChest(FRONT_ELBOW), easy, unit3(frontReach)),
    back: carried(inChest(BACK_ELBOW), easy, unit3(backReach)),
  };
}
