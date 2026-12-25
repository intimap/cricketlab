import { texture } from "../../engine/gl.js";
import { depthTarget, depthTexture } from "./poster-buffers.js";

/** Samples a pixel, so no edge of a player or a building shows steps. */
const SAMPLES = 4;
/** The glow's picture is this many times smaller each way. */
const GLOW = 4;

/**
 * Everything the printer (poster.js) draws to that's as big as the picture, made for a size and thrown away together
 * when that changes (engine/pace.js).
 */
export class Targets {
  textures = [];
  buffers = [];
  renderbuffers = [];

  constructor(gl, w, h, { glow = false } = {}) {
    Object.assign(this, { gl, w, h });
    this.frame = this.sheetOf(w, h);
    this.scene = this.into(w, h, [this.frame], this.depths(w, h));
    /** Drawn to first, many samples a pixel, then smoothed into `frame` (or a view's kept sheet). */
    this.smooth = this.sampled(w, h, 1);
    if (glow) {
      const [gw, gh] = [Math.ceil(w / GLOW), Math.ceil(h / GLOW)];
      this.glow = this.sheetOf(gw, gh);
      this.glowing = this.into(gw, gh, [this.glow], this.depths(gw, gh));
    }
  }

  sheetOf(w, h) {
    const t = texture(this.gl, w, h, { linear: true });
    this.textures.push(t);
    return t;
  }

  depths(w, h) {
    const t = depthTexture(this.gl, w, h);
    this.textures.push(t);
    return t;
  }

  into(w, h, colours, depth) {
    const t = depthTarget(this.gl, w, h, colours, depth);
    this.buffers.push(t.f);
    return t;
  }

  /** A many-sampled target with `n` pictures and its depths. */
  sampled(w, h, n) {
    const { gl } = this;
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    const held = [];
    for (let i = 0; i <= n; i++) {
      const r = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, SAMPLES, i < n ? gl.RGBA8 : gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, i < n ? gl.COLOR_ATTACHMENT0 + i : gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r);
      held.push(r);
    }
    const all = Array.from({ length: n }, (_, i) => gl.COLOR_ATTACHMENT0 + i);
    gl.drawBuffers(all);
    this.renderbuffers.push(...held);
    this.buffers.push(f);
    const bind = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.viewport(0, 0, w, h);
    };
    const free = () => {
      gl.deleteFramebuffer(f);
      for (const r of held) gl.deleteRenderbuffer(r);
      this.buffers = this.buffers.filter((b) => b !== f);
      this.renderbuffers = this.renderbuffers.filter((r) => !held.includes(r));
    };
    return { f, bind, free, all };
  }

  /** What's been drawn in many samples, smoothed into the frame. */
  settle() {
    const { gl, w, h } = this;
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.smooth.f);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.scene.f);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }

  /** Room for a view's scenery to be kept: as it is, in shadow, and how far off it is. */
  sheet(h) {
    const [plain, inShadow, depth] = [this.sheetOf(this.w, h), this.sheetOf(this.w, h), this.depths(this.w, h)];
    return { plain, inShadow, depth, h, target: this.into(this.w, h, [plain, inShadow], depth) };
  }

  /** Print into a kept sheet with `draw`, many samples a pixel: only done once a view, so they're not kept. */
  printSheet(sheet, draw) {
    const { gl, w } = this;
    const { h, target } = sheet;
    const fine = this.sampled(w, h, 2);
    fine.bind();
    draw();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fine.f);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target.f);
    for (const [i, at] of fine.all.entries()) {
      gl.readBuffer(at);
      gl.drawBuffers(fine.all.map((a, k) => (k === i ? a : gl.NONE)));
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | (i ? 0 : gl.DEPTH_BUFFER_BIT), gl.NEAREST);
    }
    gl.drawBuffers(fine.all);
    fine.free();
  }

  free() {
    const { gl } = this;
    for (const t of this.textures) gl.deleteTexture(t);
    for (const f of this.buffers) gl.deleteFramebuffer(f);
    for (const r of this.renderbuffers) gl.deleteRenderbuffer(r);
  }
}
