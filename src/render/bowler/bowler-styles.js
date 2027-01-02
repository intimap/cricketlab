/**
 * The five bowling actions as data: each style's timing, distances and angles, from which bowler-action.js
 * builds the keyframes of a real action. A delivery runs through these events (seconds from release):
 *   takeoff  the jump off the front (left) foot into the bound
 *   peak     the top of the bound: the gather, hands up by the chin
 *   bfc      back-foot contact: side-on, the front arm reaching up at the batter, the bowling arm down behind
 *   ffc      front-foot contact: the front leg braced just behind the popping crease, the arm coming over
 *   release  the arm just past vertical, straight, close to the head (at 0)
 *   f1..f4   the follow-through: rotating through, the arm across the body, stepping off the pitch
 * Distances are metres (world z down the pitch, the front foot planting at `ffcZ`); angles are degrees.
 *   hips/shoulders: turn from facing the batter (0) towards side-on (90, the chest to the bowler's right)
 *   pitch: the trunk leaning forward (+); roll: bending away from the bowling arm (+), to get it up high
 *   arm: the bowling arm's angle round the shoulder (0 down by his side, 90 out behind when side-on,
 *        180 straight up, 270 at the batter), and `reach` how straight it is (1 straight)
 *   handRight/handUp/handFwd: the front hand from its shoulder (m)
 * `trail` is how far behind the front foot the back one still is as it kicks up after release (m; under 0, already past).
 * `sets`: he settles into a fielder's crouch when he's done, as a spinner does; a quick straightens up and looks.
 * `kick` is how high (m) the front foot swings at back-foot contact and `tuck` how far short of its landing it is, `heel` the back foot's as it comes through.
 */

/** A seamer's front hand: up by his chin, reaching high at the batter, pulled down hard, and flung up behind his back. */
const SEAM_HAND = {
  handRight: { takeoff: 0.05, peak: 0.22, bfc: -0.02, ffc: -0.05, release: -0.14, f1: -0.3, f2: -0.22, f3: -0.12, f4: 0 },
  handUp: { takeoff: -0.3, peak: 0.02, bfc: 0.5, ffc: 0.38, release: -0.42, f1: -0.1, f2: 0.42, f3: -0.3, f4: -0.58 },
  handFwd: { takeoff: 0.15, peak: 0.28, bfc: 0.4, ffc: 0.5, release: 0.02, f1: -0.44, f2: -0.26, f3: -0.24, f4: 0.05 },
};
/** A spinner's, in no hurry: down past his hip and left there. */
const SPIN_HAND = {
  handRight: { takeoff: 0.05, peak: 0.22, bfc: -0.02, ffc: -0.05, release: -0.12, f1: -0.08, f2: 0.02, f3: 0, f4: 0 },
  handUp: { takeoff: -0.3, peak: 0.02, bfc: 0.48, ffc: 0.38, release: -0.42, f1: -0.5, f2: -0.55, f3: -0.58, f4: -0.58 },
  handFwd: { takeoff: 0.15, peak: 0.28, bfc: 0.42, ffc: 0.5, release: 0.02, f1: -0.12, f2: 0.05, f3: 0.05, f4: 0.05 },
};

const FAST = {
  run: { speed: 6.6, stride: 1.75, bounce: 0.045, lean: 10 },
  times: { takeoff: -0.56, peak: -0.42, bfc: -0.27, ffc: -0.13, f1: 0.12, f2: 0.34, f3: 0.62, f4: 0.95 },
  ffcZ: 19.05,
  /** Back foot to front foot at the crease, and the bound before it (take-off to back-foot landing). */
  stride: 1.25,
  bound: 2.0,
  /** Pelvis height at each event (m, for a 1.85 m bowler). */
  height: { takeoff: 0.97, peak: 1.2, bfc: 0.9, ffc: 0.84, release: 0.98, f1: 0.84, f2: 0.88, f3: 0.95, f4: 0.97 },
  hips: { takeoff: 20, peak: 60, bfc: 72, ffc: 45, release: 0, f1: -38, f2: -52, f3: -30, f4: -10 },
  shoulders: { takeoff: 25, peak: 78, bfc: 98, ffc: 72, release: 15, f1: -48, f2: -72, f3: -36, f4: -10 },
  pitch: { takeoff: 6, peak: 0, bfc: -12, ffc: -4, release: 16, f1: 68, f2: 68, f3: 28, f4: 8 },
  roll: { takeoff: 0, peak: 0, bfc: 6, ffc: 10, release: 12, f1: 8, f2: 0, f3: 0, f4: 0 },
  ...SEAM_HAND,
  kick: 0.22,
  tuck: 0.55,
  jut: 0,
  heel: 0.82,
  trail: 0.42,
  arm: { takeoff: 300, peak: 330, bfc: 385, ffc: 455, release: 538, f1: 630, f2: 690, f3: 720, f4: 720 },
  reach: { takeoff: 0.62, peak: 0.55, bfc: 0.96, ffc: 1, release: 1, f1: 1, f2: 0.95, f3: 0.85, f4: 0.8 },
  /** How far the follow-through carries him down the pitch, and off it to his left. */
  follow: 3.1,
  veer: 1.25,
  /** His hips' drift to his right at release (m), putting the hand over the sim's release point. */
  releaseX: 0.12,
};

