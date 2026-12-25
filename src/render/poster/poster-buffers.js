import { target, texture } from "../../engine/gl.js";
import { CAPSULE_FLOATS } from "./solids.js";
import { CORNER_FLOATS } from "./scenery.js";

/** The printer's textures and lists of shapes on the graphics card (poster.js). */

/** A texture of depths; with `compare`, one the shaders ask "is this nearer?" (a shadow map). */
export function depthTexture(gl, w, h, compare = false) {
  const opts = { internal: gl.DEPTH_COMPONENT24, format: gl.DEPTH_COMPONENT, type: gl.UNSIGNED_INT, linear: compare };
  const t = texture(gl, w, h, opts);
  if (compare) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  return t;
}

/** Somewhere to draw to with its own depths: into `colours`, or depths alone. */
export function depthTarget(gl, w, h, colours, depth) {
  const t = target(gl, w, h, colours);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  if (!colours.length) gl.drawBuffers([gl.NONE]);
  return t;
}

function attribute(gl, i, n, stride, at, each = 0) {
  gl.enableVertexAttribArray(i);
  gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, at * 4);
  gl.vertexAttribDivisor(i, each);
}

function fill(gl, data, usage) {
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, data, usage);
  return b;
}

/** Flat faces, as poster-ground.js lists them. */
export function faceArray(gl, data) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  fill(gl, data, gl.STATIC_DRAW);
  attribute(gl, 0, 3, CORNER_FLOATS, 0);
  attribute(gl, 1, 3, CORNER_FLOATS, 3);
  attribute(gl, 2, 4, CORNER_FLOATS, 6);
  return vao;
}

/** Have the array of capsules in use start at the one numbered `first`. */
export function fromCapsule(gl, first) {
  // Where it is, its colour and its way (3 to 6), then who it melts into (8).
  [3, 4, 5, 6, 8].forEach((slot, i) => attribute(gl, slot, 4, CAPSULE_FLOATS, first * CAPSULE_FLOATS + i * 4, 1));
}

/** Capsules (solids.js): one mesh drawn many times, a line of `data` each. */
/** `shared`: the buffer of another array of the same capsules, to draw them with this mesh instead. */
export function capsuleArray(gl, mesh, data, usage, shared = null) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  fill(gl, mesh.corners, gl.STATIC_DRAW);
  attribute(gl, 7, 4, 4, 0);
  const buffer = shared ?? fill(gl, data, usage);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  fromCapsule(gl, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
  return { vao, buffer, corners: mesh.index.length };
}
