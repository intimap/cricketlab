import { context, program, texture, target, FULLSCREEN } from "../../engine/gl.js";
import { CAPSULE_FLOATS, CAPSULE_TEXELS, Capsules, SHAPES_ACROSS, capsuleMesh } from "./solids.js";
import { capsuleArray, depthTarget, depthTexture, faceArray } from "./poster-buffers.js";
import { buildScenery, groundOf } from "./poster-ground.js";
import { POSTER_LENS, cameraMatrix, closePinhole, lightMatrix, unit } from "./lens.js";
import { MID_PITCH } from "../../sim/geometry.js";
import * as inked from "./shaders.js";
import * as y2k from "../y2k/y2k-shaders.js";
import { Extras } from "../y2k/y2k-extras.js";
import { PACKED, seatsIn } from "../y2k/y2k-crowd.js";
import { addBoards } from "../y2k/y2k-signs.js";
import { Models } from "../y2k/y2k-models.js";
import { buildingsFor } from "../y2k/y2k-buildings.js";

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
const PEOPLE = 1408;

/** How finely it's printed: "full", or "light" for a slower machine; or "y2k", another look altogether (render/y2k/). */
const QUALITY = {
  full: { w: 1280, h: 720, shadows: 2048, round: 16, rings: 3, waists: 4 },
  y2k: { w: 854, h: 480, shadows: 1024, round: 14, rings: 2, waists: 3, y2k: true, close: [24, 5, 4] },
  y2kLight: { w: 640, h: 360, shadows: 1024, round: 10, rings: 2, waists: 2, y2k: true },
  light: { w: 800, h: 450, shadows: 1024, round: 10, rings: 2, waists: 2 },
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
    this.people.modelled = !!q.y2k;
    canvas.width = q.w;
    canvas.height = q.h;
    canvas.addEventListener("webglcontextlost", () => (this.lost = true));
    this.extras = q.y2k ? new Extras(gl, q, map) : null;
    const shaders = q.y2k ? { ...inked, ...y2k } : inked;
    const make = (vs, fs) => program(gl, vs, fs);
    this.programs = {
      scenery: make(shaders.SOLID_VERTEX, shaders.SCENERY_FRAGMENT),
      moving: make(shaders.SOLID_VERTEX, shaders.MOVING_FRAGMENT),
      sky: make(FULLSCREEN, shaders.SKY_FRAGMENT),
      depth: make(shaders.SOLID_VERTEX, shaders.DEPTH_FRAGMENT),
      lay: make(FULLSCREEN, shaders.LAY_FRAGMENT),
      people: make(shaders.SOLID_VERTEX, shaders.PEOPLE_FRAGMENT),
      paper: make(FULLSCREEN, shaders.PAPER_FRAGMENT),
      pull: make(shaders.PULL_VERTEX ?? FULLSCREEN, shaders.PULL_FRAGMENT),
      marks: make(FULLSCREEN, shaders.MARKS_FRAGMENT),
    };
    if (q.y2k) {
      this.models = this.people.models = new Models(gl);
      this.programs.crowd = make(shaders.CROWD_VERTEX, shaders.MOVING_FRAGMENT);
      this.programs.crowdDepth = make(shaders.CROWD_VERTEX, shaders.DEPTH_FRAGMENT);
      this.programs.models = make(shaders.MODEL_VERTEX, shaders.MODEL_FRAGMENT);
      this.programs.modelsDepth = make(shaders.MODEL_VERTEX, shaders.DEPTH_FRAGMENT);
    }
    this.empty = gl.createVertexArray();
    this.raise(map);
    this.ground = groundOf(map);
    /** How far out the cutaway starts (m) for a camera above a stadium: just past the fence. */
    this.cutaway = map.parts.some((p) => p.kind === "bowl") ? map.fence.radius + 0.5 : 0;
    this.moving = capsuleArray(gl, capsuleMesh(q.round, q.rings, q.waists), this.people.data, gl.DYNAMIC_DRAW);
    // Rounder, for a camera close enough to see the corners.
    this.closeUp = q.close ? capsuleArray(gl, capsuleMesh(...q.close), null, 0, this.moving.buffer) : this.moving;

    // The players' shapes again as a texture, for the ones that melt into each other (shaders.js).
    this.shapes = texture(gl, SHAPES_ACROSS, (PEOPLE * CAPSULE_TEXELS) / SHAPES_ACROSS, {
      internal: gl.RGBA32F,
      type: gl.FLOAT,
    });

    this.shadowMap = depthTexture(gl, q.shadows, q.shadows, true);
    this.shade = depthTarget(gl, q.shadows, q.shadows, [], this.shadowMap);
    this.groundMap = depthTexture(gl, q.shadows, q.shadows, true);
    this.groundShade = depthTarget(gl, q.shadows, q.shadows, [], this.groundMap);
    this.frame = texture(gl, q.w, q.h, { linear: true });
    this.scene = depthTarget(gl, q.w, q.h, [this.frame], depthTexture(gl, q.w, q.h));
    this.paper = texture(gl, q.w, q.h);
    const paper = target(gl, q.w, q.h, [this.paper]);
    paper.bind();
    this.programs.paper.use();
    this.programs.paper.f("size", q.w, q.h);
    this.fullscreen();
  }

  /** Build the ground's scenery. The Y2K look's buildings may still be on their way: then it's built again when they come. */
  raise(map) {
    const { gl, q } = this;
    const parts = q.y2k ? buildingsFor(map) : {};
    this.awaiting = parts ? null : map;
    const scenery = buildScenery(map, q.y2k ? { packed: PACKED, parts: parts ?? {}, more: addBoards } : {});
    this.faces = { vao: faceArray(gl, scenery.faces), corners: scenery.corners };
    const { capsules } = scenery;
    if (this.extras) this.extras.seats = seatsIn(map, capsules, scenery.seats);
    this.extras?.raise(scenery, parts?.fans);
    const still = capsules.data.subarray(0, capsules.count * CAPSULE_FLOATS);
    this.still = { ...capsuleArray(gl, capsuleMesh(9, 2), still, gl.STATIC_DRAW), count: capsules.count };
    this.stillPlain = { ...capsuleArray(gl, capsuleMesh(6, 1), still, gl.STATIC_DRAW), count: capsules.count };
  }

  /** The buildings have come: put them up, and print every view afresh (into the same textures). */
  rebuild() {
    this.raise(this.awaiting);
    this.groundKey = null;
    this.sheets = new Map([...this.sheets.values()].map((s, i) => [`old ${i}`, s]));
  }

  /** Give the graphics card its memory back. */
  close() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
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

  fullscreen() {
    this.gl.bindVertexArray(this.empty);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  drawCapsules(p, set, count) {
    p.i("kind", 1);
    this.gl.bindVertexArray(set.vao);
    this.gl.drawElementsInstanced(this.gl.TRIANGLES, set.corners, this.gl.UNSIGNED_SHORT, 0, count);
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
      const depth = depthTexture(gl, q.w, h);
      s = { plain, inShadow, depth, target: depthTarget(gl, q.w, h, [plain, inShadow], depth) };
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
    this.telling(p, view, matrix);
    p.i("kind", 0);
    gl.bindVertexArray(this.faces.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.faces.corners);
    this.drawCapsules(p, capsules, capsules.count);
  }

  /** The people watching, who are never still: over the scenery, as they're the only part of it that moves. */
  printCrowd(view, matrix) {
    const { crowd, moving } = this.programs;
    const now = view.crowd ?? { clock: performance.now() / 1000, excited: 0.06, wave: [0, 0] };
    this.extras?.drawCrowd((p) => this.telling(p, view, matrix), crowd, moving, now);
  }

  /** Tell a program that draws the ground about the view, the light and the state of the pitch. */
  telling(p, view, matrix) {
    this.solid(p);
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
    this.extras?.forScenery(p);
    p.f("cracks", view.cracks ? 1 : 0);
    p.f("covered", view.covered ? 1 : 0);
    const { shore, paved } = this.ground;
    const a = ((shore?.bearing ?? 0) * Math.PI) / 180;
    const way = view.turned ? -1 : 1;
    p.f("shore", Math.sin(a) * way, Math.cos(a) * way, shore?.sand ?? 0, shore?.sea ?? 0);
    p.f("paved", paved ? 1 : 0);
    p.f("cutaway", view.moving && view.above ? this.cutaway : 0);
  }

  /** Start on a program that draws solid shapes. Always with the shapes' texture, which it mustn't be without. */
  solid(p) {
    p.use();
    p.tex("shapes", 5, this.shapes);
    p.i("melting", p === this.programs.depth ? 1 : 2);
    return p;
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
    this.solid(depth);
    depth.m("view", this.groundView);
    depth.f("turned", view.turned ? -1 : 1);
    depth.i("kind", 0);
    gl.bindVertexArray(this.faces.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.faces.corners);
    this.drawCapsules(depth, this.stillPlain, this.stillPlain.count);
    const told = (p) => {
      this.solid(p);
      p.m("view", this.groundView);
      p.f("turned", view.turned ? -1 : 1);
    };
    this.extras?.drawCrowd(told, this.programs.crowdDepth, depth);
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
    if (this.awaiting && buildingsFor(this.awaiting)) this.rebuild();
    // Nothing may be read from a map while it's being drawn.
    this.shadeGround(view);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.moving.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, people.data, 0, people.count * CAPSULE_FLOATS);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, this.shapes);
    const rows = Math.ceil((people.count * CAPSULE_TEXELS) / SHAPES_ACROSS);
    if (rows) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SHAPES_ACROSS, rows, gl.RGBA, gl.FLOAT, people.data);
    this.lightView = lightMatrix(lightFor(view.time, view.way), [centre.x, 0, centre.z], half);
    this.shade.bind();
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.solid(depth);
    depth.m("view", this.lightView);
    depth.f("turned", 1);
    this.drawCapsules(depth, this.moving, this.casting ?? people.count);
    if (this.models?.send().length) {
      this.programs.modelsDepth.use();
      this.programs.modelsDepth.m("view", this.lightView);
      this.models.draw(this.programs.modelsDepth);
    }
    this.push = 0.02 + half * 0.0008;
  }

  /** Paint a canvas over the ground printed so far, leaving the depths alone so the players still go in front. */
  layMarks(canvas) {
    const { gl } = this;
    const { marks } = this.programs;
    this.markSheet ??= texture(gl, 1, 1, { linear: true });
    marks.use();
    marks.tex("src", 0, this.markSheet);
    gl.activeTexture(gl.TEXTURE0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.fullscreen();
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
  }

  printPeople(view, matrix) {
    const { people } = this.programs;
    this.solid(people);
    this.printing(people, view);
    people.m("view", matrix);
    people.f("turned", 1);
    people.f("hatch", this.q.w / 213);
    people.f("push", this.push);
    this.drawCapsules(people, view.near ? this.closeUp : this.moving, this.people.count);
    if (!this.models?.runs?.length) return;
    const { models } = this.programs;
    models.use();
    this.printing(models, view);
    models.m("view", matrix);
    models.f("push", this.push);
    this.models.draw(models);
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
   * rough: [{ box: [x0, x1, z0, z1], strength }], cracks, covered (against the rain), wet (the time, if it's raining), rows (shown: all but the scoreboard's if left out) }
   * with `people` drawn on it and the camera tilted up `tilt` px. `marks` (a canvas
   * the frame's shape) are painted on the ground, under the players. Returns the canvas.
   */
  draw(view, tilt = 0, marks = null) {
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
    const matrix = cameraMatrix(view.camera, -tilt);
    this.printCrowd(view, matrix);
    if (marks) this.layMarks(marks);
    this.printPeople(view, matrix);
    return this.pull({ ...view, tilt });
  }

  /**
   * Print a view whose camera moves: `view` as for draw, with its `camera` (render/poster/lens.js pinhole), `above` if it's the high wide one, `near` if it's
   * close enough to buildings to want their round parts finer, and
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
    this.printScenery(this.programs.moving, view, matrix, view.near ? this.still : this.stillPlain);
    this.printCrowd(view, matrix);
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
    pull.f("wet", view.wet ?? 0);
    this.extras?.forPull(pull, view);
    this.fullscreen();
    gl.disable(gl.SCISSOR_TEST);
    this.extras?.keep(view);
    return this.canvas;
  }
}
