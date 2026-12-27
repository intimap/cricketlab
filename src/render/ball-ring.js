import { ctx } from "../engine/screen.js";

/**
 * A half ring round the ball in flight (scenes/ball-ring.js decides it): coloured by the length it's going to
 * (purple yorker, green full, gold good, red short), on the side it will move to; both sides, a touch fainter,
 * when it's going straight on. Two pixels thick with a dark edge, so it reads against the pitch and the crowd.
 */
export const RING_COLOURS = { purple: "#c07cff", green: "#7cd67c", gold: "#ffd84a", red: "#ff6a5a" };
const EDGE = "rgba(10,12,16,0.75)";
/** Pixels between the ball and the ring, and the ring's least radius (a distant ball is small). */
const GAP = 4;
const MIN_RADIUS = 7;

export function drawBallRing(x, y, radius, ring, fade = 1) {
  const colour = RING_COLOURS[ring.length] ?? RING_COLOURS.gold;
  const r = Math.max(MIN_RADIUS, radius + GAP);
  const alpha = fade * (ring.side === 0 ? 0.85 : 1);
  const paint = alpha < 1 ? withAlpha(colour, alpha) : colour;
  const edge = fade < 1 ? `rgba(10,12,16,${(0.75 * fade).toFixed(2)})` : EDGE;
  return smoothRing(x + 0.5, y + 0.5, r + 0.5, ring.side, paint, edge);
}
/** The ring: a drawn arc with its ticks, on a wider dark one. */
function smoothRing(x, y, r, side, paint, edge) {
  const [from, to] = side === 0 ? [0, Math.PI * 2] : side > 0 ? [-Math.PI / 2, Math.PI / 2] : [Math.PI / 2, Math.PI * 1.5];
  ctx.lineCap = "butt";
  for (const [wide, color] of [
    [3.6, edge],
    [1.9, paint],
  ]) {
    ctx.beginPath();
    if (side !== 0) ctx.moveTo(x - side * 1.5, y - r * side);
    ctx.arc(x, y, r, from, to);
    if (side !== 0) ctx.lineTo(x - side * 1.5, y + r * side);
    ctx.lineWidth = wide;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}
const withAlpha = (hex, a) =>
  `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",")},${Math.max(0, Math.min(1, a)).toFixed(2)})`;
