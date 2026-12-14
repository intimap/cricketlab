/** Let the ball burst off the bat at real pace before the broadcast cuts wide. */
export const STRIKE_CLOSE_HOLD = 0.32;
/** Skied: stay with it longer, the close camera tilting up after it (scenes/close-tilt.js). */
export const LOFT_CLOSE_HOLD = 0.85;
/** How steeply it has to leave the bat (m/s upwards) to count as skied. */
const SKIED = 8;

export function updateStrikePresentation(scene) {
  const strikeAt = scene.cur?.strikeAt;
  if (!Number.isFinite(strikeAt)) return;
  // Incoming delivery assistance remains in match.js; a struck ball runs at full speed.
  scene.timeScale = 1;
  const exit = scene.cur.play?.res?.contact?.exit;
  const hold = exit && exit.y > SKIED ? LOFT_CLOSE_HOLD : STRIKE_CLOSE_HOLD;
  if (scene.now - strikeAt >= hold && scene.cam === "auto" && scene.view === "close") {
    scene.view = "wide";
  }
}
