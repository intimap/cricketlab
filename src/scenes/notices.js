/**
 * Where a small notice (the scene's flash()) goes, so it's never behind a panel: beside the bowling panel while a ball
 * is being set up, under the one for placing the field, else the usual place.
 */
const BESIDE_SETUP = { x: 444, y: 44 };
const UNDER_FIELD_PANEL = { x: 320, y: 56 };

export function noticePlace(scene) {
  // (Bowling, what's said on the walk back is still up when the panel comes.)
  if (scene.phase === "setup" || (scene.phase === "return" && scene.human === "bowl")) return BESIDE_SETUP;
  if (scene.phase === "fieldEdit") return UNDER_FIELD_PANEL;
  return null;
}

/** The bowler's off: what was said while setting up has had its time, and the release meter needs the space. */
export function clearNotices(scene) {
  if (scene.human === "bowl") scene.banners = scene.banners.filter((b) => b.x !== BESIDE_SETUP.x);
}
