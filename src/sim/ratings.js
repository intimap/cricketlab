import { isSpinner } from "./teams.js";

// Ratings out of 100, for showing on the team sheets: each is the mean of the skills that matter most,
// stretched so a typical Test player sits in the 60s and 70s and the best reach the 90s.
const stretch = (v) => Math.round(Math.max(1, Math.min(99, 100 * (0.25 + 1.1 * (v - 0.3)))));
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

/** His batting: timing, technique, defence, footwork, against pace and spin, nerve and concentration. */
export function battingRating(p) {
  const b = p.bat;
  return stretch(mean([b.timing, b.technique, b.defence, b.footwork, b.vsPace, b.vsSpin, b.temperament, b.concentration]));
}

/** His bowling, or null if he doesn't bowl: accuracy, consistency, and his pace and movement or his turn. */
export function bowlingRating(p) {
  const s = p.bowl;
  if (!s) return null;
  const threat = isSpinner(s) ? s.spin : 0.5 * s.pace + 0.5 * Math.max(s.swing, s.seam);
  // Bowlers' skills sit closer together than batters', so this one spreads further: a part-timer is in the 40s.
  const v = mean([s.accuracy, s.consistency, threat, threat]);
  return Math.round(Math.max(1, Math.min(99, (100 * (v - 0.45)) / 0.45)));
}

/** The number shown beside him: his bowling if that's his job (a specialist bowler), else his batting. */
export function playerRating(p) {
  const bowl = bowlingRating(p);
  const bat = battingRating(p);
  return bowl !== null && bowl > bat ? bowl : bat;
}

/** A side's BAT (its top seven) and BOWL (its five best bowlers) ratings, from its XI. */
export function teamRatings(team) {
  const bats = team.players.map(battingRating).sort((a, b) => b - a);
  const bowls = team.players
    .map(bowlingRating)
    .filter((r) => r !== null)
    .sort((a, b) => b - a);
  return { bat: Math.round(mean(bats.slice(0, 7))), bowl: Math.round(mean(bowls.slice(0, 5))) };
}
