import { context, program, texture, target, FULLSCREEN } from "../../engine/gl.js";
import { CAPSULE_FLOATS, Capsules, capsuleMesh } from "./solids.js";
import { buildScenery, CORNER_FLOATS } from "./poster-ground.js";
import { POSTER_LENS, cameraMatrix, closePinhole, lightMatrix, unit } from "./lens.js";
import { MID_PITCH } from "../../sim/geometry.js";
import * as shaders from "./shaders.js";

/**
 * The poster look's printer, on the graphics card. For the close view, whose camera stands still, the scenery is
 * printed once and kept (with its depth), so a frame only lays that sheet down, adds the players' shadows and
 * draws the players on top (draw). A camera that moves, the wide view's or a replay's, has the scenery printed
 * afresh in fewer corners, its edges smoothed so they don't crawl (drawMoving).
 */

/** Rows of the 360-high frame above the scoreboard: nothing under it is drawn. */
const SHOWN = 326;
/** The whole ground's shadow map: how much it covers each way (m). */
const GROUND_HALF = 128;
/** Samples a pixel for a moving camera. */
const SAMPLES = 4;
/** Trees past this are printed in the distant inks: from the close view, and from above. */
const FAR = { close: 95, moving: 135 };
/** Extra rows of sky printed above the frame, for the camera to tilt up into. */
const ABOVE = 120;
const PEOPLE = 1400;

/** How finely it's printed: "full", or "light" for a slower machine. */
const QUALITY = {
  full: { w: 1280, h: 720, shadows: 2048, round: 12, rings: 3 },
  light: { w: 800, h: 450, shadows: 1024, round: 8, rings: 2 },
};

/**
 * Which way the light comes from, by the time of day: always the camera's left, where the sun is printed, and a
 * little behind it, so the players' own colours show on the side we see.
 */
const LIGHT_HEIGHT = { midday: 1.25, afternoon: 0.68, evening: 0.42, night: 0.85 };
const lightFor = (time, way) => unit([-0.82 * way, LIGHT_HEIGHT[time] ?? 0.6, -0.3 * way]);

/** The printer for a map, or null if this browser can't. */
export function createPoster(map, quality = "full") {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  const gl = context(canvas);
  if (!gl) return null;
  try {
    return new Poster(gl, canvas, map, QUALITY[quality] ?? QUALITY.full);
  } catch (err) {
    console.warn("Poster look unavailable:", err);
    return null;
  }
}

class Poster {
  /** Filled by the caller for each frame (render/poster/poster-figure.js, poster-props.js). */
  people = new Capsules(PEOPLE);
  /** How many of them throw a shadow: those added before the caller set this (null: all). */
  casting = null;
  /** The last few views printed, by key. */
  sheets = new Map();

  constructor(gl, canvas, map, q) {
    Object.assign(this, { gl, canvas, q });
    canvas.width = q.w;
    canvas.height = q.h;
    canvas.addEventListener("webglcontextlost", () => (this.lost = true));
    const make = (vs, fs) => program(gl, vs, fs);
    this.programs = {
      scenery: make(shaders.SOLID_VERTEX, shaders.SCENERY_FRAGMENT),
      moving: make(shaders.SOLID_VERTEX, shaders.MOVING_FRAGMENT),
      sky: make(FULLSCREEN, shaders.SKY_FRAGMENT),
      depth: make(shaders.SOLID_VERTEX, shaders.DEPTH_FRAGMENT),
      lay: make(FULLSCREEN, shaders.LAY_FRAGMENT),
      people: make(shaders.SOLID_VERTEX, shaders.PEOPLE_FRAGMENT),
      paper: make(FULLSCREEN, shaders.PAPER_FRAGMENT),
      pull: make(FULLSCREEN, shaders.PULL_FRAGMENT),
    };
    this.empty = gl.createVertexArray();
    const scenery = buildScenery(map);
    this.faces = { vao: this.faceArray(scenery.faces), corners: scenery.corners };
    const { capsules } = scenery;
    const still = capsules.data.subarray(0, capsules.count * CAPSULE_FLOATS);
    this.still = { ...this.capsuleArray(capsuleMesh(9, 2), still, gl.STATIC_DRAW), count: capsules.count };
    this.stillPlain = { ...this.capsuleArray(capsuleMesh(6, 1), still, gl.STATIC_DRAW), count: capsules.count };
    this.moving = this.capsuleArray(capsuleMesh(q.round, q.rings), this.people.data, gl.DYNAMIC_DRAW);

    this.shadowMap = this.depthTexture(q.shadows, q.shadows, true);
    this.shade = this.depthTarget(q.shadows, q.shadows, [], this.shadowMap);
    this.groundMap = this.depthTexture(q.shadows, q.shadows, true);
    this.groundShade = this.depthTarget(q.shadows, q.shadows, [], this.groundMap);
    this.frame = texture(gl, q.w, q.h, { linear: true });
    this.scene = this.depthTarget(q.w, q.h, [this.frame], this.depthTexture(q.w, q.h));
    this.paper = texture(gl, q.w, q.h);
    const paper = target(gl, q.w, q.h, [this.paper]);
    paper.bind();
    this.programs.paper.use();
    this.programs.paper.f("size", q.w, q.h);
    this.fullscreen();
  }

