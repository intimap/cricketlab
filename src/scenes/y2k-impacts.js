import { ctx } from "../engine/screen.js";
import { projectClose } from "../render/camera.js";
import { ballPast } from "./close-cast.js";

/**
 * Light on the ball in the Y2K look's close view: a comet's tail behind it as it comes, and a burst off the bat as
 * it's hit, bigger the better it's struck. Over the picture; it knows only what the ball in play already does.
 */

/** The tail's points and how far apart they are (s); how long a burst lasts (s of the ball's own time). */
const TAIL = { points: 12, step: 1 / 110 };
const BURST = 0.2;

/** `onScreen`: where a point comes on the picture and how big the ball is there: { p, radius }. */
export function drawImpacts(scene, onScreen) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  drawTail(scene, onScreen);
  drawBurst(scene.cur);
  ctx.restore();
}

function drawTail(scene, onScreen) {
  const past = ballPast(scene, TAIL.points, TAIL.step);
  if (past.length < 2) return;
  const [r, g, b] = scene.spinner ? [255, 170, 70] : [120, 190, 255];
  const spots = past.map(onScreen).filter(({ p }) => Number.isFinite(p.x));
  ctx.lineCap = "round";
  for (let i = 1; i < spots.length; i++) {
    const k = 1 - i / spots.length;
    ctx.strokeStyle = `rgba(${r},${g},${b},${0.42 * k})`;
    ctx.lineWidth = Math.max(0.6, spots[i].radius * 1.9 * k);
    ctx.beginPath();
    ctx.moveTo(spots[i - 1].p.x, spots[i - 1].p.y);
    ctx.lineTo(spots[i].p.x, spots[i].p.y);
    ctx.stroke();
  }
}

function drawBurst(cur) {
  const res = cur?.play?.res;
  if (!cur?.contactDone || !res?.touchedBat) return;
  const k = (cur.t - res.start.t) / BURST;
  if (k < 0 || k >= 1) return;
  const { x, y } = projectClose(res.start.pos.x, res.start.pos.y, res.start.pos.z);
  const big = 12 + 34 * Math.max(0, res.contact.quality);
  const edge = res.contact.kind !== "middle";
  const [r, g, b] = edge ? [255, 90, 40] : [255, 205, 90];
  const fade = 1 - k;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, big);
  glow.addColorStop(0, `rgba(255,255,255,${fade})`);
  glow.addColorStop(0.3, `rgba(${r},${g},${b},${0.7 * fade})`);
  glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(x - big, y - big, big * 2, big * 2);
  // Sparks thrown out, and a ring of light spreading. (The same pattern for a ball: no dice in it.)
  const turn = (res.start.t * 97) % 1;
  ctx.fillStyle = `rgba(255,${edge ? 170 : 236},${edge ? 120 : 180},${0.75 * fade})`;
  for (let i = 0; i < 14; i++) {
    const a = ((i + turn) / 14) * Math.PI * 2;
    const from = big * (0.25 + 0.9 * k);
    const long = big * (0.2 + 0.13 * ((i * 7) % 5)) * fade;
    // Each a sliver, thick at the bat's end.
    ctx.beginPath();
    for (const [far, off] of [
      [from, 0.045],
      [from + long, 0],
      [from, -0.045],
    ])
      ctx.lineTo(x + Math.cos(a + off) * far, y + Math.sin(a + off) * far);
    ctx.fill();
  }
  ctx.strokeStyle = `rgba(${r},${g},${b},${0.8 * fade})`;
  ctx.lineWidth = 1.4 * fade;
  ctx.beginPath();
  ctx.arc(x, y, big * (0.3 + 1.1 * k), 0, Math.PI * 2);
  ctx.stroke();
}
