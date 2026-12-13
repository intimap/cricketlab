// A whole simulated match played through the commentary, ball by ball, for the transcript tool and the
// commentary tests. The computer plays itself; presentation dice are seeded so a run can be repeated.
import { Match } from "../src/sim/match.js";
import { Rng } from "../src/sim/rng.js";
import { australia, england } from "../src/sim/teams.js";
import { boothCall } from "../src/sim/commentators.js";
import { declareAdvised } from "../src/sim/test-match.js";
import { fitsBox } from "../src/render/booth.js";
import { fitsHud } from "../src/render/call-line.js";

/**
 * Plays a match in `format` (t20, odi, test) from `seed`. `onInnings(inn)` is told when each innings starts;
 * `onBall(ball)` gets each ball: { m, inn, rec, applied, primary, box, runup, overStart }.
 */
export function playMatch(format, seed, { onBall = () => {}, onInnings = () => {}, maxBalls = Infinity } = {}) {
  const overs = { t20: 20, odi: 50, test: 0 }[format];
  const m = new Match(australia(), england(), ["green", "dust", "cracked"][seed % 3], overs, new Rng(seed), "bat", {
    ...(format === "test" ? { test: true } : { innings: 2 }),
  });
  const dice = new Rng(seed * 7919 + 1);
  const rng = {
    random: () => dice.next(),
    chance: (p) => dice.next() < p,
    pick: (xs) => xs[Math.floor(dice.next() * xs.length)],
  };
  let balls = 0;
  for (;;) {
    const inn = m.inn;
    onInnings(inn);
    while (!inn.isOver && balls < maxBalls) {
      if (m.needOver) m.startOver();
      const caller = inn.overNo % 3;
      const editor = m.comm.booth;
      const overStart = inn.ballInOver === 0 ? editor.overStart(inn, m, { caller, rng, fits: fitsBox }) : null;
      const runup = editor.runup(inn, { caller, rng, fits: fitsBox });
      const { rec, applied } = m.simBall();
      const names = {
        batter: inn.bat[rec.wicket ? rec.wicket.batter : rec.striker].p.short,
        bowler: inn.bowl[rec.bowler].p.short,
      };
      const { calls } = boothCall(rec, rec.call, names, rng, m.comm, fitsBox, {
        inn,
        match: m,
        applied,
        fitsCall: fitsHud,
        commentary: m.comm,
        narrative: m.comm.narrative,
      });
      balls++;
      const primary = calls.find((c) => c.topic === "ballCall");
      onBall({ m, inn, rec, applied, primary, box: calls.filter((c) => c !== primary), runup, overStart });
      if (applied.overEnded && m.clock && m.human === "bat" && declareAdvised(m)) m.declare();
    }
    if (!m.hasNextInnings || balls >= maxBalls) break;
    m.nextInnings();
    m.human = "bat";
  }
  return m;
}
