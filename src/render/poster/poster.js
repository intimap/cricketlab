import { bleed, span } from "../../engine/bleed.js";
import { context, program, texture, FULLSCREEN } from "../../engine/gl.js";
import { CAPSULE_FLOATS, CAPSULE_TEXELS, Capsules, SHAPES_ACROSS, capsuleMesh } from "./solids.js";
import { capsuleArray, depthTarget, depthTexture, faceArray, fromCapsule } from "./poster-buffers.js";
import { runsSeen, slicedCapsules, slicedFaces } from "./slices.js";
import { Targets } from "./poster-targets.js";
import { buildScenery, groundOf } from "./poster-ground.js";
import { Netting } from "./net-lane.js";
import { CORNER_FLOATS } from "./scenery.js";
import { closeLens, cameraMatrix, closePinhole, lightMatrix } from "./lens.js";
import { MID_PITCH } from "../../sim/geometry.js";
import { layMarks, lightFor, printing, solid, telling } from "./poster-tell.js";
import { DEPTH_FRAGMENT, MARKS_FRAGMENT, SOLID_VERTEX } from "./shaders.js";
import * as looks from "../y2k/y2k-shaders.js";
import { Extras } from "../y2k/y2k-extras.js";
import { PACKED, seatsIn } from "../y2k/y2k-crowd.js";
import { addBoards } from "../y2k/y2k-signs.js";
import { Models } from "../y2k/y2k-models.js";
import { Contacts } from "../y2k/y2k-contacts.js";
import { buildingsFor } from "../y2k/y2k-buildings.js";

/**
 * The printer, on the graphics card. For the close view, whose camera stands still, the scenery is
 * printed once and kept (with its depth), so a frame only lays that sheet down, adds the players' shadows and
 * draws the players on top (draw). A camera that moves, the wide view's or a replay's, has the scenery printed
 * afresh in fewer corners, its edges smoothed so they don't crawl (drawMoving).
 */

/** Rows of the frame drawn, unless a view says otherwise: all of them, as the strip along the foot comes and goes. */
const SHOWN = 360;
/** The whole ground's shadow map: how much it covers each way (m). */
const GROUND_HALF = 128;
/** Extra rows of sky printed above the frame, for the camera to tilt up into. */
const ABOVE = 120;
const PEOPLE = 1408;
/** How far what's behind a close-up is spread (px of 640). */
const OUT_OF_FOCUS = 9;
/** The turf's corners: the first face of the scenery (poster-ground.js buildScenery). */
const TURF = 6;
/** The whole picture, as far off as can be: for the sky. */
const BEHIND = FULLSCREEN.replace("0.0, 1.0); }", "1.0, 1.0); }");

/**
 * How finely it's drawn: "sharp", or "light" for a slower machine or a saved battery. `seats`: how
 * full they are; `clumps`: corners round the trees' leaves from far off; `samples`: a pixel; `plain`: no glow round what's bright.
 */
const QUALITY = {
  sharp: { w: 1280, h: 720, shadows: 1024, round: 14, rings: 2, waists: 3, close: [24, 5, 4], far: [8, 2, 1] },
  light: {
    w: 640,
    h: 360,
    shadows: 512,
    round: 8,
    rings: 2,
    waists: 2,
    far: [6, 1, 1],
    seats: 0.5,
    clumps: [4, 1],
    samples: 2,
    plain: true,
  },
};

/** `base` px across the 640-wide frame, and as much more as the screen shows either side of it (engine/bleed.js). */
const sized = (base) => ({ base, bleed, w: Math.round((base * span().w) / 640), h: Math.round((base * 9) / 16) });

/** The printer for a map, or null if this browser can't. `width`: how wide a picture, if not as the quality says. */
export function createPoster(map, quality = "sharp", width = 0) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  const gl = context(canvas);
  if (!gl) return null;
  try {
    const q = { ...(QUALITY[quality] ?? QUALITY.sharp) };
    Object.assign(q, sized(width || q.w));
    return new Poster(gl, canvas, map, q);
  } catch (err) {
    console.warn("No picture:", err);
    return null;
  }
}

class Poster {
  /** Filled by the caller for each frame (render/y2k/y2k-figure.js, poster/poster-props.js). */
  people = new Capsules(PEOPLE);
  /** How many of them throw a shadow: those added before the caller set this (null: all). */
  casting = null;
  /** The last few views printed, by key. */
  sheets = new Map();

