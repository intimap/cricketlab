import { teamRatings } from "../sim/ratings.js";
import { TEAM_STATS } from "../sim/walkout-stats.js";
import { MID_PITCH } from "../sim/geometry.js";
import { playerKit } from "../render/kit.js";
import { clamp } from "../math.js";
import { teamsWalk } from "./walkout-level.js";
import { cheerFor, gateShot, pickStat, walkShot } from "./walk-out.js";

/**
 * The team walk-out at the start of each innings (scenes/walk-out.js plays it): the fielding side jogging out
 * to their places on the wide view, under their name, then the openers walking out together with theirs. It
 * comes before the first ball, and before the player picks his bowler and sets his field.
 */

/** How long the fielders' shot and the openers' last (s). */
const FIELD_TIME = 2.6;
const OPENERS_TIME = 3;
/** Each fielder jogs the last this many metres to his place, setting off a moment after the one before. */
const JOG = 12;
const STAGGER = 0.06;

/** Is this innings about to start, with the teams still to walk out? (Not in the nets, nor part-way through.) */
export function teamWalkDue(scene) {
  const inn = scene.inn;
  return teamsWalk() && !scene.nets && !scene.teamWalked && inn.legal === 0 && inn.wkts === 0 && inn.runs === 0;
}

/** What the team captions know (sim/walkout-stats.js TEAM_STATS ctx) for `side` ("field" or "bat"). */
export function teamContext(scene, side) {
  const match = scene.match;
  const inn = scene.inn;
  const at = match.innings.indexOf(inn);
  const before = match.innings.slice(0, at);
  const total = (team) => before.filter((i) => i.batTeam === team).reduce((sum, i) => sum + i.runs, 0);
  const ratings = teamRatings(side === "field" ? inn.bowlTeam : inn.batTeam);
  return {
    side,
    rating: side === "field" ? ratings.bowl : ratings.bat,
    target: inn.target !== null ? { runs: inn.target - inn.runs, overs: match.clock ? null : inn.oversLimit } : null,
    lead: match.clock && at > 0 ? total(inn.batTeam) - total(inn.bowlTeam) : null,
    followOn: at === 2 && before[1].batTeam === inn.batTeam,
  };
}

const surname = (p) => p.name.split(" ").pop().toUpperCase();

/** Start it: the fielders, then the openers; then the first ball (scenes/match-ball.js nextBall). */
export function startTeamWalk(scene) {
  const inn = scene.inn;
  scene.teamWalked = true;
  const striker = inn.bat[inn.striker].p;
  const nonStriker = inn.bat[inn.nonStriker].p;
  scene.walkOut = {
    then: "nextBall",
    gate: gateShot(scene),
    shots: [
      {
        kind: "field",
        time: FIELD_TIME,
        name: inn.bowlTeam.name.toUpperCase(),
        stat: pickStat(scene, teamContext(scene, "field"), TEAM_STATS),
        cheer: cheerFor(scene, inn.bowlTeam),
        call: { kase: scene.match.clock ? "teamTest" : "team", facts: { team: inn.bowlTeam.name } },
      },
      {
        kind: "batters",
        time: OPENERS_TIME,
        name: `${surname(striker)} & ${surname(nonStriker)}`,
        stat: pickStat(scene, teamContext(scene, "bat"), TEAM_STATS),
        cheer: cheerFor(scene, inn.batTeam),
        call: { kase: "openers", facts: { b: striker.short, team: inn.batTeam.name } },
        walkers: [
          { striker: true, kit: playerKit(scene.kitBat, striker) },
          { striker: false, kit: playerKit(scene.kitBat, nonStriker) },
        ],
      },
    ],
  };
  scene.setPhase("walkout");
}

/**
 * While the fielders jog out (the wide view): where the `i`th of them is on his way to `spot` (the world, m),
 * coming out from the middle, and whether he's still running ({ x, z, running, heading } with heading in
 * radians as sim/fielder-motion.js has it). Null when they aren't.
 */
export function fieldJog(scene) {
  const shot = scene.phase === "walkout" ? walkShot(scene) : null;
  if (shot?.kind !== "field") return null;
  return (spot, i) => {
    const dx = spot.x;
    const dz = spot.z - MID_PITCH;
    const d = Math.hypot(dx, dz) || 1;
    const k = clamp((shot.t - i * STAGGER) / (FIELD_TIME * 0.8));
    const left = Math.min(d, JOG) * (1 - (1 - (1 - k) * (1 - k)));
    return {
      x: spot.x - (dx / d) * left,
      z: spot.z - (dz / d) * left,
      running: k < 1,
      heading: Math.atan2(dx, dz),
    };
  };
}
