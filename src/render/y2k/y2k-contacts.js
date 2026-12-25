/**
 * The soft dark patch where something stands on the ground: the shadow map (render/poster/poster.js) is too coarse for the
 * last few centimetres, and without it players seem to float.
 */

const MOST = 120;
const FLOATS = 4;
/** How far off the ground (m) a foot still darkens it. */
const REACH = 0.35;
/** Just over the turf, so it isn't lost in it. */
const LIFT = 0.012;

export const CONTACT_VERTEX = `
layout(location = 0) in vec4 spot; uniform mat4 view; out vec2 on; flat out float dark;
void main() {
  on = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; dark = spot.w;
  gl_Position = view * vec4(spot.x + on.x * spot.z, ${LIFT}, spot.y + on.y * spot.z, 1.0);
}`;
export const CONTACT_FRAGMENT = `
in vec2 on; flat in float dark; out vec4 colour;
void main() { float k = max(0.0, 1.0 - dot(on, on)); colour = vec4(0.02, 0.05, 0.03, dark * k * k); }`;

export class Contacts {
  data = new Float32Array(MOST * FLOATS);
  count = 0;

  /** Something `r` m wide at `p`, a point of the world: the higher off the ground, the fainter. */
  add(p, r, dark) {
    const near = 1 - Math.max(0, p.y) / REACH;
    if (near <= 0 || this.count >= MOST) return;
    this.data.set([p.x, p.z, r, dark * near], this.count++ * FLOATS);
  }

  clear() {
    this.count = 0;
  }

  /** Darken the ground already drawn, with `p` (the two shaders above). */
  draw(gl, p, matrix) {
    if (!this.count) return;
    if (!this.vao) {
      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);
      this.buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, FLOATS, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(0, 1);
    }
    p.use();
    p.m("view", matrix);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * FLOATS);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
}
