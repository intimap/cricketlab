/**
 * The speech worker: downloads the voice files once (kept in the browser's Cache Storage, so later visits
 * and offline play skip the download), loads Piper and the pronouncing dictionary, then turns text into
 * samples off the main thread so the game never stalls while a line is synthesised.
 *
 * Messages in:  { type: "load", base }  then  { type: "say", id, text, voice, speed }
 * Messages out: { type: "progress", done, total }, { type: "ready", rate }, { type: "failed", error },
 *               { type: "audio", id, samples, rate } (samples transferred)
 */
import { parseCmudict, phonemize } from "./phonemize.js";
import { loadOrt, loadPiper } from "./piper.js";
import { VOICE_CACHE } from "./paths.js";

let piper = null;
let dict = null;

async function fetchPart(cache, url) {
  const hit = await cache.match(url);
  if (hit) return hit.arrayBuffer();
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} on ${url}`);
  const bytes = await res.arrayBuffer();
  await cache.put(url, new Response(bytes)).catch(() => {});
  return bytes;
}

/** Every file in the manifest: parts joined, then gunzipped. Reports bytes as they arrive. */
async function download(base) {
  const cache = await caches.open(VOICE_CACHE);
  // The list of parts: fresh when online, the kept copy when not.
  const url = `${base}manifest.json`;
  const fresh = await fetch(url, { cache: "no-cache" }).catch(() => null);
  if (fresh?.ok) await cache.put(url, fresh.clone()).catch(() => {});
  const manifest = await (fresh?.ok ? fresh : await cache.match(url))?.json();
  if (!manifest) throw new Error("voice files unreachable");
  const total = Object.values(manifest).reduce((n, f) => n + f.stored, 0);
  let done = 0;
  const files = {};
  for (const [name, file] of Object.entries(manifest)) {
    const parts = [];
    for (const part of file.parts) {
      const bytes = await fetchPart(cache, `${base}${part}`);
      parts.push(bytes);
      done += bytes.byteLength;
      postMessage({ type: "progress", done, total });
    }
    const joined = new Blob(parts);
    files[name] = await new Response(joined.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  return files;
}

async function load(base) {
  const files = await download(base);
  const text = (name) => new TextDecoder().decode(files[name]);
  const ort = await loadOrt(`${base}ort.wasm.min.mjs`, `${base}ort-wasm-simd-threaded.mjs`, files["ort-wasm-simd-threaded.wasm"]);
  dict = parseCmudict(text("cmudict.dict"));
  piper = await loadPiper(ort, files["piper.onnx"], text("piper.json"));
  postMessage({ type: "ready", rate: piper.rate });
}

/** Loud enough to sit over the crowd: peak at 0.9, whatever the speaker's own level. */
function normalised(samples) {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const out = new Float32Array(samples.length);
  const gain = peak > 0 ? 0.9 / peak : 1;
  for (let i = 0; i < samples.length; i++) out[i] = samples[i] * gain;
  return out;
}

// One message at a time: synthesis is the slow part, and the main thread already sends in priority order.
let chain = Promise.resolve();
onmessage = ({ data }) => {
  chain = chain.then(async () => {
    try {
      if (data.type === "load") await load(data.base);
      else if (data.type === "say") {
        const samples = normalised(await piper.speak(phonemize(data.text, dict), data.voice, data.speed));
        postMessage({ type: "audio", id: data.id, samples, rate: piper.rate }, [samples.buffer]);
      }
    } catch (e) {
      postMessage({ type: data.type === "say" ? "audio" : "failed", id: data.id, error: String(e?.message ?? e) });
    }
  });
};
