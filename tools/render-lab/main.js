// The render lab: one delivery, four looks, switched live, each with its frame time. Nothing here is in the game.
import { stateAt, START, END, CONTACT } from "./play.js";
import { context, program, texture, upload, finish, FULLSCREEN } from "./gl.js";
import { initToday, drawToday, timeName, W, H } from "./today.js";
import { makeLit } from "./lit.js";
import { makeSolid } from "./solid.js";
import { cameraAt, CAMERAS } from "./cameras.js";

const $ = (id) => document.getElementById(id);
const canvas = $("screen");
const gl = context(canvas, { preserveDrawingBuffer: true });

/** Today's look: the game's 2D canvas shown through the graphics card, as the game itself does it. */
function makeToday() {
  const flat = Object.assign(document.createElement("canvas"), { width: W, height: H }).getContext("2d");
  const show = program(
    gl,
    FULLSCREEN,
    "in vec2 uv; out vec4 colour; uniform sampler2D src; void main() { colour = texture(src, vec2(uv.x, 1.0 - uv.y)); }",
  );
  const picture = texture(gl, 1, 1);
  return {
    width: W,
    height: H,
    draw(state, time) {
      drawToday(state, time, flat);
      upload(gl, picture, flat.canvas);
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      show.use();
      show.tex("src", 0, picture);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

const LOOKS = [
  {
    id: "today",
    name: "Today",
    make: makeToday,
    about: "The game as it is now, for comparison. It has four fixed times of day, so the slider jumps between them.",
  },
  {
    id: "lit",
    name: "A. Lit pixels",
    make: () => makeLit(gl),
    about:
      "The same pixel art and the same camera, lit live. Every pixel knows how far away it is and which way it faces, so the sun, the floodlights, shadows and mist all work on it.",
  },
  {
    id: "solid",
    name: "B. Solid 3D",
    make: () => makeSolid(gl, "solid"),
    free: true,
    about:
      "Real 3D models on the game's own skeletons, drawn small with outlines. Any camera works: try each one, or drag the picture in Orbit.",
  },
  {
    id: "poster",
    name: "C. Living poster",
    make: () => makeSolid(gl, "poster"),
    free: true,
    about:
      "The same 3D models printed in a few flat inks, like a 1930s railway poster. The time of day changes the inks. Any camera works.",
  },
];
const made = {};
const ms = {};
const state = {
  look: "lit",
  camera: "bat",
  t: START,
  playing: true,
  slow: false,
  time: 0.6,
  dusk: false,
  clock: 0,
  orbit: { round: 0.7, up: 0.35, far: 11 },
};
const renderer = (id) => (made[id] ??= LOOKS.find((l) => l.id === id).make());

function draw(id, t, time, clock, camera) {
  const r = renderer(id);
  if (canvas.width !== r.width || canvas.height !== r.height) Object.assign(canvas, { width: r.width, height: r.height });
  const play = stateAt(t);
  r.draw(play, time, clock, cameraAt(camera, play, state.orbit));
}

function pick(id) {
  state.look = id;
  for (const b of $("looks").children) b.setAttribute("aria-pressed", String(b.dataset.id === id));
  const look = LOOKS.find((l) => l.id === id);
  $("about").textContent = look.about;
  $("cameras").hidden = !look.free;
  $("frame").hidden = $("caption").hidden = id !== "poster";
  canvas.classList.toggle("smooth", id === "poster");
}
function pickCamera(id) {
  state.camera = id;
  for (const b of $("cameras").children) b.setAttribute("aria-pressed", String(b.dataset.id === id));
}

for (const l of LOOKS) {
  const b = Object.assign(document.createElement("button"), { onclick: () => pick(l.id) });
  b.dataset.id = l.id;
  b.append(
    Object.assign(document.createElement("b"), { textContent: l.name }),
    Object.assign(document.createElement("span"), { textContent: "not run yet" }),
  );
  $("looks").append(b);
}
for (const [id, name] of Object.entries(CAMERAS)) {
  const b = Object.assign(document.createElement("button"), { textContent: name, onclick: () => pickCamera(id) });
  b.dataset.id = id;
  $("cameras").append(b);
}
const press = (id, key) => {
  state[key] = !state[key];
  $(id).setAttribute("aria-pressed", String(state[key]));
};
const togglePlay = () => {
  state.playing = !state.playing;
  $("play").textContent = state.playing ? "Pause" : "Play";
};
$("play").onclick = togglePlay;
$("slow").onclick = () => press("slow", "slow");
$("dusk").onclick = () => press("dusk", "dusk");
$("ball").oninput = (e) => {
  if (state.playing) togglePlay();
  state.t = START + (END - START) * Number(e.target.value);
};
$("time").oninput = (e) => (state.time = Number(e.target.value));
addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement) return;
  const i = "1234".indexOf(e.key);
  if (i >= 0) pick(LOOKS[i].id);
  if (e.key === "c") {
    const ids = Object.keys(CAMERAS);
    pickCamera(ids[(ids.indexOf(state.camera) + 1) % ids.length]);
  }
  if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault();
    togglePlay();
  }
});
let held = null;
$("picture").onpointerdown = (e) => {
  if (!LOOKS.find((l) => l.id === state.look).free) return;
  held = { x: e.clientX, y: e.clientY };
  $("picture").setPointerCapture(e.pointerId);
};
$("picture").onpointermove = (e) => {
  if (!held) return;
  if (state.camera !== "orbit") pickCamera("orbit");
  state.orbit.round -= (e.clientX - held.x) * 0.008;
  state.orbit.up = Math.min(1.4, Math.max(0.04, state.orbit.up + (e.clientY - held.y) * 0.005));
  held = { x: e.clientX, y: e.clientY };
};
$("picture").onpointerup = $("picture").onpointercancel = () => (held = null);