  constructor(gl, canvas, map, q) {
    Object.assign(this, { gl, canvas, q });
    canvas.addEventListener("webglcontextlost", () => (this.lost = true));
    this.extras = new Extras(gl, q, map);
    const shaders = { DEPTH_FRAGMENT, MARKS_FRAGMENT, SOLID_VERTEX, ...looks };
    const make = (vs, fs) => program(gl, vs, fs);
    this.programs = {
      scenery: make(shaders.SOLID_VERTEX, shaders.SCENERY_FRAGMENT),
      moving: make(shaders.SOLID_VERTEX, shaders.MOVING_FRAGMENT),
      sky: make(BEHIND, shaders.SKY_FRAGMENT),
      depth: make(shaders.SOLID_VERTEX, shaders.DEPTH_FRAGMENT),
      lay: make(FULLSCREEN, shaders.LAY_FRAGMENT),
      people: make(shaders.SOLID_VERTEX, shaders.PEOPLE_FRAGMENT),
      pull: make(shaders.PULL_VERTEX, shaders.PULL_FRAGMENT),
      marks: make(FULLSCREEN, shaders.MARKS_FRAGMENT),
    };
    this.models = this.people.models = new Models(gl);
    this.people.contacts = new Contacts();
    this.programs.contacts = make(shaders.CONTACT_VERTEX, shaders.CONTACT_FRAGMENT);
    this.programs.glow = make(FULLSCREEN, shaders.GLOW_FRAGMENT);
    this.programs.blur = make(FULLSCREEN, shaders.BLUR_FRAGMENT);
    this.programs.crowd = make(shaders.CROWD_VERTEX, shaders.MOVING_FRAGMENT);
    this.programs.crowdDepth = make(shaders.CROWD_VERTEX, shaders.DEPTH_FRAGMENT);
    this.programs.models = make(shaders.MODEL_VERTEX, shaders.MODEL_FRAGMENT);
    this.programs.modelsDepth = make(shaders.MODEL_VERTEX, shaders.DEPTH_FRAGMENT);
    this.empty = gl.createVertexArray();
    this.raise(map);
    this.ground = groundOf(map);
    this.netting = map.lanes ? new Netting(gl, map.lanes) : null;
    /** How far out the cutaway starts (m) for a camera above a stadium: just past the fence. */
    this.cutaway = map.parts.some((p) => p.kind === "bowl") ? map.fence.radius + 0.5 : 0;
    this.moving = capsuleArray(gl, capsuleMesh(q.round, q.rings, q.waists), this.people.data, gl.DYNAMIC_DRAW);
    // Plainer, for shadows and for players only a few pixels tall.
    this.farOff = q.far ? capsuleArray(gl, capsuleMesh(...q.far), null, 0, this.moving.buffer) : this.moving;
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
    this.fit();
  }

  /** Print `w` across the frame from now on (or as it was, for a window that's changed shape). */
  resize(w = this.q.base) {
    if (w === this.q.base && bleed === this.q.bleed) return;
    Object.assign(this.q, sized(w));
    this.fit();
  }

  /** Everything as big as the picture, made to its size. */
  fit() {
    const { gl, q, canvas } = this;
    canvas.width = q.w;
    canvas.height = q.h;
    this.targets?.free();
    this.sheets.clear();
    this.targets = new Targets(gl, q.w, q.h, q.samples);
    this.extras.fit();
  }

