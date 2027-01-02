import { add3, cross3, dot3, length3, mul3, sub3, unit3, v3 } from "../rig/vec3.js";

/**
 * How the models (assets/models/y2k-people.glb) follow the shared skeleton: a bone for each part of him,
 * each turned and stretched from where it lay when the model was built (tools/blender/skeleton.py, the same numbers) to
 * where his joints are now. A limb turns the shortest way from its parent, so nothing twists.
 */

const D = v3(Math.SQRT1_2, -Math.SQRT1_2, 0);
const along = (a, d, k) => add3(a, mul3(d, k));
const SHOULDER = v3(0.197, 1.505, -0.01);
const ELBOW = along(SHOULDER, D, 0.305);
const HAND = along(ELBOW, D, 0.344);
/** The right side as built; the left is its mirror image. */
const REST = {
  pelvis: v3(0, 0.98, 0),
  chest: v3(0, 1.277, 0),
  neck: v3(0, 1.52, -0.012),
  head: v3(0, 1.716, -0.045),
  shoulder: SHOULDER,
  elbow: ELBOW,
  hand: HAND,
  fingers: along(HAND, D, 0.133),
  hip: v3(0.128, 0.98, 0),
  knee: v3(0.14, 0.534, -0.012),
  ankle: v3(0.148, 0.069, 0),
  heel: v3(0.148, 0, 0.049),
  ball: v3(0.148, 0, -0.146),
  toe: v3(0.148, 0, -0.214),
};

const RIGHT_ONES = ["clav", "arm", "fore", "hand", "thigh", "shin", "foot", "toe", "sleeve", "leg"];
export const BONES = [
  ...["pelvis", "belly", "ribs", "neck", "head", "hem"],
  ...RIGHT_ONES.map((b) => b + "R"),
  ...RIGHT_ONES.map((b) => b + "L"),
];
const AT = Object.fromEntries(BONES.map((b, i) => [b, i]));
/** Texels (of four) a bone's turn and place take. */
export const BONE_TEXELS = 3;
export const POSE_FLOATS = BONES.length * BONE_TEXELS * 4;

/** Three directions at right angles, from the first two (the second only roughly square to it). */
function axes(y, x) {
  const up = unit3(y);
  const right = unit3(sub3(x, mul3(up, dot3(x, up))), v3(1, 0, 0));
  return [right, up, cross3(right, up)];
}
/** `v`, given in the first three directions, in the second three. */
const carried = (v, from, to) => {
  const [a, b, c] = from.map((d) => dot3(v, d));
  return add3(add3(mul3(to[0], a), mul3(to[1], b)), mul3(to[2], c));
};
/** Three directions turned the shortest way that takes unit `a` to unit `b`. */
function swung(set, a, b) {
  const w = cross3(a, b);
  const c = dot3(a, b);
  if (c < -0.999) return set.map((d) => mul3(d, -1));
  const k = 1 / (1 + c);
  return set.map((d) => add3(add3(mul3(d, c), cross3(w, d)), mul3(w, dot3(w, d) * k)));
}
const BIG_HEAD = 1.04;
/** How far a real head sits down on its shoulders below where the skeleton has it (m). */
const SUNK = 0.03;
const WORLD = [v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1)];
const mirrored = (p) => v3(-p.x, p.y, p.z);

/**
 * Write a pose into `out` from float `at`: for each bone the three rows of a matrix taking a built point to the world.
 * `j` his joints (rig/skeleton.js, with cloth from rig/cloth.js), `size` his height over the model's, `stout` how thick
 * his limbs and trunk are, `grip` the way a handle in his hands lies (or null).
 */
