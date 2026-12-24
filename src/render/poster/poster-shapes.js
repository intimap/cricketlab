import { ctx } from "../../engine/screen.js";

/**
 * Smooth shapes for the poster look's small pictures (flags, faces, the weather), drawn from (x, y), `k` px to each
 * of their own units. Only for the printed frame (engine/print.js).
 */
export function shapes(x, y, k = 1) {
  const at = (px, py) => [x + px * k, y + py * k];
  const fill = (color, path) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    path();
    ctx.fill();
  };
  return {
    rect: (rx, ry, w, h, color) => fill(color, () => ctx.rect(...at(rx, ry), w * k, h * k)),
    oval: (cx, cy, rx, ry, color, turn = 0) =>
      fill(color, () => ctx.ellipse(...at(cx, cy), rx * k, ry * k, turn, 0, Math.PI * 2)),
    /** Points as a flat list: x, y, x, y... */
    poly: (points, color) =>
      fill(color, () => {
        for (let i = 0; i < points.length; i += 2) ctx.lineTo(...at(points[i], points[i + 1]));
      }),
    /** A stroked line through the points. */
    line: (points, wide, color, cap = "butt") => {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide * k;
      ctx.lineCap = cap;
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i < points.length; i += 2) ctx.lineTo(...at(points[i], points[i + 1]));
      ctx.stroke();
    },
    star: (cx, cy, r, points, color) =>
      fill(color, () => {
        for (let i = 0; i < points * 2; i++) {
          const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
          const s = i % 2 ? r * 0.45 : r;
          ctx.lineTo(...at(cx + Math.cos(a) * s, cy + Math.sin(a) * s));
        }
      }),
    /** Draw inside a box (or an oval, if `round`) only. */
    within(rx, ry, w, h, draw, round = false) {
      ctx.save();
      ctx.beginPath();
      if (round) ctx.ellipse(...at(rx + w / 2, ry + h / 2), (w / 2) * k, (h / 2) * k, 0, 0, Math.PI * 2);
      else ctx.rect(...at(rx, ry), w * k, h * k);
      ctx.clip();
      draw();
      ctx.restore();
    },
  };
}
