/**
 * The Y2K look's menu music: sixteen bars of drum and bass at 172 beats a minute, round four chords, for
 * engine/music.js to play. Written out here as notes; nothing in it is sampled or borrowed.
 */

const BAR = 16;
const BARS = 16;

/** Two bars each: A minor 9, F major 7, C major 7, G 6, as [bass note, chord notes]. */
const CHORDS = [
  [33, [57, 60, 64, 71]],
  [29, [57, 60, 64, 65]],
  [36, [55, 59, 64, 67]],
  [31, [55, 59, 62, 64]],
];
/** The break: kicks on 0 and 10, snares on 4 and 12, and quieter snares between. */
const KICKS = { 0: 0.9, 10: 0.8 };
const SNARES = { 4: 0.5, 12: 0.5, 7: 0.09, 9: 0.12, 15: 0.08 };
/** The bass's rhythm: [step, how many steps, notes up from the chord's]. */
const BASS = [
  [0, 3, 0],
  [3, 2, 0],
  [6, 3, 7],
  [11, 2, 12],
  [14, 2, 10],
];
/** The bells' rhythm in the second half: [step, which note of the chord]. */
const BELLS = [
  [0, 3],
  [3, 1],
  [6, 2],
  [10, 3],
  [13, 0],
];

function notes(step) {
  const bar = Math.floor(step / BAR);
  const s = step % BAR;
  const [root, chord] = CHORDS[Math.floor(bar / 2) % CHORDS.length];
  const out = [];
  // The drums drop out for the last bar's second half, so the loop comes back in with a thump.
  const full = !(bar === BARS - 1 && s >= 8);
  if (full && KICKS[s]) out.push({ voice: "kick", gain: KICKS[s] });
  if (SNARES[s] && (full || s >= 12)) out.push({ voice: "snare", gain: SNARES[s] });
  if (full && s % 2 === 0) out.push({ voice: "hat", gain: s % 4 === 2 ? 0.13 : 0.07, pan: 0.25, open: s === 14 });
  for (const [at, long, up] of BASS) if (at === s && full) out.push({ voice: "bass", note: root + up, steps: long, gain: 0.34 });
  if (bar % 2 === 0 && s === 0)
    chord.forEach((note, i) => out.push({ voice: "pad", note, steps: 2 * BAR, gain: 0.045, pan: (i - 1.5) * 0.3 }));
  if (bar >= BARS / 2)
    for (const [at, i] of BELLS) if (at === s) out.push({ voice: "bell", note: chord[i] + 12, steps: 4, gain: 0.1, pan: 0.5 });
  return out;
}

export const MENU_SONG = { bpm: 172, steps: BAR * BARS, notes };