const describe = (t) =>
  t < 0.2 ? "midday" : t < 0.48 ? "afternoon" : t < 0.68 ? "evening" : t < 0.8 ? "sunset" : t < 0.9 ? "dusk" : "night";
let last = performance.now();
let busy = false;
let labelled = 0;
function tick(now) {
  requestAnimationFrame(tick);
  if (busy) return;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  state.clock += dt;
  if (state.playing) {
    state.t += dt * (state.slow ? 0.2 : 1);
    if (state.t > END) state.t = START;
    $("ball").value = (state.t - START) / (END - START);
  }
  if (state.dusk) {
    state.time = (state.time + dt / 24) % 1;
    $("time").value = state.time;
  }
  try {
    const from = performance.now();
    draw(state.look, state.t, state.time, state.clock, state.camera);
    finish(gl);
    const took = performance.now() - from;
    ms[state.look] = ms[state.look] === undefined || ms[state.look] > took * 6 ? took : ms[state.look] * 0.94 + took * 0.06;
  } catch (e) {
    busy = true;
    $("wrong").hidden = false;
    $("wrong").textContent = `This look can't be drawn here: ${e.message}`;
    throw e;
  }
  $("timeName").textContent = state.look === "today" ? timeName(state.time) : describe(state.time);
  if (now - labelled > 250) {
    labelled = now;
    for (const b of $("looks").children)
      if (ms[b.dataset.id]) b.lastChild.textContent = `${ms[b.dataset.id].toFixed(1)} ms a frame`;
  }
}

/** Every look through the same moments of the same ball, evening light, the batting camera: median and slowest 5%. */
async function speedTest(frames = 150) {
  busy = true;
  $("test").disabled = true;
  const rows = [];
  for (const l of LOOKS) {
    $("testing").textContent = `Timing ${l.name}…`;
    pick(l.id);
    await new Promise((r) => setTimeout(r, 60));
    const times = [];
    for (let i = -8; i < frames; i++) {
      const t = START + ((END - START) * Math.max(0, i)) / frames;
      const from = performance.now();
      draw(l.id, t, 0.6, i / 60, "bat");
      finish(gl);
      if (i >= 0) times.push(performance.now() - from);
      if (i % 8 === 0) await new Promise((r) => requestAnimationFrame(r));
    }
    times.sort((a, b) => a - b);
    rows.push({ name: l.name, median: times[times.length >> 1], slow: times[Math.floor(times.length * 0.95)] });
  }
  busy = false;
  last = performance.now();
  $("test").disabled = false;
  $("testing").textContent = "60 frames a second needs 16.7 ms or less, with room left for the rest of the game.";
  const table = document.createElement("table");
  table.innerHTML = "<tr><th>Look</th><th>Usual frame</th><th>Slowest 5%</th></tr>";
  for (const r of rows) {
    const tr = table.insertRow();
    for (const text of [r.name, `${r.median.toFixed(1)} ms`, `${r.slow.toFixed(1)} ms`]) tr.insertCell().textContent = text;
  }
  $("results").replaceChildren(table);
  return rows;
}
$("test").onclick = () => speedTest();

await initToday();
pick(state.look);
pickCamera("bat");
// For the lab's own screenshots.
window.lab = { draw, speedTest, state, pick, pickCamera, START, END, CONTACT, hold: () => (busy = true), canvas };
requestAnimationFrame(tick);
