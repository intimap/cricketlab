import { CORNER_FLOATS } from "../poster/scenery.js";
import { faceArray } from "../poster/poster-buffers.js";
import { Crowd, groupsOf } from "./y2k-crowd.js";
import { texture } from "../../engine/gl.js";
import { signSheet } from "./y2k-signs.js";
import { flaresFor } from "./y2k-flares.js";

/** Nobody stirring: for their shadows. */
const STILL = { clock: 0, excited: 0, wave: [0, 0] };

/** What the printer (render/poster/poster.js) also keeps: the signs, the lights in the lens and the last picture, for a moving one to smear into. */
export class Extras {
  constructor(gl, q, map) {
    Object.assign(this, { gl, q, map });
    this.signs = signSheet(gl);
    /** Where the crowd's thickest, for a camera to look at. */
    this.groups = [];
  }

  /** The last picture, as big as the picture is now. */
  fit() {
    const { gl, q } = this;
    if (this.last) gl.deleteTexture(this.last);
    // (The canvas has no see-through part, so neither may this.)
    this.last = texture(gl, q.w, q.h, { internal: gl.RGB8, format: gl.RGB, linear: true });
    this.smeared = false;
  }

  /** The people in the ground, who move: `fans` and `slopes` from the scenery, `models` (y2k-buildings.js) to draw them with. */
  raise({ fans, slopes }, models) {
    const { gl } = this;
    this.crowd = fans.length && models ? new Crowd(gl, models, fans) : null;
    this.groups = this.crowd ? groupsOf(fans) : [];
    this.slopes = slopes?.length ? { vao: faceArray(gl, slopes), corners: slopes.length / CORNER_FLOATS } : null;
  }

  /** Draw them: `told(program)` gets a program ready with the view and the light. `folk` draws the figures, `flat` the painted seats; `seen`: the camera's { matrix, turned }. */
  drawCrowd(told, folk, flat, life = STILL, seen = null) {
    const { clock, excited, wave } = life;
    const { gl, crowd, slopes } = this;
    if (slopes) {
      told(flat);
      flat.f("life", clock, excited, ...wave);
      flat.i("kind", 0);
      gl.bindVertexArray(slopes.vao);
      gl.drawArrays(gl.TRIANGLES, 0, slopes.corners);
    }
    if (!crowd) return;
    told(folk);
    folk.f("life", clock, excited, ...wave);
    crowd.draw(life, seen);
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
