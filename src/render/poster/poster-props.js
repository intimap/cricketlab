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

/** The middle stump out of the ground: how long it's in the air (s), how high (m), how far it goes and its turns. */
const FLIGHT = { time: 0.62, high: 0.55, far: 1.7, turns: 1.25 };

/**
 * A set of stumps at world z, standing (`fall` null) or knocked over: `fall` { since (s), hard } has the outer two
 * rocking back, and when they were hit hard enough (bowled) the middle one cartwheeling out of the ground.
 */
export function addStumps(out, z, fall) {
  if (!fall) {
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
  const { since = 9, hard = true } = fall;
  // Knocked past where they'll settle, and rocking back to it.
  const rock = (1 - Math.exp(-since * 26)) * (1 + 0.5 * Math.exp(-since * 7) * Math.cos(since * 30));
  const how = hard ? 1 : 0.4;
  lean(STUMP_X[0], -0.35 * rock * how, 0.12 * rock);
  lean(STUMP_X[2], 0.28 * rock * how, 0.2 * rock);
  if (!hard) return lean(STUMP_X[1], 0.05 * rock, 0.16 * rock);
  const k = Math.min(1, since / FLIGHT.time);
  const half = STUMP_HEIGHT / 2;
  const angle = k * (FLIGHT.turns * Math.PI * 2);
  const mid = {
    x: 0.22 * k,
    y: half + (0.03 - half) * k + 4 * FLIGHT.high * k * (1 - k),
    z: z + away * FLIGHT.far * k,
  };
  // (It ends flat: a turn and a quarter from upright.)
  const [up, along] = [Math.cos(angle) * half, Math.sin(angle) * half * away];
  out.add(
    { x: mid.x - 0.04, y: Math.max(0.03, mid.y - up), z: mid.z - along },
    STUMP,
    { x: mid.x + 0.04, y: Math.max(0.03, mid.y + up), z: mid.z + along },
    STUMP,
    PAINT.wood,
  );
}

const SHELL_SHADE = colour("#20242c");

/** The keeper's spare helmet left on the grass at (x, z), its grille towards the bat. */
export function addSpareHelmet(out, x, z, rgb) {
  const at = (r, y, f) => ({ x: x + r, y, z: z + f });
  const across = { x: 1, y: 0, z: 0 };
  out.add(at(0, 0.125, -0.02), 0.125, at(0, 0.11, 0.03), 0.12, PAINT.kit, rgb);
  out.add(at(0, 0.135, 0.13), 0.016, at(0, 0.115, 0.19), 0.012, PAINT.kit, rgb, across, 5);
  for (const y of [0.035, 0.07]) out.add(at(-0.09, y, 0.15), 0.008, at(0.09, y, 0.15), 0.008, PAINT.kit, SHELL_SHADE);
}

/** A bail or a splinter in the air. */
export function addBit(out, p) {
  out.add({ ...p, x: p.x - 0.045 }, 0.016, { ...p, x: p.x + 0.045 }, 0.016, PAINT.wood);
}

const BALL = { white: colour("#ffffff"), red: colour("#d0202a"), pink: colour("#f2509a") };
const STREAK = { pace: colour("#ffffff"), spin: colour("#ffdf8a") };
/**
 * The smallest it's drawn (its radius, screen px): at true size it's under a pixel at the far end. A little over the
 * PIXEL look's 1.5, as its edge is soft here.
 */
const LEAST_PX = 1.8;

const ballRadius = (p, cam, least = LEAST_PX) => Math.max(BALL_RADIUS, least / pixelsPerMetre(cam, p));

/** Straight on past `p` from the camera, as a unit vector. */
function towards(p, { eye }) {
  const d = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) || 1;
  return { x: (p.x - eye.x) / d, y: (p.y - eye.y) / d, z: (p.z - eye.z) / d };
}

/**
 * The ball at `p`: a plain disc of colour, its true size but never too small to follow. `cam` is the camera
 * (render/poster/lens.js pinhole); `held`, in the bowler's hand, it can be a little smaller.
 */
export function addBall(out, p, cam, kind = "white", held = false) {
  const r = ballRadius(p, cam, held ? 1.3 : LEAST_PX);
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

/** How long it hangs (s), at its usual size. */
const DUST = 0.32;
/** The same 0..1 each time for a grain, so it flies on from frame to frame. */
const scatter = (i, n) => Math.abs(Math.sin(i * 12.99 + n * 78.23) * 43758.5) % 1;
/** Dust where it pitched, `since` seconds ago, and the mark it leaves. `puff`: { size, bits, tint } (pitch-print.js puffOf). */
export function addPitched(out, at, since, puff) {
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
  const { size, bits, tint } = puff;
  const lasts = DUST * Math.sqrt(size);
  if (since > lasts) return;
  const k = since / lasts;
  // Fine grit thrown up unevenly: nothing in it big or round enough to be taken for the ball.
  for (let i = 0; i < bits; i++) {
    const a = 6.283 * scatter(i, 3);
    const throwOut = 0.25 + 0.75 * scatter(i, 1);
    const far = (0.04 + 0.4 * size * Math.sqrt(k)) * throwOut;
    const bit = {
      x: at.x + Math.cos(a) * far,
      y: 0.03 + 1.1 * size * k * (1.1 - k) * scatter(i, 2),
      z: at.z + Math.sin(a) * far,
    };
    const r = 0.034 * Math.sqrt(size) * (1 - 0.7 * k) * (0.5 + 0.5 * throwOut);
    out.add(bit, r, bit, r, tint ? PAINT.kit : PAINT.paper, tint ? colour(tint) : undefined);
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
