import { Match } from "./match.js";
import { TEAMS } from "./team-list.js";
import { rollWeather } from "./weather.js";
import { setPractice } from "./practice.js";
import { CLUBS } from "./season-clubs.js";

/**
 * How a game is played, as data:
 *   test    - two innings each over five days of 90 overs: a win, or a draw if time runs out
 *   match   - both sides bat the same overs; the second chases a target
 *   nets    - endless practice: no innings to lose, a coach's verdict on every ball
 */
export const FORMATS = {
  test: { name: "TEST MATCH", innings: 4, blurb: "FIVE DAYS, TWO INNINGS EACH. BOWL THEM OUT TWICE TO WIN." },
  match: { name: "FULL MATCH", innings: 2, blurb: "BOTH SIDES BAT. THE SECOND CHASES THE TOTAL." },
  nets: { name: "NETS", innings: 1, blurb: "PRACTICE AS LONG AS YOU LIKE. THE COACH RATES EVERY BALL." },
  season: {
    name: "SEASON",
    innings: 2,
    blurb: "EIGHT MELBOURNE CLUBS, HOME AND AWAY, 20 OVERS. TOP FOUR PLAY THE FINALS. SAVED AS YOU GO.",
  },
};

/** Nets go on as long as you like. */
const NETS_OVERS = 9999;

/**
 * Practice: one squad (cfg.team) at both ends, the batter and bowler from cfg.practice (sim/practice.js), and
 * the player batting or bowling (cfg.mode).
 */
function practiceMatch(cfg, rng) {
  const squad = TEAMS[cfg.team] ?? TEAMS.AUS;
  const match = new Match(squad(), squad(), cfg.pitch, NETS_OVERS, rng, cfg.mode, { nets: true });
  setPractice(match, cfg.practice ?? {});
  return match;
}

/** The three kinds of match the menu offers. `side`: which of a team's elevens plays (sim/squads/). */
export const MATCH_TYPES = [
  { side: "t20", format: "match", overs: 20, name: "T20 (20 OVERS)", title: "T20", blurb: "TWENTY OVERS EACH. SWING HARD." },
  {
    side: "odi",
    format: "match",
    overs: 50,
    name: "ODI (50 OVERS)",
    title: "ODI",
    blurb: "FIFTY OVERS EACH. BUILD, THEN LAUNCH.",
  },
  { side: "test", format: "test", name: "TEST (5 DAYS)", title: "TEST MATCH", blurb: FORMATS.test.blurb },
];

/** The kind of match a menu choice is, or null (the nets, a season). */
export const matchTypeOf = (cfg) =>
  MATCH_TYPES.find((t) => t.format === cfg.format && (t.overs === undefined || t.overs === cfg.overs)) ?? null;

/** Which of a team's elevens plays: "t20", "odi" or "test" (in the nets too, everyone's Test side). */
export const sideFor = (cfg) => matchTypeOf(cfg)?.side ?? (cfg.format !== "match" ? "test" : cfg.overs <= 20 ? "t20" : "odi");

/** The fewest overs rain can leave a limited-overs game (a shorter game than that isn't cut). */
const MIN_RAIN_OVERS = 5;

/**
 * Build the Match for a menu choice:
 * cfg = { format, mode ("bat"/"bowl"), pitch, overs, ground (id), team, opponent }.
 * Matches get the day's weather (sim/weather.js); rain before the start cuts a limited-overs game's overs.
 */
export function createMatch(cfg, rng) {
  // A season match: two clubs (sim/season-clubs.js), 20 overs a side.
  if (cfg.format === "season") {
    const [mine, theirs] = [CLUBS[cfg.team](), CLUBS[cfg.opponent]()];
    const [bat, bowl] = cfg.mode === "bat" ? [mine, theirs] : [theirs, mine];
    return new Match(bat, bowl, cfg.pitch, 20, rng, cfg.mode, { innings: 2, ground: cfg.ground });
  }
  // The player's side (cfg.team) and the other (cfg.opponent), by abbreviation (sim/team-list.js).
  const mine = (TEAMS[cfg.team] ?? TEAMS.AUS)(sideFor(cfg));
  const theirs = (TEAMS[cfg.opponent] ?? TEAMS.ENG)(sideFor(cfg));
  const [bat, bowl] = cfg.mode === "bat" ? [mine, theirs] : [theirs, mine];
  if (cfg.format === "nets") return practiceMatch(cfg, rng);
  if (cfg.format === "test") return new Match(bat, bowl, cfg.pitch, 0, rng, cfg.mode, { test: true, ground: cfg.ground });
  const weather = rollWeather(rng, cfg.ground);
  const overs = Math.max(Math.min(cfg.overs, MIN_RAIN_OVERS), Math.round(cfg.overs * (1 - weather.lost)));
  const match = new Match(bat, bowl, cfg.pitch, overs, rng, cfg.mode, {
    innings: FORMATS[cfg.format]?.innings ?? 1,
    weather,
    ground: cfg.ground,
  });
  /** Overs the rain took before the start (the weather report says so). */
  match.oversLost = cfg.overs - overs;
  return match;
}
