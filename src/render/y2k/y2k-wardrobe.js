import { add3, cross3, length3, mix3, mul3, sub3, unit3, v3 } from "../rig/vec3.js";
import { BUILDS } from "../skins.js";
import { colour } from "../poster/solids.js";
import { POSE_FLOATS, writePose } from "./y2k-bones.js";
import { HEADS, headOf, whoIs } from "./y2k-looks.js";
import { MADE } from "./y2k-model-shader.js";
import { faceNow } from "./y2k-moods.js";

/** What each player wears in the Y2K look: which of its models (y2k-models.js), in what colours, for his kit and job. */

const WHITE = colour("#f2f0e8");
const KEEPER_GLOVE = colour("#e8a428");
const BLACK = colour("#20202a");
const STEEL = colour("#9aa2ae");
const WILLOW = colour("#d8ae74");
/** Hair that shows below a helmet. */
const HANGING = new Set(["hairLong", "hairTail"]);
/** The height the models were built at (m). */
const BUILT = 1.82;

const both = (put) => {
  put(false);
  put(true);
};

/**
 * Dress a player as addFigure's `one` (render/poster/poster-figure.js) has him, `j` his joints with the way his cloth
 * hangs (rig/cloth.js). False if there's no room for him.
 */
export function addDressed(models, one, j) {
  const { kit, umpire, batter, keeper, headwear } = one;
  const pose = models.pose();
  if (!pose) return false;
  const size = (kit.height ?? BUILT) / BUILT;
  const stout = 1 + ((BUILDS[kit.build] ?? 1) - 1) * 0.9;
  writePose(pose.list, pose.at, j, size, stout, one.grip ?? null);
  const wear = (mesh, made, rgb, trim, more) => models.wear(mesh, pose.row, MADE[made], rgb, trim, more);

  const skin = colour(kit.skin);
  const hair = colour(kit.hair ?? "#3b2a1e");
  const cap = colour(kit.cap);
  const trim = umpire ? BLACK : colour(kit.cap2 && kit.cap2 !== kit.shirt ? kit.cap2 : kit.cap);
  wear("shirt", "shirt", umpire ? WHITE : colour(kit.shirt), umpire ? WHITE : trim);
  wear("collar", "shirt", umpire ? WHITE : trim, umpire ? WHITE : trim, { more: 1 });
  wear("trousers", "cloth", umpire ? BLACK : colour(kit.pants), trim);
  // An umpire's sleeves are long: his arms puffed out into cloth.
  both((left) => wear("arm", umpire ? "cloth" : "skin", umpire ? WHITE : skin, trim, { left, puff: umpire ? 0.011 : 0 }));
  both((left) => wear("boot", "leather", WHITE, umpire ? BLACK : trim, { left }));
  if (batter || keeper) both((left) => wear("pad", "leather", WHITE, trim, { left }));
  const [hand, made, rgb] = batter
    ? ["glove", "leather", WHITE]
    : keeper
      ? ["mitt", "leather", KEEPER_GLOVE]
      : ["hand", "skin", skin];
  both((left) => wear(hand, made, rgb, trim, { left }));

  const { head, locks, dye, beard } = headOf(kit);
  const face = one.expression ?? faceNow(one.mood, whoIs(kit), performance.now() / 1000);
  wear(head, "face", skin, hair, { puff: face, more: beard, other: dye });
  const under = headwear === "helmet" ? 2 : headwear === "cap" || headwear === "hat" ? 1 : 0;
  if (locks && (under < 2 || HANGING.has(locks))) wear(locks, "locks", hair, hair, { more: under, other: HEADS[head] });
  if (headwear === "helmet") {
    wear("helmet", "shell", cap, trim);
    wear("grille", "steel", STEEL, STEEL);
  } else if (headwear === "cap") wear("cap", "shell", cap, trim);
  else if (headwear === "hat") wear("hat", "cloth", kit.hat ? colour(kit.hat) : WHITE, umpire ? BLACK : cap);
  if (one.bat) {
    // A bat he's carrying, hung from his left hand.
    const top = add3(j.handL, mul3(one.bat, -0.02));
    addWillow(models, top, add3(top, mul3(one.bat, 0.86 * size)), j.across, trim);
  }
  return true;
}

/** A bat from the `top` of its handle to its `toe`, `side` across its face. */
export function addWillow(models, top, toe, side, trim, glow = 0) {
  const pose = models.pose();
  if (!pose) return;
  const long = length3(sub3(top, toe)) / 0.86;
  const up = unit3(sub3(top, toe));
  const right = unit3(cross3(up, cross3(side, up)), side);
  const out = cross3(right, up);
  pose.list.fill(0, pose.at, pose.at + POSE_FLOATS);
  ["x", "y", "z"].forEach((k, r) => pose.list.set([right[k], up[k] * long, out[k], toe[k]], pose.at + r * 4));
  models.wear("bat", pose.row, MADE.wood, WILLOW, trim, { more: glow });
}

/** The striker's bat from its faces (render/batter/bat-mesh.js), in the world. */
export function addStrikersBat(models, bat, trim, glow) {
  const quad = (kind) => bat.faces.find((f) => f.kind === kind)?.points;
  const [face, back] = [quad("face"), quad("back")];
  if (!face || !back) return;
  const [p, q, s, t] = face;
  const mid = (a, b) => mix3(a, b, 0.5);
  const toe = mid(mid(q, s), mid(back[2], back[3]));
  const top = bat.grip[0];
  let side = sub3(t, p);
  // The model's face is on its near side (-z): turn it over if that's not the way this one faces.
  const out = sub3(mid(p, s), mid(back[0], back[2]));
  const n = cross3(side, sub3(top, toe));
  if (n.x * out.x + n.y * out.y + n.z * out.z > 0) side = mul3(side, -1);
  addWillow(models, top, toe, side.x || side.y || side.z ? side : v3(1, 0, 0), trim, glow);
}
