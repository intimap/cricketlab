import { WIDTH, HEIGHT, ctx, drawInto } from "./screen.js";

/**
 * Pixel-art outlines: draw a sprite with a 1px border of one colour round its whole shape, as hand-drawn
 * sprites have, so it reads cleanly against any background. Knows nothing about what the sprite is.
 */

const pads = [];
function pad(slot, w, h) {
  let p = pads[slot];
  if (!p || p.canvas.width < w || p.canvas.height < h) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(w, p?.canvas.width ?? 0);
    canvas.height = Math.max(h, p?.canvas.height ?? 0);
    const g = canvas.getContext("2d");
    g.imageSmoothingEnabled = false;
    p = pads[slot] = { canvas, g };
  }
  return p;
}

/**
 * Draw `draw` (painting at screen coordinates, within `box`) with a 1px outline round it: all in `colour`, or
 * given a number, each outline pixel the colour beside it darkened by that much (a selective outline).
 * `lit` ({ side: -1 or 1, lit, dark }): with a number, the outline on that side of the screen and over the top
 * darkened by `lit`, the rest by `dark`, as a sprite lit from that side is outlined.
 */
export function drawOutlined(draw, box, colour, lit = null) {
  // Kept to whatever is being drawn into: the frame buffer, or a bigger sheet (drawInto).
  const x = Math.max(0, Math.floor(box.x) - 1);
  const y = Math.max(0, Math.floor(box.y) - 1);
  const w = Math.min(ctx.canvas?.width ?? WIDTH, Math.ceil(box.x + box.w) + 1) - x;
  const h = Math.min(ctx.canvas?.height ?? HEIGHT, Math.ceil(box.y + box.h) + 1) - y;
  if (w <= 0 || h <= 0) return draw();
  const sprite = pad(0, w, h);
  const edge = pad(1, w, h);
  const litEdge = lit ? pad(2, w, h) : null;
  for (const { g, canvas } of [sprite, edge, ...(litEdge ? [litEdge] : [])]) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
  }
  sprite.g.translate(-x, -y);
  drawInto(sprite.g, draw);
  sprite.g.setTransform(1, 0, 0, 1, 0, 0);
  // The outline: the sprite's shape in one colour, laid one pixel out each way, under the sprite.
  const shade = typeof colour === "number";
  const tint = (pad, amount) => {
    pad.g.drawImage(sprite.canvas, 0, 0);
    pad.g.globalCompositeOperation = shade ? "source-atop" : "source-in";
    pad.g.fillStyle = shade ? `rgba(0,0,0,${amount})` : colour;
    pad.g.fillRect(0, 0, w, h);
    pad.g.globalCompositeOperation = "source-over";
  };
  tint(edge, lit && shade ? lit.dark : colour);
  if (litEdge) tint(litEdge, lit.lit);
  for (const [dx, dy] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ]) {
    // Laid out to the left (dx -1) puts the outline on his left: the lit side when the sun's on the left.
    const onLit = litEdge && (dx === lit.side || dy === -1);
    if (!onLit) ctx.drawImage(edge.canvas, 0, 0, w, h, x + dx, y + dy, w, h);
  }
  if (litEdge)
    for (const [dx, dy] of [
      [lit.side, 0],
      [0, -1],
    ])
      ctx.drawImage(litEdge.canvas, 0, 0, w, h, x + dx, y + dy, w, h);
  ctx.drawImage(sprite.canvas, 0, 0, w, h, x, y, w, h);
}
