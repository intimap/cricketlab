import { clamp } from "../math.js";
import { NO_WEATHER } from "./weather.js";
import { crackHit, rollCracks, rollTraits, usualTraits } from "./pitch-traits.js";
import { Rng } from "./rng.js";

export const PITCH_TYPES = {
  green: {
    id: "green",
    name: "GREEN TOP",
    blurb: "Grass on it. Seam and swing early, pace and carry.",
    pace: 1.06,
    bounce: 1.12,
    seam: 1.55,
    swingAir: 1.2,
    turn: 0.45,
    variability: 0.04,
    lowChance: 0.01,
    highChance: 0.02,
    abrasion: 0.75,
    wearRate: 0.6,
    outfield: 1.08,
  },
  road: {
    id: "road",
    name: "ROAD",
    blurb: "Flat, pale and true. Bowlers earn every wicket.",
    pace: 1,
    bounce: 1.02,
    seam: 0.6,
    swingAir: 0.9,
    turn: 0.65,
    variability: 0.03,
    lowChance: 0.005,
    highChance: 0.008,
    abrasion: 1,
    wearRate: 0.6,
    outfield: 1.04,
  },
  dust: {
    id: "dust",
    name: "DUST BOWL",
    blurb: "Slow, low and turning. Spinners will be licking their lips.",
    pace: 0.88,
    bounce: 0.94,
    seam: 0.6,
    swingAir: 0.85,
    turn: 1.75,
    variability: 0.045,
    lowChance: 0.02,
    highChance: 0.012,
    abrasion: 1.5,
    wearRate: 1.4,
    outfield: 0.95,
  },
  cracked: {
    id: "cracked",
    name: "CRACKED",
    blurb: "Hard and cracked. Some keep low, some take off.",
    pace: 1,
    bounce: 1,
    seam: 1,
    swingAir: 1,
    turn: 1,
    variability: 0.1,
    lowChance: 0.03,
    highChance: 0.022,
    abrasion: 1.2,
    wearRate: 1,
    outfield: 1,
  },
};

/** The kinds of pitch, in the order the menus offer them. */
export const PITCH_IDS = Object.keys(PITCH_TYPES);

/** A damp pitch is dry after this many overs. */
const DRIES_IN = 12;
/** How many balls' marks a pitch shows, newest last. */
const MARKS_KEPT = 48;

/**
 * This match's pitch: its kind, and what's its own (sim/pitch-traits.js), rolled on dice of its own seeded from
 * the match's. `where`: { ground (id), weather (id) }, which lean the roll.
 */
export function layPitch(id, rng, where) {
  const type = PITCH_TYPES[id];
  const dice = new Rng(rng.state ^ 0x3c6ef372);
  const traits = rollTraits(type.id, dice, where);
  return new Pitch(type, traits, [rollCracks(traits.cracks, dice), rollCracks(traits.cracks, dice)]);
}

/** A pitch wears as overs are bowled: more turn and uneven bounce, less pace and seam. */
export class Pitch {
  wear = 0;
  /** Today's weather (sim/weather.js): multipliers on the pitch's own swing, seam, pace, wear and the rest. */
  weather = NO_WEATHER;
  /** How fast it wears for the format: a Test's five days wear it slower per over (sim/test-match.js). */
  wearScale = 1;

  /** Where balls have pitched: { x, z, end, spin }, for the marks they leave. */
  marks = [];

  /** `cracks`: each end's (the end the ball's bowled at, 0 or 1 by the over). Without traits, a usual one of its kind. */
  constructor(type, traits = usualTraits(type.id), cracks = [[], []]) {
    this.type = type;
    this.traits = traits;
    this.cracks = cracks;
    this.damp = traits.damp ?? 0;
    const usual = usualTraits(type.id);
    /** How far this one is from the usual. */
    this.off = {
      grass: traits.grass - usual.grass,
      crumble: traits.crumble - usual.crumble,
      cracks: traits.cracks - usual.cracks,
    };
  }

  /** A ball's mark, where it pitched as the striker's end `end` sees it. */
  mark(x, z, end, spin) {
    this.marks.push({ x, z, end, spin });
    if (this.marks.length > MARKS_KEPT) this.marks.shift();
  }

  /** The crack under a ball pitching at (x, z) at `end`, or null. */
  crackAt(x, z, end) {
    return crackHit(this.cracks[end] ?? [], x, z, this.wear);
  }

  /** The odds a spinner's ball just goes straight on: a crumbling top gives nothing even to grip. */
  get straightOn() {
    return 0.02 + 0.2 * this.traits.crumble * (0.4 + 1.2 * this.wear);
  }

