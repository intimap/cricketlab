import { clamp } from "../math.js";
import { BALL_RADIUS, STUMPS_HALF_WIDTH } from "./geometry.js";

/**
 * What makes one pitch differ from the next of its kind. Three things vary, each 0..1 and each to be seen on the
 * strip (scenes/poster-press.js): grass on it, how far its top is crumbling, and how cracked it is. Rolled once
 * a match from the match's dice, inside what its kind allows, leaning with the ground and the weather. There's
 * dampness too on some first mornings: a darker strip that dries out in a dozen overs.
 *
 * `trait - usual` is what counts, so a typical pitch of each kind plays as its table says (sim/conditions.js).
 */
export const TRAITS = {
  green: { grass: [0.5, 0.95], crumble: [0, 0.2], cracks: [0, 0.12], damp: [0.1, 0.8] },
  road: { grass: [0.02, 0.3], crumble: [0, 0.2], cracks: [0, 0.3], damp: [0, 0.2] },
  dust: { grass: [0, 0.1], crumble: [0.4, 0.95], cracks: [0.05, 0.6], damp: [0, 0.2] },
  cracked: { grass: [0, 0.3], crumble: [0.15, 0.6], cracks: [0.5, 1], damp: [0, 0.15] },
};

/** How far a ground leans its pitches (sim ids as scenes send them): English ones greener, Asian ones drier. */
const GROUND_LEANS = {
  abbeyfield: { grass: 0.15, damp: 0.15 },
  loughside: { grass: 0.15, damp: 0.25 },
  tussock: { grass: 0.2, damp: 0.1 },
  ironbark: { cracks: 0.2, damp: -0.1 },
  kloof: { grass: 0.1, cracks: 0.15 },
  gulmohar: { crumble: 0.2 },
  fortGreen: { crumble: 0.1, damp: 0.1 },
  shapla: { crumble: 0.1, cracks: -0.1 },
  saffron: { crumble: 0.1, cracks: 0.2 },
  fiveRivers: { grass: -0.1, cracks: 0.1 },
  tradewinds: { cracks: 0.1 },
  msasa: { cracks: 0.1, crumble: 0.1 },
};
/** And the weather, on top. */
const WEATHER_LEANS = {
  hot: { crumble: 0.15, cracks: 0.2, damp: -0.3 },
  sunny: { damp: -0.1 },
  overcast: { damp: 0.15 },
  humid: { damp: 0.1 },
  rain: { damp: 0.3, crumble: -0.1 },
};

const middle = ([lo, hi]) => (lo + hi) / 2;
/** The usual pitch of a kind. */
export const usualTraits = (id) => {
  const { grass, crumble, cracks } = TRAITS[id] ?? TRAITS.green;
  return { grass: middle(grass), crumble: middle(crumble), cracks: middle(cracks), damp: 0 };
};

/** This match's: anywhere in its kind's range, leaning (a lean of 1 would be the whole range) with ground and weather. */
export function rollTraits(id, rng, { ground, weather } = {}) {
  const out = {};
  for (const [name, [lo, hi]] of Object.entries(TRAITS[id] ?? TRAITS.green)) {
    const lean = (GROUND_LEANS[ground]?.[name] ?? 0) + (WEATHER_LEANS[weather]?.[name] ?? 0);
    out[name] = lo + (hi - lo) * clamp(rng.next() + lean);
  }
  return out;
}

/** The most cracks at one end, and how close (m) to the middle of one a new crack takes the ball. */
export const MOST_CRACKS = 7;
const CRACK_REACH = 0.035;
/** How often a ball that lands on one does what that crack does. Most still behave. */
export const CRACK_ACTS = 0.5;
const HABITS = ["low", "high", "left", "right"];

/**
 * An end's cracks: { x, lean (m across per m along), z0, z1, habit }, along the strip where balls land. Each has
 * one habit all match (keeps low, takes off, or jags one way), so having seen it you know.
 */
export function rollCracks(amount, rng) {
  const count = Math.round(clamp(amount) * MOST_CRACKS);
  return Array.from({ length: count }, () => {
    const z0 = rng.range(2.2, 6.2);
    return {
      x: rng.range(-0.55, 0.75),
      lean: rng.range(-0.09, 0.09),
      z0,
      z1: z0 + rng.range(1.4, 3.2),
      habit: rng.pick(HABITS),
    };
  });
}

/** Where a crack runs at depth z. */
export const crackX = (c, z) => c.x + c.lean * (z - (c.z0 + c.z1) / 2);

/** The crack a ball pitching at (x, z) lands on, or null. They widen as the pitch wears. */
export function crackHit(cracks, x, z, wear) {
  const reach = CRACK_REACH * (1 + 1.2 * wear) + BALL_RADIUS * 0.3;
  return cracks.find((c) => z >= c.z0 && z <= c.z1 && Math.abs(crackX(c, z) - x) < reach) ?? null;
}

/** Whether a crack is where a ball could hit the stumps from: worth a bowler's while. */
export const worthAiming = (c) => Math.abs(crackX(c, (c.z0 + c.z1) / 2)) < STUMPS_HALF_WIDTH + 0.25;

/** Which of the booth's lines about pitches suit this one (sim/lines/scene.json). */
export function pitchCase({ type, traits, damp }) {
  if (type.id === "green" && damp > 0.35) return "greenDamp";
  if (type.id === "dust" && traits.crumble > 0.72) return "dustCrumbling";
  if (type.id === "dust" && traits.cracks > 0.38) return "dustBaked";
  return type.id;
}

/** How a pitch looks, in a few words for the board and the booth. */
export function pitchLook(pitch) {
  const { grass, crumble, cracks } = pitch.traits;
  const id = pitch.type.id;
  const damp = pitch.damp > 0.35;
  if (id === "green") return damp ? "DAMP AND GREEN" : grass > 0.78 ? "THICK GRASS" : grass < 0.62 ? "THIN GRASS" : "GOOD GRASS";
  if (id === "road") return cracks > 0.18 ? "FLAT, A FEW CRACKS" : grass > 0.2 ? "FLAT, A LITTLE GRASS" : "FLAT AND PALE";
  if (id === "dust") return crumble > 0.72 ? "CRUMBLING ALREADY" : cracks > 0.38 ? "BAKED AND CRACKED" : "DRY AND DUSTY";
  return crumble > 0.42 ? "CRACKED AND FLAKING" : cracks > 0.78 ? "WIDE CRACKS" : "HARD, FINE CRACKS";
}
