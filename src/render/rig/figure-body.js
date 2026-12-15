import { drawCut, drawLine, fillCircle, fillPolygon } from "../../engine/screen.js";
import { drawText } from "../../engine/text.js";
import { PAD, PAD_SHADE } from "../kit.js";
import { drawLimbBands, drawLimbChain, drawMergedBands } from "./limb-chain.js";
import { limbBands, limbLight, shadedDisc, spriteStyle, toneFacing, tones } from "./figure-light.js";
import { add3, cross3, dot3, length3, mix3, mul3, sub3, unit3, v3 } from "./vec3.js";

/**
 * The body of a figure on the shared skeleton, drawn from its joints in 3D (rig/figure-draw.js projects it
 * and orders the parts): a trunk shaped as rings round the bending spine, from the seat of his trousers to
 * the base of his neck, each face toned by how it turns to the light (rig/figure-light.js); legs and arms
 * through the swell of thigh, calf, biceps and forearm; mitten hands with a thumb; boots with a heel, a sole
 * and a toe cap; and the kit's trims, a collar and sleeve hems in his team's colour.
 *
 * pen (figure-draw.js): { skeleton, kit, k, ppm, thick, screen (3D to screen), light, toCamera, side (the
 * sun's side of the screen), shirt, pants, skin, boot, glove (tones), trim (a colour), umpire, padded, keeper }.
 */

/** Sides to each ring round the trunk: enough to turn smoothly, few enough to shade in bands. */
const SIDES = 10;
const SOLE = "#d8d7cd";

/**
 * Drawn as sprites (rig/figure-light.js), the shapes are a 16-bit sprite's: a chest broader than the waist
 * (a V from the shoulders), round deltoids, the biceps and forearm swelling either side of a lean elbow, the
 * thigh into a narrower knee and the calf below it, and the trousers loose enough to break over the boot.
 * Classic keeps the shapes they were.
 */
const SHAPES = {
  classic: {
    chest: 0.88,
    chestDepth: 0.11,
    waist: 0.025,
    shoulder: 0.012,
    hem: [0.05, 0.106],
    deltoid: 0.056,
    arm: [0.05, 0.047, 0.038, 0.043, 0.031],
    sleeve: [0.058, 0.052],
    leg: [0.08, 0.078, 0.058, 0.056, 0.042],
    padThigh: [0.08, 0.078, 0.062],
  },
  sprite: {
    chest: 1.06,
    chestDepth: 0.118,
    waist: -0.012,
    shoulder: 0.006,
    deltoid: 0.07,
    hem: [0.064, 0.114],
    arm: [0.054, 0.05, 0.034, 0.047, 0.028],
    sleeve: [0.064, 0.057],
    leg: [0.086, 0.081, 0.054, 0.06, 0.05],
    padThigh: [0.086, 0.08, 0.06],
  },
};
const shapes = () => (spriteStyle() ? SHAPES.sprite : SHAPES.classic);
const TIE = "#2a2d36";

/** A limb through 3D points (rig/limb-chain.js), radii in metres at each, shaded unless `flat`. */
export function limb(pen, points, radii, t, flat = false) {
  const px = radii.map((r) => r * pen.thick * pen.ppm);
  if (spriteStyle()) {
    const bands = flat ? [{ colour: t.base, off: 0, offY: 0, trim: 0 }] : limbBands(Math.max(...px), pen.side, t);
    drawLimbBands(points.map(pen.screen), px, bands);
    return;
  }
  const light = limbLight(Math.max(...px), pen.side);
  drawLimbChain(points.map(pen.screen), px, t.base, flat ? null : t.shade, light);
}

/** The part of `dir` square to `bone`, as a unit vector (none if they line up). */
function squareTo(dir, bone) {
  const b = unit3(bone);
  const p = sub3(dir, mul3(b, dot3(dir, b)));
  return length3(p) > 1e-6 ? unit3(p) : v3(0, 0, 0);
}

/**
 * A ring round the trunk at `c`, in the plane square to `up`: half-width `w` along `across` (or, where that
 * runs along the spine, as he'd be across facing `ahead`: lying on his side), half-depth `d`. Its points
 * start on the same side as the ring before it, so the faces between them don't twist.
 */