  addOvers(overs) {
    this.damp = Math.max(0, this.damp - overs / DRIES_IN);
    this.wear = clamp(
      this.wear + overs * 0.0022 * this.type.wearRate * (1 + 0.8 * this.off.crumble) * this.weather.wear * this.wearScale,
    );
  }

  get turn() {
    return this.type.turn * (1 + 0.9 * this.wear) * (1 + 0.95 * this.off.crumble - 0.8 * this.off.grass) * this.weather.turn;
  }
  /** Swing in the air: the pitch's, as the sky helps or hinders it. */
  get swingAir() {
    return this.type.swingAir * this.weather.swing;
  }
  /** The outfield's drag on a rolling ball (higher is slower): wet slows it, baked hard speeds it up. */
  get outfield() {
    return this.type.outfield * this.weather.drag;
  }
  get variability() {
    return Math.max(0.02, this.type.variability + 0.12 * this.wear + 0.09 * this.off.crumble);
  }
  get lowChance() {
    return this.type.lowChance + 0.06 * this.wear;
  }
  get highChance() {
    return this.type.highChance + 0.03 * this.wear;
  }
  get bounce() {
    return (
      this.type.bounce * (1 - 0.12 * this.wear) * (1 + 0.12 * this.off.grass - 0.16 * this.off.crumble) * this.weather.bounce
    );
  }
  get pace() {
    return (
      this.type.pace *
      (1 - 0.08 * this.wear) *
      (1 + 0.1 * this.off.grass - 0.12 * this.off.crumble + 0.06 * this.off.cracks) *
      this.weather.pace
    );
  }
  get seam() {
    return this.type.seam * (1 - 0.35 * this.wear) * (1 + 0.8 * this.off.grass + 0.2 * this.damp) * this.weather.seam;
  }

  /**
   * Bowlers' footmarks at the striker's end, as rectangles in world x/z with
   * a 0..1 strength. They appear as the pitch wears (fastest on a crumbling one).
   * The bigger patch is outside the right-hander's leg stump.
   */
  get roughPatches() {
    const s = clamp((this.wear - 0.06) * 3.5 * (0.65 + 1.2 * this.traits.crumble));
    if (s <= 0) return [];
    return [
      { x0: -0.85, x1: -0.25, z0: 2.6, z1: 6.4, strength: s },
      { x0: 0.3, x1: 0.75, z0: 3.2, z1: 5.8, strength: s * 0.6 },
    ];
  }

  /** Strength of the rough where a ball pitches, 0 if it misses the footmarks. */
  roughAt(x, z) {
    for (const r of this.roughPatches) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r.strength;
    return 0;
  }
}

/**
 * The match ball. It loses hardness and shine with overs (faster on an
 * abrasive pitch, and every time it hits the boundary fence) and eventually
 * roughens enough to reverse swing.
 */
export class Ball {
  overs = 0;
  boundaryHits = 0;
  number = 1;

  constructor(abrasion) {
    this.abrasion = abrasion;
  }

  age(balls = 1) {
    this.overs += balls / 6;
  }
  hitFence() {
    this.boundaryHits++;
  }
  renew() {
    this.overs = 0;
    this.boundaryHits = 0;
    this.number++;
  }

  get wornOvers() {
    return this.overs * this.abrasion + this.boundaryHits * 0.6;
  }
  get hardness() {
    return clamp(1 - 0.0068 * this.wornOvers, 0.38, 1);
  }
  get shine() {
    return Math.pow(clamp(1 - this.wornOvers / 32), 0.8);
  }
  get rough() {
    return clamp((this.wornOvers - 14) / 46);
  }
  get swing() {
    return this.shine * (0.45 + 0.55 * this.hardness);
  }
  get reverse() {
    return clamp((this.rough - 0.4) / 0.4) * (1 - this.shine);
  }
  get seam() {
    return 0.3 + 0.7 * Math.pow(this.hardness, 1.3);
  }
  get grip() {
    return 0.75 + 0.4 * this.rough;
  }
  get bounceFactor() {
    return 0.9 + 0.1 * this.hardness;
  }
  /** How much of the bowler's pace comes off the bat. */
  get batPace() {
    return 0.84 + 0.16 * this.hardness;
  }
  get label() {
    if (this.overs < 0.01) return "BRAND NEW";
    if (this.reverse > 0.3) return "REVERSING";
    if (this.shine > 0.6) return "SHINY";
    if (this.hardness < 0.6) return "OLD & SOFT";
    return "SCUFFED";
  }
}
