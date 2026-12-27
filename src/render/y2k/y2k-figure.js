import { dressed } from "../rig/cloth.js";
import { BUILDS } from "../skins.js";
import { PAINT, add, colour, mix } from "../poster/solids.js";
import { addDressed } from "./y2k-wardrobe.js";

/**
 * A player modelled on the shared skeleton (render/rig/skeleton.js): rounder
 * muscle and looser cloth, and each part named by its paint, so the shader (y2k-cloth.js) can paint its folds, seams
 * and shading where they'd fall.
 *
 * one: { joints, kit, headwear ("cap", "hat", "helmet" or "bare"), umpire?, batter?, keeper?,
 *        bat? (the way a carried bat points), plain? (far off: the fingers and features left out),
 *        face? (close enough to look at) }
 */

const WHITE = colour("#f4f1e6");
const GLOVE = colour("#f2f0e8");
const KEEPER_GLOVE = colour("#e8a428");
const BLACK = colour("#20202a");
const STEEL = colour("#8c929c");
const ZERO = { x: 0, y: 0, z: 0 };
const SIDES = ["L", "R"];
/** How a face is painted for each beard (render/skins.js looks). */
const FACES = { none: PAINT.face, stubble: PAINT.stubble, moustache: PAINT.moustache };

const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });

export function addFigure(out, one) {
  const { kit, plain, umpire } = one;
  const j = dressed(kit, one.joints);
  for (const s of SIDES) {
    out.contacts?.add(mix(j["heel" + s], j["ball" + s], 0.6), 0.21, 0.62);
    out.contacts?.add(j["knee" + s], 0.24, 0.5);
  }
  out.contacts?.add(
    { x: (j.heelL.x + j.heelR.x) / 2, y: Math.min(j.heelL.y, j.heelR.y), z: (j.heelL.z + j.heelR.z) / 2 },
    0.55,
    0.3,
  );
  // Near enough to see, he's a proper model (y2k-wardrobe.js); far off, or till they're loaded, he's made of capsules.
  if (!plain && out.models?.ready && addDressed(out.models, one, j)) return;
  const size = (kit.height ?? 1.82) / 1.82;
  const stout = 1 + ((BUILDS[kit.build] ?? 1) - 1) * 1.2;
  const body = {
    out,
    one,
    j,
    r: (m) => m * size,
    thick: (m) => m * size * stout,
    skin: colour(kit.skin),
    shirt: umpire ? WHITE : colour(kit.shirt),
    pants: umpire ? BLACK : colour(kit.pants),
    trim: umpire ? BLACK : colour(kit.cap2 && kit.cap2 !== kit.shirt ? kit.cap2 : kit.cap),
    hanging: (part) => j.cloth?.[part] ?? ZERO,
    /** Pieces melted into one smooth skin (Capsules.fuse). Too far off to see the joins, he goes without. */
    melted(over, ranges, draw) {
      const first = out.count;
      draw();
      if (!plain) out.fuse?.(first, over * size, ranges);
    },
  };
  addTrousers(body);
  addShirt(body);
  for (const s of SIDES) {
    addBoot(body, s);
    addArm(body, s);
    if (one.batter || one.keeper) addPad(body, s);
  }
  addHead(body);
  if (one.bat) {
    // A bat he's carrying, from his left hand (as render/rig/figure-draw.js has it).
    const hold = j.handL;
    out.add(hold, 0.018, add(hold, one.bat, 0.26), 0.018, PAINT.dark);
    out.add(add(hold, one.bat, 0.28), 0.02, add(hold, one.bat, 0.84), 0.022, PAINT.wood, undefined, j.across, 2.4);
  }
}

