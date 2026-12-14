import { CHEST_SHARE } from "../rig/body.js";
import { drawHand } from "../rig/figure-body.js";
import { drawFigureParts, figureParts, figurePen } from "../rig/figure-draw.js";
import { JOINTS } from "../rig/skeleton.js";
import { add3, cross3, dot3, mix3, mul3, sub3, unit3, v3 } from "../rig/vec3.js";
import { RIG_DEPTH_RISE, UNITS_PER_METRE, footPoints } from "./batter-skeleton.js";

/**
 * The striker in the same drawing as every other figure (render/rig/figure-draw.js): shaped and shaded from
 * the sun's side, with pads, boots, batting gloves and a helmet, outlined a shade darker than his kit. He
 * keeps his own skeleton and strokes (batter-skeleton.js); this turns it into the shared one and draws his
 * own bat (bat.js) in with him.
 */

/**
 * Where he looks: up the pitch at the bowler, a little down and turned a touch to the off side, so from
 * behind the edge of his helmet's grille shows past it (the shared frame's -x is his rig's off side).
 */
const LOOK = unit3(v3(-0.45, -0.3, 1));
/** How far each glove reaches back over the wrist from its grip on the handle, and on past it (m). */
const GLOVE_BACK = 0.045;
const GLOVE_ON = 0.055;
/** How much his head stays upright as his neck leans with a stroke. */
const HEAD_KEEP = 0.6;

/** The part of `dir` square to `axis`, as a unit vector (`fallback` if they line up). */
function squareTo(dir, axis, fallback) {
  const a = unit3(axis);
  return unit3(sub3(dir, mul3(a, dot3(dir, a))), fallback);
}

/**
 * His solved skeleton (rig units, x to the off side seen from behind, y up, z up the pitch) as the shared
 * skeleton: metres with his right as +x (the shared skeleton's right-handed frame), a right-hander's front
 * side his left; the directions his trunk and head are shaped by; and each glove's wrist and fingers either
 * side of its grip, so the glove closes round the handle.
 */
export function batterFigure(sk) {
  const m = (p) => v3(-p.x / UNITS_PER_METRE, p.y / UNITS_PER_METRE, p.z / UNITS_PER_METRE);
  const pelvis = m(sk.pelvis);
  // His spine is one piece, pelvis to the top of his chest (the shared skeleton's neck).
  const neck = m(sk.chest);
  const f = { pelvis, chest: mix3(pelvis, neck, CHEST_SHARE), neck, head: m(sk.head) };
  for (const [side, name] of [
    ["L", "front"],
    ["R", "back"],
  ]) {
    Object.assign(f, {
      [`hip${side}`]: m(sk[`${name}Hip`]),
      [`knee${side}`]: m(sk[`${name}Knee`]),
      [`ankle${side}`]: m(sk[`${name}Foot`]),
      [`shoulder${side}`]: m(sk[`${name}Shoulder`]),
      [`elbow${side}`]: m(sk[`${name}Elbow`]),
    });
    const foot = footPoints(sk, name);
    Object.assign(f, { [`heel${side}`]: m(foot.heel), [`ball${side}`]: m(foot.ball), [`toe${side}`]: m(foot.toe) });
    const grip = m(sk[name === "front" ? "topHand" : "bottomHand"]);
    const along = unit3(sub3(grip, f[`elbow${side}`]));
    f[`hand${side}`] = sub3(grip, mul3(along, GLOVE_BACK));
    f[`fingers${side}`] = add3(grip, mul3(along, GLOVE_ON));
  }
  const up = unit3(sub3(neck, pelvis));
  f.up = up;
  f.chestUp = up;
  f.neckUp = unit3(sub3(f.head, neck), up);
  // Which way his trunk faces. His clips author depth for what covers what (his arms over his back seen
  // from behind), not for the way his chest points, so the turn is read with his shoulders' and hips' depth
  // mirrored: in his guard he shows his back and number from behind and his chest from the bowler's end, and
  // a pull or a cut turns his chest to the leg side or the off side as it should.
  // (The trunk's rings still lie along his shoulders and hips as they are.)
  const facingOf = (left, right) => {
    const ahead = cross3(up, squareTo(sub3(right, left), up, v3(1, 0, 0)));
    return squareTo(v3(ahead.x, ahead.y, -ahead.z), up, v3(0, 0, 1));
  };
  f.across = squareTo(sub3(f.shoulderR, f.shoulderL), up, v3(1, 0, 0));
  f.facing = facingOf(f.shoulderL, f.shoulderR);
  f.hipFacing = facingOf(f.hipL, f.hipR);
  f.headUp = unit3(add3(mul3(f.neckUp, 1 - HEAD_KEEP), v3(0, HEAD_KEEP, 0)));
  f.headFacing = squareTo(LOOK, f.headUp, f.facing);
  return f;
}

/**
 * Draw him from his solved skeleton `sk`. place: { x, y } the screen point of his rig's origin, scale (pixels
 * per rig unit), mx (-1 to draw him mirrored: face on, or a left-hander), away (+1 seen from behind, -1 from
 * the bowler's end). bat: { draw, behind (under him, not over), points (its corners on screen) }.
 * His gloves go on last, round the handle.
 */
export function drawBatterFigure(sk, kit, place, bat) {
  const f = batterFigure(sk);
  const view = {
    root: { x: place.x, y: place.y },
    ppm: place.scale * UNITS_PER_METRE,
    line: 0,
    sx: place.mx,
    away: place.away,
    anchor: v3(0, 0, 0),
    rise: RIG_DEPTH_RISE,
  };
  const pen = figurePen(f, kit, view, { bat: true });
  const parts = figureParts(pen, { headwear: "helmet", hands: false });
  // Over everything but his gloves, unless the stroke has taken it round behind him.
  parts.push({ d: bat.behind ? Infinity : -1e6, draw: bat.draw });
  parts.push({ d: -2e6, draw: () => ["L", "R"].forEach((side) => drawHand(pen, side)) });
  const points = [...JOINTS.map((name) => pen.screen(f[name])), ...bat.points];
  drawFigureParts(pen, parts, points);
}
