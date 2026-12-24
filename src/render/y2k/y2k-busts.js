import { ctx } from "../../engine/screen.js";
import { LOOKS } from "../commentator-looks.js";
import { colour } from "../poster/solids.js";
import { BUST_FRAGMENT, BUST_VERTEX } from "./y2k-bust-shader.js";

/**
 * Head-and-shoulders portraits for the Y2K look, rendered once each on a small canvas of their own and kept: the
 * commentators (a picture for each shape of the mouth) and the players in their caps. A browser that can't do it
 * gets the poster's (drawBust says no).
 */

/** How many pixels across a portrait is kept at, and how many portraits are kept. */
const FINE = 200;
const KEPT = 80;

const STYLES = { bald: 0, short: 1, swept: 2, receding: 3, curly: 4, afro: 4, long: 5, ponytail: 5, mullet: 5 };
const BEARDS = { none: 0, stubble: 1, moustache: 2, beard: 3, short: 3, full: 3, long: 4 };
const HATS = { none: 0, cap: 1, helmet: 2, panama: 3 };

/** The commentators' faces: old Ashby swept back, sharp Bramley, broad Hale under his panama. */
const CALLERS = {
  ashby: { jaw: 1, nose: 1, age: 1, style: "swept", turn: 0.38 },
  bramley: { jaw: 0.88, nose: 1.16, age: 0.25, style: "receding", turn: -0.34 },
  hale: { jaw: 1.14, nose: 0.9, age: 0.55, style: "short", wear: "panama", turn: 0.3 },
};

const createCanvas = (width, height) => Object.assign(document.createElement("canvas"), { width, height });

/** A commentator as a bust. */
export function callerBust(id) {
  const look = LOOKS[id];
  return {
    id,
    ...CALLERS[id],
    skin: look.skin,
    hair: look.hair,
    coat: look.jacket,
    shirt: look.shirt,
    tie: look.tie,
    hat: look.hat,
    band: look.band,
    sky: id === "bramley" ? "#c8541c" : id === "hale" ? "#1c9a8c" : "#2c6ae0",
    tailored: true,
  };
}

/** A number from 0 to 1 that's always the same for a name. */
function drawnFrom(name, salt) {
  let n = 2166136261 ^ salt;
  for (const ch of name) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}

/** The shape of a player's face, always the same for his name: jaw and nose around 1, age 0 to 1. */
export const faceOf = (name) => ({
  jaw: 0.88 + 0.26 * drawnFrom(name, 7),
  nose: 0.86 + 0.32 * drawnFrom(name, 19),
  age: 0.7 * drawnFrom(name, 31) ** 2,
});

/** A player as a bust in his kit (render/kit.js playerKit), under `wear`: cap, helmet or none. */
export const playerBust = (name, kit, wear = "cap") => ({
  id: `${name} ${wear} ${kit.shirt} ${kit.cap}`,
  ...faceOf(name),
  turn: 0.36,
  skin: kit.skin,
  hair: kit.hair ?? "#3b2a1e",
  style: kit.hairStyle ?? "short",
  beard: kit.beard,
  wear,
  hat: kit.cap,
  band: kit.cap2 && kit.cap2 !== kit.shirt ? kit.cap2 : kit.cap,
  coat: kit.shirt,
  sky: kit.shirt === "#f4f1e6" ? kit.cap : kit.shirt,
});

/** The press: { canvas, gl, at (uniforms) }, made when first wanted; null once it's known this browser can't. */
let press;

function build() {
  const canvas = createCanvas(FINE, FINE);
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, BUST_VERTEX],
    [gl.FRAGMENT_SHADER, BUST_FRAGMENT],
  ]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(shader));
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  gl.viewport(0, 0, FINE, FINE);
  return { canvas, gl, at: (name) => gl.getUniformLocation(program, name) };
}

function render(bust, mouth) {
  if (press === undefined) press = build();
  if (!press || press.gl.isContextLost()) return null;
  const { canvas, gl, at } = press;
  const colours = { skin: bust.skin, hair: bust.hair, coat: bust.coat, sky: bust.sky };
  Object.assign(colours, { shirt: bust.shirt, tie: bust.tie, hat: bust.hat, band: bust.band });
  for (const [name, value] of Object.entries(colours)) gl.uniform3fv(at(name), colour(value ?? "#ffffff"));
  for (const name of ["jaw", "nose", "age", "turn"]) gl.uniform1f(at(name), bust[name]);
  gl.uniform1f(at("mouth"), mouth / 2);
  gl.uniform1i(at("style"), STYLES[bust.style] ?? 1);
  gl.uniform1i(at("beard"), BEARDS[bust.beard ?? "none"] ?? 3);
  gl.uniform1i(at("wear"), HATS[bust.wear ?? "none"]);
  gl.uniform1i(at("tailored"), bust.tailored ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const kept = createCanvas(FINE, FINE);
  kept.getContext("2d").drawImage(canvas, 0, 0);
  return kept;
}

const pictures = new Map();

/** A bust's picture, `mouth` shut (0), half open (1) or open (2); null if this browser can't. */
export function bustPicture(bust, mouth = 0) {
  const key = `${bust.id} ${mouth}`;
  if (!pictures.has(key)) {
    if (pictures.size >= KEPT) pictures.delete(pictures.keys().next().value);
    pictures.set(key, render(bust, mouth));
  }
  return pictures.get(key);
}

/** Draw a bust in a lit frame, `size` across. False if this browser can't. */
export function drawBust(bust, x, y, size, mouth = 0) {
  const picture = bustPicture(bust, mouth);
  if (!picture) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(picture, x, y, size, size);
  const sheen = ctx.createLinearGradient(x, y, x + size * 0.6, y + size);
  sheen.addColorStop(0, "rgba(255,255,255,0.22)");
  sheen.addColorStop(0.3, "rgba(255,255,255,0.04)");
  sheen.addColorStop(0.31, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = "rgba(214,228,255,0.85)";
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x + 0.4, y + 0.4, size - 0.8, size - 0.8);
  ctx.restore();
  return true;
}

/** Just the head of one, `size` across, for the little talking heads. */
export function drawBustHead(bust, x, y, size, mouth = 0) {
  const picture = bustPicture(bust, mouth);
  if (!picture) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(picture, FINE * 0.18, FINE * 0.06, FINE * 0.64, FINE * 0.64, x, y, size, size);
  ctx.restore();
  return true;
}
