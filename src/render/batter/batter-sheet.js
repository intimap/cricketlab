import { drawInto } from "../../engine/screen.js";
import { drawBatter, BATTER_POSES } from "./batter-rig.js";
import { sampleBatterMotion, BATTER_CLIPS } from "./batter-motion-all.js";

/**
 * A sandbox for drawing the striker from a sprite sheet instead of the rig (render/batter/batter-rig.js):
 * the stance and four strokes, from the camera behind him. The sheet's layout is fixed here: one row per
 * animation, its frames left to right through the clip, each CELL wide and tall with his feet at ANCHOR.
 * tools/batter-sheet.mjs exports it from the rig as a template to paint over; painted, it goes in as the
 * "batter/sheet" asset. Until then the sheet is drawn from the rig when first needed.
 *
 * Colours: the sheet is drawn in KEY_KIT, a kit of colours no team wears. Each player's colours are swapped
 * in when he's first drawn (keyColourMap), so one sheet serves every side. Paint with the key colours for
 * anything that should take a player's kit; anything else (an outline, the bat, a highlight) is kept as is.
 *
 * Turned on with ?sheet in the address (scenes/match-striker.js). The rig still draws anything the sheet
 * hasn't got: the view from the bowler's end, strokes outside these four, and his shadow.
 */

export const CELL = Object.freeze({ w: 108, h: 132 });
export const ANCHOR = Object.freeze({ x: 50, y: 124 });

/** The animations, a row each: a rig clip (sampled evenly from its start to its end) or a still pose. */
export const SHEET_ANIMS = Object.freeze([
  { name: "stance", pose: "stance", frames: 1 },
  { name: "straightDrive", clip: "straightDrive", frames: 12 },
  { name: "forwardDefence", clip: "forwardDefence", frames: 9 },
  { name: "cut", clip: "cut", frames: 10 },
  { name: "pull", clip: "pull", frames: 11 },
]);
const MOST_FRAMES = Math.max(...SHEET_ANIMS.map((a) => a.frames));
export const SHEET_SIZE = Object.freeze({ w: CELL.w * MOST_FRAMES, h: CELL.h * SHEET_ANIMS.length });

/** Colours no team wears, for the parts of him that take a player's kit. */
export const KEY_KIT = Object.freeze({
  shirt: "#ff00ff",
  shade: "#b000b0",
  pants: "#00ffff",
  pantsShade: "#00a0a0",
  skin: "#ffb000",
  cap: "#0000ff",
  cap2: "#ff0000",
  hair: "#00ff00",
  hairStyle: "short",
  beard: "none",
  extras: [],
  build: "average",
  number: 0,
  height: 1.82,
  hand: "right",
});

/** The clip time (s from contact) of each frame of an animation. */
export function frameTimes(anim) {
  if (!anim.clip) return [0];
  const c = BATTER_CLIPS[anim.clip];
  return Array.from({ length: anim.frames }, (_, i) => c.start + ((c.end - c.start) * i) / Math.max(1, anim.frames - 1));
}

const poseOf = (anim, t) => (anim.clip ? sampleBatterMotion(anim.clip, t, { view: "batter" }) : BATTER_POSES[anim.pose]);

/** Draw the whole sheet from the rig into `g` (a 2D context the sheet's size), in `kit`. */
export function drawSheetFromRig(g, kit = KEY_KIT) {
  drawInto(g, () => {
    SHEET_ANIMS.forEach((anim, row) => {
      frameTimes(anim).forEach((t, col) => {
        drawBatter(col * CELL.w + ANCHOR.x, row * CELL.h + ANCHOR.y, 1, poseOf(anim, t), kit, 0, false, "body");
      });
    });
  });
}

const canvasOf = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

const hexOf = (r, g, b) => (r << 16) | (g << 8) | b;

/**
 * Which colour in `kit` each key colour becomes: the same poses drawn in both kits, pixel for pixel, so
 * the shades the drawing works out from a kit (darker skin in shadow, a lighter helmet) are swapped too.
 */
