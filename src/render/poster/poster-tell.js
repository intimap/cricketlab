import { texture } from "../../engine/gl.js";
import { LANE } from "../../sim/net-lane.js";
import { unit } from "./lens.js";
import { tellStrip } from "./pitch-print.js";

/** What the poster's printer (poster.js, `poster`) tells its programs before they draw: the light, the inks, the ground. */

/** Trees past this are printed in the distant inks: from the close view, and from above. */
const FAR = { close: 95, moving: 135 };
/**
 * Which way the light comes from, by the time of day: always the camera's left, where the sun is printed, and a
 * little behind it, so the players' own colours show on the side we see.
 */
const LIGHT_HEIGHT = { midday: 1.25, afternoon: 0.68, evening: 0.42, night: 0.85 };
export const lightFor = (time, way) => unit([-0.82 * way, LIGHT_HEIGHT[time] ?? 0.6, -0.3 * way]);

/** Tell a program that draws the ground about the view, the light and the state of the pitch. */
export function telling(poster, p, view, matrix) {
  solid(poster, p);
  printing(poster, p, view);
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
  poster.extras?.forScenery(p);
  tellStrip(p, view.pitch);
  p.f("covered", view.covered ? 1 : 0);
  const { shore, paved, lanes } = poster.ground;
  p.f("lanes", ...(lanes ? [LANE.half * 2, lanes.left, lanes.right] : [0, 0, 0]));
  const a = ((shore?.bearing ?? 0) * Math.PI) / 180;
  const way = view.turned ? -1 : 1;
  p.f("shore", Math.sin(a) * way, Math.cos(a) * way, shore?.sand ?? 0, shore?.sea ?? 0);
  p.f("paved", paved ? 1 : 0);
  p.f("cutaway", view.moving && view.above ? poster.cutaway : 0);
}

/** Start on a program that draws solid shapes. Always with the shapes' texture, which it mustn't be without. */
export function solid(poster, p) {
  p.use();
  p.tex("shapes", 5, poster.shapes);
  p.i("melting", p === poster.programs.depth ? 1 : 2);
  return p;
}

/** What every inked surface needs to know: the inks, the light and both shadow maps. */
export function printing(poster, p, view) {
  const { eye } = view.camera;
  p.v3s("inks", view.inks.floats);
  p.f("light", ...lightFor(view.time, view.way));
  p.f("soft", view.inks.soft);
  p.f("lampsLit", view.time === "night" ? 1 : 0);
  p.f("farFrom", view.moving ? FAR.moving : FAR.close);
  p.f("eye", eye.x, eye.y, eye.z);
  p.tex("shadows", 3, poster.shadowMap);
  p.tex("ground", 4, poster.groundMap);
  p.m("lightView", poster.lightView);
  p.m("groundView", poster.groundView);
}

/** Paint a canvas over the ground printed so far, leaving the depths alone so the players still go in front. */
export function layMarks(poster, canvas) {
  const { gl } = poster;
  const { marks } = poster.programs;
  poster.markSheet ??= texture(gl, 1, 1, { linear: true });
  marks.use();
  marks.tex("src", 0, poster.markSheet);
  gl.activeTexture(gl.TEXTURE0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  poster.fullscreen();
  gl.disable(gl.BLEND);
  gl.enable(gl.DEPTH_TEST);
}
