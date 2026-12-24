import { texture } from "../../engine/gl.js";
import { signSheet } from "./y2k-signs.js";
import { flaresFor } from "./y2k-flares.js";

/** What the Y2K look's printer (render/poster/poster.js) keeps that the poster's doesn't: the signs, the lights in the lens and the last picture, for a moving one to smear into. */
export class Extras {
  constructor(gl, q, map) {
    Object.assign(this, { gl, q, map });
    this.signs = signSheet(gl);
    // (The canvas has no see-through part, so neither may this.)
    this.last = texture(gl, q.w, q.h, { internal: gl.RGB8, format: gl.RGB, linear: true });
    this.smeared = false;
  }

  /** For whatever draws the ground. */
  forScenery(p) {
    p.tex("signs", 6, this.signs);
  }

  /** For the last pass: `view.smear` is how much of the last picture stays (0..1). */
  forPull(p, view) {
    p.v4s("flares", flaresFor(view, this.map, view.tilt));
    p.tex("last", 7, this.last);
    p.f("smear", this.smeared ? (view.smear ?? 0) : 0);
  }

  /** After it: keep the picture, if the next might want it. */
  keep(view) {
    this.smeared = !!view.smear;
    if (!view.smear) return;
    const { gl, q } = this;
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, this.last);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, q.w, q.h);
  }
}