export function keyColourMap(kit) {
  const poses = [BATTER_POSES.stance, sampleBatterMotion("straightDrive", 0), sampleBatterMotion("pull", 0)];
  const draw = (k) => {
    const c = canvasOf(CELL.w * poses.length, CELL.h);
    const g = c.getContext("2d");
    drawInto(g, () => poses.forEach((p, i) => drawBatter(i * CELL.w + ANCHOR.x, ANCHOR.y, 1, p, k, 0, false, "body")));
    return g.getImageData(0, 0, c.width, c.height).data;
  };
  const from = draw(KEY_KIT);
  const to = draw({ ...KEY_KIT, ...kit, hand: "right", number: 0, extras: [], build: "average" });
  // Each key colour's commonest partner.
  const votes = new Map();
  for (let i = 0; i < from.length; i += 4) {
    if (from[i + 3] < 255 || to[i + 3] < 255) continue;
    const a = hexOf(from[i], from[i + 1], from[i + 2]);
    const b = hexOf(to[i], to[i + 1], to[i + 2]);
    if (a === b) continue;
    const v = votes.get(a) ?? new Map();
    v.set(b, (v.get(b) ?? 0) + 1);
    votes.set(a, v);
  }
  const map = new Map();
  for (const [a, v] of votes) map.set(a, [...v].sort((x, y) => y[1] - x[1])[0][0]);
  return map;
}

/** The sheet in a player's colours, made once per kit. */
const recoloured = new Map();
function sheetFor(source, kit) {
  const key = JSON.stringify([kit.shirt, kit.shade, kit.pants, kit.pantsShade, kit.skin, kit.cap, kit.cap2, kit.hair]);
  let c = recoloured.get(key);
  if (c) return c;
  c = canvasOf(SHEET_SIZE.w, SHEET_SIZE.h);
  const g = c.getContext("2d");
  g.drawImage(source, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const map = keyColourMap(kit);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const to = map.get(hexOf(d[i], d[i + 1], d[i + 2]));
    if (to === undefined) continue;
    d[i] = to >> 16;
    d[i + 1] = (to >> 8) & 255;
    d[i + 2] = to & 255;
  }
  g.putImageData(img, 0, 0);
  if (recoloured.size > 24) recoloured.clear();
  recoloured.set(key, c);
  return c;
}

/** The key-colour sheet: the painted one if it's in, otherwise drawn from the rig (once). */
let rigSheet = null;
function keySheet(images) {
  const painted = images?.["batter/sheet"];
  if (painted) return painted;
  if (!rigSheet) {
    rigSheet = canvasOf(SHEET_SIZE.w, SHEET_SIZE.h);
    drawSheetFromRig(rigSheet.getContext("2d"));
  }
  return rigSheet;
}

/** The frame (row, col) for a rig clip at `time` (s from contact), or the stance; null if the sheet hasn't it. */
/**
 * The sandbox has four strokes: the others borrow the nearest of them, so the sheet is seen on most balls.
 * A clip not covered here (sweeps, ramps, leaves, ducks) is drawn by the rig.
 */
const BORROW = [
  [/^(forwardDefence|backFootDefence|smother|jab|fend)$/, "forwardDefence"],
  [/^(cut|lateCut|upperCut)$/, "cut"],
  [/^(pull|hook|frontFootPull)$/, "pull"],
  [/Drive$|^(slogMidwicket|clipOffPads|legGlance)$/, "straightDrive"],
];
export const sheetClipFor = (clipName) =>
  SHEET_ANIMS.some((a) => a.clip === clipName) ? clipName : (BORROW.find(([re]) => re.test(clipName))?.[1] ?? null);

export function sheetFrame(clipName, time) {
  if (!clipName) return { row: 0, col: 0 };
  const row = SHEET_ANIMS.findIndex((a) => a.clip === sheetClipFor(clipName));
  if (row < 0) return null;
  const times = frameTimes(SHEET_ANIMS[row]);
  let col = 0;
  for (let i = 1; i < times.length; i++) if (Math.abs(times[i] - time) < Math.abs(times[col] - time)) col = i;
  return { row, col };
}

/**
 * Draw the striker from the sheet into `g`, feet at (x, y), `scale` times the sheet's size, in `kit`
 * (mirrored for a left-hander). `frame` from sheetFrame. `images` the game's loaded images.
 */
export function drawSheetBatter(g, images, frame, x, y, scale, kit) {
  const sheet = sheetFor(keySheet(images), kit);
  const w = CELL.w * scale;
  const h = CELL.h * scale;
  g.save();
  g.imageSmoothingEnabled = false;
  if (kit.hand === "left") {
    g.translate(Math.round(x) * 2, 0);
    g.scale(-1, 1);
  }
  g.drawImage(
    sheet,
    frame.col * CELL.w,
    frame.row * CELL.h,
    CELL.w,
    CELL.h,
    Math.round(x - ANCHOR.x * scale),
    Math.round(y - ANCHOR.y * scale),
    Math.round(w),
    Math.round(h),
  );
  g.restore();
}
