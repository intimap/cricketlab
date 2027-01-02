import { clamp } from "../math.js";

/**
 * The mood a side's batting in: digging in, steady, counter-attacking or rattled. It comes from who's out there, how their
 * stand's going and who's just been lost, and changes how the computer bats (never the player). No dice: the same balls
 * always give the same mood.
 */
export const MOODS = { digging: "DIGGING IN", counter: "COUNTER-ATTACK", rattled: "RATTLED" };

/** Two gone in this many balls and they're rattled, until this many without another; fewer in a hurry. */
const QUICK_WICKETS = { test: 24, hurry: 12 };
const CALMED = { test: 18, hurry: 9 };
/** A mood lasts at least this long (balls), or until a wicket. */
const LASTS = 18;
/** How cavalier a pair is (aggression less temperament, their average) to go after the bowling, and to shut up shop. */
const CAVALIER = 0.08;
const CAREFUL = -0.12;
/** A stand going at this many times the usual rate (runs a ball: a Test's, and more in a hurry) is a counter-attack whoever they are. */
const FLYING = 1.6;
const USUAL = { test: 0.45, hurry: 0.95 };
const between = ({ test, hurry }, inn) => test + (hurry - test) * inn.tempo;

/** What each does to the batting: aggression added, and times the odds of leaving one, of working a single, and how far out he reads the ball. */
const EFFECTS = {
  digging: { aggression: -0.03, leave: 1.1, work: 1.1, read: 0.8 },
  steady: { aggression: 0, leave: 1, work: 1, read: 1 },
  counter: { aggression: 0.2, leave: 0.75, work: 0.9, read: 1 },
  rattled: { aggression: -0.02, leave: 1, work: 0.75, read: 0.9 },
};

export const newMood = () => ({ name: "steady", at: 0, wickets: [] });

/** How much of it shows by format: all of it in a Test, half in fifty overs, less in a T20 (there's no time to sulk). */
const strength = (inn) => (inn.test ? 1 : clamp(0.6 - 0.35 * inn.tempo));

/** How the mood changes this innings' batting: { aggression, leave, work, read }. */
export function moodEffect(inn) {
  const e = EFFECTS[inn.mood?.name ?? "steady"];
  const k = strength(inn);
  const times = (v) => 1 + (v - 1) * k;
  return { aggression: e.aggression * k, leave: times(e.leave), work: times(e.work), read: times(e.read) };
}

/** What they'd be in now, going by the match alone. */
function wanted(inn, mood) {
  const recent = mood.wickets.filter((at) => inn.legal - at <= between(QUICK_WICKETS, inn));
  const quiet = inn.legal - (mood.wickets.at(-1) ?? -Infinity);
  if (recent.length >= 2 && quiet < between(CALMED, inn)) return "rattled";
  const pair = [inn.striker, inn.nonStriker].map((i) => inn.bat[i].p.bat);
  const nature = pair.reduce((sum, b) => sum + b.aggression - b.temperament, 0) / 2;
  const { runs, balls } = inn.partnership;
  const usual = between(USUAL, inn);
  if (balls >= 24 && runs >= balls * usual * FLYING) return "counter";
  // Three down or more, somebody has to do something: hit back, or stay in.
  if (inn.wkts >= 3 && inn.wkts <= 7 && balls >= 6 && nature > CAVALIER) return "counter";
  if (inn.wkts >= 2 && balls < 60 && nature < CAREFUL) return "digging";
  if (inn.wkts >= 3 && balls < 36) return "digging";
  return "steady";
}

/** After a ball (`wicket`: one fell): the innings' mood, the same object if it hasn't changed. */
export function nextMood(inn, wicket) {
  const was = inn.mood;
  const wickets = wicket ? [...was.wickets, inn.legal].slice(-3) : was.wickets;
  const mood = wicket ? { ...was, wickets } : was;
  if (inn.nets || inn.isOver) return mood;
  if (!wicket && inn.legal - was.at < LASTS) return mood;
  const name = wanted(inn, mood);
  return name === was.name ? mood : { name, at: inn.legal, wickets };
}