export function writePose(out, at, j, size, stout, grip = null) {
  // A left-hander is the mirror image of a right-hander's rig, and the world's x runs backwards: work in the model's
  // own right-handed space and turn the answer over.
  const flip = dot3(cross3(j.across, j.up), j.facing) > 0 ? -1 : 1;
  const own = (p) => (flip < 0 ? mirrored(p) : p);
  const joint = (name) => own(j[name]);

  /** Turn `set` (three directions, across, along and out), `wide` and `long` times as big, taking `rest` to `to`. */
  const put = (name, rest, to, set, wide, long = wide, from = WORLD, deep = wide) => {
    const k = [wide, long, deep];
    const i = at + AT[name] * BONE_TEXELS * 4;
    const rows = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let a = 0; a < 3; a++) {
      const [s, f] = [set[a], from[a]];
      const [x, y, z] = [s.x * k[a], s.y * k[a], s.z * k[a]];
      rows[0] += x * f.x;
      rows[1] += x * f.y;
      rows[2] += x * f.z;
      rows[3] += y * f.x;
      rows[4] += y * f.y;
      rows[5] += y * f.z;
      rows[6] += z * f.x;
      rows[7] += z * f.y;
      rows[8] += z * f.z;
    }
    const goes = [to.x, to.y, to.z];
    for (let r = 0; r < 3; r++) {
      const turn = r === 0 ? flip : 1;
      const [x, y, z] = [rows[r * 3], rows[r * 3 + 1], rows[r * 3 + 2]];
      out[i + r * 4] = x * turn;
      out[i + r * 4 + 1] = y * turn;
      out[i + r * 4 + 2] = z * turn;
      out[i + r * 4 + 3] = (goes[r] - x * rest.x - y * rest.y - z * rest.z) * turn;
    }
  };

  const [pelvis, chest, neck] = ["pelvis", "chest", "neck"].map(joint);
  const head = sub3(joint("head"), mul3(unit3(own(j.headUp)), SUNK * size));
  const thick = size * stout;
  const hips = axes(cross3(sub3(joint("hipR"), joint("hipL")), own(j.hipFacing ?? j.facing)), sub3(joint("hipR"), joint("hipL")));
  const across = own(j.across);
  const broad = length3(sub3(joint("shoulderR"), joint("shoulderL"))) / (2 * REST.shoulder.x) || size;
  put("pelvis", REST.pelvis, pelvis, hips, thick, size);
  const hang = own(j.cloth?.hem ?? v3(0, 0, 0));
  put("hem", REST.pelvis, add3(pelvis, hang), hips, thick, size);
  const trunk = (name, a, b, from, to) => {
    const rest = axes(sub3(b, a), WORLD[0]);
    const now = axes(sub3(to, from), across);
    put(name, a, from, now, Math.max(thick, broad * 0.96), length3(sub3(to, from)) / length3(sub3(b, a)), rest, thick);
    return [rest, now];
  };
  trunk("belly", REST.pelvis, REST.chest, pelvis, chest);
  const [ribsRest, ribs] = trunk("ribs", REST.chest, REST.neck, chest, neck);
  const looking = axes(own(j.headUp), cross3(own(j.headFacing), own(j.headUp)));
  // (A little over life size, as consoles made them, so faces read.)
  put("head", REST.head, head, looking, size * BIG_HEAD);
  // The neck turns halfway with the head.
  const nape = axes(sub3(head, neck), add3(across, looking[0]));
  put(
    "neck",
    REST.neck,
    neck,
    nape,
    size * BIG_HEAD,
    length3(sub3(head, neck)) / length3(sub3(REST.head, REST.neck)),
    axes(sub3(REST.head, REST.neck), WORLD[0]),
  );

  for (const [s, m] of [
    ["R", 1],
    ["L", -1],
  ]) {
    const rest = (name) => (m < 0 ? mirrored(REST[name]) : REST[name]);
    const cloth = own(j.cloth?.[`sleeve${s}`] ?? v3(0, 0, 0));
    const flap = own(j.cloth?.[`leg${s}`] ?? v3(0, 0, 0));
    /** A bone from joint a to b, hung on a parent that has turned from `was` to `now`: its own built and present directions. */
    const limb = (name, a, b, was, now, wide, stretch = true) => {
      const [ra, rb, pa, pb] = [rest(a), rest(b), joint(a + s), joint(b + s)];
      const built = axes(sub3(rb, ra), Math.abs(sub3(rb, ra).z) > 0.1 ? WORLD[0] : WORLD[2]);
      const expected = built.map((d) => carried(d, was, now));
      const set = swung(expected, expected[1], unit3(sub3(pb, pa), expected[1]));
      const long = stretch ? length3(sub3(pb, pa)) / length3(sub3(rb, ra)) : size;
      put(name + s, ra, pa, set, wide, long, built);
      return { built, set, pa, ra, long };
    };
    const clav = shouldered(ribsRest, ribs, rest("shoulder"), REST.neck, joint(`shoulder${s}`), neck);
    put("clav" + s, rest("shoulder"), joint(`shoulder${s}`), clav, thick, size, WORLD);
    const arm = limb("arm", "shoulder", "elbow", ribsRest, ribs, thick);
    put("sleeve" + s, arm.ra, add3(arm.pa, mul3(cloth, 0.8)), arm.set, thick, arm.long, arm.built);
    const fore = limb("fore", "elbow", "hand", arm.built, arm.set, size * (1 + stout) * 0.5);
    const hand = limb("hand", "hand", "fingers", fore.built, fore.set, size, false);
    if (grip) {
      // His palm closed on the handle: turned about the hand's own length until it lies across the palm.
      const palm = v3(0, 0, -1);
      const lies = own(grip);
      const right = unit3(sub3(lies, mul3(hand.set[1], dot3(lies, hand.set[1]))), hand.set[0]);
      const now = [right, hand.set[1], cross3(right, hand.set[1])];
      const from = [palm, hand.built[1], cross3(palm, hand.built[1])];
      put("hand" + s, rest("hand"), joint(`hand${s}`), now, size, size, from);
    }
    const thigh = limb("thigh", "hip", "knee", WORLD, hips, thick);
    const shin = limb("shin", "knee", "ankle", thigh.built, thigh.set, size * (1 + stout) * 0.5);
    put("leg" + s, shin.ra, add3(shin.pa, mul3(flap, 0.8)), shin.set, size, shin.long, shin.built);
    // The foot: along it from the heel, its sole square to the shin's side.
    const [heel, ball, toe, ankle] = ["heel", "ball", "toe", "ankle"].map((n) => joint(n + s));
    const foot = (name, a, b, rb, long) => {
      const f = unit3(sub3(b, a));
      const up = unit3(
        sub3(sub3(ankle, mul3(add3(heel, ball), 0.5)), mul3(f, dot3(sub3(ankle, mul3(add3(heel, ball), 0.5)), f))),
        v3(0, 1, 0),
      );
      put(name + s, rb, a, [cross3(f, up), up, mul3(f, -1)], size, size, WORLD, long);
    };
    foot("foot", heel, ball, rest("heel"), length3(sub3(ball, heel)) / 0.195);
    foot("toe", ball, toe, rest("ball"), size);
  }
}

/** The way a shoulder has been carried round the neck: the chest's own turn, then the collarbone's. */
function shouldered(was, now, restTip, restRoot, tip, root) {
  const d = unit3(sub3(restTip, restRoot));
  const expected = carried(d, was, now);
  return swung(
    WORLD.map((w) => carried(w, was, now)),
    expected,
    unit3(sub3(tip, root), expected),
  );
}