/** Each leg runs into the seat, but not into the other leg: full at the thigh, loose at the knee, breaking on the boot. */
function addTrousers({ out, j, r, thick, pants, hanging, melted }) {
  const { across } = j;
  const shin = (s) => {
    const [knee, ankle] = [j["knee" + s], add(j["ankle" + s], hanging("leg" + s), 0.8)];
    out.add(knee, r(0.066), ankle, r(0.066), PAINT.shin, pants, across);
  };
  const thigh = (s) =>
    out.add(mix(j["hip" + s], j.pelvis, 0.34), thick(0.08), j["knee" + s], r(0.064), PAINT.thigh, pants, across);
  const cheek = (s) => mix(j["hip" + s], j.pelvis, 0.3);
  const ranges = [
    [0, 2, 2],
    [0, 3],
    [1, 4],
    [2, 5],
    [3, 5, 2],
  ];
  melted(0.022, ranges, () => {
    shin("L");
    thigh("L");
    out.add(cheek("L"), thick(0.078), cheek("R"), thick(0.078), PAINT.kit, pants);
    thigh("R");
    shin("R");
  });
}

/** A loose shirt over a deep chest: narrower at the waist, shoulders sloping from the neck, short sleeves. */
function addShirt({ out, one, j, r, thick, shirt, trim, hanging, melted }) {
  const { umpire } = one;
  const { across } = j;
  const up = j.chestUp ?? j.up;
  const tail = add(mix(j.pelvis, j.chest, umpire ? -0.2 : -0.05), hanging("hem"), 1);
  const waist = mix(j.pelvis, j.chest, 0.62);
  const ribs = mix(j.chest, j.neck, 0.6);
  const yoke = add(j.neck, up, r(-0.012));
  const rounded = (s) => add(mix(j["shoulder" + s], j.neck, 0.08), up, r(-0.026));
  const cuff = (s) => add(mix(j["shoulder" + s], j["elbow" + s], umpire ? 1 : 0.68), hanging("sleeve" + s), 0.7);
  const open = umpire ? 0 : 2;
  const ranges = [
    [0, 4, 1],
    [0, 4, 3],
    [0, 6],
    [0, 6],
    [2, 6, open],
    [2, 6, open],
  ];
  melted(0.034, ranges, () => {
    out.add(tail, thick(umpire ? 0.11 : 0.104), waist, thick(0.08), PAINT.hem, shirt, across, 1.7);
    out.add(waist, thick(0.081), ribs, thick(0.092), PAINT.shirt, shirt, across, 1.7);
    for (const s of SIDES) out.add(yoke, r(0.056), rounded(s), r(0.046), PAINT.kit, shirt, across);
    for (const s of SIDES) out.add(rounded(s), thick(0.048), cuff(s), thick(umpire ? 0.044 : 0.056), PAINT.sleeve, shirt, across);
  });
  if (one.plain) return;
  // Cuffs and collar, in the trim.
  for (const s of umpire ? [] : SIDES) {
    const [end, up_] = [cuff(s), mix(cuff(s), j["shoulder" + s], 0.1)];
    out.add(end, thick(0.0585), up_, thick(0.0575), PAINT.kit, trim, across);
  }
  out.add(add(j.neck, up, r(0.034)), r(0.078), add(j.neck, up, r(0.046)), r(0.07), PAINT.kit, trim, across, 1.08);
}

function addBoot({ out, one, j, r, trim, melted }, s) {
  const [heel, ball, toe] = ["heel", "ball", "toe"].map((part) => j[part + s]);
  const ranges = [
    [0, 3],
    [0, 3],
    [0, 3],
  ];
  melted(0.012, ranges, () => {
    out.add(heel, r(0.037), ball, r(0.041), PAINT.boot, WHITE);
    out.add(ball, r(0.041), toe, r(0.029), PAINT.boot, WHITE);
    out.add(add(heel, j.up, r(0.03)), r(0.034), mix(heel, j["ankle" + s], 0.8), r(0.04), PAINT.boot, one.umpire ? WHITE : trim);
  });
}

