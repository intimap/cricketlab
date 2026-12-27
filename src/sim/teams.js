import { spinnerPace } from "./spin.js";
import { clamp } from "../math.js";
import { Rng } from "./rng.js";
import { pickWeakness } from "./plans.js";
import { bladeFor } from "./bats.js";

// Average batting skill by role; individual ratings are drawn around it.
const ROLE_BASE = { opener: 0.74, top: 0.78, middle: 0.72, keeper: 0.62, allround: 0.58, tail: 0.36, bunny: 0.22 };

// `cls` lifts or lowers a player from his role's average: his record, set in his squad (about -0.04 to +0.14).
// The squads' classes average about +0.02 a player; half is taken off again, keeping scoring as tuned.
const CLASS_MEAN = 0.01;
function battingSkills(rng, role, flair = 0, cls = 0) {
  const base = ROLE_BASE[role] + cls - CLASS_MEAN;
  const skill = (bonus = 0, sd = 0.07) => clamp(rng.normal(base + bonus, sd), 0.08, 0.97);
  const aggression = role === "opener" ? 0.38 : role === "tail" || role === "bunny" ? 0.6 : 0.5;
  return {
    timing: skill(0.02),
    technique: skill(role === "opener" ? 0.05 : 0),
    defence: skill(role === "opener" ? 0.06 : 0),
    aggression: clamp(rng.normal(aggression + flair, 0.1), 0.1, 0.95),
    power: clamp(rng.normal(0.55 + flair * 0.6, 0.12), 0.2, 0.95),
    footwork: skill(),
    vsPace: skill(),
    vsSpin: skill(),
    temperament: skill(0, 0.1),
    concentration: skill(0, 0.1),
    running: clamp(rng.normal(0.55, 0.15), 0.15, 0.95),
  };
}

function fieldingSkills(rng, keeper = false) {
  const skill = (mean = 0.6, sd = 0.12) => clamp(rng.normal(mean, sd), 0.15, 0.97);
  return {
    catching: skill(keeper ? 0.82 : 0.66),
    speed: skill(0.6),
    reflexes: skill(keeper ? 0.8 : 0.6),
    throwAcc: skill(0.62),
    arm: skill(0.6),
    keeping: keeper ? skill(0.8, 0.06) : 0.2,
  };
}

const BOWLING_STYLES = {
  fast: {
    pace: 0.81,
    accuracy: 0.68,
    swing: 0.45,
    seam: 0.82,
    spin: 0,
    stamina: 0.62,
    recovery: 0.55,
    consistency: 0.65,
    resilience: 0.7,
    repertoire: ["seam", "outswing", "inswing", "bouncer", "yorker", "slower"],
  },
  swing: {
    pace: 0.67,
    accuracy: 0.78,
    swing: 0.88,
    seam: 0.62,
    spin: 0,
    stamina: 0.72,
    recovery: 0.65,
    consistency: 0.72,
    resilience: 0.65,
    repertoire: ["outswing", "inswing", "seam", "yorker", "slower"],
  },
  medium: {
    pace: 0.52,
    accuracy: 0.8,
    swing: 0.55,
    seam: 0.66,
    spin: 0,
    stamina: 0.85,
    recovery: 0.75,
    consistency: 0.78,
    resilience: 0.6,
    repertoire: ["seam", "outswing", "inswing", "cutter", "slower"],
  },
  offspin: {
    pace: 0.4,
    accuracy: 0.82,
    swing: 0.05,
    seam: 0.2,
    spin: 0.75,
    stamina: 0.92,
    recovery: 0.85,
    consistency: 0.75,
    resilience: 0.65,
    repertoire: ["offspin", "armBall", "seam"],
  },
  legspin: {
    pace: 0.38,
    accuracy: 0.68,
    swing: 0.05,
    seam: 0.15,
    spin: 0.88,
    stamina: 0.88,
    recovery: 0.8,
    consistency: 0.6,
    resilience: 0.7,
    repertoire: ["legspin", "googly", "seam"],
  },
};

/** Skin tones and hair colours for player looks (render colours, kept here with the squads). */
export const SKIN = {
  fair: "#efc3a0",
  light: "#e2ab85",
  olive: "#c99068",
  tan: "#b37a52",
  brown: "#8d5a3b",
  dark: "#5e3a24",
};
const HAIR = {
  black: "#1c1714",
  darkBrown: "#33241a",
  brown: "#5a3d26",
  lightBrown: "#82603f",
  sandy: "#c4a062",
  ginger: "#b05a2c",
  grey: "#9a958c",
};

/**
 * How a player looks on screen: height (m), skin tone, hair colour and style
 * (short, buzz, curly, long, bald), facial hair (none, stubble, moustache,
 * full), shirt number, and extras: "sunglasses", "zinc" (sunscreen on the
 * nose and lips) and "sweatbands"; and build: slim, average or stocky (thinner or thicker limbs).
 */
export function look(height, skin, hair, hairStyle, beard, number, extras = [], build = "average") {
  return { height, skin: SKIN[skin], hair: HAIR[hair], hairStyle, beard, number, extras, build };
}

const DEFAULT_LOOK = look(1.82, "light", "brown", "short", "none", 0);

