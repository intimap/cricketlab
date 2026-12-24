import { add3, sub3, mul3, unit3, dot3, v3 } from "./vec3.js";

/**
 * The hands and feet beyond the wrists and ankles (rig/skeleton.js): where the fingers reach, and the
 * heel, ball and toes of each foot. A planted foot lies flat; a lifted one hangs off the shin, relaxed,
 * and rolls flat again as it comes down; neither heel, ball, toes nor fingers ever go under the turf.
 */

const UP = v3(0, 1, 0);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const RAD = Math.PI / 180;

/** `v` turned `deg` about the vertical (towards +x from -z, as rig/skeleton.js forwardAt turns). */
export function turnY(v, deg) {
  const c = Math.cos(deg * RAD);
  const s = Math.sin(deg * RAD);
  return v3(v.x * c - v.z * s, v.y, v.x * s + v.z * c);
}

/** `a` tipped `deg` towards `b` (both unit, at right angles). */
const tip = (a, b, deg) => unit3(add3(mul3(a, Math.cos(deg * RAD)), mul3(b, Math.sin(deg * RAD))));

/** How far a lifted foot points its toes past square to the shin, relaxed (degrees). */
const RELAXED = 22;
/** How high (m) a foot is before it hangs free of the ground rather than lying flat. */
const LIFTED = 0.15;

/**
 * A foot: heel, ball and toe tip from its ankle. `heading` is the way the foot points along the ground
 * (unit, level), `lift` how high its target is off the ground (m), `point` extra toe-down (degrees, a dive's
 * pointed feet or a push-off), the knee and ankle for the shin it hangs from, `body` for the sizes.
 */
export function footOf(knee, ankle, heading, lift, point, body) {
  const shin = unit3(sub3(ankle, knee));
  // Off the front of the shin whichever way that has turned (down as his heel kicks up behind him, and back under
  // him past that), or square to it towards the heading for a shin out sideways; then relaxed a little toes-down.
  const fore = dot3(heading, shin);
  const aside = Math.max(0, 1 - fore * fore - shin.y * shin.y);
  const front = add3(mul3(heading, -shin.y), mul3(UP, fore));
  const square = add3(front, mul3(sub3(heading, mul3(shin, fore)), aside));
  const hanging = dot3(square, square) > 1e-6 ? tip(unit3(square), shin, RELAXED) : heading;
  const grounded = 1 - clamp01(lift / LIFTED);
  const along = unit3(add3(mul3(hanging, 1 - grounded), mul3(heading, grounded)), heading);
  return placeFoot(ankle, along, heading, body, point);
}

/**
 * The foot's three points for a direction along it, pointed `point` degrees further down, then tipped back up as far as it must be so neither the heel
 * nor the ball goes under the turf (worked out exactly, so a planted foot lies dead flat).
 */
function placeFoot(ankle, along, heading, body, point) {
  // Pointing down past straight, his toes are behind his heel, but it's still the same way round.
  const past = dot3(along, heading) < 0 ? -1 : 1;
  const flat = unit3(add3(mul3(v3(along.x, 0, along.z), past), mul3(heading, 0.15)), heading);
  // How far the toes point down below level, and the range that keeps the heel and the ball on top.
  let pitch = Math.atan2(-along.y, past * Math.hypot(along.x, along.z)) + point * RAD;
  const h = ankle.y;
  const { ankle: depth, ball, heel } = body;
  const toBall = Math.hypot(depth, ball);
  const toHeel = Math.hypot(depth, heel);
  const most = h < toBall ? Math.asin(h / toBall) - Math.atan2(depth, ball) : Infinity;
  const least = h < toHeel ? Math.acos(h / toHeel) - Math.atan2(heel, depth) : -Infinity;
  pitch = least > most ? (least + most) / 2 : Math.min(most, Math.max(least, pitch));
  const dir = add3(mul3(flat, Math.cos(pitch)), v3(0, -Math.sin(pitch), 0));
  const sole = mul3(add3(mul3(flat, Math.sin(pitch)), v3(0, Math.cos(pitch), 0)), -depth);
  const heelAt = add3(add3(ankle, mul3(dir, -heel)), sole);
  const ballAt = add3(add3(ankle, mul3(dir, ball)), sole);
  // The toes bend up at the ball rather than go under.
  const toe = add3(ballAt, mul3(dir, body.toes));
  return { heel: heelAt, ball: ballAt, toe: toe.y < 0 ? { ...toe, y: 0 } : toe };
}

/** How much of the hand's length the fingers reach, relaxed and a little curled. */
const CURL = 0.78;

/**
 * Where the fingers reach from the wrist: along the forearm, drawn towards `bias` ([x, y, z, weight]: a
 * direction in the skeleton's frame and how much it pulls: hanging fingers droop, a catcher's point up).
 */
export function fingersOf(elbow, hand, bias, body) {
  const forearm = unit3(sub3(hand, elbow));
  const [x, y, z, w] = bias ?? [0, -1, 0, 0.2];
  const dir = unit3(add3(mul3(forearm, 1 - w), mul3(unit3(v3(x, y, z)), w)), forearm);
  const tipAt = add3(hand, mul3(dir, body.hand * CURL));
  return tipAt.y < 0 ? { ...tipAt, y: 0 } : tipAt;
}