/** Biceps, a lean elbow, the forearm's swell, a narrow wrist and a hand with its thumb. */
function addArm({ out, one, j, r, thick, skin, shirt, melted }, s) {
  const [shoulder, elbow, hand, fingers] = ["shoulder", "elbow", "hand", "fingers"].map((part) => j[part + s]);
  const { umpire, plain } = one;
  const gloved = one.batter || one.keeper;
  const [arm, paint] = umpire ? [shirt, PAINT.kit] : [skin, PAINT.skin];
  const swell = mix(elbow, hand, 0.28);
  const n = gloved || umpire || plain ? 4 : 5;
  // (A long sleeve is as wide at the elbow as where it starts.)
  const bend = r(umpire ? 0.043 : 0.036);
  melted(0.01, Array(n).fill([0, n]), () => {
    out.add(mix(shoulder, elbow, 0.58), thick(0.038), mix(shoulder, elbow, 0.72), thick(0.043), paint, arm);
    out.add(mix(shoulder, elbow, 0.72), thick(0.043), elbow, bend, paint, arm);
    out.add(elbow, bend, swell, r(0.042), paint, arm);
    out.add(swell, r(0.042), hand, r(0.026), paint, arm);
    if (n === 5) out.add(hand, r(0.028), mix(hand, fingers, 0.55), r(0.032), PAINT.skin, skin, j.facing, 1.25);
  });
  if (gloved) {
    out.add(hand, r(0.05), mix(hand, fingers, 0.7), r(0.054), PAINT.glove, one.keeper ? KEEPER_GLOVE : GLOVE);
    out.add(mix(hand, elbow, 0.12), r(0.046), mix(hand, elbow, 0.26), r(0.044), PAINT.kit, one.keeper ? KEEPER_GLOVE : GLOVE);
    return;
  }
  if (umpire && !plain) out.add(hand, r(0.034), mix(hand, fingers, 0.8), r(0.028), PAINT.skin, skin);
  if (umpire || plain) return;
  // Fingers curled a little, and the thumb in front.
  const palm = mix(hand, fingers, 0.6);
  out.add(palm, r(0.026), mix(hand, fingers, 1.05), r(0.02), PAINT.skin, skin, j.facing, 1.7);
  const thumb = add(mix(hand, fingers, 0.3), j.facing, r(0.034));
  out.add(thumb, r(0.014), add(add(thumb, j.facing, r(0.012)), j.up, r(-0.034)), r(0.011), PAINT.skin, skin);
}

/** Pads: broad and ribbed in front of the shin, a roll over the knee, a wing above it; straps behind. */
function addPad({ out, one, j, r, melted }, s) {
  const [hip, knee, ankle] = ["hip", "knee", "ankle"].map((part) => j[part + s]);
  const front = add(ZERO, j.hipFacing ?? j.facing, r(0.045));
  const top = add(mix(knee, hip, one.batter ? 0.25 : 0.1), front);
  const ranges = [
    [0, 2],
    [0, 2],
  ];
  melted(0.014, ranges, () => {
    out.add(top, r(0.06), add(knee, front), r(0.074), PAINT.pad, GLOVE, j.across, 1.36);
    out.add(add(knee, front), r(0.074), add(ankle, front, 0.85), r(0.056), PAINT.pad, GLOVE, j.across, 1.36);
  });
  if (one.plain) return;
  for (const k of [-0.04, 0.02, 0.08]) {
    const at = add(mix(knee, ankle, k), front, 1.25);
    out.add(add(at, j.across, r(-0.07)), r(0.026), add(at, j.across, r(0.07)), r(0.026), PAINT.kit, GLOVE);
  }
  for (const k of [0.16, 0.44, 0.74]) {
    const at = mix(knee, ankle, k);
    out.add(at, r(0.077 - 0.01 * k), mix(knee, ankle, k + 0.05), r(0.076 - 0.01 * k), PAINT.kit, GLOVE);
  }
}