function ring(c, across, up, w, d, ahead, before = null) {
  const u = unit3(up);
  let a = sub3(across, mul3(u, dot3(across, u)));
  a = unit3(length3(a) < 0.5 * length3(across) ? cross3(ahead, u) : a, v3(1, 0, 0));
  if (before && dot3(a, before.a) < 0) a = mul3(a, -1);
  const forward = cross3(u, a);
  const pts = [];
  for (let i = 0; i < SIDES; i++) {
    const turn = (i / SIDES) * Math.PI * 2;
    pts.push(add3(c, add3(mul3(a, w * Math.cos(turn)), mul3(forward, d * Math.sin(turn)))));
  }
  return { c, up: u, a, pts };
}

/** Rings in a run, each turned to match the one before (see ring). */
function rings(specs) {
  const out = [];
  for (const [c, across, up, w, d, ahead, slope] of specs) out.push({ ...ring(c, across, up, w, d, ahead, out.at(-1)), slope });
  return out;
}

/**
 * A face through `pts` with its normal pointing away from `inside`. Its tone goes by the way it faces round
 * the body (square to `along`, if given), so the shading runs in bands down his side as a painted sprite's does.
 */
function face(pts, inside, along = null) {
  const mid = mul3(pts.reduce(add3, v3(0, 0, 0)), 1 / pts.length);
  let n = unit3(cross3(sub3(pts[1], pts[0]), sub3(pts.at(-1), pts[0])));
  if (dot3(n, sub3(mid, inside)) < 0) n = mul3(n, -1);
  const round = along ? unit3(sub3(n, mul3(along, dot3(n, along))), n) : n;
  return { pts, mid, n, round };
}

/** The faces of a run of rings, closed over the top or the bottom ring if asked. */
export function shell(rings, caps = {}) {
  const faces = [];
  for (let r = 0; r + 1 < rings.length; r++) {
    const lo = rings[r];
    const hi = rings[r + 1];
    const axis = mix3(lo.c, hi.c, 0.5);
    // A band marked `slope` (over the shoulders, under the seat) takes the light on its slope.
    const along = lo.slope ? null : unit3(sub3(hi.c, lo.c));
    for (let i = 0; i < SIDES; i++) {
      const j = (i + 1) % SIDES;
      faces.push(face([lo.pts[i], lo.pts[j], hi.pts[j], hi.pts[i]], axis, along));
    }
  }
  const top = rings.at(-1);
  const bottom = rings[0];
  if (caps.top) faces.push(face(top.pts, sub3(top.c, top.up)));
  if (caps.bottom) faces.push(face(bottom.pts, add3(bottom.c, bottom.up)));
  return faces;
}

/**
 * The trunk as two shells: his trousers from the seat to the belt, and his shirt from its hem (an umpire's
 * coat hangs lower) round the waist, the ribs and over the shoulders to the collar. The lower rings follow
 * the hips' turn, the upper the shoulders', so he twists through the waist and bends with his back.
 */
