/**
 * Where a small notice (the scene's flash()) goes, so it's never behind the controls: under the fields' names while
 * they're being set, else the usual place; and high up while a ball is being set up, clear of the pitch,
 * and higher still, over the release meter, while it's bowled.
 */
const OVER_SETUP = { x: 320, y: 48 };
const OVER_METER = { x: 320, y: 14 };
const UNDER_FIELDS = { x: 320, y: 92 };

export function noticePlace(scene) {
  // (Bowling, what's said on the walk back is still up when the panel comes.)
  if (scene.phase === "setup" || (scene.phase === "return" && scene.human === "bowl")) return OVER_SETUP;
  if (scene.human === "bowl" && (scene.phase === "runup" || scene.phase === "flight")) return OVER_METER;
  if (scene.phase === "fieldEdit") return UNDER_FIELDS;
  return null;
}

/** The bowler's off: what was said while setting up has had its time, and the release meter needs the space. */
export function clearNotices(scene) {
  if (scene.human === "bowl") scene.banners = scene.banners.filter((b) => b.y !== OVER_SETUP.y);
}