/** Bowling skills from a style template, scaled by `quality` (0..1) and then overridden. */
/**
 * A bowler's style as it's said: "FAST", "LEFT-ARM FAST"; a left-armer's finger spin is "LEFT-ARM SPIN"
 * (orthodox: it turns away from a right-hander).
 */
export function styleName(skills) {
  if (skills?.arm !== "left") return (skills?.style ?? "").toUpperCase();
  if (skills.style === "offspin") return "LEFT-ARM SPIN";
  // Left-arm wrist spin (the "chinaman"): named by how it's bowled, which fits the team sheet.
  if (skills.style === "legspin") return "LEFT-ARM WRIST";
  return `LEFT-ARM ${skills.style.toUpperCase()}`;
}

/**
 * A seamer's release speed: pace 0..1 runs from PACE_KMH.from (a club medium-pacer) to PACE_KMH.to (the
 * quickest there are). Real averages for scale: a medium-pacer about 125 km/h, a fast-medium swing bowler
 * about 132, a Test fast bowler about 139, an express one about 145 (CricViz, Hawk-Eye; see README).
 */
export const PACE_KMH = Object.freeze({ from: 100, to: 148 });
export const paceForKmh = (kmh) => clamp((kmh - PACE_KMH.from) / (PACE_KMH.to - PACE_KMH.from), 0, 1);

/**
 * A bowler's skills: his style's, scaled by his quality, with any overrides. `kmh` sets a seamer's stock
 * speed directly (his pace from it).
 */
export function bowler(style, quality, overrides = {}) {
  const { kmh, ...rest } = overrides;
  const s = { style, ...BOWLING_STYLES[style], ...rest };
  if (kmh) s.pace = paceForKmh(kmh);
  const scale = (v) => clamp(v * (0.85 + 0.3 * quality), 0.05, 0.98);
  return { ...s, accuracy: scale(s.accuracy), swing: scale(s.swing), seam: scale(s.seam), spin: scale(s.spin) };
}

/**
 * A team from its squad (`roster`). `sides` says who plays in each format, as { t20, odi, test }, each
 * { captain, keeper, xi: [...] } by surname (or full name, where two share one); without it the first eleven play.
 * Everyone in the squad is rated whoever's playing, so a player is as good in one format as in another.
 */
export function makeTeam(name, abbr, colour, colour2, seed, roster, sides = null, format = "test") {
  const rng = new Rng(seed);
  // Weaknesses come from their own stream so they don't disturb the ratings.
  const quirks = new Rng(seed * 31 + 7);
  const players = roster.map((p) => {
    const words = p.name.split(" ");
    const bat = battingSkills(rng, p.role, p.flair, p.class);
    return {
      name: p.name,
      short: p.short ?? words[words.length - 1],
      nick: p.nick,
      bat,
      // His bat (sim/bats.js): from his power and height, unless the squad says otherwise.
      blade: bladeFor(bat, p.look ?? DEFAULT_LOOK, p.blade),
      bowl: p.bowl,
      field: fieldingSkills(rng, p.keeper),
      keeper: p.keeper,
      weakness: pickWeakness(p.role, quirks),
      look: p.look ?? DEFAULT_LOOK,
      // Batting hand: most are right-handers; sim/handedness.js turns the game round for the rest.
      hand: p.hand ?? "right",
      // His first game (a squad marks it `debut: true`): tagged as he walks out (scenes/walk-out.js).
      debut: !!p.debut,
    };
  });
  if (!sides) return { name, abbr, colour, colour2, players: players.slice(0, 11), reserves: players.slice(11) };
  const xi = pickSide(players, sides[format] ?? sides.test, `${name} ${format}`);
  return { name, abbr, colour, colour2, format, players: xi, reserves: players.filter((p) => !xi.includes(p)) };
}

/** The eleven named, in batting order, with who captains and who keeps. */
function pickSide(players, { captain, keeper, xi }, what) {
  const find = (who) => {
    const found = players.filter((p) => p.name === who || p.short === who);
    if (found.length !== 1) throw new Error(`${what}: ${found.length} players called ${who}`);
    return found[0];
  };
  const side = xi.map(find);
  const gloves = find(keeper);
  const specialist = gloves.keeper;
  for (const p of players) p.keeper = p === gloves;
  find(captain).captain = true;
  if (specialist) return side;
  // A batter who keeps in this format only: tidy, if not a specialist.
  for (const [skill, least] of Object.entries({ keeping: 0.74, catching: 0.76, reflexes: 0.74 }))
    gloves.field[skill] = Math.max(gloves.field[skill], least);
  return side;
}

// The two squads that were here live in sim/squads/ with the rest; re-exported for existing callers.
export { australia } from "./squads/australia.js";
export { england } from "./squads/england.js";

export const isSpinner = (skills) => !!skills && (skills.style === "offspin" || skills.style === "legspin");

/** Release speed in m/s, for his stock ball at medium effort. */
export function bowlingSpeed(skills) {
  if (isSpinner(skills)) return spinnerPace(skills);
  return (PACE_KMH.from + (PACE_KMH.to - PACE_KMH.from) * skills.pace) / 3.6;
}