export function trunkShells(s, k, umpire = false) {
  const shape = shapes();
  const lowUp = unit3(sub3(s.chest, s.pelvis));
  const chestUp = s.chestUp ?? unit3(sub3(s.neck, s.chest));
  const hipAcross = unit3(sub3(s.hipR, s.hipL));
  const shoulderAcross = unit3(sub3(s.shoulderR, s.shoulderL));
  const across = s.across ?? shoulderAcross;
  const hipHalf = length3(sub3(s.hipR, s.hipL)) / 2;
  const span = length3(sub3(s.shoulderR, s.shoulderL)) / 2;
  const collarbone = length3(sub3(s.shoulderR, s.neck));
  const at = (p, dir, m) => add3(p, mul3(dir, m * k));
  const hipsAhead = s.hipFacing ?? s.facing;
  // The seat no wider than where his thighs meet it, so they make the line of his hips.
  const pants = rings([
    [at(s.pelvis, lowUp, -0.09), hipAcross, lowUp, hipHalf + 0.01 * k, 0.095 * k, hipsAhead],
    [at(s.pelvis, lowUp, 0.06), hipAcross, lowUp, hipHalf + 0.04 * k, 0.1 * k, hipsAhead],
  ]);
  // The collar square to the chest like the shoulders under it (the neck rises from it at its own angle), and
  // above them even when his arms go up over his head and lift them round his neck.
  const hem = umpire ? [-0.13, 0.06, 0.118] : [-0.01, ...shape.hem];
  const shoulders = at(mix3(s.shoulderL, s.shoulderR, 0.5), chestUp, -0.035);
  const collar = add3(s.neck, mul3(chestUp, Math.max(0.025 * k, dot3(sub3(shoulders, s.neck), chestUp) + 0.02 * k)));
  const shirt = rings([
    [at(s.pelvis, lowUp, hem[0]), hipAcross, lowUp, hipHalf + hem[1] * k, hem[2] * k, hipsAhead],
    [at(s.pelvis, lowUp, 0.16), add3(hipAcross, across), add3(lowUp, chestUp), hipHalf + shape.waist * k, 0.095 * k, s.facing],
    [at(s.chest, chestUp, 0.05), across, chestUp, collarbone * shape.chest, shape.chestDepth * k, s.facing],
    [shoulders, shoulderAcross, chestUp, span + shape.shoulder * k, 0.088 * k, s.facing, true],
    [collar, shoulderAcross, chestUp, 0.07 * k, 0.06 * k, s.facing],
  ]);
  return { pants: shell(pants, { bottom: true }), shirt: shell(shirt, { top: true }) };
}

/** The trunk: the inside of the shirt (seen up under its hem), the trousers, the shirt, the shoulders' round. */
export function drawTrunk(pen) {
  const s = pen.skeleton;
  const { pants, shirt } = trunkShells(s, pen.k, pen.umpire);
  const near = (f) => dot3(f.n, pen.toCamera) > 0;
  const far = (p) => -dot3(p, pen.toCamera);
  const back = (a, b) => far(b.mid) - far(a.mid);
  const fill = (f, colour) => fillPolygon(f.pts.map(pen.screen), colour);
  // The far shoulder's round goes behind the shirt, the near one over it (both over it, square on).
  const shoulders = [s.shoulderL, s.shoulderR].sort((a, b) => far(b) - far(a));
  const square = Math.abs(far(shoulders[0]) - far(shoulders[1])) < 0.05;
  const cap = (p) => {
    const at = pen.screen(p);
    shadedDisc(at.x, at.y, Math.max(1, shapes().deltoid * pen.thick * pen.ppm), pen.shirt, pen.side);
  };
  if (!square) cap(shoulders[0]);
  // (Too small to see up under it, he goes without.)
  if (pen.ppm >= 20) for (const f of shirt.filter((f) => !near(f)).sort(back)) fill(f, pen.shirt.deep);
  if (spriteStyle()) drawHips(pen);
  else for (const f of pants.filter(near).sort(back)) fill(f, toneFacing(f.round, pen.light, pen.pants));
  for (const f of shirt.filter(near).sort(back)) fill(f, toneFacing(f.round, pen.light, pen.shirt));
  for (const p of square ? shoulders : shoulders.slice(1)) cap(p);

  const toCamera = dot3(s.facing, pen.toCamera);
  // The umpire's tie, seen from the front.
  if (pen.umpire && toCamera > 0.2) {
    limb(
      pen,
      [add3(s.neck, mul3(s.facing, 0.07)), add3(mix3(s.neck, s.chest, 0.9), mul3(s.facing, 0.11))],
      [0.012, 0.02],
      tones(TIE),
      true,
    );
  }
  // From behind, his number across his back once he's big enough on screen to read it.
  const kit = pen.kit;
  if (kit.number && pen.ppm > 38 && toCamera < -0.5 && !pen.umpire) {
    const back = pen.screen(add3(add3(s.chest, mul3(s.chestUp, 0.03)), mul3(s.facing, -0.09)));
    // Twice the size once he's twice as big as the far-end figures.
    const big = pen.ppm >= 78;
    drawText(String(kit.number), back.x, back.y - (big ? 6 : 3), {
      align: "center",
      color: kit.numberColour ?? kit.cap ?? "#1d1d22",
      shadow: null,
      scale: big ? 2 : 1,
    });
  }
}

