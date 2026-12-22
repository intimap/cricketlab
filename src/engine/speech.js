import { SPEECH_WORKER, VOICE_BASE, VOICE_CACHE } from "../speech/paths.js";

/**
 * Text to speech, off the main thread (src/speech/worker.js). The voice files are a one-off download kept by
 * the browser; `startSpeech` fetches them if needed (with progress) and loads the model, then `synth` turns a
 * line into samples. Requests wait in priority order, one in the worker at a time, so a big call isn't stuck
 * behind a queue of chat. Nothing here knows about cricket.
 */

let worker = null;
let status = "off"; // off | loading | ready | failed
let progress = 0;
let error = "";
let loading = null;
let nextId = 1;
const pending = []; // waiting to go to the worker: { id, text, voice, speed, priority, resolve, reject }
let inFlight = null;

export const speechStatus = () => status;
/** 0..1 through the download. */
export const speechProgress = () => progress;
export const speechError = () => error;

function pump() {
  if (inFlight || !pending.length || status !== "ready") return;
  pending.sort((a, b) => b.priority - a.priority || a.id - b.id);
  inFlight = pending.shift();
  const { id, text, voice, speed } = inFlight;
  worker.postMessage({ type: "say", id, text, voice, speed });
}

/** Download (if needed) and load the voices. Resolves true when ready, false if it failed. */
export function startSpeech() {
  if (status === "ready") return Promise.resolve(true);
  if (loading) return loading;
  status = "loading";
  progress = 0;
  error = "";
  loading = new Promise((resolve) => {
    try {
      worker = new Worker(SPEECH_WORKER, { type: "module" });
    } catch (e) {
      return fail(String(e), resolve);
    }
    worker.onerror = (e) => fail(e.message || "the speech worker didn't start", resolve);
    worker.onmessage = ({ data }) => {
      if (data.type === "progress") progress = data.total ? data.done / data.total : 0;
      else if (data.type === "ready") {
        status = "ready";
        progress = 1;
        resolve(true);
        pump();
      } else if (data.type === "failed") fail(data.error, resolve);
      else if (data.type === "audio" && inFlight?.id === data.id) {
        const job = inFlight;
        inFlight = null;
        if (data.samples) job.resolve({ samples: data.samples, rate: data.rate });
        else job.reject(new Error(data.error));
        pump();
      }
    };
    worker.postMessage({ type: "load", base: VOICE_BASE });
  });
  return loading;
}

function fail(message, resolve) {
  status = "failed";
  error = message;
  loading = null;
  worker?.terminate();
  worker = null;
  for (const job of pending.splice(0)) job.reject(new Error(message));
  inFlight = null;
  resolve(false);
}

/** Stop speaking for good this session: the worker goes, queued lines are dropped. */
export function stopSpeech() {
  worker?.terminate();
  worker = null;
  status = "off";
  loading = null;
  for (const job of pending.splice(0)) job.reject(new Error("stopped"));
  inFlight = null;
}

/**
 * A line in a voice: resolves { samples, rate }. Higher `priority` goes to the worker first. `cancel()` on
 * the returned promise drops it if it hasn't started.
 */
export function synth(text, voice, { speed = 1, priority = 0 } = {}) {
  let job;
  const promise = new Promise((resolve, reject) => {
    job = { id: nextId++, text, voice, speed, priority, resolve, reject };
  });
  pending.push(job);
  pump();
  promise.cancel = () => {
    const i = pending.indexOf(job);
    if (i >= 0) pending.splice(i, 1), job.reject(new Error("cancelled"));
  };
  promise.catch(() => {});
  return promise;
}

/** Whether the voice files are already kept in this browser (so turning voice on needs no download). */
export async function voicesInstalled() {
  try {
    if (!(await caches.has(VOICE_CACHE))) return false;
    const cache = await caches.open(VOICE_CACHE);
    const manifest = await (await cache.match(`${VOICE_BASE}manifest.json`))?.json();
    if (!manifest) return false;
    const parts = Object.values(manifest).flatMap((f) => f.parts);
    const hits = await Promise.all(parts.map((p) => cache.match(`${VOICE_BASE}${p}`)));
    return hits.every(Boolean);
  } catch {
    return false;
  }
}

/** Forget the downloaded voices (the settings' REMOVE VOICES). */
export async function removeVoices() {
  stopSpeech();
  try {
    await caches.delete(VOICE_CACHE);
  } catch {
    // Storage blocked: nothing was kept.
  }
}

/** Megabytes to download, from the manifest (null if it can't be read). */
export async function voiceDownloadSize() {
  try {
    const manifest = await (await fetch(`${VOICE_BASE}manifest.json`)).json();
    return Object.values(manifest).reduce((n, f) => n + f.stored, 0) / 1e6;
  } catch {
    return null;
  }
}
