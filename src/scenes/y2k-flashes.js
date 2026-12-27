import { bleed } from "../engine/bleed.js";
import { ctx } from "../engine/screen.js";
import { pictured } from "../render/poster/lens.js";
import { MID_PITCH } from "../sim/geometry.js";
import { bigBallMood } from "./big-ball.js";
import { pressFor } from "./poster-press.js";

/**
 * Cameras going off in the crowd, in the Y2K look: a few as the bowler runs in, a storm of them for a wicket or a
 * boundary. Presentation only, so by Math.random; drawn over the picture where the seats are.
 */

/** How long a flash lasts (s). */
const LASTS = 0.11;
let flashes = [];
let last = 0;

/** How many go off a second now. */
function rate(scene) {
  const rec = scene.cur?.done?.rec;
  if (scene.phase === "after" && (rec?.wicket || rec?.boundary)) return scene.phaseT < 3 ? 46 : 14;
  if (scene.phase === "walkout") return 12;
  if (bigBallMood(scene) > 0) return 26;
  if (scene.phase === "runup") return 7;
  return scene.phase === "flight" ? 14 : 1.5;
}

/** Over the picture just laid; `camera` is a pinhole (render/poster/lens.js), `turned` if the ground's ends are swapped. */
export function drawFlashes(scene, camera, turned) {
  const seats = pressFor(scene.ground.venue)?.extras?.seats;
  if (!seats?.length) return;
  const now = scene.now;
  const dt = Math.min(0.1, Math.abs(now - last));
  last = now;
  for (let due = rate(scene) * dt; due > 0; due--)
    if (Math.random() < due)
      flashes.push({ p: seats[Math.floor(Math.random() * seats.length)], t: now, size: 0.7 + Math.random() * 0.8 });
  flashes = flashes.filter((f) => now >= f.t && now - f.t < LASTS);
  if (!flashes.length) return;
  const way = turned ? -1 : 1;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const { p, t, size } of flashes) {
    const at = pictured(camera, { x: p.x * way, y: p.y, z: MID_PITCH + (p.z - MID_PITCH) * way });
    // (From above, the near side of a stadium is cut away.)
    if (!at || at.x < -bleed || at.x > 640 + bleed || (camera.eye.y > 100 && at.y > 170)) continue;
    const bright = 1 - (now - t) / LASTS;
    const r = Math.min(9, Math.max(3.5, (camera.f / at.depth) * 0.9)) * size;
    const glow = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, r);
    glow.addColorStop(0, `rgba(255,255,255,${bright})`);
    glow.addColorStop(0.25, `rgba(200,225,255,${0.55 * bright})`);
    glow.addColorStop(1, "rgba(120,170,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(at.x - r, at.y - r, r * 2, r * 2);
    ctx.fillStyle = `rgba(255,255,255,${0.7 * bright})`;
    ctx.fillRect(at.x - r, at.y - 0.3, r * 2, 0.6);
    ctx.fillRect(at.x - 0.3, at.y - r, 0.6, r * 2);
  }
  ctx.restore();
}
