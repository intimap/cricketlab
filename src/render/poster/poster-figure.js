import { dressed } from "../rig/cloth.js";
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
 *        bat? (the way a carried bat points), plain? (far off: the fingers and features left out) }
 */
export function addFigure(out, one) {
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
  // The trunk: hips, waist, ribs and shoulders, each wider than it's deep.
  kitPaint(j.hipL, thick(0.098), j.hipR, thick(0.098), pants);
  // The shirt hangs loose from the ribs, its tail trailing after him (render/rig/cloth.js).
  const tail = add(mix(j.pelvis, j.chest, one.umpire ? -0.32 : 0.02), hanging("hem"), 1);
  kitPaint(tail, thick(0.114), mix(j.pelvis, j.chest, 0.7), thick(0.108), shirt, across, 1.58);
  kitPaint(mix(j.pelvis, j.chest, 0.55), thick(0.108), mix(j.chest, j.neck, 0.5), thick(0.11), shirt, across, 1.6);
  // Shoulders sloping down from the neck into the arms.
  const yoke = add(j.neck, j.chestUp ?? j.up, r(0.002));
  for (const s of ["L", "R"]) kitPaint(yoke, r(0.071), add(j["shoulder" + s], j.chestUp ?? j.up, r(-0.012)), r(0.058), shirt);
  kitPaint(j.neck, r(0.055), mix(j.neck, j.head, 0.7), r(0.052), skin);
  const padded = one.batter || one.keeper;
  for (const s of ["L", "R"]) {
    const [hip, knee, ankle] = [j["hip" + s], j["knee" + s], j["ankle" + s]];
    kitPaint(hip, thick(0.1), knee, r(0.068), pants);
    kitPaint(knee, r(0.069), add(ankle, hanging("leg" + s), 0.8), r(0.058), pants);
    kitPaint(j["heel" + s], r(0.04), j["ball" + s], r(0.042), WHITE);
    if (!plain) kitPaint(j["ball" + s], r(0.04), j["toe" + s], r(0.028), WHITE);
    const [shoulder, elbow, hand, fingers] = [j["shoulder" + s], j["elbow" + s], j["hand" + s], j["fingers" + s]];
    // A short sleeve wider at its hem than at the shoulder (an umpire's coat goes to his wrists).
    const cuff = add(mix(shoulder, elbow, one.umpire ? 1 : 0.7), hanging("sleeve" + s), 0.7);
    kitPaint(shoulder, thick(0.057), cuff, thick(one.umpire ? 0.05 : 0.061), shirt);
    kitPaint(mix(shoulder, elbow, 0.6), r(0.045), elbow, r(0.041), skin);
    // The forearm's swell below the elbow, then lean to the wrist.
    const swell = mix(elbow, hand, 0.3);
    kitPaint(elbow, r(0.041), swell, r(0.045), one.umpire ? shirt : skin);
    kitPaint(swell, r(0.045), hand, r(0.031), one.umpire ? shirt : skin);
    if (padded) kitPaint(hand, r(0.055), mix(hand, fingers, 0.7), r(0.056), one.keeper ? KEEPER_GLOVE : GLOVE);
    else if (!plain) kitPaint(hand, r(0.036), mix(hand, fingers, 0.8), r(0.028), skin);
    if (padded) {
      // Pads: broad and flat in front of the shin, over the knee and onto the boot.
      const front = add(ZERO, j.hipFacing ?? j.facing, 0.045);
      const top = add(mix(knee, hip, one.batter ? 0.24 : 0.1), front);
      kitPaint(top, r(0.074), add(knee, front), r(0.084), GLOVE, across, 1.34);
      kitPaint(add(knee, front), r(0.084), add(ankle, front, 0.8), r(0.064), GLOVE, across, 1.34);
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
  if (!one.plain && one.headwear !== "helmet")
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
