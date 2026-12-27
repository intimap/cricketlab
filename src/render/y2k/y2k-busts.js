import { FULLSCREEN, context, program } from "../../engine/gl.js";
import { ctx } from "../../engine/screen.js";
import { LOOKS } from "../commentator-looks.js";
import { figureJoints } from "../figures.js";
import { cameraMatrix, lookFrom } from "../poster/lens.js";
import { colour } from "../poster/solids.js";
import { dressed } from "../rig/cloth.js";
import { BACKDROP_FRAGMENT, BUST_FRAGMENT } from "./y2k-bust-shader.js";
import { numberFor } from "./y2k-looks.js";
import { MODEL_VERTEX } from "./y2k-model-shader.js";
import { Models } from "./y2k-models.js";
import { blinking, packed } from "./y2k-moods.js";
import { addDressed } from "./y2k-wardrobe.js";

/**
 * Head-and-shoulders portraits for the Y2K look, rendered once each on a small canvas of their own and kept: the
 * commentators (a picture for each shape of the mouth) and the players in their caps, with the heads they have on the field. A browser that can't do it
 * gets the poster's (drawBust says no).
 */

/** How many pixels across a portrait is kept at, and how many portraits are kept. */
const FINE = 288;
const KEPT = 80;

/** The commentators' heads: old Ashby swept back, sharp Bramley going at the temples, broad Hale under his panama. */
const CALLERS = {
  ashby: { head: "headCraggy", locks: "hairSwept", build: "average", turn: 0.42, mood: { smile: 0.15 } },
  bramley: { head: "headLong", locks: "hairReceding", build: "slim", turn: -0.4, mood: { frown: 0.15 } },
  hale: { head: "headRound", locks: "hairCrop", build: "stocky", turn: 0.34, mood: { smile: 0.5 } },
};
/** How far open each shape of the mouth is. */
const MOUTHS = [0, 0.4, 0.85];

const createCanvas = (width, height) => Object.assign(document.createElement("canvas"), { width, height });

/** A commentator as a bust. */
export function callerBust(id) {
  const { jacket, shirt, tie, skin, hair, hat, band } = LOOKS[id];
  const { head, locks, build, turn, mood } = CALLERS[id];
  return {
    id,
    turn,
    mood,
    kit: { name: id, head, locks, build, skin, hair, hat, shirt: jacket, pants: jacket, cap: band ?? jacket, height: 1.82 },
    wear: hat ? "hat" : "bare",
    sky: id === "bramley" ? "#c8541c" : id === "hale" ? "#1c9a8c" : "#2c6ae0",
    tailored: { coat: jacket, shirt, tie },
  };
}

/** A player as a bust in his kit (render/kit.js playerKit), under `wear`: cap, helmet or none. His head's the one he has on the field. */
export const playerBust = (name, kit, wear = "cap") => ({
  id: `${name} ${wear} ${kit.shirt} ${kit.cap}`,
  turn: 0.42,
  mood: { smile: 0.12 },
  kit,
  wear: wear === "none" ? "bare" : wear,
  sky: kit.shirt === "#f4f1e6" ? kit.cap : kit.shirt,
});

/** The press: { canvas, gl, models, backdrop, people, empty }, made when first wanted; null once it's known this browser can't. */
let press;

function build() {
  const canvas = createCanvas(FINE, FINE);
  const gl = context(canvas, { antialias: true, preserveDrawingBuffer: true });
  if (!gl) return null;
  try {
    return {
      canvas,
      gl,
      models: new Models(gl),
      backdrop: program(gl, FULLSCREEN, BACKDROP_FRAGMENT),
      people: program(gl, MODEL_VERTEX, BUST_FRAGMENT),
      empty: gl.createVertexArray(),
    };
  } catch (err) {
    console.warn("No portraits:", err);
    return null;
  }
}

/** Stood facing the camera, `turn` radians round to one side (the figures' x runs the other way from the world's). */
function posed(kit, turn) {
  const joints = figureJoints({ kit, pose: "stand", rest: "sides", phase: 0.3 }, 180 - (turn * 180) / Math.PI);
  return dressed(
    kit,
    Object.fromEntries(Object.entries(joints).map(([k, p]) => [k, p?.y === undefined ? p : { ...p, x: -p.x }])),
  );
}

/** A square camera on his head and shoulders. */
function framing(head) {
  const eye = { x: head.x, y: head.y + 0.03, z: head.z + 2.4 };
  return { eye, view: cameraMatrix(lookFrom(eye, { ...head, y: head.y - 0.035 }, 3300), -140, 640, 320) };
}

/** null if this browser can't, undefined if his model's still on its way. */
function render(bust, mouth, shut) {
  if (press === undefined) press = build();
  if (!press || press.gl.isContextLost()) return null;
  const { canvas, gl, models, backdrop, people, empty } = press;
  if (!models.ready) return undefined;
  const j = posed(bust.kit, bust.turn);
  const { eye, view } = framing(j.head);
  models.clear();
  const expression = packed({ ...bust.mood, open: MOUTHS[mouth], shut: shut ? 1 : 0 });
  addDressed(models, { kit: bust.kit, headwear: bust.wear, expression }, j);
  models.send();
  gl.viewport(0, 0, FINE, FINE);
  gl.disable(gl.DEPTH_TEST);
  gl.bindVertexArray(empty);
  backdrop.use();
  backdrop.f("sky", ...colour(bust.sky));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.DEPTH_TEST);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  people.use();
  people.m("view", view);
  people.f("eye", eye.x, eye.y, eye.z);
  people.f("sky", ...colour(bust.sky));
  people.i("tailored", bust.tailored ? 1 : 0);
  for (const [name, value] of Object.entries(bust.tailored ?? {})) people.f(name, ...colour(value));
  models.draw(people);
  gl.bindVertexArray(null);
  const kept = createCanvas(FINE, FINE);
  kept.getContext("2d").drawImage(canvas, 0, 0);
  return kept;
}

const pictures = new Map();

/** A bust's picture, `mouth` shut (0), half open (1) or open (2), blinking now and then; null if this browser can't. */
export function bustPicture(bust, mouth = 0) {
  const shut = blinking(numberFor(bust.id), performance.now() / 1000) > 0.6;
  const key = `${bust.id} ${mouth} ${shut}`;
  if (!pictures.has(key)) {
    const picture = render(bust, mouth, shut);
    if (picture === undefined) return null;
    if (pictures.size >= KEPT) pictures.delete(pictures.keys().next().value);
    pictures.set(key, picture);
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
  ctx.drawImage(picture, FINE * 0.2, FINE * 0.05, FINE * 0.6, FINE * 0.6, x, y, size, size);
  ctx.restore();
  return true;
}
