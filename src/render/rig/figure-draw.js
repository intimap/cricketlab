import { fillCircle, fillEllipse, fillPolygon, fillRect } from "../../engine/screen.js";
import { drawText } from "../../engine/text.js";
import { BAT_FACE, BAT_EDGE, BOOT, HAIR, PAD, PAD_SHADE, groundShadow, darken, lighten, drawFacialHair } from "../kit.js";
import { BUILDS } from "../skins.js";
import { drawLimbChain } from "./limb-chain.js";

/**
 * Any figure on the shared skeleton (rig/skeleton.js JOINTS), drawn in the close view's pixel style: limbs as
 * runs of dots, a torso between shoulders and hips, boots, and a head that shows a face towards the camera and
 * the back of the head (with his shirt number) away from it. Parts are drawn far to near.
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

/** Limb thickness (m) at each end; the knee and elbow the same either side, so the bend is smooth. */
const R = { thigh: [0.085, 0.062], shin: [0.062, 0.045], upper: [0.05, 0.043], fore: [0.043, 0.036], spine: 0.15 };
/** The round of each shoulder over the torso's corner (m). */
const SHOULDER = 0.052;

const UMPIRE = { shirt: "#f4f4f0", shade: "#d8d8d0", pants: "#2a2d36", pantsShade: "#1c1e25" };
const KEEPER_GLOVE = "#f0b030";
const BAT_LENGTH = 0.86;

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
  const S = Object.fromEntries(Object.entries(skeleton).map(([k, p]) => [k, p && "y" in p ? screen(p) : p]));

  // Thicker or thinner limbs for his build, as the batter's (render/skins.js).
  const thick = BUILDS[kit.build] ?? 1;
  // A limb through its joints in one piece (rig/limb-chain.js): radii in metres at each point.
  const chain = (points, radii, colour, shade) =>
    drawLimbChain(
      points,
      radii.map((r) => r * thick * ppm),
      colour,
      shade,
    );
  const limb = (a, b, r0, r1, colour, shade) => chain([a, b], [r0, r1], colour, shade);
  const umpire = !!opts.umpire;
  const shirt = umpire ? UMPIRE.shirt : kit.shirt;
  const shirtShade = umpire ? UMPIRE.shade : kit.shade;
  const pants = umpire ? UMPIRE.pants : kit.pants;
  const pantsShade = umpire ? UMPIRE.pantsShade : (kit.pantsShade ?? kit.shade);
  const skin = kit.skin;
  const skinShade = darken(skin, 30);
  const padded = opts.bat || opts.keeper;
  const glove = opts.keeper ? KEEPER_GLOVE : opts.bat ? "#f1f1f1" : null;
  // Facing the camera if his head faces back towards it.
  const toCamera = -(skeleton.headFacing ?? skeleton.facing).z * away;

  groundShadow(root.x, root.y, 0.32 * ppm, 0.08 * ppm, 0.3);

  const mean = (...ps) => ps.reduce((sum, p) => sum + depth(p), 0) / ps.length;
  const parts = [
    { d: mean(skeleton.kneeL, skeleton.ankleL), draw: () => leg(S.hipL, S.kneeL, S.ankleL, "L") },
    { d: mean(skeleton.kneeR, skeleton.ankleR), draw: () => leg(S.hipR, S.kneeR, S.ankleR, "R") },
    { d: depth(skeleton.pelvis) + 0.001, draw: () => torso() },
    // The head always over his own shoulders and neck.
    { d: Math.min(depth(skeleton.head), depth(skeleton.pelvis)) - 0.005, draw: () => head() },
    { d: mean(skeleton.elbowL, skeleton.handL), draw: () => armOf(S.shoulderL, S.elbowL, S.handL, S.fingersL, false) },
    { d: mean(skeleton.elbowR, skeleton.handR), draw: () => armOf(S.shoulderR, S.elbowR, S.handR, S.fingersR, true) },
  ];
  if (opts.bat && skeleton.bat) {
    const toe = {
      x: skeleton.handL.x + skeleton.bat.x * BAT_LENGTH,
      y: Math.max(0.02, skeleton.handL.y + skeleton.bat.y * BAT_LENGTH),
      z: skeleton.handL.z + skeleton.bat.z * BAT_LENGTH,
    };
    // The bat goes in just behind the hand that carries it.
    parts.push({ d: mean(skeleton.handL, toe) + 0.002, draw: () => bat(S.handL, screen(toe)) });
  }
  parts.sort((a, b) => b.d - a.d);
  for (const part of parts) part.draw();

  function leg(hip, knee, ankle, side) {
    if (padded) {
      limb(hip, knee, R.thigh[0], R.thigh[1], pants, pantsShade);
      limb(mid(knee, hip, 0.18), ankle, 0.075, 0.065, PAD, PAD_SHADE);
    } else chain([hip, knee, ankle], [R.thigh[0], R.thigh[1], R.shin[1]], pants, pantsShade);
    // The boot over the foot's heel, ball and toes (rig/extremities.js), from the ankle down.
    const heel = S[`heel${side}`];
    const ball = S[`ball${side}`];
    limb(ankle, mid(heel, ball, 0.35), 0.045, 0.042, BOOT);
    chain([heel, ball, S[`toe${side}`]], [0.034, 0.036, 0.024], BOOT);
  }

  function armOf(shoulder, elbow, hand, fingers, right) {
    // Short sleeves, but the umpire's coat comes down to his wrists.
    if (umpire) {
      chain([shoulder, elbow, hand], [R.upper[0] + 0.006, R.upper[1] + 0.006, R.fore[1]], shirt, shirtShade);
    } else {
      // The bare arm bends round the elbow in one piece; the sleeve over it stops short of the elbow.
      chain([shoulder, elbow, hand], [R.upper[0], R.upper[1], R.fore[1]], skin, skinShade);
      limb(shoulder, mid(shoulder, elbow, 0.78), R.upper[0] + 0.004, R.upper[1] + 0.004, shirt, shirtShade);
      if ((kit.extras ?? []).includes("sweatbands")) {
        const w = mid(elbow, hand, 0.8);
        fillCircle(w.x, w.y, Math.max(0.8, 0.048 * thick * ppm), kit.cap2 ?? kit.cap);
      }
    }
    const size = opts.keeper ? 0.07 : glove ? 0.055 : 0.045;
    fillCircle(hand.x, hand.y, Math.max(0.8, size * ppm), glove ?? skin);
    // The hand on past the wrist to the fingers.
    limb(hand, fingers, size * 0.85, size * 0.6, glove ?? skin);
    if (right && opts.finger) limb(hand, { x: hand.x, y: hand.y - 0.12 * ppm }, 0.016, 0.014, skin);
    if (right && opts.ball) fillCircle(hand.x, hand.y - 0.02 * ppm, Math.max(0.7, 0.035 * ppm), opts.ball);
  }

  function bat(hand, toe) {
    limb(hand, toe, 0.035, 0.05, BAT_EDGE);
    limb(mid(hand, toe, 0.3), toe, 0.025, 0.035, BAT_FACE);
  }

  function torso() {
    const neck = S.neck;
    const p = S.pelvis;
    // A thick spine gives him depth from any side; the shoulders and hips give his width when square on.
    chain([p, S.chest, neck], [R.spine * 0.9, R.spine, R.spine], shirt, shirtShade);
    // The umpire's coat hangs below his hips.
    const hem = umpire ? 0.12 * ppm : 0;
    fillPolygon(
      [
        S.shoulderL,
        S.shoulderR,
        mid(S.hipR, S.shoulderR, 0.15),
        { x: S.hipR.x, y: S.hipR.y + hem },
        { x: S.hipL.x, y: S.hipL.y + hem },
        mid(S.hipL, S.shoulderL, 0.15),
      ],
      shirt,
    );
    // Round shoulders over the corners, rather than a box.
    for (const sh of [S.shoulderL, S.shoulderR]) fillCircle(sh.x, sh.y, Math.max(1, SHOULDER * thick * ppm), shirt);
    if (!umpire) limb(S.hipL, S.hipR, 0.09, 0.09, pants, pantsShade);
    limb(neck, mid(neck, S.head, 0.55), 0.05, 0.05, skin);
    // The umpire's tie, seen from the front.
    if (umpire && toCamera > 0.2) limb(neck, mid(neck, p, 0.45), 0.012, 0.02, UMPIRE.pants);
  }

  function head() {
    const h = S.head;
    const r = Math.max(1.5, 0.115 * ppm);
    const hair = kit.hair ?? HAIR;
    const style = kit.hairStyle ?? "short";
    const wear = opts.headwear ?? null;
    // The cap's peak or the hat's brim, out in front of his face.
    const look = skeleton.headFacing ?? skeleton.facing;
    const front = screen({
      x: skeleton.head.x + look.x * 0.1,
      y: skeleton.head.y + 0.05 + look.y * 0.1,
      z: skeleton.head.z + look.z * 0.1,
    });
    if (wear === "cap" && toCamera < 0) fillEllipse(front.x, front.y, r * 0.8, r * 0.25, darken(kit.cap));
    if (toCamera > 0.2) {
      fillCircle(h.x, h.y, r, skin);
      if (style !== "bald" && wear !== "helmet") fillEllipse(h.x, h.y - r * 0.55, r * 1.02, r * 0.55, hair);
      face(h, r, wear === "helmet");
    } else if (toCamera > -0.2 && Math.abs(front.x - h.x) > r * 0.2) {
      // Side-on: his profile, the hair over the back of his head and an eye towards the way he faces.
      const side = Math.sign(front.x - h.x);
      fillCircle(h.x, h.y, r, skin);
      fillCircle(h.x + side * r * 0.95, h.y + r * 0.15, Math.max(0.6, r * 0.22), skin);
      if (style !== "bald" && wear !== "helmet") fillEllipse(h.x - side * r * 0.3, h.y - r * 0.35, r * 0.85, r * 0.75, hair);
      if (wear !== "helmet") {
        const eye = Math.max(1, Math.round(r * 0.22));
        fillRect(h.x + side * r * 0.55 - eye / 2, h.y, eye, eye, "#1d1d22");
      }
    } else {
      fillCircle(h.x, h.y, r, style === "bald" ? skin : hair);
      // From behind: his number across the shoulders, once he's big enough on screen to read it.
      if (kit.number && ppm > 38 && toCamera < -0.5 && !umpire) {
        const back = mid(S.neck, S.pelvis, 0.35);
        drawText(String(kit.number), back.x, back.y - 3, {
          align: "center",
          color: kit.numberColour ?? kit.cap ?? "#1d1d22",
          shadow: null,
        });
      }
    }
    if (wear === "cap") {
      fillEllipse(h.x, h.y - r * 0.5, r * 1.05, r * 0.62, kit.cap);
      if (toCamera >= 0) fillEllipse(front.x, front.y, r * 0.8, r * 0.25, darken(kit.cap));
    } else if (wear === "hat") {
      fillEllipse(h.x, h.y - r * 0.35, r * 1.75, r * 0.36, UMPIRE.shirt);
      fillEllipse(h.x, h.y - r * 0.75, r * 0.98, r * 0.62, UMPIRE.shirt);
      fillRect(h.x - r * 0.95, h.y - r * 0.55, r * 1.9, Math.max(1, r * 0.2), UMPIRE.pants);
    } else if (wear === "helmet") {
      fillEllipse(h.x, h.y - r * 0.15, r * 1.12, r * 1.05, kit.cap);
      fillCircle(h.x - r * 0.35, h.y - r * 0.55, r * 0.35, lighten(kit.cap));
      if (toCamera > 0.2) {
        // The grille over his face.
        for (const dy of [0.25, 0.6]) fillRect(h.x - r * 0.8, h.y + dy * r, r * 1.6, Math.max(1, r * 0.14), "#9aa0a6");
      }
    }
  }

  function face(h, r, helmet) {
    // Facial hair and the like are drawn in the 48-unit figure space (render/kit.js): 4.6 units to the head's radius.
    const k = r / 4.6;
    const rect = (x, y, w, hh, c) => fillRect(h.x + x * k, h.y + y * k, Math.max(1, w * k), Math.max(1, hh * k), c);
    // Eyes on the ball: they shift towards it, across and up, as far as the face allows.
    const look = opts.lookAt;
    const across = look ? Math.max(-1, Math.min(1, (look.x - h.x) / (r * 8))) * 0.22 : 0;
    const up = look ? Math.max(-1, Math.min(1, (h.y - look.y) / (r * 10))) * 0.15 : 0;
    const extras = kit.extras ?? [];
    if (!helmet && extras.includes("sunglasses")) {
      rect(-3.6 + across * 4.6, -0.8 - up * 4.6, 7.2, 1.8, "#15171c");
      rect(-2.6 + across * 4.6, -0.4 - up * 4.6, 1, 0.5, "#8fb8d8");
    } else if (!helmet) {
      const eye = Math.max(1, Math.round(r * 0.22));
      for (const dx of [-0.38, 0.38]) fillRect(h.x + (dx + across) * r - eye / 2, h.y - up * r, eye, eye, "#1d1d22");
    }
    if (!helmet && extras.includes("zinc")) {
      rect(-0.7, 0.3, 1.6, 1.4, "#f6f6f0");
      rect(-1.4, 2.5, 2.8, 0.7, "#f6f6f0");
    }
    drawFacialHair(kit, { x: 0, y: 0 }, h, k, helmet, rect);
  }
}

const mid = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