/** The open neck of his shirt, face on once he's big enough: a V of skin below the throat, edged in shade. */
export function drawCollar(pen) {
  const s = pen.skeleton;
  if (pen.ppm < 30 || pen.umpire || dot3(s.facing, pen.toCamera) < 0.3) return;
  const k = pen.k;
  const at = (r, u, f) =>
    pen.screen(add3(s.neck, add3(mul3(s.across, r * k), add3(mul3(s.chestUp, u * k), mul3(s.facing, f * k)))));
  const left = at(-0.045, 0, 0.05);
  const right = at(0.045, 0, 0.05);
  const tip = at(0, -0.075, 0.09);
  fillPolygon([left, right, tip], pen.skin.base);
  for (const edge of [left, right]) drawLine(edge.x, edge.y, tip.x, tip.y, 1, pen.shirt.shade);
}

/** A leg from the hip: trousers over the thigh's swell, the knee and the calf behind the shin (or a pad), then the boot. */
export function drawLeg(pen, side) {
  const s = pen.skeleton;
  const [hip, knee, ankle] = [s[`hip${side}`], s[`knee${side}`], s[`ankle${side}`]];
  const [heel, ball, toe] = [s[`heel${side}`], s[`ball${side}`], s[`toe${side}`]];
  const ahead = unit3(sub3(ball, heel));
  const thighFront = squareTo(ahead, sub3(knee, hip));
  const shinFront = squareTo(ahead, sub3(ankle, knee));
  const { top, thigh } = thighTop(pen, side);
  if (pen.padded) {
    limb(pen, [top, thigh, knee], shapes().padThigh, pen.pants);
    drawPad(pen, hip, knee, ankle, shinFront);
  } else {
    const calf = add3(mix3(knee, ankle, 0.3), mul3(shinFront, -0.012));
    limb(pen, [top, thigh, knee, calf, ankle], shapes().leg, pen.pants);
    crease(pen, hip, knee, ankle, add3(thighFront, shinFront));
  }
  drawBoot(pen, ankle, heel, ball, toe);
}

/** Where a thigh starts (up in the seat) and its swell partway down, as drawLeg draws it. */
function thighTop(pen, side) {
  const s = pen.skeleton;
  const [hip, knee, ankle, heel, ball] = ["hip", "knee", "ankle", "heel", "ball"].map((j) => s[`${j}${side}`]);
  const thighFront = squareTo(unit3(sub3(ball, heel)), sub3(knee, hip));
  const top = mix3(hip, s.pelvis, 0.2);
  return { top, thigh: add3(mix3(hip, knee, 0.4), mul3(thighFront, 0.006)), knee, ankle };
}

/**
 * Sprite style: the seat and the tops of both thighs as one shape, shaded in one pass over the legs already
 * drawn, so they grow out of his hips instead of sitting on them like two tubes. Each thigh is cut off square
 * partway down, where it meets the same bands of the leg below.
 */
function drawHips(pen) {
  const s = pen.skeleton;
  const radii = pen.padded ? shapes().padThigh : shapes().leg;
  const px = radii.map((r) => r * pen.thick * pen.ppm);
  const bands = limbBands(Math.max(...px), pen.side, pen.pants);
  const up = unit3(sub3(s.chest, s.pelvis));
  const legs = ["L", "R"].map((side) => thighTop(pen, side));
  const far = 400;
  const cuts = [];
  // The whole of each thigh, as the leg drew it, so either side of the cut they're the same pixels.
  const pieces = legs.map(({ top, thigh, knee }) => {
    const [a, c, k] = [top, thigh, knee].map(pen.screen);
    const len = Math.hypot(k.x - a.x, k.y - a.y) || 1;
    const d = { x: (k.x - a.x) / len, y: (k.y - a.y) / len };
    const w = px[0] + 3;
    const n = { x: -d.y * w, y: d.x * w };
    // Cut off below a line across the thigh at its swell, only along this thigh.
    cuts.push([
      { x: c.x + n.x, y: c.y + n.y },
      { x: c.x - n.x, y: c.y - n.y },
      { x: c.x - n.x + d.x * far, y: c.y - n.y + d.y * far },
      { x: c.x + n.x + d.x * far, y: c.y + n.y + d.y * far },
    ]);
    return { points: [a, c, k], radii: px.slice(0, 3) };
  });
  // The seat across from hip to hip, and again up at the belt under the shirt.
  for (const lift of [0, 0.05]) {
    const [l, r] = legs.map(({ top }) => pen.screen(add3(top, mul3(up, lift * pen.k))));
    pieces.unshift({ points: [l, r], radii: [px[0], px[0]] });
  }
  const all = pieces.flatMap((p) => p.points);
  const pad = px[0] + 3;
  const box = { x: Math.min(...all.map((p) => p.x)) - pad, y: Math.min(...all.map((p) => p.y)) - pad };
  box.w = Math.max(...all.map((p) => p.x)) + pad - box.x;
  box.h = Math.max(...all.map((p) => p.y)) + pad - box.y;
  drawCut(() => drawMergedBands(pieces, bands), box, cuts);
}

