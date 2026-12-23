import { context, program, texture, target, FULLSCREEN } from "../../engine/gl.js";
import { CAPSULE_FLOATS, Capsules, capsuleMesh } from "./solids.js";
import { buildScenery, CORNER_FLOATS } from "./poster-ground.js";
import { POSTER_LENS, posterEye, posterMatrix, lightMatrix, unit } from "./lens.js";
import * as shaders from "./shaders.js";

/**
 * The poster look's printer, on the graphics card. The scenery is printed once for each view and kept (with
 * its depth), so a frame only lays that sheet down, adds the players' shadows and draws the players on top.
 */

/** Rows of the 360-high frame above the scoreboard: nothing under it is drawn. */
const SHOWN = 326;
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
    this.moving = this.capsuleArray(capsuleMesh(q.round, q.rings), this.people.data, gl.DYNAMIC_DRAW);

    this.shadowMap = this.depthTexture(q.shadows, q.shadows, true);
    this.shade = this.depthTarget(q.shadows, q.shadows, [], this.shadowMap);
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
    const { scenery, sky } = this.programs;
    s.target.bind();
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    sky.use();
    sky.v3s("inks", view.inks.floats);
    sky.f("lens", POSTER_LENS.horizonY, POSTER_LENS.lateralGain, 0, 0);
    sky.f("span", -ABOVE, rows);
    sky.f("cloudy", view.inks.cloud);
    sky.f("stars", view.time === "night" && view.inks.soft < 0.5 ? 1 : 0);
    this.fullscreen();
    gl.enable(gl.DEPTH_TEST);
    scenery.use();
    this.printing(scenery, view);
    scenery.m("view", posterMatrix(view.fromBowler, -ABOVE, rows));
    scenery.f("turned", view.turned ? -1 : 1);
    const rough = view.rough.slice(0, 6);
    scenery.v4s(
      "rough",
      new Float32Array(24).map((_, i) => rough[i >> 2]?.box[i & 3] ?? 0),
    );
    scenery.v1s(
      "roughness",
      new Float32Array(6).map((_, i) => rough[i]?.strength ?? 0),
    );
    scenery.f("cracks", view.cracks ? 1 : 0);
    scenery.i("kind", 0);
    gl.bindVertexArray(this.faces.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.faces.corners);
    this.drawCapsules(scenery, this.still, this.still.count);
    return s;
  }

  /** What every inked surface needs to know. */
  printing(p, view) {
    p.v3s("inks", view.inks.floats);
    p.f("light", ...lightFor(view.time, view.fromBowler ? -1 : 1));
    p.f("soft", view.inks.soft);
    p.f("lampsLit", view.time === "night" ? 1 : 0);
  }

  /**
   * Print the frame: `view` { key (changes when the scenery would), fromBowler, turned (the ground's far end is
   * end 1), time, inks (render/poster/inks.js), rough: [{ box: [x0, x1, z0, z1], strength }], cracks } with
   * `people` drawn on it and the camera tilted up `tilt` px. Returns the canvas.
   */
  draw(view, tilt = 0) {
    const { gl, q, people, programs } = this;
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    const sheet = this.sheet(view);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.moving.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, people.data, 0, people.count * CAPSULE_FLOATS);

    const light = lightFor(view.time, view.fromBowler ? -1 : 1);
    const lightView = lightMatrix(light, [0, 0, 13], 21);
    this.shade.bind();
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    programs.depth.use();
    programs.depth.m("view", lightView);
    programs.depth.f("turned", 1);
    this.drawCapsules(programs.depth, this.moving, this.casting ?? people.count);

    this.scene.bind();
    const below = Math.floor((q.h * (360 - SHOWN)) / 360);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, below, q.w, q.h - below);
    // The sheet says how far off everything is, so the players pass behind and in front of it.
    gl.depthFunc(gl.ALWAYS);
    const { lay } = programs;
    const eye = posterEye(view.fromBowler);
    lay.use();
    lay.tex("plain", 0, sheet.plain);
    lay.tex("inShadow", 1, sheet.inShadow);
    lay.tex("depths", 2, sheet.depth);
    lay.tex("shadows", 3, this.shadowMap);
    lay.f("slide", 360 / (360 + ABOVE), tilt / (360 + ABOVE));
    lay.f("top", -tilt);
    lay.f("lens", POSTER_LENS.horizonY, POSTER_LENS.lateralGain, 0, 0);
    lay.f("eye", eye.x, eye.y, eye.z, eye.way);
    lay.m("lightView", lightView);
    this.fullscreen();

    gl.depthFunc(gl.LEQUAL);
    programs.people.use();
    this.printing(programs.people, view);
    programs.people.m("view", posterMatrix(view.fromBowler, -tilt, 360));
    programs.people.f("turned", 1);
    programs.people.f("hatch", q.w / 213);
    programs.people.m("lightView", lightView);
    programs.people.tex("shadows", 0, this.shadowMap);
    this.drawCapsules(programs.people, this.moving, people.count);

    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, q.w, q.h);
    programs.pull.use();
    programs.pull.tex("src", 0, this.frame);
    programs.pull.tex("sheet", 1, this.paper);
    programs.pull.f("size", q.w, q.h);
    programs.pull.f("paper", ...view.inks.named.paper);
    this.fullscreen();
    gl.disable(gl.SCISSOR_TEST);
    return this.canvas;
  }
}