  /** Give the graphics card its memory back. */
  close() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  depthTexture(w, h, compare = false) {
    const { gl } = this;
    const opts = { internal: gl.DEPTH_COMPONENT24, format: gl.DEPTH_COMPONENT, type: gl.UNSIGNED_INT, linear: compare };
    const t = texture(gl, w, h, opts);
    if (compare) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    return t;
  }

  depthTarget(w, h, colours, depth) {
    const { gl } = this;
    const t = target(gl, w, h, colours);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    if (!colours.length) gl.drawBuffers([gl.NONE]);
    return t;
  }

  /** The many-sampled frame for a moving camera, made the first time it's wanted. */
  smoothTarget() {
    if (this.smooth) return this.smooth;
    const { gl, q } = this;
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    for (const [at, format] of [
      [gl.COLOR_ATTACHMENT0, gl.RGBA8],
      [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24],
    ]) {
      const r = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, SAMPLES, format, q.w, q.h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r);
    }
    return (this.smooth = f);
  }

  attribute(i, n, stride, at, each = 0) {
    const { gl } = this;
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, at * 4);
    gl.vertexAttribDivisor(i, each);
  }

  fill(data, usage) {
    const { gl } = this;
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    return b;
  }

  faceArray(data) {
    const vao = this.gl.createVertexArray();
    this.gl.bindVertexArray(vao);
    this.fill(data, this.gl.STATIC_DRAW);
    this.attribute(0, 3, CORNER_FLOATS, 0);
    this.attribute(1, 3, CORNER_FLOATS, 3);
    this.attribute(2, 4, CORNER_FLOATS, 6);
    return vao;
  }

  capsuleArray(mesh, data, usage) {
    const vao = this.gl.createVertexArray();
    this.gl.bindVertexArray(vao);
    this.fill(mesh, this.gl.STATIC_DRAW);
    this.attribute(7, 4, 4, 0);
    const buffer = this.fill(data, usage);
    for (let i = 0; i < 4; i++) this.attribute(3 + i, 4, CAPSULE_FLOATS, i * 4, 1);
    return { vao, buffer, corners: mesh.length / 4 };
  }

  fullscreen() {
    this.gl.bindVertexArray(this.empty);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  drawCapsules(p, set, count) {
    p.i("kind", 1);
    this.gl.bindVertexArray(set.vao);
    this.gl.drawArraysInstanced(this.gl.TRIANGLES, 0, set.corners, count);
  }

  /** The scenery for a view, printed now or kept from before. */
  sheet(view) {
    const { gl, q, sheets } = this;
    let s = sheets.get(view.key);
    if (s) {
      sheets.delete(view.key);
      sheets.set(view.key, s);
      return s;
    }
    const rows = 360 + ABOVE;
    const h = Math.round((q.h * rows) / 360);
    // Two are kept (a replay looks from the other end); the oldest gives up its textures to the new one.
    if (sheets.size >= 2) {
      const [oldest] = sheets.keys();
      s = sheets.get(oldest);
      sheets.delete(oldest);
    } else {
      const plain = texture(gl, q.w, h);
      const inShadow = texture(gl, q.w, h);
      const depth = this.depthTexture(q.w, h);
      s = { plain, inShadow, depth, target: this.depthTarget(q.w, h, [plain, inShadow], depth) };
    }
    sheets.set(view.key, s);
    s.target.bind();
    gl.disable(gl.SCISSOR_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.printSky(view, -ABOVE, rows);
    this.printScenery(this.programs.scenery, view, cameraMatrix(view.camera, -ABOVE, rows), this.still);
    return s;
  }

  printSky(view, top, rows) {
    const { gl } = this;
    const { sky } = this.programs;
    const { f, cx, cy, right, up, forward } = view.camera;
    const axis = (name, v) => sky.f(name, v.x, v.y, v.z);
    gl.disable(gl.DEPTH_TEST);
    sky.use();
    sky.v3s("inks", view.inks.floats);
    sky.f("lens", f, cx, cy);
    axis("right", right);
    axis("up", up);
    axis("forward", forward);
    sky.f("way", view.way);
    sky.f("span", top, rows);
    sky.f("cloudy", view.inks.cloud);
    sky.f("stars", view.time === "night" && view.inks.soft < 0.5 ? 1 : 0);
    this.fullscreen();
    gl.enable(gl.DEPTH_TEST);
  }

  printScenery(p, view, matrix, capsules) {
    const { gl } = this;
    p.use();
    this.printing(p, view);
    p.m("view", matrix);
    p.f("turned", view.turned ? -1 : 1);
    const rough = view.rough.slice(0, 6);
    p.v4s(
      "rough",
      new Float32Array(24).map((_, i) => rough[i >> 2]?.box[i & 3] ?? 0),
    );
    p.v1s(
      "roughness",
      new Float32Array(6).map((_, i) => rough[i]?.strength ?? 0),
    );
    p.f("cracks", view.cracks ? 1 : 0);
    p.i("kind", 0);
    gl.bindVertexArray(this.faces.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.faces.corners);
    this.drawCapsules(p, capsules, capsules.count);
  }

  /** What every inked surface needs to know: the inks, the light and both shadow maps. */
  printing(p, view) {
    const { eye } = view.camera;
    p.v3s("inks", view.inks.floats);
    p.f("light", ...lightFor(view.time, view.way));
    p.f("soft", view.inks.soft);
    p.f("lampsLit", view.time === "night" ? 1 : 0);
    p.f("farFrom", view.moving ? FAR.moving : FAR.close);
    p.f("eye", eye.x, eye.y, eye.z);
    p.tex("shadows", 3, this.shadowMap);
    p.tex("ground", 4, this.groundMap);
    p.m("lightView", this.lightView);
    p.m("groundView", this.groundView);
  }

  /** The stands', trees' and floodlights' shadows, worked out again only when the light or the end changes. */
  shadeGround(view) {
    const key = `${view.time} ${view.way} ${view.turned}`;
    if (this.groundKey === key) return;
    this.groundKey = key;
    const { gl } = this;
    const { depth } = this.programs;
    this.groundView = lightMatrix(lightFor(view.time, view.way), [0, 0, MID_PITCH], GROUND_HALF);
    this.groundShade.bind();
    gl.clear(gl.DEPTH_BUFFER_BIT);
    depth.use();
    depth.m("view", this.groundView);
    depth.f("turned", view.turned ? -1 : 1);
    depth.i("kind", 0);
    gl.bindVertexArray(this.faces.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.faces.corners);
    this.drawCapsules(depth, this.stillPlain, this.stillPlain.count);
  }

  /** Send this frame's players over, and print their shadows: `half` m each way round `centre`. */
  shadePlayers(view, centre, half) {
    const { gl, people } = this;
    const { depth } = this.programs;
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    // Nothing may be read from a map while it's being drawn.
    this.shadeGround(view);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.moving.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, people.data, 0, people.count * CAPSULE_FLOATS);
    this.lightView = lightMatrix(lightFor(view.time, view.way), [centre.x, 0, centre.z], half);
    this.shade.bind();
    gl.clear(gl.DEPTH_BUFFER_BIT);
    depth.use();
    depth.m("view", this.lightView);
    depth.f("turned", 1);
    this.drawCapsules(depth, this.moving, this.casting ?? people.count);
    this.push = 0.02 + half * 0.0008;
  }

  printPeople(view, matrix) {
    const { people } = this.programs;
    people.use();
    this.printing(people, view);
    people.m("view", matrix);
    people.f("turned", 1);
    people.f("hatch", this.q.w / 213);
    people.f("push", this.push);
    this.drawCapsules(people, this.moving, this.people.count);
  }

  /** Leave the bottom rows alone: the scoreboard covers them (a replay has none). */
  mask(view) {
    const { gl, q } = this;
    const below = Math.floor((q.h * (360 - (view.rows ?? SHOWN))) / 360);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, below, q.w, q.h - below);
  }

  /**
   * Print the close view: `view` { key (changes when the scenery would), fromBowler, way (1, or -1 with the sun
   * over the striker's end), turned (the ground's far end is end 1), time, inks (render/poster/inks.js),
   * rough: [{ box: [x0, x1, z0, z1], strength }], cracks, rows (shown: all but the scoreboard's if left out) }
   * with `people` drawn on it and the camera tilted up `tilt` px. Returns the canvas.
   */
  draw(view, tilt = 0) {
    const { gl } = this;
    view = { ...view, camera: closePinhole(view.fromBowler) };
    this.shadePlayers(view, { x: 0, z: 13 }, 21);
    const sheet = this.sheet(view);

    this.scene.bind();
    this.mask(view);
    // The sheet says how far off everything is, so the players pass behind and in front of it.
    gl.depthFunc(gl.ALWAYS);
    const { lay } = this.programs;
    const { eye, forward } = view.camera;
    lay.use();
    lay.tex("plain", 0, sheet.plain);
    lay.tex("inShadow", 1, sheet.inShadow);
    lay.tex("depths", 2, sheet.depth);
    lay.tex("shadows", 3, this.shadowMap);
    lay.f("slide", 360 / (360 + ABOVE), tilt / (360 + ABOVE));
    lay.f("top", -tilt);
    lay.f("lens", POSTER_LENS.horizonY, POSTER_LENS.lateralGain, 0, 0);
    lay.f("eye", eye.x, eye.y, eye.z, forward.z);
    lay.m("lightView", this.lightView);
    this.fullscreen();
    gl.depthFunc(gl.LEQUAL);
    this.printPeople(view, cameraMatrix(view.camera, -tilt));
    return this.pull(view);
  }

  /**
   * Print a view whose camera moves: `view` as for draw, with its `camera` (render/poster/lens.js pinhole) and
   * where the players' shadows are wanted, `shade` { centre, half }. Returns the canvas.
   */
  drawMoving(view) {
    const { gl, q } = this;
    view = { ...view, moving: true };
    this.shadePlayers(view, view.shade.centre, view.shade.half);
    const matrix = cameraMatrix(view.camera);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.smoothTarget());
    gl.viewport(0, 0, q.w, q.h);
    this.mask(view);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.printSky(view, 0, 360);
    this.printScenery(this.programs.moving, view, matrix, this.stillPlain);
    this.printPeople(view, matrix);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.smooth);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.scene.f);
    gl.blitFramebuffer(0, 0, q.w, q.h, 0, 0, q.w, q.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    this.mask(view);
    return this.pull(view);
  }

  /** The print pulled onto the canvas: the paper's grain over it all. */
  pull(view) {
    const { gl, q } = this;
    const { pull } = this.programs;
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, q.w, q.h);
    pull.use();
    pull.tex("src", 0, this.frame);
    pull.tex("sheet", 1, this.paper);
    pull.f("size", q.w, q.h);
    pull.f("paper", ...view.inks.named.paper);
    this.fullscreen();
    gl.disable(gl.SCISSOR_TEST);
    return this.canvas;
  }
}
