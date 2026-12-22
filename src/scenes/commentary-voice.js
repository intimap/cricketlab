import { synth, speechStatus } from "../engine/speech.js";
import { playSpeech, audioTime } from "../engine/audio.js";
import { STOCK_CALLS } from "../sim/booth-beats.js";
import { voiceOn, voiceTooSlow } from "./voice-setting.js";

/**
 * The commentary spoken (VOICE AND TEXT): what the caller says on the HUD line (scene.callLine) and the box's
 * remarks (scene.booth), as scenes/booth-beats.js puts them up, voiced in each commentator's own voice.
 *   - Big calls (a wicket, a boundary, the umpire's decision) cut in over anything.
 *   - The ball's call comes next: it cuts off chat, and waits for the call (or day's event) before it.
 *   - Chat waits for a gap, and is dropped if it can't start within 3 s of being shown.
 *   - Never more than a ball behind: when the bowler runs in, the chat about the last ball goes, and so does
 *     any call still unsaid after LATE seconds; if that happens twice running, this device can't keep up and
 *     the voice turns off (saying so).
 * The words on screen are unchanged. Presentation only.
 */

/** Each commentator's Piper speaker (en_GB VCTK) and pace: Ashby, Bramley, Hale (sim/commentators.js). */
export const VOICES = [
  { voice: "p274", speed: 1 },
  { voice: "p227", speed: 1.05 },
  { voice: "p302", speed: 0.95 },
];
const RANK = { big: 3, call: 2, event: 1.5, chat: 1 };
/** Seconds chat (or a day's event) may wait for a gap before it's dropped. */
const WAIT = { chat: 3, event: 6 };
/** Seconds a call can wait to be said before it's a ball behind. */
const LATE = 4;
/** The box re-files remarks it hasn't said yet as new ones: the same words within this many seconds are one. */
const REPEAT = 30;
/** Lines already rendered, by voice and text; the stock calls stay, the rest are the most recent. */
const rendered = new Map();
const RECENT = 40;
let stocked = false;

const keyOf = (who, text) => `${who}|${text}`;

function render(who, text, priority, keep = false) {
  const key = keyOf(who, text);
  const hit = rendered.get(key);
  if (hit) return hit.audio ?? hit.job;
  const { voice, speed } = VOICES[who] ?? VOICES[0];
  const job = synth(text, voice, { speed, priority });
  const entry = { job, keep, audio: null };
  rendered.set(key, entry);
  job.then(
    (audio) => (entry.audio = audio),
    () => rendered.delete(key),
  );
  // Forget the oldest lines that aren't stock.
  const loose = [...rendered].filter(([, e]) => !e.keep);
  for (const [k] of loose.slice(0, Math.max(0, loose.length - RECENT))) rendered.delete(k);
  return job;
}

/** The short outcome calls in all three voices, at the lowest priority, so FOUR! never waits. */
function stock() {
  if (stocked) return;
  stocked = true;
  for (const text of STOCK_CALLS) VOICES.forEach((_, who) => render(who, text, -1, true));
}

function state(scene) {
  scene.voice ??= {
    items: [],
    seen: new WeakSet(),
    heard: new Map(),
    line: null,
    said: "",
    phase: null,
    behind: 0,
    playing: null,
  };
  return scene.voice;
}

/** What's new in the caller's line: the words added to his sentence, or the whole of a new one. */
function added(prev, text) {
  const base = prev.replace(/ --$/, "");
  const rest = prev && text.startsWith(base) ? text.slice(base.length) : text;
  return /[A-Z0-9]/i.test(rest) ? rest.replace(/^[\s.,-]+/, "").trim() : "";
}

/** Seconds after which an unsaid piece of the caller's sentence is stale once the next piece arrives. */
const STALE = 1.5;

function enqueue(st, item) {
  item.rank = RANK[item.kind];
  // The caller has moved on: a piece of his sentence still unsaid is old news (the next piece says what matters).
  if (item.rank >= 2) st.items = st.items.filter((i) => i.kind !== "call" || i.at > item.at - STALE);
  const audio = render(item.who, item.text, item.rank);
  if (audio.samples) item.audio = audio;
  else audio.then((a) => (item.audio = a)).catch(() => (item.dead = true));
  st.items.push(item);
}

function stopAll(st) {
  st.playing?.handle.stop();
  st.playing = null;
  st.items = [];
}

/** Each frame of a match: notice new words on screen, and start the next line when its turn comes. */
export function updateVoice(scene) {
  const st = state(scene);
  if (!voiceOn() || speechStatus() !== "ready" || scene.nets) {
    if (st.playing || st.items.length) stopAll(st);
    return;
  }
  stock();
  const now = scene.now;

  // The bowler runs in: the last ball's chat goes, and any call still unsaid after LATE seconds.
  if (scene.phase === "runup" && st.phase !== "runup") {
    const late = st.items.filter((i) => (i.kind === "call" || i.kind === "big") && now - i.at > LATE);
    st.behind = late.length ? st.behind + 1 : 0;
    if (st.behind >= 2) {
      stopAll(st);
      scene.flash(voiceTooSlow());
      return;
    }
    st.items = st.items.filter((i) => i.kind === "event" || ((i.kind === "call" || i.kind === "big") && !late.includes(i)));
  }
  st.phase = scene.phase;

  // The caller's line: speak what's been added to it.
  const line = scene.callLine;
  if (line && line !== st.line) {
    const text = added(st.line?.who === line.who ? st.said : "", line.text);
    st.line = line;
    st.said = line.text;
    if (text) enqueue(st, { who: line.who, text, kind: line.big ? "big" : "call", at: line.t0 ?? now });
  }
  // The box's remarks, as they're scheduled (rendering starts now, ahead of their turn).
  for (const call of scene.booth ?? []) {
    if (st.seen.has(call)) continue;
    st.seen.add(call);
    const key = keyOf(call.who, call.text);
    if (now - (st.heard.get(key) ?? -Infinity) < REPEAT) continue;
    st.heard.set(key, now);
    const kind = call.event ? "event" : "chat";
    enqueue(st, { who: call.who, text: call.text, kind, at: call.t0, until: call.t0 + WAIT[kind] });
  }

  // Lines whose chance has gone.
  st.items = st.items.filter((i) => !i.dead && !(i.until !== undefined && now > i.until));
  const playing = st.playing && audioTime() < st.playing.handle.ends ? st.playing : null;
  const ready = st.items.filter((i) => i.audio && now >= i.at).sort((a, b) => b.rank - a.rank || a.at - b.at);
  const next = ready[0];
  if (!next) return void (st.playing = playing);
  // A call waits for the line in front of it, unless that's chat (or it's a big call, which cuts in).
  const cut = playing && (next.kind === "big" ? playing.item.kind !== "big" : next.rank >= 2 && playing.item.kind === "chat");
  if (playing && !cut) return;
  // A call must go in order: nothing jumps a call that's still being rendered.
  const waiting = st.items.find((i) => (i.kind === "call" || i.kind === "big") && !i.audio && i.at <= next.at);
  if (waiting && next.kind !== "big" && waiting !== next) return;
  playing?.handle.stop();
  st.items = st.items.filter((i) => i !== next);
  const handle = playSpeech(next.audio.samples, next.audio.rate);
  st.playing = handle ? { handle, item: next } : null;
}
