import { STUMP_X, STUMP_HEIGHT } from "../ground-paint.js";
import { BALL_RADIUS, PITCH_LENGTH } from "../../sim/geometry.js";
import { PAINT, add, colour, mix } from "./solids.js";
import { pixelsPerMetre } from "./lens.js";
import { addStrikersBat } from "../y2k/y2k-wardrobe.js";

/** The poster's bats, stumps and ball. */

const STUMP = 0.021;
const GLOW = colour("#ff5a2c");
const HANDLE = colour("#23303a");

const middle = (a, b) => mix(a, b, 0.5);
const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** The striker's bat from its faces (render/batter/bat-mesh.js), in the world; `glow` (0..1) reddens a power swing's, `plain`: far off, so never a model. */
export function addBat(out, bat, glow = 0, trim = HANDLE, plain = false) {
  if (!plain && out.models?.ready) return addStrikersBat(out.models, bat, trim, glow);
  const face = bat.faces.find((f) => f.kind === "face")?.points;
  const back = bat.faces.find((f) => f.kind === "back")?.points;
  if (face && back) {
    const [p, q, s, t] = face;
    // Halfway through the wood, from the face's middle.
    const shift = add(middle(middle(p, s), middle(back[0], back[2])), middle(p, s), -1);
    const long = apart(p, q) > apart(q, s);
    const [shoulder, toe, left, right] = long ? [middle(p, t), middle(q, s), p, t] : [middle(p, q), middle(s, t), p, q];
    const width = apart(left, right) || 1;
    const side = { x: (left.x - right.x) / width, y: (left.y - right.y) / width, z: (left.z - right.z) / width };
    const paint = glow > 0.3 ? PAINT.bright : PAINT.wood;
    out.add(add(shoulder, shift), 0.024, add(toe, shift), 0.024, paint, GLOW, side, width / 0.048);
  }
  out.add(bat.grip[0], 0.019, bat.grip[bat.grip.length - 1], 0.019, PAINT.kit, HANDLE);
}

/** A set of stumps at world z, standing or knocked over (as render/near-stumps.js has them). */
export function addStumps(out, z, broken) {
  if (!broken) {
    for (const x of STUMP_X) out.add({ x, y: 0, z }, STUMP, { x, y: STUMP_HEIGHT - 0.01, z }, STUMP, PAINT.wood);
    out.add(
      { x: STUMP_X[0], y: STUMP_HEIGHT + 0.014, z },
      0.011,
      { x: STUMP_X[2], y: STUMP_HEIGHT + 0.014, z },
      0.011,
      PAINT.wood,
    );
    return;
  }
  const away = z < PITCH_LENGTH / 2 ? -1 : 1;
  const lean = (x, sideways, back) => {
    const tip = { x: x + Math.sin(sideways) * STUMP_HEIGHT, y: Math.cos(sideways) * STUMP_HEIGHT * 0.95, z: z + away * back };
    out.add({ x, y: 0, z }, STUMP, tip, STUMP, PAINT.wood);
  };
  lean(STUMP_X[0], -0.35, 0.12);
  lean(STUMP_X[2], 0.28, 0.2);
  out.add({ x: -0.06, y: 0.03, z: z - away * 0.25 }, STUMP, { x: 0.3, y: 0.03, z: z - away * 0.9 }, STUMP, PAINT.wood);
}

/** A bail or a splinter in the air. */
export function addBit(out, p) {
  out.add({ ...p, x: p.x - 0.045 }, 0.016, { ...p, x: p.x + 0.045 }, 0.016, PAINT.wood);
}

const BALL = { white: colour("#ffffff"), red: colour("#d0202a"), pink: colour("#f2509a") };
/** What rings it, so it stands out on the pitch, the players and the sky alike. */
const EDGE = { white: colour("#141c3c"), red: colour("#fff6e0"), pink: colour("#1a1838") };
const STREAK = { pace: colour("#ffffff"), spin: colour("#ffdf8a") };
/** The smallest it's drawn (screen px): at true size it's under a pixel at the far end. */
const LEAST_PX = 2.3;
const BIGGER = 1.3;

const ballRadius = (p, cam, least = LEAST_PX) => Math.max(BALL_RADIUS * BIGGER, least / pixelsPerMetre(cam, p));

/** Straight on past `p` from the camera, as a unit vector. */
function towards(p, { eye }) {
  const d = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) || 1;
  return { x: (p.x - eye.x) / d, y: (p.y - eye.y) / d, z: (p.z - eye.z) / d };
}

/**
 * The ball at `p`, bold enough to follow: a flat disc of colour with a hard edge. `cam` is the camera
 * (render/poster/lens.js pinhole); `held`, in the bowler's hand, it's nearer its real size.
 */
export function addBall(out, p, cam, kind = "white", held = false) {
  const px = 1 / pixelsPerMetre(cam, p);
  const r = ballRadius(p, cam, held ? 1.3 : LEAST_PX);
  // The edge is the same ball a little bigger and just behind, as seen from the camera.
  const rim = add(p, towards(p, cam), r * 2.2);
  const edge = r * 1.02 + (held ? 0.6 : 1.25) * px;
  out.add(rim, edge, rim, edge, PAINT.bright, EDGE[kind] ?? EDGE.white);
  out.add(p, r, p, r, PAINT.bright, BALL[kind] ?? BALL.white);
}

/** The streak behind the ball, through where it's just been (`past`, newest first): hatched, and no shadow. */
export function addStreak(out, p, past, cam, spin = false) {
  const r = ballRadius(p, cam);
  const behind = towards(p, cam);
  let from = add(p, behind, r * 3);
  past.forEach((q, i) => {
    const to = add(q, behind, r * 3);
    const size = (k) => Math.max(0.004, r * 0.8 * (1 - k / past.length));
    out.add(from, size(i), to, size(i + 1), PAINT.hatched, spin ? STREAK.spin : STREAK.pace);
    from = to;
  });
}

/** Dust where it pitched, `since` seconds ago, and the mark it leaves. */
const DUST = 0.32;
export function addPitched(out, at, since) {
  out.add(
    { x: at.x, y: 0.004, z: at.z - 0.05 },
    0.012,
    { x: at.x, y: 0.004, z: at.z + 0.05 },
    0.012,
    PAINT.shadow,
    undefined,
    { x: 1, y: 0, z: 0 },
    4,
  );
  if (since > DUST) return;
  const k = since / DUST;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const far = 0.08 + 0.34 * Math.sqrt(k);
    const puff = {
      x: at.x + Math.cos(a) * far,
      y: 0.05 + 0.16 * k * (1.3 - k) * (1 + (i % 3) * 0.6),
      z: at.z + Math.sin(a) * far,
    };
    const r = 0.05 * (1 - k) + 0.006;
    out.add(puff, r, puff, r, PAINT.paper);
  }
}

/** The ball's shadow straight under it, wherever the sun is, so its height and where it'll land can be judged. */
export function addUnder(out, p, cam) {
  const r = Math.max(0.06, 1.4 / pixelsPerMetre(cam, p));
  const at = { x: p.x, y: 0.05, z: p.z };
  out.add(at, 0.03, at, 0.03, PAINT.dark, undefined, undefined, 1);
  out.add(
    { ...at, z: p.z - r * 0.4 },
    r * 0.5,
    { ...at, z: p.z + r * 0.4 },
    r * 0.5,
    PAINT.dark,
    undefined,
    { x: 1, y: 0, z: 0 },
    2,
  );
}
