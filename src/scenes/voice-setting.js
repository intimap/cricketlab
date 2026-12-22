import { load, save } from "../engine/storage.js";
import { keys, mouse } from "../engine/input.js";
import { startSpeech, stopSpeech, speechStatus, voicesInstalled, voiceDownloadSize, removeVoices } from "../engine/speech.js";
import { VOICE_BOX_BUTTONS } from "../render/voice-box.js";

/**
 * The commentary VOICE setting: TEXT ONLY (the default) or VOICE AND TEXT, remembered in this browser. Turning
 * it on the first time opens a box (render/voice-box.js) explaining the one-off download, with DOWNLOAD and
 * NOT NOW; if the download fails the setting stays TEXT ONLY. REMOVE VOICES forgets the downloaded files.
 */

let on = load("voice", false) === true;
let kept = false; // the voice files are in this browser (checked at start, and after a download or removal)
/** The open box: { stage: "ask" | "downloading" | "failed", sel, size } or null. */
let box = null;

export const voiceOn = () => on;
export const voicesKept = () => kept;
export const voiceBox = () => box;
export const voiceBoxOpen = () => !!box;
/** On a phone the voices may lag behind play. */
export const onPhone = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

/** The setting's label for the menus. */
export function voiceLabel() {
  if (!on) return "TEXT ONLY";
  return speechStatus() === "loading" ? "VOICE AND TEXT (LOADING)" : "VOICE AND TEXT";
}

function set(value) {
  on = value;
  save("voice", on);
  if (!on) stopSpeech();
}

async function begin() {
  box = { ...box, stage: "downloading" };
  const ok = await startSpeech();
  kept = ok || (await voicesInstalled());
  if (ok) {
    set(true);
    box = null;
  } else {
    set(false);
    box = { ...box, stage: "failed" };
  }
}

/** At start: if voice was left on, load it (no box), or fall back to text if the files have gone. */
export async function initVoice() {
  kept = await voicesInstalled();
  if (!on) return;
  if (kept && (await startSpeech())) return;
  set(false);
}

/** The menus' VOICE row was chosen: turn it off, or on (straight away if the files are here, else the box). */
export async function toggleVoice() {
  if (on) return set(false);
  if (kept) {
    set(true);
    if (!(await startSpeech())) set(false);
    return;
  }
  box = { stage: "ask", sel: 0, size: null };
  const size = await voiceDownloadSize();
  if (box) box.size = size;
}

/** REMOVE VOICES: forget the files and go back to text. */
export async function forgetVoices() {
  set(false);
  await removeVoices();
  kept = false;
}

/** The voice fell a ball behind (on a slow device): back to text, saying so. Returns the notice. */
export function voiceTooSlow() {
  set(false);
  return "VOICE OFF: THIS DEVICE CAN'T KEEP UP";
}

/** Input while the box is open (it takes all keys). */
export function updateVoiceBox() {
  if (!box) return;
  const choose = keys.pressed("Enter") || keys.pressed("Space");
  if (box.stage === "downloading") return;
  if (box.stage === "failed") {
    if (choose || keys.pressed("Escape") || mouse.pressed) box = null;
    return;
  }
  if (keys.pressed("ArrowLeft") || keys.pressed("ArrowRight") || keys.pressed("Tab")) box.sel = 1 - box.sel;
  if (keys.pressed("Escape")) return void (box = null);
  let pick = choose ? box.sel : -1;
  if (mouse.pressed) {
    const i = VOICE_BOX_BUTTONS.findIndex((b) => mouse.x >= b.x && mouse.x < b.x + b.w && mouse.y >= b.y && mouse.y < b.y + b.h);
    if (i >= 0) pick = i;
  }
  if (pick === 0) begin();
  else if (pick === 1) box = null;
}
