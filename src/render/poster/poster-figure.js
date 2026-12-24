import { addFace } from "./poster-face.js";
import { dressed } from "../rig/cloth.js";
import { addModel } from "../y2k/y2k-figure.js";
import { BUILDS } from "../skins.js";
import { PAINT, add, colour, mix } from "./solids.js";

/**
 * A player in solid shapes on the shared skeleton (render/rig/skeleton.js), its joints already in the world.
 * Faces are too small to print, so players are told apart by outline: build, headgear, hair and beard.
 */

const WHITE = colour("#f4f1e6");
const GLOVE = colour("#f6f4ec");
const KEEPER_GLOVE = colour("#f0b030");
const BLACK = colour("#20202a");
const ZERO = { x: 0, y: 0, z: 0 };

const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });

/**
 * one: { joints, kit, headwear ("cap", "hat", "helmet" or "bare"), umpire?, batter?, keeper?,
 *        bat? (the way a carried bat points), plain? (far off: the fingers and features left out),
 *        face? (close enough to look at: poster-face.js) }
 */
export function addFigure(out, one) {
  if (out.modelled) return addModel(out, one);
  const { kit, plain } = one;
  const j = dressed(kit, one.joints);
  const size = (kit.height ?? 1.82) / 1.82;
  const stout = 1 + ((BUILDS[kit.build] ?? 1) - 1) * 1.2;
  const r = (m) => m * size;
  const thick = (m) => m * size * stout;
  const shirt = one.umpire ? WHITE : colour(kit.shirt);
  const pants = one.umpire ? BLACK : colour(kit.pants);
  const skin = colour(kit.skin);
  const kitPaint = (a, ra, b, rb, c, side, wide) => out.add(a, ra, b, rb, PAINT.kit, c, side, wide);
  const { across } = j;
  const hanging = (part) => j.cloth?.[part] ?? ZERO;
  /** Pieces melted into one smooth skin (Capsules.fuse), so no join shows. */
  const melted = (over, ranges, draw) => {
    const first = out.count;
    draw();
    // (Too far off to see the joins, he goes without.)
    if (!plain) out.fuse?.(first, r(over), ranges);
  };
  const up = j.chestUp ?? j.up;
  const padded = one.batter || one.keeper;
  const legs = (s) => [j["hip" + s], j["knee" + s], j["ankle" + s]];
  const shin = (s) => {
    const [, knee, ankle] = legs(s);
    kitPaint(knee, r(0.068), add(ankle, hanging("leg" + s), 0.8), r(0.056), pants);
  };
  const thigh = (s) => kitPaint(mix(legs(s)[0], j.pelvis, 0.3), thick(0.084), legs(s)[1], r(0.066), pants);
  // The trousers: each leg runs into the seat, but not into the other leg.
  melted(
    0.022,
    [
      [0, 2, 2],
      [0, 3],
      [1, 4],
      [2, 5],
      [3, 5, 2],
    ],
    () => {
      shin("L");
      thigh("L");
      kitPaint(mix(j.hipL, j.pelvis, 0.3), thick(0.08), mix(j.hipR, j.pelvis, 0.3), thick(0.08), pants);
      thigh("R");
      shin("R");
    },
  );
  // The shirt: a loose body from its hem to the ribs (its tail trailing after him: render/rig/cloth.js), shoulders
  // sloping from the neck, and short sleeves (an umpire's coat goes to his wrists). The sleeves run into the
  // shoulders but only lie against his sides.
  const tail = add(mix(j.pelvis, j.chest, one.umpire ? -0.4 : -0.2), hanging("hem"), 1);
  const yoke = add(j.neck, up, r(0.004));
  const rounded = (s) => add(mix(j["shoulder" + s], j.neck, 0.1), up, r(-0.03));
  const cuffs = ["L", "R"].map((s) =>
    add(mix(j["shoulder" + s], j["elbow" + s], one.umpire ? 1 : 0.7), hanging("sleeve" + s), 0.7),
  );
  melted(
    0.02,
    [
      [0, 4, 1],
      [0, 4, 3],
      [0, 6],
      [0, 6],
      [2, 6, one.umpire ? 0 : 2],
      [2, 6, one.umpire ? 0 : 2],
    ],
    () => {
      kitPaint(tail, thick(one.umpire ? 0.122 : 0.116), mix(j.pelvis, j.chest, 0.75), thick(0.09), shirt, across, 1.72);
      kitPaint(mix(j.pelvis, j.chest, 0.75), thick(0.098), mix(j.chest, j.neck, 0.45), thick(0.1), shirt, across, 1.5);
      for (const s of ["L", "R"]) kitPaint(yoke, r(0.056), rounded(s), r(0.044), shirt);
      ["L", "R"].forEach((s, i) => kitPaint(rounded(s), thick(0.046), cuffs[i], thick(one.umpire ? 0.048 : 0.058), shirt));
    },
  );
  kitPaint(j.neck, r(0.055), mix(j.neck, j.head, 0.7), r(0.052), skin);
  for (const s of ["L", "R"]) {
    const [hip, knee, ankle] = legs(s);
    melted(
      0.012,
      [
        [0, 2],
        [0, 2],
      ],
      () => {
        kitPaint(j["heel" + s], r(0.036), j["ball" + s], r(0.036), WHITE);
        kitPaint(j["ball" + s], r(0.036), j["toe" + s], r(0.024), WHITE);
      },
    );
    const [shoulder, elbow, hand, fingers] = [j["shoulder" + s], j["elbow" + s], j["hand" + s], j["fingers" + s]];
    // The arm as one: the elbow, the forearm's swell below it, a lean wrist, and the hand if it's bare.
    const arm = one.umpire ? shirt : skin;
    const swell = mix(elbow, hand, 0.3);
    const bare = !padded && !one.umpire && !plain;
    melted(0.01, Array(bare ? 4 : 3).fill([0, bare ? 4 : 3]), () => {
      kitPaint(mix(shoulder, elbow, 0.55), r(0.042), elbow, r(0.037), arm);
      kitPaint(elbow, r(0.037), swell, r(0.04), arm);
      kitPaint(swell, r(0.04), hand, r(0.028), arm);
      if (bare) kitPaint(hand, r(0.03), mix(hand, fingers, 0.8), r(0.026), skin);
    });
    if (padded) kitPaint(hand, r(0.055), mix(hand, fingers, 0.7), r(0.056), one.keeper ? KEEPER_GLOVE : GLOVE);
    else if (one.umpire && !plain) kitPaint(hand, r(0.034), mix(hand, fingers, 0.8), r(0.028), skin);
    if (padded) {
      // Pads: broad and flat in front of the shin, over the knee and onto the boot.
      const front = add(ZERO, j.hipFacing ?? j.facing, 0.045);
      const top = add(mix(knee, hip, one.batter ? 0.24 : 0.1), front);
      melted(
        0.016,
        [
          [0, 2],
          [0, 2],
        ],
        () => {
          kitPaint(top, r(0.066), add(knee, front), r(0.076), GLOVE, across, 1.34);
          kitPaint(add(knee, front), r(0.076), add(ankle, front, 0.8), r(0.06), GLOVE, across, 1.34);
        },
      );
      // From behind, the straps round his calf.
      if (!plain)
        for (const k of [0.12, 0.42, 0.72]) {
          const at = mix(knee, ankle, k);
          kitPaint(at, r(0.076 - 0.014 * k), mix(knee, ankle, k + 0.07), r(0.075 - 0.014 * k), GLOVE);
        }
    }
  }
  addHead(out, one, r, skin);
  if (one.bat) {
    // A bat he's carrying, from his left hand (as render/rig/figure-draw.js has it).
    const hold = j.handL;
    out.add(hold, 0.018, add(hold, one.bat, 0.26), 0.018, PAINT.dark);
    out.add(add(hold, one.bat, 0.28), 0.02, add(hold, one.bat, 0.84), 0.022, PAINT.wood, undefined, across, 2.4);
  }
}

