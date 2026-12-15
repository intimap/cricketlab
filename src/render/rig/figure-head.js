import { drawLine, fillCircle, fillPolygon, fillRect } from "../../engine/screen.js";
import { HAIR, darken, drawFacialHair } from "../kit.js";
import { drawCollar, limb } from "./figure-body.js";
import { mixColour, shadedDisc, spriteStyle, tones } from "./figure-light.js";
import { add3, cross3, dot3, mix3, mul3, sub3, unit3, v3 } from "./vec3.js";

/**
 * A head from its centre, the way it faces and its up (rig/skeleton.js headFacing, headUp), built of round
 * parts drawn far to near: the skull (his hair), the face and jaw, the ears and nose. So it shows a face, a
 * profile or the back of his head at any turn, and the hair frames the face. Then the eyes where they'd be
 * seen, and a cap, an umpire's hat or a helmet over it all.
 *
 * pen: as rig/figure-body.js. opts: { headwear?: "cap" | "hat" | "helmet", lookAt?: a screen point his eyes follow }.
 */

const EYE = "#1d1d22";
const HAT = "#f4f4f0";
const HAT_BAND = "#2a2d36";
const GRILLE = "#9aa0a6";

export function drawHead(pen, opts = {}) {
  const s = pen.skeleton;
  const kit = pen.kit;
  const head = s.head;
  const facing = s.headFacing ?? s.facing;
  const up = s.headUp ?? v3(0, 1, 0);
  const right = unit3(cross3(facing, up));
  // A point on his head: forward, up and to his right of its centre (m).
  const at = (f, u, r) => add3(head, add3(mul3(facing, f), add3(mul3(up, u), mul3(right, r))));
  const toCamera = dot3(facing, pen.toCamera);
  const far = (p) => -dot3(p, pen.toCamera);
  const wear = opts.headwear ?? null;
  const style = kit.hairStyle ?? "short";
  const skin = pen.skin;
  const hairColour = kit.hair ?? HAIR;
  const hair = tones(style === "buzz" ? mixColour(hairColour, kit.skin, 0.35) : hairColour);
  const R = Math.max(1.5, 0.112 * pen.ppm);
  const c = pen.screen(head);

  // The neck up into the head, and the collar round it.
  limb(pen, [s.neck, mix3(s.neck, head, 0.6)], [0.05, 0.047], skin);
  drawCollar(pen);

  const ball = (p, r, t) => {
    const q = pen.screen(p);
    shadedDisc(q.x, q.y, Math.max(0.6, r * pen.ppm), t, pen.side);
  };
  const helmet = wear === "helmet";
  const pieces = [
    { p: at(-0.01, 0.012, 0), r: style === "curly" ? 0.116 : 0.108, t: style === "bald" ? skin : hair },
    { p: at(0.03, -0.015, 0), r: 0.092, t: skin },
    { p: at(0.035, -0.066, 0), r: 0.06, t: kit.beard === "full" ? hair : skin },
    { p: at(-0.005, -0.012, 0.1), r: 0.022, t: skin },
    { p: at(-0.005, -0.012, -0.1), r: 0.022, t: skin },
    { p: at(0.108, -0.028, 0), r: 0.017, t: skin },
  ];
  // Sprite style: a squarer jaw with the chin forward, and bigger ears, so the profile reads at a glance.
  if (spriteStyle()) {
    Object.assign(pieces[2], { p: at(0.04, -0.068, 0), r: 0.064 });
    pieces.splice(3, 0, { p: at(0.074, -0.088, 0), r: 0.032, t: pieces[2].t });
    pieces[4].r = pieces[5].r = 0.027;
  }
  // Ears and nose only once his head is big enough to show them.
  if (R < 2.5) pieces.splice(pieces.length - 3, 3);
  if (style === "long" || (helmet && style === "curly")) pieces.push({ p: at(-0.055, -0.07, 0), r: 0.08, t: hair, nape: true });
  const peak = wear === "cap" ? capPeak(pen, at, kit) : helmet ? helmetPeak(pen, at, kit) : null;
  if (peak && toCamera <= 0) peak();
  // Turned away, the grille's edge shows past the helmet only where his head is turned a little.
  if (helmet && toCamera <= -0.3) grille(pen, at);
  if (helmet) helmetHead(pen, pieces, at, toCamera, ball, kit);
  else {
    // Unless he's turned away, the face goes over the skull (in profile they're as near as each other).
    const [skull, ...rest] = pieces;
    const order =
      toCamera > -0.35 ? [skull, ...rest.sort((a, b) => far(b.p) - far(a.p))] : pieces.sort((a, b) => far(b.p) - far(a.p));
    for (const piece of order) ball(piece.p, piece.r, piece.t);
  }
  if (!helmet) face(pen, at, toCamera, R, opts.lookAt, kit);

  if (wear === "cap") crown(pen, head, up, R * 1.06, 0.38, tones(kit.cap, darken(kit.cap)));
  else if (wear === "hat") {
    const brim = [];
    for (let i = 0; i < 14; i++) {
      const turn = (i / 14) * Math.PI * 2;
      brim.push(pen.screen(at(0.15 * Math.cos(turn), 0.05, 0.15 * Math.sin(turn))));
    }
    fillPolygon(brim, HAT);
    crown(pen, add3(head, mul3(up, 0.03)), up, R * 0.98, 0.3, tones(HAT));
    const band = pen.screen(at(0, 0.06, 0));
    fillRect(band.x - R * 0.92, band.y - Math.max(1, R * 0.2) / 2, R * 1.84, Math.max(1, R * 0.2), HAT_BAND);
  }
  if (peak && toCamera > 0) peak();
  if (helmet && toCamera > -0.3) grille(pen, at);
  // From behind, the guard over the back of his neck.
  if (helmet && toCamera < -0.3) neckGuard(pen, at, kit);
  // Bare-headed from behind with short hair, the crown of his head catches the light.
  if (!wear && style !== "bald" && toCamera < -0.3 && R >= 4) {
    fillCircle(c.x + pen.side * R * 0.35, c.y - R * 0.45, R * 0.28, hair.lit);
  }
}

