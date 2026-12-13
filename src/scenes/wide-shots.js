import { PITCH_LENGTH, ENDS } from "../sim/geometry.js";

/**
 * The wide camera's shot for each moment of a ball in play (scenes/wide-director.js frames it). Pure: from the
 * ball's state to { kind, points, most, stiff, cut }, points in the sim's frame (x, y, z m) to keep in shot.
 *   running   the whole wicket (so the running can be judged), the ball a little ahead of itself, and the fielder
 *   catch     a catch on: the ball, where it'll come down and the catcher, tightening as it drops
 *   caught    taken: in tight on the catcher
 *   runout    a throw at the stumps: the ball, those stumps and the batter racing it
 *   chase     going for the rope along the ground: the ball and the chaser, the wicket let go
 *   six       in the air over the rope: pulled back, following it into the crowd
 * `most` is the closest it may zoom, `stiff` how quickly it gets there (higher is snappier), `cut` jumps
 * straight to it when the shot changes to this kind.
 */

/** How far ahead of the ball the camera looks (s of its flight). */
const LEAD = 0.5;
/** Room past the stumps, so the creases and the batters running in are in shot (m). */
const WICKET = [
  { x: -2, y: 0, z: -1 },
  { x: 2, y: 0, z: -1 },
  { x: -2, y: 0, z: PITCH_LENGTH + 1 },
  { x: 2, y: 0, z: PITCH_LENGTH + 1 },
];

/** Where the ball will be shortly, kept inside the ground. */
function ahead(ball, seconds = LEAD) {
  const v = ball.vel;
  if (!v) return null;
  const p = { x: ball.pos.x + v.x * seconds, y: 0, z: ball.pos.z + v.z * seconds };
  const r = Math.hypot(p.x, p.z - PITCH_LENGTH / 2);
  const most = 80;
  if (r <= most) return p;
  const k = most / r;
  return { x: p.x * k, y: 0, z: PITCH_LENGTH / 2 + (p.z - PITCH_LENGTH / 2) * k };
}

/** The runner going towards `end` (0 or 1), or the one nearest it. */
function runnerFor(live, end) {
  if (!live.runners?.length || !live.runnerPos) return null;
  const toward =
    live.runners.find((r) => r.target === end) ?? live.runners.find((r) => (end === 1 ? r.progress > 0.5 : r.progress < 0.5));
  return toward ? live.runnerPos(toward) : null;
}

const stumpsOf = (end) => [
  { x: -1.6, y: 0, z: ENDS[end].z - 1.2 },
  { x: 1.6, y: 0, z: ENDS[end].z + 1.2 },
];

export function wideShot(live) {
  const ball = live.ball;
  const plan = live.plan;
  const fielders = live.fielders ?? [];
  const at = (i) => (i !== undefined && i >= 0 && fielders[i] ? fielders[i].pos : null);
  const caught = live.wicket?.how === "caught";
  // Taken: in on the catcher.
  if (caught && ball.held >= 0) return { kind: "caught", points: [at(ball.held)], most: 3, stiff: 9, cut: false };
  // A throw at the stumps: the ball, the stumps and the batter racing it.
  if (ball.throwing && ball.throwing.end !== null && ball.throwing.end !== undefined) {
    const end = ball.throwing.end;
    const points = [ball.pos, ...stumpsOf(end), runnerFor(live, end)];
    return { kind: "runout", points, most: 3, stiff: 10, cut: false };
  }
  const free = ball.held === undefined || ball.held < 0;
  const flying = free && !ball.throwing && !ball.bounced;
  // A catch on: the ball, where it comes down and the catcher.
  if (flying && plan?.kind === "catch" && !live.dead) {
    return { kind: "catch", points: [ball.pos, plan.point, at(plan.fielder)], most: 3, stiff: 9, cut: true };
  }
  // Over the rope in the air: pulled back, following it.
  if (flying && (live.boundary === 6 || (live.predictedBoundary && ball.pos.y > 5))) {
    return { kind: "six", points: [ball.pos, ahead(ball, 0.9)], most: 1.7, stiff: 5, cut: false };
  }
  // Racing the chaser to the rope: the ball, where it's going and who's after it.
  if (free && !ball.throwing && (live.predictedBoundary || live.boundary === 4)) {
    return { kind: "chase", points: [ball.pos, ahead(ball), at(plan?.fielder)], most: 2.6, stiff: 6, cut: false };
  }
  // The running: the whole wicket, the ball (a little ahead of itself) and the fielder that matters.
  const who = ball.throwing ? ball.throwing.fielder : ball.held >= 0 ? ball.held : plan?.fielder;
  const points = [...WICKET, at(who)];
  if (free) points.push(ball.pos, ball.throwing ? null : ahead(ball, 0.25));
  return { kind: "running", points, most: 3, stiff: 6, cut: false };
}
