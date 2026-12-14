import { sideSplit } from "./innings-charts.js";
import { shotArea } from "./describe.js";

/**
 * The box's deeper reads (sim/lines/depth.json): what a broadcaster notices over several balls rather than
 * from one. A bowler's set-up paying off, the gap a boundary found, a batter's favourite side, the quickest
 * ball of the match, a par score in a first innings, a bowler making up for an expensive over, a let-off
 * finally out. Read-only on the match; `memo` (depthMemory) is the box's own notes. Options are
 * { topic, case, priority, facts } for sim/booth-context.js.
 */

/** The box's notes across a match: the quickest ball yet, bowlers who had a big over, what's been said. */
export const depthMemory = () => ({ balls: 0, quickest: 0, hurt: new Map(), said: new Set() });

/** A fielder this far out (metres) is in the deep. */
const DEEP = 40;
/** A boundary with no man in the deep within this many degrees of it found a gap. */
const GAP_DEGREES = 25;
/** A boundary within this many degrees of a man in the deep went past him. */
const PAST_DEGREES = 9;
/** Pace worth a word for the quickest ball of the match, once the match is this many balls old. */
const QUICK_KMH = 140;
const QUICK_AFTER = 30;
/** A batter's runs before his favourite side counts, and the share of them that makes it a favourite. */
const ZONE_RUNS = 30;
const ZONE_SHARE = 0.7;
/** A first innings' par score by format, and the over it's judged at. */
const PAR = { t20: { runs: 170, at: 10 }, odi: { runs: 280, at: 25 } };
const PAR_MARGIN = 0.08;
/** An over this expensive is one the bowler would like to make up for. */
const HURT_RUNS = { t20: 15, odi: 14, test: 14 };

const bearing = (p) => (Math.atan2(p.x, p.z) * 180) / Math.PI;
const angleBetween = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const SHORTISH = new Set(["short", "back"]);
const FULLISH = new Set(["full", "yorker"]);
const WIDEISH = new Set(["off", "wide"]);

/** The set-up a wicket came from: the over's earlier balls one way, the wicket ball the other. */
function setUp(rec, earlier) {
  const how = rec.wicket?.how;
  if (!["bowled", "lbw", "caught"].includes(how) || earlier.length < 2) return null;
  const last = earlier.slice(-2);
  const seen = rec.seenBall ?? {};
  if (last.every((b) => b.type === "outswing") && rec.deliveryType === "inswing") return "swingBack";
  if (last.every((b) => b.type === "inswing") && rec.deliveryType === "outswing") return "swingAway";
  if (last.every((b) => SHORTISH.has(b.length)) && FULLISH.has(seen.length)) return "shortThenFull";
  if (last.every((b) => WIDEISH.has(b.line)) && seen.line === "stumps" && how !== "caught") return "wideThenStraight";
  return null;
}

/** Where a boundary along the ground went against the field: through a gap, or past a man in the deep. */
function boundaryVsField(rec, inn) {
  if (rec.boundary !== 4 || rec.runsBat !== 4 || !rec.exit || !inn?.placements?.length) return null;
  const at = bearing(rec.exit);
  const deep = inn.placements.filter((f) => f.pos && Math.hypot(f.pos.x, f.pos.z) > DEEP);
  const nearest = Math.min(...deep.map((f) => angleBetween(bearing(f.pos), at)));
  if (nearest > GAP_DEGREES) return "gap";
  if (nearest < PAST_DEGREES) return "pastFielder";
  return null;
}

/** The deeper reads after a ball, best first. `log` is the over's balls so far (this one last). */
export function depthSituations(rec, inn, memo, { log = [], drops = [], format = "odi" } = {}) {
  const out = [];
  const add = (topic, kase, priority, facts = {}) => out.push({ topic, case: kase, priority, facts });
  if (!inn || !memo) return out;
  memo.balls++;
  const batter = inn.bat[rec.wicket?.batter ?? rec.striker];
  const bowlerKey = `${inn.bowlTeam?.name}:${rec.bowler}`;

  // A wicket: the set-up that brought it, a bowler making up for an expensive over, a let-off ending.
  if (rec.wicket) {
    const plan = setUp(rec, log.slice(0, -1));
    if (plan) add("setUpWorked", plan, 82);
    const hurt = memo.hurt.get(bowlerKey);
    if (hurt && !memo.said.has(`redeemed:${bowlerKey}`)) {
      memo.said.add(`redeemed:${bowlerKey}`);
      add("redemption", null, 84, { n: hurt });
    }
    const letoff = drops.find((d) => d.batter === rec.wicket.batter);
    if (letoff && batter && batter.runs - letoff.on >= 10) add("letoffEnds", null, 86, { gained: batter.runs - letoff.on });
  }

  // The quickest ball of the match so far (pace only, once the match has settled).
  const kmh = rec.movement?.kmh;
  if (rec.legal && !rec.movement?.spin && Number.isFinite(kmh)) {
    if (memo.balls > QUICK_AFTER && kmh >= QUICK_KMH && kmh > memo.quickest + 0.5)
      add("quickest", null, 42, { kph: Math.round(kmh) });
    memo.quickest = Math.max(memo.quickest, kmh);
  }

  // A boundary against the field, and a batter's favourite side once he has the runs to show it.
  const field = boundaryVsField(rec, inn);
  if (field) add("boundaryVsField", field, 46, { where: shotArea(rec.exit, true).words[0] });
  if (rec.boundary && rec.runsBat === rec.boundary && batter && batter.runs >= ZONE_RUNS) {
    const split = sideSplit((inn.chart ?? []).filter((b) => b.striker === rec.striker));
    const share = split.off / Math.max(1, split.off + split.leg);
    const side = share >= ZONE_SHARE ? "off" : share <= 1 - ZONE_SHARE ? "leg" : null;
    const key = `zone:${inn.batTeam?.name}:${rec.striker}:${side}`;
    if (side && !memo.said.has(key)) {
      memo.said.add(key);
      add("scoringZone", side, 52, { pct: Math.round(100 * (side === "off" ? share : 1 - share)) });
    }
  }
  return out;
}

/** At the start of an over: a first innings against par, and the last over remembered if it was expensive. */
export function depthOverStart(inn, memo, format = "odi") {
  const out = [];
  if (!inn || !memo) return out;
  const last = inn.bowl[inn.lastOverBowler];
  if (last && inn.legal > 0 && last.overRuns >= (HURT_RUNS[format] ?? 15)) {
    const key = `${inn.bowlTeam?.name}:${inn.lastOverBowler}`;
    memo.hurt.set(key, Math.max(memo.hurt.get(key) ?? 0, last.overRuns));
  }
  const par = PAR[format];
  if (par && inn.target == null && inn.oversLimit && inn.legal === par.at * 6 && inn.ballInOver === 0) {
    const projected = Math.round((inn.runs / par.at) * inn.oversLimit);
    const kase = projected > par.runs * (1 + PAR_MARGIN) ? "ahead" : projected < par.runs * (1 - PAR_MARGIN) ? "behind" : "par";
    out.push({ topic: "firstInningsPar", case: kase, priority: 58, facts: { score: inn.runs, par: par.runs, proj: projected } });
  }
  return out;
}
