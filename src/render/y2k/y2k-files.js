import { MODEL_URLS } from "../../assets.js";
import { persist } from "../../engine/fetching.js";
import { readGlb } from "../../engine/glb.js";

/*! Players' bodies and heads made from Microsoft Rocketbox, Copyright (c) 2020 Microsoft, MIT licence: assets/models/ROCKETBOX-LICENSE.txt */

/** The model files (assets/models/), each fetched once however many ask, and there when they've come. */

const files = new Map();

/** A file's bytes. Built into the page (a "data:" address) they're unpacked here: some hosts won't let a page fetch those. */
async function bytesOf(url) {
  if (!url.startsWith("data:")) {
    const got = await fetch(url);
    if (!got.ok) throw new Error(`${got.status}`);
    return got.arrayBuffer();
  }
  return Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (c) => c.charCodeAt(0)).buffer;
}

const pictured = (blob) => createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });

async function read(id) {
  const { meshes, images, extras } = readGlb(await bytesOf(String(MODEL_URLS[id])));
  const names = Object.keys(images);
  const pictures = await Promise.all(names.map((name) => pictured(images[name])));
  return { meshes, extras, images: Object.fromEntries(names.map((name, i) => [name, pictures[i]])) };
}

/** File `id`: { meshes, images (as bitmaps), extras }, or null until it's here (the look has plainer shapes meanwhile). */
export function modelFile(id) {
  let file = files.get(id);
  if (!file) {
    file = { ready: null };
    files.set(id, file);
    file.done = persist(() => read(id)).then(
      (got) => (file.ready = got),
      (err) => {
        console.warn(`No ${id} models; drawing them the plain way:`, err);
        file.failed = true;
      },
    );
  }
  return file.ready;
}

/** Any that couldn't be had. */
export const modelsMissing = () => [...files.values()].some((f) => f.failed);
/** Ask for those again. */
export function retryModels() {
  for (const [id, f] of files) if (f.failed) files.delete(id);
  return loadModels();
}

/** Fetch them all ahead of time; resolves when they're here (or can't be had). */
export function loadModels() {
  for (const id of Object.keys(MODEL_URLS)) modelFile(id);
  return Promise.all([...files.values()].map((f) => f.done));
}
