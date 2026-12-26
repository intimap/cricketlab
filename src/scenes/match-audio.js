import { playSound, sfx } from "../engine/audio.js";
import { batSound, powerOf } from "./bat-sound.js";
import { PLAIN, SHOW } from "../render/review/review-times.js";

/**
 * Match contact data selects timbre here; the audio engine only synthesises voices. Bat on ball is its own
 * profile (scenes/bat-sound.js): how clean it was, how hard it left the bat, and where on the bat it hit.
 */
export function playContact(contact) {
  if (contact.kind === "gloved") return sfx.gloves();
  if (contact.kind === "padPop") {
    sfx.edge();
    return sfx.pad();
  }
  playSound(
    batSound({
      kind: contact.kind,
      quality: contact.quality,
      power: powerOf(contact.exit),
      region: contact.impact?.region,
      thickness: contact.impact?.thickness ?? 0.4,
    }),
  );
}

/** Short broadcast stings leave room for the ball sounds and crowd. */
export function playBroadcast(event) {
  const notes = {
    four: [523.25, 659.25, 783.99],
    six: [523.25, 659.25, 783.99, 1046.5],
    wicket: [392, 293.66, 196],
    review: [220, 329.63],
    verdict: [440, 554.37],
  }[event];
  if (!notes) return;
  playSound({ bus: "cues", tones: notes.map((f, i) => [f, 0.14, 0.13, "triangle", i * 0.09]) });
}

/** The three checks' answers, each a step up. */
const ANSWERS = [523.25, 659.25, 783.99];

/** An answer turning over: a tick, then its note. */
const answer = (i) => ({
  bus: "cues",
  tones: [
    [1760, 0.03, 0.08, "square"],
    [ANSWERS[i], 0.32, 0.14, "triangle", 0.03],
    [ANSWERS[i] * 2, 0.2, 0.05, "sine", 0.05],
  ],
});

/** The full show's own: the path drawn in, the scan, the hush, the ball away down the last of it, and what it did. */
function showSounds({ path }) {
  const rush = [500, 900, 1700, 2900].map((freq, i) => [0.5, freq, 1.4, 0.05 + i * 0.02, i * 0.42, 0.2]);
  const met = { hit: () => sfx.stumps(), clip: () => sfx.edge(), miss: () => sfx.throw() }[path.end];
  return [
    [SHOW.path, () => playSound({ bus: "cues", tones: [[180, 0.75, 0.1, "sawtooth", 0, 420]] })],
    [SHOW.scan, () => playSound({ bus: "cues", tones: [[2400, 0.5, 0.05, "sine", 0, -1900]], bursts: [[0.5, 5200, 1.2, 0.05]] })],
    [SHOW.scanned, () => sfx.hush()],
    [SHOW.off, () => playSound({ bursts: rush, tones: [[70, 2, 0.22, "sine", 0, 40]] })],
    [SHOW.arrives, met],
  ];
}

/** A cue this late (s) has been skipped past. */
const STALE = 0.4;

/** Cue each reveal once, from update rather than the rendering path. */
export function updateReviewAudio(scene) {
  const { cur } = scene;
  const times = cur.show ? SHOW : PLAIN;
  const cues = (cur.reviewCues ??= [
    ...times.checks.map((t, i) => [t, () => playSound(answer(i))]),
    ...(cur.show ? showSounds(cur.show) : []),
    [cur.show ? SHOW.words : PLAIN.verdict, () => playBroadcast("verdict")],
  ].sort((a, b) => a[0] - b[0]));
  while (cues.length && scene.phaseT >= cues[0][0]) {
    const [at, play] = cues.shift();
    if (scene.phaseT - at < STALE) play();
  }
}