/** The part of the head's outline above a line `brim` of its radius up from the centre: a cap or hat's crown. */
function crown(pen, centre, up, R, brim, t) {
  const c = pen.screen(centre);
  const tip = pen.screen(add3(centre, up));
  const len = Math.hypot(tip.x - c.x, tip.y - c.y) || 1;
  const u = { x: (tip.x - c.x) / len, y: (tip.y - c.y) / len };
  const across = { x: -u.y, y: u.x };
  const from = Math.asin(Math.min(0.95, brim));
  const outline = (r, dx, dy) => {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const a = from + ((Math.PI - 2 * from) * i) / 12;
      pts.push({
        x: c.x + dx + (across.x * Math.cos(a) + u.x * Math.sin(a)) * r,
        y: c.y + dy + (across.y * Math.cos(a) + u.y * Math.sin(a)) * r,
      });
    }
    return pts;
  };
  const a = Math.max(0.35, R * 0.14);
  fillPolygon(outline(R, 0, 0), t.shade);
  fillPolygon(outline(R - a, pen.side * a, -a * 0.4), t.base);
}

/** A cap's peak: out over his eyes, its far edge lower, in a darker shade of the cap. */
function capPeak(pen, at, kit) {
  const pts = [at(0.06, 0.056, -0.085), at(0.06, 0.056, 0.085), at(0.152, 0.048, 0.065), at(0.152, 0.048, -0.065)];
  return () => fillPolygon(pts.map(pen.screen), darken(kit.cap));
}

/** A helmet's peak, shorter and steeper than a cap's. */
function helmetPeak(pen, at, kit) {
  const pts = [at(0.075, 0.065, -0.095), at(0.075, 0.065, 0.095), at(0.15, 0.05, 0.075), at(0.15, 0.05, -0.075)];
  return () => fillPolygon(pts.map(pen.screen), darken(kit.cap));
}

/**
 * Under a helmet only the front of his face shows, through the opening: all of it face on, a sliver in
 * profile, none from behind. The shell over the rest, with a shine on the sun's side.
 */
function helmetHead(pen, pieces, at, toCamera, ball, kit) {
  const open = Math.max(0, Math.min(1, (toCamera + 0.15) / 0.75));
  const shell = () => {
    const shellAt = at(-0.012, 0.018, 0);
    ball(shellAt, 0.13, tones(kit.cap, darken(kit.cap)));
    const q = pen.screen(shellAt);
    const R = 0.13 * pen.ppm;
    if (R >= 3) fillCircle(q.x + pen.side * R * 0.35, q.y - R * 0.45, R * 0.28, mixColour(kit.cap, "#ffffff", 0.35));
  };
  // Long hair shows below the back of the helmet.
  for (const piece of pieces.filter((piece) => piece.nape)) ball(piece.p, piece.r, piece.t);
  shell();
  if (open <= 0) return;
  ball(at(0.05 + 0.05 * (1 - open), -0.035, 0), 0.035 + 0.04 * open, pieces[1].t);
  if (open > 0.6) face(pen, at, toCamera, 0.112 * pen.ppm, null, kit, true);
}