  /** Build the ground's scenery. The buildings may still be on their way: then it's built again when they come. */
  raise(map) {
    const { gl } = this;
    const parts = buildingsFor(map);
    this.awaiting = parts ? null : map;
    const scenery = buildScenery(map, { packed: PACKED * (this.q.seats ?? 1), parts: parts ?? {}, more: addBoards });
    // The turf first, then what's on it.
    const [turf, built] = [
      scenery.faces.subarray(0, TURF * CORNER_FLOATS),
      slicedFaces(scenery.faces.subarray(TURF * CORNER_FLOATS)),
    ];
    const faces = new Float32Array(scenery.faces.length);
    faces.set(turf);
    faces.set(built.data, turf.length);
    this.faces = { vao: faceArray(gl, faces), corners: scenery.corners, slices: built.slices };
    const { capsules } = scenery;
    this.extras.seats = seatsIn(map, capsules, scenery.seats);
    this.extras.raise(scenery, parts?.fans);
    const { data: still, slices } = slicedCapsules(capsules.data.subarray(0, capsules.count * CAPSULE_FLOATS));
    this.still = { ...capsuleArray(gl, capsuleMesh(9, 2), still, gl.STATIC_DRAW), count: capsules.count, slices };
    this.stillPlain = {
      ...capsuleArray(gl, capsuleMesh(...(this.q.clumps ?? [6, 1])), still, gl.STATIC_DRAW),
      count: capsules.count,
      slices,
    };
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
      s = this.targets.sheet(h);
    }
    sheets.set(view.key, s);
    gl.disable(gl.SCISSOR_TEST);
    this.targets.printSheet(s, () => {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.printScenery(this.programs.scenery, view, cameraMatrix(view.camera, -ABOVE, rows), this.still);
      this.printSky(view, -ABOVE, rows);
    });
    return s;
  }

  /** Behind everything already there, so none of it's drawn where it can't be seen. */
  printSky(view, top, rows) {
    const { sky } = this.programs;
    const { f, cx, cy, right, up, forward } = view.camera;
    const axis = (name, v) => sky.f(name, v.x, v.y, v.z);
    sky.use();
    sky.v3s("inks", view.inks.floats);
    sky.f("lens", f, cx, cy);
    axis("right", right);
    axis("up", up);
    axis("forward", forward);
    sky.f("way", view.way);
    sky.f("span", top, rows);
    sky.f("wide", span().w);
    sky.f("cloudy", view.inks.cloud);
    sky.f("stars", view.time === "night" && view.inks.soft < 0.5 ? 1 : 0);
    this.fullscreen();
  }

  /** What stands on the ground, then the turf, which costs the most: only where it shows. */
  printScenery(p, view, matrix, capsules) {
    const { gl } = this;
    telling(this, p, view, matrix);
    p.i("kind", 0);
    gl.bindVertexArray(this.faces.vao);
    const turned = view.turned ? -1 : 1;
    for (const [first, count] of runsSeen(this.faces.slices, matrix, turned))
      gl.drawArrays(gl.TRIANGLES, TURF + first * 3, count * 3);
    p.i("kind", 1);
    gl.bindVertexArray(capsules.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, capsules.buffer);
    for (const [first, count] of runsSeen(capsules.slices, matrix, turned)) {
      fromCapsule(gl, first);
      gl.drawElementsInstanced(gl.TRIANGLES, capsules.corners, gl.UNSIGNED_SHORT, 0, count);
    }
    fromCapsule(gl, 0);
    // (What lies flat on it stays on top.)
    gl.depthFunc(gl.LESS);
    p.i("kind", 0);
    gl.bindVertexArray(this.faces.vao);
    gl.drawArrays(gl.TRIANGLES, 0, TURF);
    gl.depthFunc(gl.LEQUAL);
  }

  /** The people watching, who are never still: over the scenery, as they're the only part of it that moves. */
  printCrowd(view, matrix) {
    const { crowd, moving } = this.programs;
    const now = view.crowd ?? { clock: performance.now() / 1000, excited: 0.06, wave: [0, 0] };
    this.extras.drawCrowd((p) => telling(this, p, view, matrix), crowd, moving, now, {
      matrix,
      turned: view.turned ? -1 : 1,
    });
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
    solid(this, depth);
    depth.m("view", this.groundView);
    depth.f("turned", view.turned ? -1 : 1);
    depth.i("kind", 0);
    gl.bindVertexArray(this.faces.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.faces.corners);
    this.drawCapsules(depth, this.stillPlain, this.stillPlain.count);
    const told = (p) => {
      solid(this, p);
      p.m("view", this.groundView);
      p.f("turned", view.turned ? -1 : 1);
    };
    this.extras.drawCrowd(told, this.programs.crowdDepth, depth);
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
    solid(this, depth);
    depth.m("view", this.lightView);
    depth.f("turned", 1);
    this.drawCapsules(depth, this.farOff, this.casting ?? people.count);
    if (this.models?.send().length) {
      this.programs.modelsDepth.use();
      this.programs.modelsDepth.m("view", this.lightView);
      this.models.draw(this.programs.modelsDepth);
    }
    this.push = 0.02 + half * 0.0008;
  }

  printPeople(view, matrix) {
    const { people } = this.programs;
    solid(this, people);
    printing(this, people, view);
    people.m("view", matrix);
    people.f("turned", 1);
    people.f("hatch", this.q.base / 213);
    people.f("push", this.push);
    this.drawCapsules(people, view.near ? this.closeUp : view.above ? this.farOff : this.moving, this.people.count);
    if (!this.models?.runs?.length) return;
    const { models } = this.programs;
    models.use();
    printing(this, models, view);
    models.m("view", matrix);
    models.f("push", this.push);
    this.models.draw(models);
  }

  /** Leave the bottom rows alone if the view has something over them. */
  mask(view) {
    const { gl, q } = this;
    const below = Math.floor((q.h * (360 - (view.rows ?? SHOWN))) / 360);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, below, q.w, q.h - below);
  }

  /**
   * Print the close view: `view` { key (changes when the scenery would), fromBowler, way (1, or -1 with the sun
   * over the striker's end), turned (the ground's far end is end 1), time, inks (render/poster/inks.js),
   * rough: [{ box: [x0, x1, z0, z1], strength }], pitch (render/poster/pitch-print.js), covered (against the rain), wet (the time, if it's raining), rows (shown: all of them if left out) }
   * with `people` drawn on it and the camera tilted up `tilt` px. `marks` (a canvas
   * the frame's shape) are painted on the ground, under the players. Returns the canvas.
   */
  draw(view, tilt = 0, marks = null) {
    this.resize();
    const { gl } = this;
    view = { ...view, camera: closePinhole(view.fromBowler) };
    this.shadePlayers(view, { x: 0, z: 13 }, 21);
    const sheet = this.sheet(view);

    this.targets.smooth.bind();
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
    lay.f("wide", span().w);
    lay.f("lens", closeLens().horizonY, closeLens().lateralGain, 0, 0);
    lay.f("eye", eye.x, eye.y, eye.z, forward.z);
    lay.m("lightView", this.lightView);
    this.fullscreen();
    gl.depthFunc(gl.LEQUAL);
    const matrix = cameraMatrix(view.camera, -tilt);
    this.printCrowd(view, matrix);
    if (marks) layMarks(this, marks);
    this.people.contacts?.draw(gl, this.programs.contacts, matrix);
    this.printPeople(view, matrix);
    this.netting?.draw(view, matrix);
    this.targets.settle();
    return this.pull({ ...view, tilt });
  }

  /**
   * Print a view whose camera moves: `view` as for draw, with its `camera` (render/poster/lens.js pinhole), `above` if it's the high wide one, `near` if it's
   * close enough to buildings to want their round parts finer, `blurred` to put all but the players out of focus, and
   * where the players' shadows are wanted, `shade` { centre, half }. `marks` as for draw. Returns the canvas.
   */
  drawMoving(view) {
    this.resize();
    const { gl } = this;
    view = { ...view, moving: true };
    this.shadePlayers(view, view.shade.centre, view.shade.half);
    const matrix = cameraMatrix(view.camera);
    this.targets.smooth.bind();
    this.mask(view);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    // Nearest first, so nothing's coloured in only to be covered; but marks on the ground go down before them.
    // (Or last, over what's out of focus.)
    const blurred = view.blurred && !this.q.plain;
    if (!view.marks && !blurred) this.printPeople(view, matrix);
    this.printCrowd(view, matrix);
    this.printScenery(this.programs.moving, view, matrix, view.near ? this.still : this.stillPlain);
    this.printSky(view, 0, 360);
    if (blurred) this.blur(view);
    if (view.marks) layMarks(this, view.marks);
    if (view.marks || blurred) this.printPeople(view, matrix);
    this.people.contacts?.draw(gl, this.programs.contacts, matrix);
    this.netting?.draw(view, matrix);
    this.targets.settle();
    return this.pull(view);
  }

  /** Put what's been drawn so far out of focus, keeping how far off it all is. */
  blur(view) {
    const { gl, targets } = this;
    const { blur } = this.programs;
    targets.settle();
    gl.disable(gl.DEPTH_TEST);
    blur.use();
    targets.glowing.bind();
    blur.tex("src", 0, targets.frame);
    blur.f("wide", OUT_OF_FOCUS);
    this.fullscreen();
    targets.smooth.bind();
    this.mask(view);
    blur.tex("src", 0, targets.glow);
    blur.f("wide", 0);
    this.fullscreen();
    gl.enable(gl.DEPTH_TEST);
  }

  /** The picture pulled onto the canvas, with the glow round what's bright. */
  pull(view) {
    const { gl, q } = this;
    const { pull, glow } = this.programs;
    const { frame, glowing } = this.targets;
    gl.disable(gl.DEPTH_TEST);
    if (!q.plain) {
      glowing.bind();
      glow.use();
      glow.tex("src", 0, frame);
      this.fullscreen();
    }
    this.mask(view);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, q.w, q.h);
    pull.use();
    pull.tex("src", 0, frame);
    pull.tex("glow", 2, this.targets.glow);
    pull.f("size", q.w, q.h);
    pull.f("wet", view.wet ?? 0);
    this.extras.forPull(pull, view);
    this.fullscreen();
    gl.disable(gl.SCISSOR_TEST);
    this.extras.keep(view);
    return this.canvas;
  }
}
