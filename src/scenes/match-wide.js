import { COLORS } from "../engine/screen.js";
import { drawText, textWidth } from "../engine/text.js";
import { projectWide } from "../render/camera.js";
import { drawSpeechBubble } from "../render/hud.js";
import { TEXT } from "../render/text-styles.js";

/** The words over the wide view: names, places and what's said on the field. */

/** The words over the players with the ball in play: what's said, and who's in the thick of it. */
export function drawWideLabels(scene) {
  const live = scene.cur?.play?.live;
  if (!live) return;
  drawSledges(scene, live);
  drawChirp(scene, live);
  drawInvolved(live);
}

/** Placing the field: each place's name under its fielder, the one picked up in gold. */
export function drawPlaceNames(scene) {
  /** Where names already are: { x, y, half (its width) }. */
  const taken = [];
  const places = scene.inn.placements.map((place, i) => ({ place, i, p: projectWide(place.pos.x, 0, place.pos.z) }));
  // The one being dragged is always told.
  places.sort((a, b) => (b.i === scene.dragIdx) - (a.i === scene.dragIdx));
  for (const { place, i, p } of places) {
    const words = place.name.toUpperCase();
    const half = textWidth(words, 1, "field") / 2 + 2;
    // Clear of the others': under him, over him, or a line further off (a row of slips).
    const spot = [3, -20, 13, -30, 23].map((dy) => ({ x: p.x, y: p.y + dy, half }));
    const at = spot.find((s) => !taken.some((t) => Math.abs(t.y - s.y) < 9 && Math.abs(t.x - s.x) < t.half + s.half));
    if (!at) continue;
    taken.push(at);
    drawPlaceName(words, i === scene.dragIdx, at.x, at.y);
  }
}

function drawPlaceName(words, picked, x, y) {
  const color = picked ? COLORS.gold : COLORS.cream;
  drawText(words, x, y, { align: "center", color, shadow: COLORS.shade, font: "field" });
}

/** The fielder in the thick of it (going for it, holding it, throwing it) gets his name over his head. */
function drawInvolved(live) {
  const ball = live.ball;
  const idx = ball.throwing ? ball.throwing.fielder : ball.held >= 0 ? ball.held : live.plan?.fielder;
  const f = idx === undefined ? null : live.fielders[idx];
  if (!f || f.role === "bowler" || f.role === "keeper") return;
  const p = projectWide(f.pos.x, 0, f.pos.z);
  const name = f.player.name.split(" ").at(-1).toUpperCase();
  drawText(name, p.x, p.y - 16 * p.s - 10, { align: "center", ...TEXT.body, ...TEXT.overPlay, font: "field" });
}

/** How long the keeper's chirp at a beaten batter stays up (s). */
const CHIRP_TIME = 2.2;

/** Beaten the bat (scene.chirp): the keeper lets him know. Only on the wide view, where the fielders are. */
function drawChirp(scene, live) {
  const chirp = scene.chirp;
  if (!chirp || scene.now < chirp.t0 || scene.now - chirp.t0 > CHIRP_TIME) return;
  const keeper = live.fielders.find((f) => f.role === "keeper");
  if (!keeper) return;
  const p = projectWide(keeper.pos.x, 0, keeper.pos.z);
  drawSpeechBubble(chirp.text, p.x, p.y - 16 * p.s - 4);
}

/** Where a wicket's banner ends, with room for a bubble under it (px). */
const UNDER_BANNER = 172;

/** How long a fielder's words stay up (s). */
const SLEDGE_TIME = 2.4;

function drawSledges(scene, live) {
  // (In on the celebrations, their words would be over their faces.)
  if (scene.camera?.shot === "celebrating") return;
  for (const sl of scene.sledges) {
    const age = scene.now - sl.t0;
    if (age < 0 || age > SLEDGE_TIME) continue;
    const f = live.fielders[sl.fielder];
    if (!f) continue;
    const p = projectWide(f.pos.x, 0, f.pos.z);
    // Down on the field with them, only what's in the picture, and under the wicket's banner.
    const close = scene.camera && !scene.replaying;
    if (close && (p.s <= 0 || p.x < 20 || p.x > 620)) continue;
    drawSpeechBubble(sl.text, p.x, Math.max(p.y - 16 * p.s - 4, close ? UNDER_BANNER : 0));
  }
}
