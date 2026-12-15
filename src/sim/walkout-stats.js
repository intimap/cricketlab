/**
 * The walk-out caption's stat (scenes/walk-out.js): one interesting fact about the batter walking out, under
 * his name. Each entry says when it applies (`when`), how interesting it is (`rank`, higher wins) and its words
 * (`text`). To add a stat, add an entry: tools/walkout-stats.test.mjs runs every one over sample batters.
 *
 * ctx: {
 *   slot      his place in the order, 0-based (0 and 1 open)
 *   rating    his batting rating (sim/ratings.js)
 *   t20       a T20 (or shorter) match
 *   score     { runs, wkts } the batting side's score as he walks out
 *   chase     { runs, balls } still needed in a limited-overs chase, or null
 *   first     { runs, balls, out } his earlier innings in this match (a Test's second innings), or null
 *   season    { runs, balls, inns, outs, best } his season so far (season mode), or null
 * }
 * Plain data in, words out: no dice (it's the same for a replay of the same match).
 */

const average = (s) => (s.outs ? s.runs / s.outs : s.runs);
const nextHundred = (runs) => (Math.floor(runs / 100) + 1) * 100;

export const WALKOUT_STATS = [
  {
    id: "firstDuck",
    rank: 90,
    when: (c) => !!c.first && c.first.out && c.first.runs === 0,
    text: () => "OUT FOR A DUCK IN THE FIRST INNINGS",
  },
  {
    id: "firstBig",
    rank: 85,
    when: (c) => !!c.first && c.first.runs >= 50,
    text: (c) => `MADE ${c.first.runs} IN THE FIRST INNINGS`,
  },
  {
    id: "seasonMilestone",
    rank: 75,
    when: (c) => !!c.season && c.season.runs >= 170 && nextHundred(c.season.runs) - c.season.runs <= 30,
    text: (c) => `NEEDS ${nextHundred(c.season.runs) - c.season.runs} FOR ${nextHundred(c.season.runs)} RUNS THIS SEASON`,
  },
  {
    id: "seasonBest",
    rank: 70,
    when: (c) => !!c.season && c.season.best >= 50,
    text: (c) => `BEST THIS SEASON: ${c.season.best}`,
  },
  {
    id: "seasonForm",
    rank: 65,
    when: (c) => !!c.season && c.season.inns >= 3 && (average(c.season) >= 45 || average(c.season) <= 12),
    text: (c) => `AVERAGING ${Math.round(average(c.season))} THIS SEASON`,
  },
  {
    id: "firstInnings",
    rank: 60,
    when: (c) => !!c.first,
    text: (c) => `MADE ${c.first.runs} IN THE FIRST INNINGS`,
  },
  {
    id: "strikeRate",
    rank: 50,
    when: (c) => c.t20 && !!c.season && c.season.balls >= 30,
    text: (c) => `SCORES AT ${Math.round((100 * c.season.runs) / c.season.balls)} PER 100 BALLS`,
  },
  {
    id: "chase",
    rank: 45,
    when: (c) => !!c.chase && c.chase.balls <= 60 && c.chase.runs > 0,
    text: (c) => `WALKS IN NEEDING ${c.chase.runs} OFF ${c.chase.balls}`,
  },
  {
    id: "collapse",
    rank: 40,
    when: (c) => c.score.wkts >= 3 && c.score.runs < 20 * c.score.wkts,
    text: (c) => `WALKS IN AT ${c.score.runs} FOR ${c.score.wkts}`,
  },
  {
    // Always applies, so there's always a line.
    id: "rating",
    rank: 0,
    when: () => true,
    text: (c) => `RATING: ${c.rating}, ${c.slot < 2 ? "OPENER" : `NO. ${c.slot + 1}`}`,
  },
];

/**
 * The stat for this walk-out: the most interesting that applies, leaving out those already shown this match
 * (`used`, ids) unless nothing else fits. Returns { id, text }.
 */
export function walkoutStat(ctx, used = new Set(), stats = WALKOUT_STATS) {
  const fits = stats.filter((s) => s.when(ctx)).sort((a, b) => b.rank - a.rank);
  const pick = fits.find((s) => !used.has(s.id)) ?? fits[0];
  return { id: pick.id, text: pick.text(ctx) };
}

/**
 * The team walk-out's captions (an innings starting): a line under the fielding side's name, then under the
 * openers'. Same rules as the batters' stats, with this ctx: {
 *   side      "field" (the side taking the field) or "bat" (its openers)
 *   rating    the side's BOWL rating fielding, BAT rating batting (sim/ratings.js teamRatings)
 *   target    { runs, overs } the batting side's target (overs null in a Test), or null
 *   lead      a Test's runs the batting side is ahead before this innings (behind if less than 0), or null
 *   followOn  the batting side is following on
 * }
 */
export const TEAM_STATS = [
  {
    id: "followOn",
    rank: 90,
    when: (c) => c.side === "bat" && c.followOn && c.lead < 0,
    text: (c) => `FOLLOWING ON, ${-c.lead} BEHIND`,
  },
  {
    id: "chaseTarget",
    rank: 80,
    when: (c) => c.side === "bat" && !!c.target,
    text: (c) => (c.target.overs ? `NEED ${c.target.runs} OFF ${c.target.overs} OVERS` : `NEED ${c.target.runs} TO WIN`),
  },
  {
    id: "defend",
    rank: 80,
    when: (c) => c.side === "field" && !!c.target,
    text: (c) => `DEFENDING ${c.target.runs - 1}`,
  },
  {
    id: "lead",
    rank: 70,
    when: (c) => c.lead !== null && c.lead !== 0 && !c.target,
    text: (c) => {
      const ahead = c.side === "bat" ? c.lead : -c.lead;
      return ahead > 0 ? `${ahead} RUNS AHEAD` : `${-ahead} RUNS BEHIND`;
    },
  },
  {
    id: "sideRating",
    rank: 0,
    when: () => true,
    text: (c) => `${c.side === "field" ? "BOWLING" : "BATTING"} RATING: ${c.rating}`,
  },
];