/** A fold of trouser in the crook of a bent knee, once he's big enough to show it. */
function crease(pen, hip, knee, ankle, kneecap) {
  if (pen.ppm < 26) return;
  const bend = Math.acos(Math.max(-1, Math.min(1, dot3(unit3(sub3(knee, hip)), unit3(sub3(ankle, knee))))));
  // Only where the crook of the knee is turned to the camera.
  if (bend < 0.85 || length3(kneecap) < 1e-6 || dot3(unit3(kneecap), pen.toCamera) > -0.3) return;
  const p = pen.screen(add3(knee, mul3(unit3(kneecap), -0.04)));
  fillCircle(p.x, p.y, Math.max(0.6, 0.014 * pen.ppm), pen.pants.deep);
}

/** A batting or keeping pad from above the knee to the boot: the knee roll standing proud, canes down its face. */
function drawPad(pen, hip, knee, ankle, front) {
  const pad = tones(PAD, PAD_SHADE);
  const roll = add3(knee, mul3(front, 0.02));
  limb(pen, [mix3(knee, hip, 0.2), roll, mix3(knee, ankle, 0.5), ankle], [0.07, 0.08, 0.072, 0.066], pad);
  const facing = dot3(front, pen.toCamera);
  if (pen.ppm < 30 || Math.abs(facing) < 0.25) return;
  const sideways = unit3(cross3(front, sub3(ankle, knee)));
  const at = (k, out, off) => pen.screen(add3(add3(mix3(knee, ankle, k), mul3(front, out)), mul3(sideways, off)));
  const stroke = (a, b) => drawLine(a.x, a.y, b.x, b.y, 1, PAD_SHADE);
  // Canes down its face; from behind, the straps across the back of his leg.
  if (facing > 0) for (const off of [-0.028, 0.028]) stroke(at(0.2, 0.068, off), at(0.9, 0.058, off));
  else for (const k of [0.12, 0.46, 0.8]) stroke(at(k, -0.05, -0.045), at(k, -0.05, 0.045));
}

/** A boot on the foot's heel, ball and toes (rig/extremities.js): the upper over the instep, a light sole under it. */
function drawBoot(pen, ankle, heel, ball, toe) {
  const along = unit3(sub3(ball, heel));
  const rise = sub3(ankle, heel);
  const up = unit3(sub3(rise, mul3(along, dot3(rise, along))));
  const lift = (p, m) => add3(p, mul3(up, m));
  const sole = pen.ppm >= 24 ? 0.016 : 0;
  limb(pen, [ankle, lift(mix3(heel, ball, 0.45), 0.045 + sole)], [0.046, 0.04], pen.boot);
  const foot = (rise) => [lift(heel, 0.036 + rise), lift(ball, 0.032 + rise), lift(toe, 0.022 + rise)];
  if (sole) limb(pen, foot(0), [0.036, 0.032, 0.021], tones(SOLE), true);
  limb(pen, foot(sole), [0.036, 0.032, 0.021], pen.boot);
}

/**
 * An arm from the shoulder: the sleeve with its hem, the biceps' swell on the inside of the bend, a lean
 * elbow and the forearm's swell below it, down to the wrist (the umpire's coat to his wrists); then the hand.
 */
