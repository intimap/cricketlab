import { drawOutlined } from "../../engine/outline.js";
import { BAT_EDGE, BAT_FACE, BOOT, darken, groundShadow } from "../kit.js";
import { BUILDS } from "../skins.js";
import { BODY } from "./body.js";
import { drawArm, drawLeg, drawTrunk, limb } from "./figure-body.js";
import { drawHead } from "./figure-head.js";
import { lightingFor, tones } from "./figure-light.js";
import { JOINTS } from "./skeleton.js";
import { length3, mix3, sub3 } from "./vec3.js";

/**
 * Any figure on the shared skeleton (rig/skeleton.js JOINTS), drawn in the close view's pixel style from its
 * joints in 3D: a trunk shaped round the spine and limbs through the swell of their muscles
 * (rig/figure-body.js), a head that shows a face, a profile or the back of it at any turn (rig/figure-head.js),
 * all shaded from the sun's side (rig/figure-light.js) and, once he's big enough, outlined a pixel darker than
 * his kit so he stands out on the grass. Parts are drawn far to near.
 *
 * view: { root: screen point under `anchor` (default his pelvis), ppm: pixels per metre, line: world x of his
 *         x = 0, sx: screen x per metre of world x (+1 or -1), away: +1 if larger z is farther from the camera,
 *         -1 if nearer, mirror: -1 to mirror his x (a left-armer), anchor?: { x, z } }.
 * opts: { ball?: colour of a ball in his right hand, umpire?, bat? (pads, helmet, gloves, a bat in his left
 *         hand), keeper? (pads and gloves), headwear?: "cap" | "hat" | "helmet" (bare-headed by default),
 *         finger?: the umpire's raised finger, lookAt?: a screen point his eyes follow (the ball) }.
 */

/** How far up the screen a metre further from the camera lifts a point (the close camera looks down a little). */
const DEPTH_RISE = 0.22;

const UMPIRE = { shirt: "#f4f4f0", shade: "#d8d8d0", pants: "#2a2d36", pantsShade: "#1c1e25" };
const KEEPER_GLOVE = "#f0b030";
const BATTING_GLOVE = "#f1f1f1";
const BAT_LENGTH = 0.86;
/** Figures shorter than this on screen (px) go without an outline: it would swamp them. */
const OUTLINED_FROM = 18;
/** How much darker than the kit beside it the outline is (engine/outline.js). */
const OUTLINE_SHADE = 0.62;

export function drawRigFigure(skeleton, kit, view, opts = {}) {
  const { root, ppm, line, sx, away } = view;
  const mirror = view.mirror ?? 1;
  const anchor = view.anchor ?? skeleton.pelvis;
  const rootZ = anchor.z;
  const worldX = (p) => line - p.x * mirror;
  const rootX = worldX(anchor);
  const screen = (p) => ({
    x: root.x + (worldX(p) - rootX) * ppm * sx,
    y: root.y - p.y * ppm - (p.z - rootZ) * away * ppm * DEPTH_RISE,
  });
  const depth = (p) => (p.z - rootZ) * away;
  const umpire = !!opts.umpire;
  const spine = length3(sub3(skeleton.chest, skeleton.pelvis)) + length3(sub3(skeleton.neck, skeleton.chest));
  const pen = {
    skeleton,
    kit,
    // His size against the reference body, and thicker or thinner limbs for his build (render/skins.js).
    k: spine / BODY.spine,
    ppm,
    thick: BUILDS[kit.build] ?? 1,
    screen,
    ...lightingFor({ sx, away, mirror }, DEPTH_RISE),
    umpire,
    padded: !!(opts.bat || opts.keeper),
    keeper: !!opts.keeper,
    shirt: tones(umpire ? UMPIRE.shirt : kit.shirt, umpire ? UMPIRE.shade : kit.shade),
    pants: tones(umpire ? UMPIRE.pants : kit.pants, umpire ? UMPIRE.pantsShade : (kit.pantsShade ?? kit.shade)),
    skin: tones(kit.skin, darken(kit.skin, 30)),
    boot: tones(BOOT),
    glove: opts.keeper ? tones(KEEPER_GLOVE) : opts.bat ? tones(BATTING_GLOVE, "#c9c9c0") : null,
    // The collar and sleeve hems in the team's second colour.
    trim: kit.cap2 ?? kit.cap ?? kit.shade,
  };

  groundShadow(root.x, root.y, 0.32 * ppm, 0.08 * ppm, 0.3);

  const mean = (...ps) => ps.reduce((sum, p) => sum + depth(p), 0) / ps.length;
  const parts = [
    { d: mean(skeleton.kneeL, skeleton.ankleL), draw: () => drawLeg(pen, "L") },
    { d: mean(skeleton.kneeR, skeleton.ankleR), draw: () => drawLeg(pen, "R") },
    { d: depth(skeleton.pelvis) + 0.001, draw: () => drawTrunk(pen) },
    // The head always over his own shoulders and neck.
    {
      d: Math.min(depth(skeleton.head), depth(skeleton.pelvis)) - 0.005,
      draw: () => drawHead(pen, { headwear: opts.headwear, lookAt: opts.lookAt }),
    },
    { d: mean(skeleton.elbowL, skeleton.handL), draw: () => drawArm(pen, "L") },
    { d: mean(skeleton.elbowR, skeleton.handR), draw: () => drawArm(pen, "R", { ball: opts.ball, finger: opts.finger }) },
  ];
  const points = JOINTS.map((name) => screen(skeleton[name]));
  if (opts.bat && skeleton.bat) {
    const hand = skeleton.handL;
    const toe = {
      x: hand.x + skeleton.bat.x * BAT_LENGTH,
      y: Math.max(0.02, hand.y + skeleton.bat.y * BAT_LENGTH),
      z: hand.z + skeleton.bat.z * BAT_LENGTH,
    };
    points.push(screen(toe));
    // The bat goes in just behind the hand that carries it.
    parts.push({
      d: mean(hand, toe) + 0.002,
      draw: () => {
        limb(pen, [hand, toe], [0.035, 0.05], tones(BAT_EDGE), true);
        limb(pen, [mix3(hand, toe, 0.3), toe], [0.025, 0.035], tones(BAT_FACE), true);
      },
    });
  }
  parts.sort((a, b) => b.d - a.d);
  const drawParts = () => {
    for (const part of parts) part.draw();
  };
  if (skeleton.head.y * ppm < OUTLINED_FROM || typeof document === "undefined") {
    drawParts();
    return;
  }
  // Round everything he could reach past his joints: his head and hat, gloves, boots.
  const pad = 0.22 * ppm + 2;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const box = { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: 0, h: 0 };
  box.w = Math.max(...xs) + pad - box.x;
  box.h = Math.max(...ys) + pad - box.y;
  drawOutlined(drawParts, box, OUTLINE_SHADE);
}
