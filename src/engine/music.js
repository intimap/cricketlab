import { holdGain } from "./audio-synth.js";

/**
 * Plays a looping song from its notes, on the audio engine's music channel (engine/audio.js musicOut): a step
 * sequencer that books each note a little ahead on the audio clock, so a slow frame doesn't trip the beat.
 *
 * song: { bpm, steps (in the whole loop, four to a beat), notes(step) => [{ voice, note (MIDI), steps (long), gain, pan }] }.
 */

/** How far ahead notes are booked (s): longer than any frame the game should have. */
const AHEAD = 0.25;
/** The notes are written quiet, to mix cleanly; this brings the song up to the game's other sounds. */
const LOUD = 1.9;
const hertz = (note) => 440 * 2 ** ((note - 69) / 12);

let playing = null;

/** Bring the song in (or let it carry on). Does nothing until the player's first key or tap starts the sound. */
export function playSong(song, out) {
  if (!out || playing) return;
  const gain = out.ac.createGain();
  gain.gain.setValueAtTime(0, out.ac.currentTime);
  gain.gain.linearRampToValueAtTime(LOUD, out.ac.currentTime + 1.2);
  gain.connect(out.bus);
  playing = { song, ...out, gain, step: 0, next: out.ac.currentTime + 0.08 };
}

/** Fade it out over `time` s. */
export function stopSong(time = 0.8) {
  if (!playing) return;
  const { gain, ac } = playing;
  playing = null;
  holdGain(gain.gain, ac.currentTime);
  gain.gain.linearRampToValueAtTime(0, ac.currentTime + time);
  setTimeout(() => gain.disconnect(), time * 1000 + 400);
}

export const songPlaying = () => playing !== null;

/** Each frame: book the notes coming up. */
export function tickSong() {
  if (!playing || playing.ac.state !== "running") return;
  const { song, ac } = playing;
  const step = 60 / song.bpm / 4;
  // Back from a hidden tab: carry on from here rather than play all that was missed at once.
  if (playing.next < ac.currentTime) {
    const missed = Math.ceil((ac.currentTime - playing.next) / step);
    playing.step += missed;
    playing.next += missed * step;
  }
  while (playing.next < ac.currentTime + AHEAD) {
    for (const n of song.notes(playing.step % song.steps))
      VOICES[n.voice](playing, playing.next, { ...n, long: (n.steps ?? 1) * step });
    playing.step++;
    playing.next += step;
  }
}

/** A gain that comes up in `attack` s and dies away by `long`, panned; whatever feeds it is let go when `source` ends. */
function envelope({ ac, gain: out }, source, t, { gain, pan = 0 }, attack, long) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0005, t + long);
  g.gain.linearRampToValueAtTime(0, t + long + 0.01);
  const p = ac.createStereoPanner();
  p.pan.value = pan;
  g.connect(p);
  p.connect(out);
  source.onended = () => p.disconnect();
  return g;
}

function run(source, t, long) {
  source.start(t);
  source.stop(t + long + 0.02);
}

function hiss(m, t, n, type, frequency, long) {
  const source = m.ac.createBufferSource();
  source.buffer = m.white;
  const filter = m.ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  source.connect(filter);
  filter.connect(envelope(m, source, t, n, 0.001, long));
  source.start(t, Math.random());
  source.stop(t + long + 0.02);
}

/** A saw or two through a filter that closes from `open` to `shut` Hz. */
function saws(m, t, n, { detune, open, shut, attack, type = "sawtooth", q = 1 }) {
  const filter = m.ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = q;
  filter.frequency.setValueAtTime(open, t);
  filter.frequency.exponentialRampToValueAtTime(shut, t + n.long);
  detune.forEach((cents, i) => {
    const osc = m.ac.createOscillator();
    osc.type = type;
    osc.frequency.value = hertz(n.note);
    osc.detune.value = cents;
    osc.connect(filter);
    if (!i) filter.connect(envelope(m, osc, t, n, attack, n.long));
    run(osc, t, n.long);
  });
}

const VOICES = {
  kick(m, t, n) {
    const osc = m.ac.createOscillator();
    osc.frequency.setValueAtTime(170, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.07);
    osc.connect(envelope(m, osc, t, n, 0.001, 0.2));
    run(osc, t, 0.2);
  },
  snare(m, t, n) {
    hiss(m, t, n, "highpass", 1400, 0.15);
    const osc = m.ac.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(170, t + 0.08);
    osc.connect(envelope(m, osc, t, n, 0.001, 0.11));
    run(osc, t, 0.11);
  },
  hat: (m, t, n) => hiss(m, t, n, "highpass", 8000, n.open ? 0.12 : 0.035),
  bass(m, t, n) {
    saws(m, t, { ...n, gain: n.gain * 0.45 }, { detune: [-14, 14], open: 620, shut: 160, attack: 0.006, q: 4 });
    saws(m, t, n, { detune: [0], open: 400, shut: 300, attack: 0.006, type: "sine" });
  },
  pad: (m, t, n) => saws(m, t, n, { detune: [-9, 8], open: 700, shut: 1900, attack: 0.35 }),
  bell(m, t, n) {
    for (const [late, share] of [
      [0, 1],
      [3, 0.45],
      [6, 0.2],
    ]) {
      const echo = { ...n, gain: n.gain * share, pan: (n.pan ?? 0) * (late % 2 ? -1 : 1) };
      saws(m, t + (late * 15) / m.song.bpm, echo, { detune: [0], open: 3200, shut: 900, attack: 0.002, type: "triangle" });
    }
  },
};
