/** Reads a .glb (glTF 2.0, one file): its meshes' lists of numbers and its pictures. Only what a game's model needs. */

const LIST = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const JSON_CHUNK = 0x4e4f534a;

/**
 * { meshes: { name: { count, index, attributes: { POSITION: { data, size, type, normalized, stride } … } } },
 * images: { name: Blob }, extras } from the file's bytes.
 */
export function readGlb(bytes) {
  const head = new DataView(bytes);
  if (head.getUint32(0, true) !== 0x46546c67) throw new Error("Not a .glb");
  let doc = null;
  let blob = 0;
  for (let at = 12; at < bytes.byteLength; ) {
    const long = head.getUint32(at, true);
    if (head.getUint32(at + 4, true) === JSON_CHUNK)
      doc = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, at + 8, long)));
    else blob = at + 8;
    at += 8 + long;
  }
  const list = (i) => {
    const { bufferView, componentType: type, count, type: kind, normalized = false, byteOffset = 0 } = doc.accessors[i];
    const view = doc.bufferViews[bufferView];
    const size = SIZE[kind];
    const List = LIST[type];
    const stride = view.byteStride ?? size * List.BYTES_PER_ELEMENT;
    const data = new List(bytes, blob + (view.byteOffset ?? 0) + byteOffset, (stride / List.BYTES_PER_ELEMENT) * count);
    return { data, size, type, normalized, stride, count };
  };
  const meshes = {};
  for (const { name, primitives } of doc.meshes) {
    const [{ attributes, indices }] = primitives;
    const lists = Object.fromEntries(Object.entries(attributes).map(([key, i]) => [key, list(i)]));
    meshes[name] = { attributes: lists, index: list(indices).data, count: lists.POSITION.count };
  }
  const images = {};
  for (const { name, bufferView, mimeType } of doc.images ?? []) {
    const { byteOffset = 0, byteLength } = doc.bufferViews[bufferView];
    images[name] = new Blob([new Uint8Array(bytes, blob + byteOffset, byteLength)], { type: mimeType });
  }
  return { meshes, images, extras: doc.extras ?? {} };
}
