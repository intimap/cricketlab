import { ctx } from "../../engine/screen.js";
import { drawText } from "../../engine/text.js";
import { TEXT, hint } from "../text-styles.js";
import { ORANGE, across, down, glass, leaning } from "./y2k-hud.js";

/** The Y2K look's timing meters: the bowler's release, the batter's swing and the run between the wickets. */

const RED = "#ff3048";
const LIME = "#b6ff3a";

const TROUGH = "rgba(2,6,24,0.88)";
/** A lit stretch of a meter, shaded like a tube. */
function tube(x, y, w, h, color, slant = 0) {
  leaning(x, y, w, h, slant);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = down(y, h, [
    [0, "rgba(255,255,255,0.65)"],
    [0.45, "rgba(255,255,255,0)"],
    [1, "rgba(0,0,20,0.45)"],
  ]);
  ctx.fill();
}

/** A bright marker standing across a meter. */
function needle(x, y, h, color = "#ffffff") {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 7;
  ctx.fillStyle = color;
  ctx.fillRect(x - 1.1, y, 2.2, h);
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 3);
  ctx.lineTo(x + 4, y - 3);
  ctx.lineTo(x, y + 2.5);
  ctx.fill();
  ctx.restore();
}

/**
 * The run-up: a trough from x over w, the release `zone` [from, to] and the no-ball stretch `over` [from, to] on it
 * (px), a stud for each `beat` { x, color, soon (0..1: about to be due) } and the marker `at`.
 */
export function drawY2kRelease({ x, y, w, zone, over, beats, at }) {
  ctx.save();
  glass(x - 9, y - 7, w + 18, 20, 5);
  leaning(x - 1, y - 0.5, w + 2, 7, 0);
  ctx.fillStyle = TROUGH;
  ctx.fill();
  // The ground he's covered, brightening as he comes.
  if (at > x)
    tube(
      x,
      y,
      Math.min(w, at - x),
      6,
      across(x, w, [
        [0, "rgba(40,110,255,0.25)"],
        [1, "#5fe0ff"],
      ]),
    );
  tube(over[0], y, over[1] - over[0], 6, RED);
  ctx.save();
  ctx.shadowColor = "#fff23c";
  ctx.shadowBlur = 8;
  tube(zone[0], y - 1.5, zone[1] - zone[0], 9, "#fff23c");
  ctx.restore();
  for (const beat of beats) {
    // About to be due, it swells and lights.
    if (beat.soon) {
      ctx.fillStyle = `rgba(255,255,255,${0.75 * beat.soon})`;
      ctx.beginPath();
      ctx.arc(beat.x, y + 3, 5 + 6 * beat.soon, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#030716";
    ctx.beginPath();
    ctx.arc(beat.x, y + 3, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = beat.color;
    ctx.beginPath();
    ctx.arc(beat.x, y + 3, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.beginPath();
    ctx.arc(beat.x - 1, y + 1.8, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  needle(at, y - 3, 12);
  ctx.restore();
}

/** The swing's timing: early on the left, late on the right, the timed stretch and the perfect middle [from, to] (px). */
export function drawY2kTiming({ x, y, w, timed, perfect, mark, call }) {
  glass(x - 8, y - 15, w + 16, 25, 6);
  leaning(x - 1, y - 0.5, w + 2, 6, 0);
  ctx.fillStyle = TROUGH;
  ctx.fill();
  const cells = 30;
  for (let i = 0; i < cells; i++) {
    const cx = x + (i * w) / cells;
    const middle = cx + w / cells / 2;
    const color =
      middle > perfect[0] && middle < perfect[1]
        ? "#fff23c"
        : middle > timed[0] && middle < timed[1]
          ? LIME
          : i < cells / 2
            ? "#3c8cff"
            : RED;
    leaning(cx, y, w / cells - 0.8, 5, 1);
    ctx.globalAlpha *= 0.85;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha /= 0.85;
  }
  needle(mark, y - 2, 9);
  drawText(call.text, x + w / 2, y - 11.5, { align: "center", color: call.color, ...TEXT.overPlay, font: "field" });
}

/**
 * The run bar: the pitch on its side with a light for each batter along it. `ends`: [{ x, crease, coming }] for the
 * striker's end and the bowler's; `runners`: [{ x, dir, down, out, shirt, cap }].
 */
export function drawY2kRuns({ x, y, w, h, ends, runners, dive, queued, now }) {
  ctx.save();
  glass(x, y, w, h, 6);
  const mid = y + h / 2;
  const [near, far] = ends;
  tube(near.x - 3, mid - 2.5, far.x - near.x + 6, 5, "#b99a5c");
  for (const end of ends) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(end.crease - 0.6, mid - 5, 1.2, 10);
    const hot = end.coming && Math.floor(now * 8) % 2 === 0;
    ctx.save();
    if (end.coming) {
      ctx.shadowColor = RED;
      ctx.shadowBlur = 8;
    }
    ctx.fillStyle = hot ? RED : "#ffd98a";
    for (const dx of [-2.4, 0, 2.4]) ctx.fillRect(end.x + dx - 0.5, mid - 4.5, 1.1, 9);
    ctx.restore();
  }
  for (const r of runners) {
    const color = r.out ? RED : LIME;
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    leaning(r.x - (r.down ? 7 : 5), mid - (r.down ? 3.5 : 6), r.down ? 14 : 10, r.down ? 7 : 12, 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
    leaning(r.x - (r.down ? 5.5 : 3.6), mid - (r.down ? 2.2 : 4.6), r.down ? 11 : 7.2, r.down ? 4.4 : 9.2, 1.6);
    ctx.fillStyle = r.shirt;
    ctx.fill();
    if (!r.down) {
      ctx.fillStyle = r.cap;
      ctx.fillRect(r.x - 2.2, mid - 4.4, 5, 2.4);
    }
    // Chevrons the way he's going.
    if (!r.dir) continue;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.3;
    for (const k of [0, 3.6]) {
      ctx.globalAlpha = 0.45 + 0.55 * (Math.floor(now * 8 - k) % 2 === 0 ? 1 : 0);
      const tip = r.x + r.dir * (9 + k);
      ctx.beginPath();
      ctx.moveTo(tip - r.dir * 2.4, mid - 3);
      ctx.lineTo(tip, mid);
      ctx.lineTo(tip - r.dir * 2.4, mid + 3);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (dive && Math.floor(now * 6) % 2 === 0) {
    leaning(x + w / 2 - 48, y - 14, 96, 12, 4);
    ctx.fillStyle = ORANGE;
    ctx.fill();
    drawText(hint(["SPACE", "DIVE!"]), x + w / 2, y - 11.5, { align: "center", ...TEXT.value, ...TEXT.overPlay, font: "field" });
  }
  ctx.restore();
  if (queued > 0)
    drawText(`+${queued}`, x + w - 4, y - 10, { align: "right", ...TEXT.highlight, ...TEXT.overPlay, font: "field" });
}