/** A helmet's neck guard: a flap below the back of the shell, darker than it. */
function neckGuard(pen, at, kit) {
  const pts = [at(-0.1, -0.07, -0.07), at(-0.1, -0.07, 0.07), at(-0.085, -0.13, 0.055), at(-0.085, -0.13, -0.055)];
  fillPolygon(pts.map(pen.screen), darken(kit.cap, 30));
}

/** The helmet's grille: bars across the front of his face, seen face on or end on in profile. */
function grille(pen, at) {
  for (const u of [-0.035, -0.075]) {
    const pts = [at(0.12, u, -0.07), at(0.15, u, 0), at(0.12, u, 0.07)].map(pen.screen);
    for (let i = 0; i + 1 < pts.length; i++) drawLine(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, 1, GRILLE);
  }
  const top = pen.screen(at(0.155, 0.0, 0));
  const bottom = pen.screen(at(0.14, -0.1, 0));
  drawLine(top.x, top.y, bottom.x, bottom.y, 1, GRILLE);
}

/**
 * The eyes, each where it's seen from the camera and turned to the ball; a mouth once he's big enough; and
 * his extras and facial hair face on (render/kit.js drawFacialHair, in its 48-unit figure space).
 */
function face(pen, at, toCamera, R, lookAt, kit, helmet = false) {
  if (toCamera < -0.1) return;
  const extras = kit.extras ?? [];
  const centre = pen.screen(at(0, 0, 0));
  const across = lookAt ? Math.max(-1, Math.min(1, (lookAt.x - centre.x) / (R * 8))) * 0.22 * R : 0;
  const lift = lookAt ? Math.max(-1, Math.min(1, (centre.y - lookAt.y) / (R * 10))) * 0.15 * R : 0;
  const size = Math.max(1, Math.round(R * 0.2));
  // Each eye looks out forward and a little to its side; it shows while that way is turned to the camera.
  const eyes = [-1, 1]
    .filter((side) => dot3(unit3(sub3(at(0.9, 0, side * 0.42), at(0, 0, 0))), pen.toCamera) > 0.15)
    .map((side) => pen.screen(at(0.086, -0.01, side * 0.037)));
  if (!helmet && extras.includes("sunglasses") && eyes.length) {
    const [a, b] = eyes.length === 2 ? eyes : [eyes[0], eyes[0]];
    const h = Math.max(1, Math.round(R * 0.3));
    fillRect(Math.min(a.x, b.x) - size, Math.min(a.y, b.y) - h / 2 - lift, Math.abs(b.x - a.x) + size * 2, h, "#15171c");
    if (R >= 4) fillRect(Math.min(a.x, b.x) - size + 1, Math.min(a.y, b.y) - h / 2 - lift, 1, 1, "#8fb8d8");
  } else for (const e of eyes) fillRect(e.x - size / 2 + across, e.y - size / 2 - lift, size, size, EYE);
  if (spriteStyle() && !helmet && R >= 3) browAndNose(pen, at, eyes.length, R);
  if (toCamera < 0.45) return;
  if (!helmet && R >= 4.5 && kit.beard !== "full" && kit.beard !== "moustache") {
    const mouth = pen.screen(at(0.092, -0.06, 0));
    fillRect(mouth.x - 1, mouth.y, 2, 1, mixColour(kit.skin, "#000000", 0.35));
  }
  const k = R / 4.6;
  const rect = (x, y, w, hh, colour) =>
    fillRect(centre.x + x * k, centre.y + y * k, Math.max(1, w * k), Math.max(1, hh * k), colour);
  if (!helmet && extras.includes("zinc")) {
    rect(-0.7, 0.3, 1.6, 1.4, "#f6f6f0");
    rect(-1.4, 2.5, 2.8, 0.7, "#f6f6f0");
  }
  drawFacialHair(kit, { x: 0, y: 0 }, centre, k, helmet, rect);
}

/** Sprite style: a shadow band under the brow over the eyes, and one under the nose on its shaded side. */
function browAndNose(pen, at, eyes, R) {
  const shade = pen.skin.shade;
  if (eyes) {
    const a = pen.screen(at(0.088, 0.016, -0.05));
    const b = pen.screen(at(0.098, 0.016, 0.05));
    const tip = pen.screen(at(0.112, 0.014, 0));
    const from = Math.abs(a.x - b.x) < 1 ? tip : a;
    drawLine(Math.round(from.x), Math.round(from.y), Math.round(b.x), Math.round(b.y), 1, shade);
  }
  const nose = pen.screen(at(0.1, -0.044, 0));
  fillRect(
    Math.round(nose.x - pen.side * Math.max(1, R * 0.12)),
    Math.round(nose.y),
    Math.max(1, Math.round(R * 0.25)),
    1,
    shade,
  );
}
