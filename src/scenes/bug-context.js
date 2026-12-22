/**
 * What the game was doing when a bug report was made (engine/bug-report.js), as plain JSON: enough to
 * start the same match again (the menu choice and the seed of the match's dice) and to see where it was
 * (the scene, phase and camera, the score, the ball, and the player's actions so far from player-actions.js).
 */

/** How many of the latest player actions a report carries. */
const ACTIONS_KEPT = 300;

const round = (v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v);
const point = (p) => (p ? { x: round(p.x), y: round(p.y), z: round(p.z) } : null);

export function bugContext(scene) {
  if (!scene) return null;
  // Named by what the scene holds (class names don't survive the one-file build's minifying).
  const kind = scene.match ? "match" : scene.page !== undefined ? "menu" : scene.season ? "season" : "other";
  const base = { scene: kind, page: scene.page ?? null };
  if (!scene.match) return { ...base, cfg: scene.cfg ?? null };
  const inn = scene.inn;
  const live = scene.cur?.play?.live;
  return {
    ...base,
    cfg: scene.cfg,
    seed: scene.seed ?? null,
    phase: scene.phase,
    phaseT: round(scene.phaseT),
    view: scene.view,
    closeEnd: scene.closeEnd,
    now: round(scene.now),
    paused: scene.phase === "paused" || undefined,
    replay: scene.replay ? true : undefined,
    innings: inn && {
      index: scene.match.innings?.indexOf?.(inn),
      runs: inn.runs,
      wkts: inn.wkts,
      overs: inn.oversText,
      striker: inn.bat?.[inn.striker]?.name,
      bowler: scene.match.bowling?.players?.[inn.currentBowler]?.name ?? inn.currentBowler,
    },
    ball: live?.ball && { pos: point(live.ball.pos), vel: point(live.ball.vel), held: live.ball.held ?? null },
    delivery: scene.cur?.plan ?? null,
    actions: (scene.actions ?? []).slice(-ACTIONS_KEPT),
  };
}