/** A style made from another by changing a few of its numbers (scaled times, distances, angle tables). */
function variant(base, changes) {
  const out = { ...base, ...changes };
  for (const k of ["run", "times", "height", "hips", "shoulders", "pitch", "roll", "arm", "reach", ...Object.keys(SEAM_HAND)]) {
    out[k] = { ...base[k], ...(changes[k] ?? {}) };
  }
  return out;
}

const SWING = variant(FAST, {
  run: { speed: 5.9, stride: 1.6, bounce: 0.04, lean: 8 },
  times: { takeoff: -0.52, peak: -0.39, bfc: -0.26, ffc: -0.13, f1: 0.12, f2: 0.34, f3: 0.6, f4: 0.9 },
  stride: 1.15,
  bound: 1.6,
  height: { peak: 1.12 },
  shoulders: { bfc: 90, ffc: 66 },
  arm: { release: 537 },
  heel: 0.74,
  follow: 2.9,
  veer: 1.05,
});

const MEDIUM = variant(FAST, {
  run: { speed: 5.0, stride: 1.45, bounce: 0.035, lean: 7 },
  times: { takeoff: -0.48, peak: -0.36, bfc: -0.24, ffc: -0.12, f1: 0.12, f2: 0.32, f3: 0.56, f4: 0.85 },
  stride: 1.05,
  bound: 1.3,
  height: { peak: 1.08, ffc: 0.86, f1: 0.86 },
  hips: { bfc: 62, ffc: 38 },
  shoulders: { bfc: 84, ffc: 60 },
  pitch: { release: 14, f1: 50, f2: 46 },
  arm: { release: 538 },
  heel: 0.58,
  trail: 0.25,
  follow: 2.2,
  veer: 0.9,
});

const OFFSPIN = variant(FAST, {
  run: { speed: 3.4, stride: 1.05, bounce: 0.025, lean: 5 },
  times: { takeoff: -0.42, peak: -0.33, bfc: -0.22, ffc: -0.11, f1: 0.12, f2: 0.32, f3: 0.58, f4: 0.88 },
  ffcZ: 19.1,
  stride: 0.85,
  bound: 0.7,
  height: { takeoff: 0.96, peak: 1.06, bfc: 0.9, ffc: 0.88, release: 0.93, f1: 0.88, f2: 0.9, f3: 0.96, f4: 0.97 },
  hips: { takeoff: 30, peak: 70, bfc: 85, ffc: 60, release: 5, f1: -60, f2: -80, f3: -40, f4: -10 },
  shoulders: { takeoff: 35, peak: 80, bfc: 100, ffc: 80, release: 15, f1: -70, f2: -90, f3: -45, f4: -10 },
  pitch: { takeoff: 5, peak: 0, bfc: -5, ffc: 0, release: 18, f1: 34, f2: 24, f3: 12, f4: 6 },
  roll: { bfc: 5, ffc: 8, release: 8, f1: 6 },
  arm: { takeoff: 300, peak: 320, bfc: 380, ffc: 452, release: 532, f1: 620, f2: 680, f3: 720, f4: 720 },
  reach: { takeoff: 0.6, peak: 0.55, bfc: 0.9 },
  ...SPIN_HAND,
  heel: 0.35,
  trail: -0.15,
  sets: true,
  follow: 1.6,
  veer: 0.7,
  releaseX: 0.03,
});

/** Leg-spin: more side-on, the arm a touch lower and round, less of a pivot after. */
const LEGSPIN = variant(OFFSPIN, {
  hips: { bfc: 88, ffc: 70, release: 15, f1: -35, f2: -55 },
  shoulders: { bfc: 104, ffc: 88, release: 25, f1: -45, f2: -65 },
  roll: { ffc: 6, release: 6, f1: 4 },
  arm: { release: 536, f1: 600 },
  pitch: { release: 22, f1: 38 },
});

