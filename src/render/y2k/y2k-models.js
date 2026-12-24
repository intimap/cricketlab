import { texture } from "../../engine/gl.js";
import { readGlb } from "../../engine/glb.js";
import { MODEL_URLS } from "../../assets.js";
import { BONES, BONE_TEXELS, POSE_FLOATS } from "./y2k-bones.js";

/**
 * The Y2K look's models on the graphics card: everyone's shirt, head, pads and so on are each one mesh from
 * assets/models/y2k-people.glb (built by tools/blender/), drawn once for all who wear it, each bent to its wearer's pose.
 * What each player wears is decided in y2k-wardrobe.js.
 */

/** Most poses (players and bats) and pieces in a frame. */
const POSES = 40;
const PIECES = 512;
/** Floats a piece: whose pose, which hand (-1 the left), what it's made of, how puffed out (m); its colour and one number more; its trim and another. */
const PIECE_FLOATS = 12;

/** A file's bytes. Built into the page (a "data:" address) they're unpacked here: some hosts won't let a page fetch those. */
async function bytesOf(url) {
  if (!url.startsWith("data:")) return (await fetch(url)).arrayBuffer();
  return Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (c) => c.charCodeAt(0)).buffer;
}

let file = null;
/** The file, fetched once for all: null until it's here. */
function modelFile() {
  if (file) return file.ready;
  file = { ready: null };
  const pictured = (blob) => createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  file.done = bytesOf(String(MODEL_URLS["y2k-people"]))
    .then(async (bytes) => {
      const { meshes, images } = readGlb(bytes);
      const [normals, masks] = await Promise.all([pictured(images.normals), pictured(images.masks)]);
      file.ready = { meshes, normals, masks };
    })
    .catch((err) => console.warn("No player models; drawing them the plain way:", err));
  return null;
}
/** Fetch the models ahead of time; resolves when they're here (or can't be had). */
export const loadModels = () => {
  modelFile();
  return file.done;
};

export class Models {
  poses = new Float32Array(POSES * POSE_FLOATS);
  pieces = [];
  posed = 0;
  bones = null;

  constructor(gl) {
    this.gl = gl;
    modelFile();
  }

  /** Are they here yet? (Until they are, the players are drawn from capsules.) */
  get ready() {
    if (!this.meshes && modelFile()) this.upload(modelFile());
    return !!this.meshes;
  }

  clear() {
    this.pieces.length = 0;
    this.posed = 0;
  }

  /** Room for another pose: { list, at, row }, to be filled by y2k-bones.js writePose; null when there's none left. */
  pose() {
    if (this.posed >= POSES) return null;
    const row = this.posed++;
    return { list: this.poses, at: row * POSE_FLOATS, row };
  }

  /** Put a mesh on pose `row`: `made` what of (MADE in y2k-model-shader.js), its colour and trim ([r, g, b]). */
  wear(mesh, row, made, rgb, trim, { left = false, puff = 0, more = 0, other = 0 } = {}) {
    if (this.pieces.length < PIECES)
      this.pieces.push({ mesh, data: [row, left ? -1 : 1, made, puff, ...rgb, more, ...trim, other] });
  }

  upload({ meshes, normals, masks }) {
    const { gl } = this;
    const sheet = (picture) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      // Smaller than this the parts, side by side on the sheet, would run into each other.
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 3);
      return t;
    };
    this.normals = sheet(normals);
    this.masks = sheet(masks);
    this.bones = texture(gl, BONES.length * BONE_TEXELS, POSES, { internal: gl.RGBA32F, type: gl.FLOAT });
    this.worn = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.worn);
    gl.bufferData(gl.ARRAY_BUFFER, PIECES * PIECE_FLOATS * 4, gl.DYNAMIC_DRAW);
    this.meshes = {};
    for (const [name, mesh] of Object.entries(meshes)) this.meshes[name] = this.array(mesh);
    gl.bindVertexArray(null);
  }

  array({ attributes, index }) {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    ["POSITION", "NORMAL", "TEXCOORD_0", "JOINTS_0", "WEIGHTS_0"].forEach((key, slot) => {
      const { data, size, type, normalized, stride } = attributes[key];
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, type, normalized, stride, 0);
    });
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(5 + i);
      gl.vertexAttribDivisor(5 + i, 1);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    return { vao, corners: index.length };
  }

  /** Send this frame's poses and pieces over, the pieces sorted by mesh. */
  send() {
    if (!this.ready || !this.pieces.length) return (this.runs = []);
    const { gl, pieces } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.bones);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BONES.length * BONE_TEXELS, this.posed, gl.RGBA, gl.FLOAT, this.poses);
    const byMesh = new Map();
    for (const { mesh, data } of pieces) byMesh.set(mesh, [...(byMesh.get(mesh) ?? []), data]);
    this.runs = [];
    let first = 0;
    for (const [mesh, list] of byMesh) {
      this.runs.push({ mesh: this.meshes[mesh], first, count: list.length });
      first += list.length;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.worn);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([...byMesh.values()].flat(2)));
    return this.runs;
  }

  /** Draw them with `p`, already told about the view and the light. */
  draw(p) {
    if (!this.runs?.length) return;
    const { gl } = this;
    p.tex("poses", 6, this.bones);
    p.tex("normals", 7, this.normals);
    p.tex("masks", 8, this.masks);
    for (const { mesh, first, count } of this.runs) {
      if (!mesh) continue;
      gl.bindVertexArray(mesh.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.worn);
      for (let i = 0; i < 3; i++)
        gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, PIECE_FLOATS * 4, (first * PIECE_FLOATS + i * 4) * 4);
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.corners, gl.UNSIGNED_SHORT, 0, count);
    }
  }
}