function addHead({ out, one, j, r, skin, trim }) {
  const { kit, plain, headwear } = one;
  const up = j.headUp;
  const look = j.headFacing;
  const right = cross(up, look);
  const cap = colour(kit.cap);
  const hair = colour(kit.hair ?? "#3b2a1e");
  /** A point by the head: metres up, forward and to the side of its middle. */
  const at = (u, f, s = 0) => add(add(add(j.head, up, r(u)), look, r(f)), right, r(s));
  const put = (a, ra, b, rb, paint, c, wide = 1) => out.add(a, r(ra), b, r(rb), paint, c, right, wide);
  // The neck, thicker into the shoulders.
  out.add(add(j.neck, j.chestUp ?? j.up, r(-0.02)), r(0.066), mix(j.neck, j.head, 0.75), r(0.052), PAINT.skin, skin);
  // (Everyone's jaw, brow and nose are a little their own.)
  const own = (salt) => (((kit.number ?? 7) * 37 + (kit.height ?? 1.8) * 1000 * salt) % 97) / 97 - 0.5;
  // The face: jaw to brow in one, narrower than it's deep, its features painted on by the shader.
  const face = FACES[kit.beard ?? "none"] ?? PAINT.beard;
  put(at(-0.066 - 0.012 * own(3), 0.026 + 0.01 * own(5)), 0.056 + 0.012 * own(7), at(0.028, 0.004), 0.091, face, skin, 0.9);
  if (kit.beard === "long") put(at(-0.09, 0.045), 0.04, at(-0.14, 0.05), 0.022, PAINT.hair, hair);
  if (!plain) {
    // The nose, from between the eyes to its tip, and the ears.
    put(
      at(0.004, 0.088),
      0.008,
      at(-0.024 - 0.012 * own(11), 0.104 + 0.012 * own(13)),
      0.0135 + 0.004 * own(17),
      PAINT.skin,
      skin,
      1.15,
    );
    for (const s of [-1, 1]) put(at(0.012, -0.006, 0.083 * s), 0.016, at(-0.02, 0.002, 0.079 * s), 0.011, PAINT.skin, skin, 0.7);
  }
  if (headwear === "helmet") {
    put(at(0.03, -0.016), 0.112, at(0.044, -0.012), 0.108, PAINT.shell, cap, 0.95);
    // Down over the ears and the back of his neck.
    put(at(-0.03, -0.034), 0.094, at(0.01, -0.03), 0.1, PAINT.shell, cap, 1);
    put(at(0.058, 0.085), 0.016, at(0.05, 0.142), 0.008, PAINT.shell, cap, 5.2);
    if (plain) return;
    for (const h of [0.018, -0.012, -0.042, -0.072]) {
      const far = 0.125 - Math.abs(h + 0.03) * 0.2;
      out.add(at(h, far, 0), r(0.0045), at(h, 0.05, 0.086), r(0.0045), PAINT.kit, STEEL);
      out.add(at(h, far, 0), r(0.0045), at(h, 0.05, -0.086), r(0.0045), PAINT.kit, STEEL);
    }
    return;
  }
  // Hair: short back and sides below a cap, longer or thicker for those who wear it so.
  const style = kit.hairStyle ?? "short";
  const full = style === "curly" || style === "afro" ? 1.14 : 1;
  if (style !== "bald") {
    put(at(-0.012, -0.03), 0.078 * full, at(0.05, -0.012), 0.091 * full, PAINT.hair, hair, 0.94);
    if (style === "long" || style === "ponytail" || style === "mullet")
      put(at(0.02, -0.055), 0.07, at(-0.13, -0.075), 0.042, PAINT.hair, hair);
  }
  if (headwear === "hat") {
    put(at(0.062, -0.01), 0.1, at(0.112, -0.01), 0.084, PAINT.kit, WHITE);
    put(at(0.056, -0.11), 0.014, at(0.056, 0.11), 0.014, PAINT.kit, WHITE, 11);
  } else if (headwear === "cap") {
    put(at(0.052, -0.012), 0.1, at(0.07, -0.014), 0.094, PAINT.shell, cap, 0.96);
    put(at(0.058, 0.08), 0.012, at(0.046, 0.152), 0.006, PAINT.shell, cap, 6);
    if (!plain) put(at(0.158, -0.014), 0.008, at(0.162, -0.014), 0.007, PAINT.kit, trim);
  } else if (style !== "bald") put(at(0.052, -0.02), 0.094 * full, at(0.066, -0.008), 0.092 * full, PAINT.hair, hair, 0.94);
}
