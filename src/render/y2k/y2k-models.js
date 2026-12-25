import { texture } from "../../engine/gl.js";
import { BONES, BONE_TEXELS, POSE_FLOATS } from "./y2k-bones.js";
import { modelFile } from "./y2k-files.js";

/**
 * The Y2K look's models on the graphics card: everyone's shirt, head, pads and so on are each one mesh from
 * assets/models/y2k-people.glb (built by tools/blender/), drawn once for all who wear it, each bent to its wearer's pose.
 * Their heads and hair are in y2k-heads.glb. What each player wears is decided in y2k-wardrobe.js.
 */
const FILES = ["y2k-people", "y2k-heads"];

/** Most poses (players and bats) and pieces in a frame. */
const POSES = 40;
const PIECES = 512;
/** Floats a piece: whose pose, which hand (-1 the left), what it's made of, how puffed out (m); its colour and one number more; its trim and another. */
const PIECE_FLOATS = 12;

export class Models {
  poses = new Float32Array(POSES * POSE_FLOATS);
  pieces = [];
  posed = 0;
  bones = null;

  constructor(gl) {
    this.gl = gl;
    for (const id of FILES) modelFile(id);
  }

  /** Are they here yet? (Until they are, the players are drawn from capsules.) */
  get ready() {
    const files = this.meshes ? [] : FILES.map(modelFile);
    if (files.length && files.every(Boolean)) this.upload(files);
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

  upload(files) {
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
    this.bones = texture(gl, BONES.length * BONE_TEXELS, POSES, { internal: gl.RGBA32F, type: gl.FLOAT });
    this.worn = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.worn);
    gl.bufferData(gl.ARRAY_BUFFER, PIECES * PIECE_FLOATS * 4, gl.DYNAMIC_DRAW);
    this.meshes = {};
    for (const { meshes, images } of files) {
      // (Only the heads have paint.)
      const [normals, masks] = [sheet(images.normals), sheet(images.masks)];
      const sheets = { normals, masks, paint: images.paint ? sheet(images.paint) : masks };
      for (const [name, mesh] of Object.entries(meshes)) this.meshes[name] = { ...this.array(mesh), sheets };
    }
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
    let worn = null;
    for (const { mesh, first, count } of this.runs) {
      if (!mesh) continue;
      if (mesh.sheets !== worn) {
        worn = mesh.sheets;
        p.tex("normals", 7, worn.normals);
        p.tex("masks", 8, worn.masks);
        p.tex("paint", 9, worn.paint);
      }
      gl.bindVertexArray(mesh.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.worn);
      for (let i = 0; i < 3; i++)
        gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, PIECE_FLOATS * 4, (first * PIECE_FLOATS + i * 4) * 4);
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.corners, gl.UNSIGNED_SHORT, 0, count);
    }
  }
}
