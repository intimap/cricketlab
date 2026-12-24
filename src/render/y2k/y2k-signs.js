import { HEAVY, lineWidth, setLine, sizeForCaps } from "../../engine/lettering.js";
import { rim, round } from "../poster/scenery.js";
import { PAINT } from "../poster/solids.js";
import { GATE_GAP, gateOf } from "../venue/venue-map.js";

/**
 * The Y2K look's advertising: a ring of lit boards just past the rope, and the same names painted on the grass behind
 * each end. Every company is made up. The boards are plain faces here; the shader (y2k-shaders.js) lays the sheet
 * of signs drawn below along them.
 */

/** Each sign: its words, its ground (left to right) and its ink. The first is the one painted on the grass. */
export const SIGNS = [
  { words: "BITWICKET", from: "#0a1c66", to: "#1c5cd8", ink: "#ffffff" },
  { words: "ZING! COLA", from: "#c8102c", to: "#ff4a1c", ink: "#fff4d8" },
  { words: "GULLY MOTORS", from: "#e8e8ee", to: "#ffffff", ink: "#14182c" },
  { words: "VOLT-X", from: "#0c0c14", to: "#24242e", ink: "#b8ff20" },
  { words: "SILLY POINT TEL", from: "#5a14a8", to: "#c02cd8", ink: "#ffffff" },
  { words: "OCHRE AIR", from: "#ff8a00", to: "#ffc020", ink: "#20104c" },
  { words: "THIRD MAN CCTV", from: "#04605c", to: "#10b090", ink: "#f0fff8" },
  { words: "NIGHTWATCH", from: "#f0c800", to: "#ffe850", ink: "#101010" },
];
/** The sheet (px): one sign a row. */
const SHEET = { w: 512, row: 64 };

/** The boards' ring: how far out and how tall (m), and how long a sign is. */
export const BOARDS = { radius: 68.6, height: 1.15, long: 9.2 };
/** Half the gap in front of a sightscreen (m). */
const SCREEN_GAP = 6.4;

/** Add the ring to a map's scenery, open at the players' gate and the sightscreens. */
export function addBoards(s, map) {
  const degrees = (m) => (m / BOARDS.radius) * (180 / Math.PI);
  const gate = gateOf(map);
  const gaps = map.parts.filter((p) => p.kind === "sightscreen").map((p) => [p.bearing, degrees(SCREEN_GAP)]);
  if (gate) gaps.push([gate.bearing, degrees(GATE_GAP / 2 + 0.8)]);
  const open = (b) => gaps.some(([at, half]) => Math.abs(((b - at + 540) % 360) - 180) < half);
  const { radius, height } = BOARDS;
  round({ from: 0, to: 360 }, 1.5, (a, b) => {
    if (open(a) || open(b)) return;
    s.quad(rim(a, radius, 0.05), rim(b, radius, 0.05), rim(b, radius + 0.12, height), rim(a, radius + 0.12, height), PAINT.sign);
    s.quad(
      rim(a, radius + 0.12, height),
      rim(b, radius + 0.12, height),
      rim(b, radius + 0.5, 0),
      rim(a, radius + 0.5, 0),
      PAINT.dark,
    );
  });
}

/** The signs as a texture, small ones and all (it's seen from right across the ground). */
export function signSheet(gl) {
  const canvas = Object.assign(document.createElement("canvas"), { width: SHEET.w, height: SHEET.row * SIGNS.length });
  const g = canvas.getContext("2d");
  SIGNS.forEach(({ words, from, to, ink }, i) => {
    const y = i * SHEET.row;
    const paint = g.createLinearGradient(0, 0, SHEET.w, 0);
    paint.addColorStop(0, from);
    paint.addColorStop(1, to);
    g.fillStyle = paint;
    g.fillRect(0, y, SHEET.w, SHEET.row);
    // Slashes at the ends, and a lit top edge.
    g.fillStyle = ink;
    for (const x of [6, 18, SHEET.w - 30, SHEET.w - 18]) {
      g.beginPath();
      g.moveTo(x + 10, y + 14);
      g.lineTo(x + 16, y + 14);
      g.lineTo(x + 6, y + 50);
      g.lineTo(x, y + 50);
      g.fill();
    }
    g.fillStyle = "rgba(255,255,255,0.35)";
    g.fillRect(0, y, SHEET.w, 3);
    const size = sizeForCaps(33);
    const wide = lineWidth(words, size, HEAVY);
    g.save();
    g.translate(SHEET.w / 2, y + 48);
    g.scale(Math.min(1.25, 420 / wide), 1);
    setLine(g, words, -wide / 2, 0, { size, weight: HEAVY, color: ink });
    g.restore();
  });
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  return t;
}

/** For the shader: the sign at a point on the boards, and what's painted on the grass. `eye` and `noise` are in reach. */
export const SIGN_SHADER = `
uniform sampler2D signs;
vec3 signAt(vec3 at) {
  vec2 q = at.xz - vec2(0.0, 10.06);
  // The way round that reads left to right from the middle.
  float along = atan(q.x, q.y) * ${BOARDS.radius.toFixed(1)} / ${BOARDS.long.toFixed(1)} + 0.5;
  float row = mod(floor(along) * 3.0 + 80.0, ${SIGNS.length}.0);
  float down = clamp(1.0 - at.y / ${BOARDS.height.toFixed(2)}, 0.03, 0.97);
  float px = length(fwidth(q)) / ${BOARDS.long.toFixed(1)} * ${SHEET.w}.0;
  return textureLod(signs, vec2(fract(along), (row + down) / ${SIGNS.length}.0), log2(max(1.0, max(px, fwidth(at.y) * 56.0)))).rgb;
}
// How much paint is on the grass here: a name either side of the sightscreen's line, upright from the far end.
float grassPaint(vec2 p) {
  float way = p.y > 10.06 ? 1.0 : -1.0;
  vec2 q = vec2(p.x * way, (p.y - 10.06) * way);
  vec2 at = vec2((abs(q.x) - 8.5) * sign(q.x) / 11.0 + 0.5, (q.y - 13.6) / 10.5);
  if (any(lessThan(at, vec2(0.08))) || any(greaterThan(at, vec2(0.92)))) return 0.0;
  // It's seen nearly edge on, so several looks up and down it make one.
  float tall = fwidth(p.y) / 10.5, ink = 0.0;
  for (int i = 0; i < 5; i++) ink += textureLod(signs, vec2(at.x, clamp(1.0 - at.y + (float(i) - 2.0) * 0.2 * tall, 0.02, 0.98) / ${SIGNS.length}.0), log2(max(1.0, fwidth(p.x) / 11.0 * ${SHEET.w}.0))).r / 5.0;
  return smoothstep(0.3, 0.85, ink) * (0.62 + 0.25 * noise(p * 5.0));
}`;
