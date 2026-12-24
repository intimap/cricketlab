import { ctx, rawNow } from "../engine/screen.js";
import { drawText, textWidth } from "../engine/text.js";
import { HEAVY, letteringReady, lineWidth, setLine, sizeForCaps } from "../engine/lettering.js";
import { closeFromBowlerEnd } from "../render/camera.js";
import { closePinhole, pictured } from "../render/poster/lens.js";
import { frame } from "../render/venue/venue-geometry.js";
import { polar } from "../render/venue/venue-map.js";
import { MID_PITCH } from "../sim/geometry.js";
import { bowlingEnd } from "./venue-view.js";

/**
 * The live score on the poster grounds' scoreboards: set in type (or the Y2K look's pixel letters) on each board's face as the camera sees it.
 * Not in a free replay, where someone could stand in front of it.
 */

/** Each kind of board's lines, on its face: the feet of the letters (m over its base), how tall, and their ink. */
const FACES = {
  board: [
    { foot: 4.85, caps: 1.15, ink: "#16294e" },
    { foot: 1.6, caps: 1.5, ink: "#f8efd8" },
  ],
  screen: [
    { foot: 4.2, caps: 1.6, ink: "#f4b040" },
    { foot: 1.9, caps: 1.35, ink: "#f8efd8" },
  ],
};
/** How much of the board's width a line may take, and the narrowest face worth writing on (px). */
const FILLS = 0.74;
const READABLE = 22;
/** The pixel font's capitals are this many rows tall. */
const ROWS = 7;

function linesFor(inn) {
  const second = inn.target !== null ? `${inn.bowlTeam.abbr} ${inn.target - 1}` : `OV ${inn.oversText}`;
  return [`${inn.batTeam.abbr} ${inn.runs}/${inn.wkts}`, second];
}

/** On every board that faces `camera` (render/poster/lens.js pinhole; the close view's if left out). */
export function drawPosterBoards(scene, camera = closePinhole(closeFromBowlerEnd())) {
  if (!letteringReady()) return;
  const turn = bowlingEnd(scene) === 1 ? -1 : 1;
  for (const p of scene.ground.venue.parts) {
    if (p.kind !== "scoreboard") continue;
    const f = frame(polar(p.bearing, p.radius), (p.bearing + 180) % 360);
    const spot = (across, y) => {
      const q = f.point(across, -0.2);
      return pictured(camera, { x: q.x * turn, y: p.base + y, z: MID_PITCH + q.z * turn });
    };
    const [left, right, up] = [spot(-p.width / 2, 0), spot(p.width / 2, 0), spot(-p.width / 2, 5)];
    if (!left || !right || !up || Math.abs(right.x - left.x) < READABLE || !facesCamera(f, camera, turn)) continue;
    write(p, left.x < right.x ? [left, right, up] : [right, left, spot(p.width / 2, 5)], linesFor(scene.inn));
  }
}

/** Is the camera on the side its face is on? */
function facesCamera(f, camera, turn) {
  const [on, out] = [f.point(0, 0), f.point(0, -1)];
  const way = { x: (out.x - on.x) * turn, z: (out.z - on.z) * turn };
  return way.x * (camera.eye.x - on.x * turn) + way.z * (camera.eye.z - MID_PITCH - on.z * turn) > 0;
}

function write(p, [left, right, up], lines) {
  ctx.save();
  // A metre along the face and a metre down it, as the camera sees them.
  ctx.transform(
    (right.x - left.x) / p.width,
    (right.y - left.y) / p.width,
    (left.x - up.x) / 5,
    (left.y - up.y) / 5,
    left.x,
    left.y,
  );
  FACES[p.style === "screen" ? "screen" : "board"].forEach(({ foot, caps, ink }, i) => {
    if (rawNow()) {
      const row = Math.min(caps / ROWS, (p.width * FILLS) / textWidth(lines[i]));
      ctx.save();
      ctx.translate((p.width - textWidth(lines[i]) * row) / 2, -foot - ROWS * row);
      ctx.scale(row, row);
      drawText(lines[i], 0, 0, { color: ink, shadow: null });
      ctx.restore();
      return;
    }
    const size = sizeForCaps(caps);
    const wide = lineWidth(lines[i], size, HEAVY);
    const fit = Math.min(1, (p.width * FILLS) / wide);
    setLine(ctx, lines[i], (p.width - wide * fit) / 2, -foot, { size: size * fit, weight: HEAVY, color: ink });
  });
  ctx.restore();
}