function addHead(out, one, r, skin) {
  const { joints: j, kit } = one;
  const up = j.headUp;
  const look = j.headFacing;
  const right = cross(up, look);
  const cap = colour(kit.cap);
  const hair = colour(kit.hair ?? "#3b2a1e");
  /** A point by the head: metres up, forward and to the side of its middle. */
  const at = (u, f, s = 0) => add(add(add(j.head, up, r(u)), look, r(f)), right, r(s));
  const put = (a, ra, b, rb, c, side, wide) => out.add(a, r(ra), b, r(rb), PAINT.kit, c, side, wide);
  put(at(-0.05, 0.018), 0.07, at(0.035, 0), 0.09, skin);
  put(at(0, 0.1), 0.016, at(-0.02, 0.108), 0.018, skin);
  if (one.face) addFace(at, put, { skin, hair });
  else if (!one.plain && one.headwear !== "helmet")
    for (const s of [-1, 1]) put(at(0.008, 0.093, 0.034 * s), 0.012, at(0.008, 0.093, 0.034 * s), 0.012, BLACK);
  // A beard or moustache in his hair's colour.
  if (kit.beard && kit.beard !== "none" && kit.beard !== "stubble") {
    if (kit.beard === "moustache") put(at(-0.035, 0.09, -0.025), 0.016, at(-0.035, 0.09, 0.025), 0.016, hair);
    else put(at(-0.075, 0.04), 0.066, at(kit.beard === "long" ? -0.13 : -0.05, 0.05), 0.06, hair);
  }
  if (one.headwear === "helmet") {
    put(at(0.012, -0.012), 0.113, at(0.028, -0.012), 0.109, cap);
    put(at(-0.035, -0.022), 0.098, at(0, -0.02), 0.1, cap, right, 1.02);
    put(at(0.062, 0.09), 0.018, at(0.062, 0.135), 0.012, cap, right, 5);
    // The jaw, and the grille across it.
    put(at(-0.05, 0.05), 0.07, at(0, 0.05), 0.07, skin, right, 1.1);
    for (const h of [-0.02, -0.055]) put(at(h, 0.13, -0.07), 0.008, at(h, 0.13, 0.07), 0.008, BLACK);
    return;
  }
  // Hair shows below a cap: longer or thicker for those who wear it so.
  const style = kit.hairStyle ?? "short";
  const full = style === "curly" || style === "afro" ? 1.14 : 1;
  if (style !== "bald") {
    put(at(-0.02, -0.035), 0.085 * full, at(0.055, -0.015), 0.09 * full, hair);
    if (style === "long" || style === "ponytail" || style === "mullet")
      put(at(0.02, -0.06), 0.07, at(-0.14, -0.085), 0.045, hair);
  }
  if (one.headwear === "hat") {
    put(at(0.062, -0.012), 0.102, at(0.107, -0.012), 0.088, WHITE);
    put(at(0.058, -0.11), 0.02, at(0.058, 0.11), 0.02, WHITE, right, 8);
  } else if (one.headwear === "cap") {
    put(at(0.062, -0.012), 0.104, at(0.074, -0.012), 0.101, cap);
    put(at(0.062, 0.09), 0.014, at(0.062, 0.155), 0.01, cap, right, 5.5);
  } else if (style !== "bald") {
    put(at(0.06, -0.03), 0.1 * full, at(0.072, -0.012), 0.1 * full, hair);
  }
}
