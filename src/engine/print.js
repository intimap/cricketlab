/**
 * Smooth shapes for the frame's drawing calls (engine/screen.js), and its colours and panels (engine/y2k-ui.js): code
 * names a colour from the game's own few (screen.js COLORS), and this is what it's shown in.
 */
export { y2kColour as inkFor, y2kPanel as printPanel, y2kBar as printBar } from "./y2k-ui.js";

export function smoothEllipse(g, cx, cy, rx, ry, color) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(cx + 0.5, cy + 0.5, Math.max(0.3, rx + 0.3), Math.max(0.3, ry + 0.3), 0, 0, Math.PI * 2);
  g.fill();
}

export function smoothRing(g, cx, cy, rx, ry, color) {
  g.strokeStyle = color;
  g.lineWidth = 1;
  g.beginPath();
  g.ellipse(cx + 0.5, cy + 0.5, rx, ry, 0, 0, Math.PI * 2);
  g.stroke();
}

export function smoothPolygon(g, points, color) {
  g.fillStyle = color;
  g.beginPath();
  points.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  g.fill();
}

export function smoothLine(g, x0, y0, x1, y1, size, color) {
  g.strokeStyle = color;
  g.lineWidth = size;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(x0 + 0.5, y0 + 0.5);
  g.lineTo(x1 + 0.5, y1 + 0.5);
  g.stroke();
}