/**
 * Three more ways to bowl fast. Their run-ups and timing are the fast bowler's exactly, so the beats the player taps
 * (sim/rhythm.js) and the ball are the same whoever's bowling: only the action between them is their own.
 */

/** Express: a long, high leap, his front arm punched up at the sky and his whole body thrown over after it. */
const EXPRESS = variant(FAST, {
  bound: 2.45,
  stride: 1.35,
  height: { peak: 1.34, ffc: 0.82, f1: 0.8, f2: 0.84 },
  pitch: { peak: -4, bfc: -14, ffc: -5, release: 18, f1: 74, f2: 76, f3: 32 },
  handRight: { peak: 0.14 },
  handUp: { peak: 0.3, bfc: 0.56, ffc: 0.42, f2: 0.5 },
  handFwd: { peak: 0.26, bfc: 0.28 },
  heel: 0.92,
  trail: 0.5,
  follow: 3.4,
});

/** A slinger: leaning right back with his front leg kicked out, the ball low behind him till it whips over. */
const SLING = variant(FAST, {
  bound: 1.9,
  stride: 1.35,
  height: { bfc: 0.88, ffc: 0.82 },
  hips: { bfc: 80, ffc: 50 },
  shoulders: { bfc: 106, ffc: 84, release: 20 },
  pitch: { peak: -6, bfc: -10, ffc: -10, release: 14, f1: 66, f2: 64 },
  // Side-on, leaning towards his bowling arm is leaning back from the batter.
  roll: { peak: -6, bfc: -22, ffc: -8 },
  arm: { peak: 322, bfc: 366, ffc: 428, release: 536 },
  reach: { bfc: 1 },
  kick: 0.55,
});

/**
 * The whip, a tall left-armer's (from slowed-down footage), and mirrored for some right-armers: his ball hand goes up past his ear as he leaps and his front arm
 * climbs after it, his front knee comes up high with the foot tucked under it, and he leans out over his bowling arm.
 * That arm hangs back low till the front foot's down, then whips over as his head falls away to the other side.
 */
const WHIP = variant(FAST, {
  bound: 2.1,
  stride: 1.35,
  times: { peak: -0.43, bfc: -0.31, ffc: -0.12 },
  height: { peak: 1.24, bfc: 0.95, ffc: 0.88, release: 1.0, f1: 0.88 },
  hips: { peak: 35, bfc: 48, ffc: 40, release: 0 },
  shoulders: { peak: 30, bfc: 58, ffc: 62, release: 10 },
  pitch: { peak: 2, bfc: 2, ffc: 1, release: 20, f1: 70, f2: 74 },
  roll: { peak: -5, bfc: -20, ffc: -15, release: 22, f1: 14 },
  arm: { takeoff: 250, peak: 215, bfc: 345, ffc: 402, release: 522, f1: 636 },
  reach: { peak: 0.5, bfc: 0.8 },
  handRight: { peak: 0.08, bfc: 0.06, ffc: 0.02 },
  handUp: { peak: 0.12, bfc: 0.52, ffc: 0.44, release: -0.3, f2: 0.56 },
  handFwd: { peak: 0.24, bfc: 0.2, ffc: 0.3 },
  heel: 0.86,
  follow: 3.3,
  /** His front foot up under its knee at back-foot contact: how high (m), and how far short of where it lands. */
  kick: 0.52,
  tuck: 0.95,
  /** His hips pushed out towards his front arm as he leans (m). */
  jut: 0.1,
});

export const BOWLER_STYLES = {
  fast: FAST,
  express: EXPRESS,
  sling: SLING,
  whip: WHIP,
  swing: SWING,
  medium: MEDIUM,
  offspin: OFFSPIN,
  legspin: LEGSPIN,
};

/** The style's action, for a bowling style id (sim/teams.js); anything unknown bowls medium. */
export const styleOf = (id) => BOWLER_STYLES[id] ?? MEDIUM;

/** This quick (sim/teams.js pace, 0..1: about 143 km/h) and he bowls with the express action. */
const EXPRESS_PACE = 0.89;
/** The rest of the right-arm fast bowlers share these out by name; every left-arm one has the whip. */
const SHARED = ["sling", "whip", "fast", "whip"];

/** The action a bowler has for good, from his skills and name (a player from sim/teams.js). */
export function actionOf(player) {
  const { style, pace = 0, arm } = player?.bowl ?? {};
  if (style !== "fast") return style;
  if (arm === "left") return "whip";
  if (pace >= EXPRESS_PACE) return "express";
  const sum = [...(player.name ?? "")].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
  return SHARED[sum % SHARED.length];
}