export function drawArm(pen, side, opts = {}) {
  const s = pen.skeleton;
  const [shoulder, elbow, hand, fingers] = [s[`shoulder${side}`], s[`elbow${side}`], s[`hand${side}`], s[`fingers${side}`]];
  if (pen.umpire) limb(pen, [shoulder, elbow, hand], [0.058, 0.05, 0.044], pen.shirt);
  else {
    const inner = squareTo(sub3(hand, elbow), sub3(elbow, shoulder));
    const biceps = add3(mix3(shoulder, elbow, 0.42), mul3(inner, 0.006));
    limb(pen, [shoulder, biceps, elbow, mix3(elbow, hand, 0.28), hand], shapes().arm, pen.skin);
    const hem = mix3(shoulder, elbow, 0.7);
    const sleeve = shapes().sleeve;
    limb(pen, [shoulder, hem], sleeve, pen.shirt);
    if (pen.ppm >= 28) hemLine(pen, shoulder, hem, sleeve[1]);
    if ((pen.kit.extras ?? []).includes("sweatbands")) {
      const band = tones(pen.kit.cap2 ?? pen.kit.cap);
      limb(pen, [mix3(elbow, hand, 0.76), mix3(elbow, hand, 0.9)], [0.04, 0.038], band);
    }
  }
  // (Or left off, for drawing over what it holds: the striker's gloves go over his bat.)
  if (opts.hand === false) return;
  drawHand(pen, side);
  const knuckles = mix3(hand, fingers, 0.5);
  if (opts.finger) limb(pen, [knuckles, add3(knuckles, v3(0, 0.1, 0))], [0.015, 0.013], pen.skin, true);
  if (opts.ball) {
    const at = pen.screen(knuckles);
    fillCircle(at.x, at.y, Math.max(0.7, 0.036 * pen.ppm), opts.ball);
  }
}

/** The trim across the end of a sleeve from `from` to `end`, `r` m thick there. */
function hemLine(pen, from, end, r) {
  const a = pen.screen(from);
  const b = pen.screen(end);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 1) return;
  const w = r * pen.thick * pen.ppm * 0.9;
  const nx = (-(b.y - a.y) / len) * w;
  const ny = ((b.x - a.x) / len) * w;
  drawLine(b.x - nx, b.y - ny, b.x + nx, b.y + ny, 1, pen.trim);
}

/**
 * A mitten hand: the palm on from the wrist, the fingers together to their tips, and a thumb off the side,
 * forward and in towards his middle as it is with the palms in; bigger in batting or keeping gloves, and a
 * batting glove's cuff in his team's colour.
 */
export function drawHand(pen, side) {
  const s = pen.skeleton;
  const [hand, fingers] = [s[`hand${side}`], s[`fingers${side}`]];
  const along = sub3(fingers, hand);
  const dir = unit3(along, v3(0, -1, 0));
  const reach = length3(along);
  const inward = side === "R" ? -1 : 1;
  const thumbWay = squareTo(add3(s.facing, mul3(s.across, inward * 0.7)), dir);
  const t = pen.glove ?? pen.skin;
  const [wrist, palm, tip, thumb] = !pen.glove
    ? [0.031, 0.036, 0.024, 0.015]
    : pen.keeper
      ? [0.05, 0.064, 0.052, 0.03]
      : [0.047, 0.056, 0.046, 0.026];
  const base = add3(hand, mul3(dir, reach * 0.15));
  const end = add3(add3(hand, mul3(dir, reach * 0.42)), mul3(thumbWay, 0.032 + (pen.glove ? 0.016 : 0)));
  // Flat, in one tone, unless he's big: shading over something this small only speckles it.
  // (No thumb on a figure too small to show one.)
  const flat = pen.ppm < 40;
  const drawThumb = () => pen.ppm >= 20 && limb(pen, [base, end], [thumb * 1.2, thumb], t, flat);
  const inFront = dot3(thumbWay, pen.toCamera) > 0;
  if (!inFront) drawThumb();
  limb(pen, [hand, add3(hand, mul3(dir, reach * 0.5)), fingers], [wrist, palm, tip], t, flat);
  // A batting glove's team colour, on the back of the hand.
  if (pen.glove && !pen.keeper && pen.ppm >= 40) {
    const back = pen.screen(add3(add3(hand, mul3(dir, reach * 0.4)), mul3(thumbWay, -0.012)));
    fillCircle(back.x, back.y, 0.022 * pen.ppm, pen.gloveTrim);
  }
  if (inFront) drawThumb();
}
