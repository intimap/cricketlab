/**
 * How smoothly the game's running, kept as it's played: for the readout in test builds (engine/frame-readout.js).
 */

/** A gap this long is a pause (ms), not a slow frame. */
const PAUSE = 1000;
/** Frames this late (ms) are seen as a stutter, and as a stop. */
const LATE = 25;
const STUCK = 50;

const empty = () => ({ frames: 0, ms: 0, work: 0, late: 0, stuck: 0, worst: 0 });
function add(to, gap, work) {
  to.frames++;
  to.ms += gap;
  to.work += work;
  if (gap > LATE) to.late++;
  if (gap > STUCK) to.stuck++;
  to.worst = Math.max(to.worst, gap);
}
const round = (v, places = 1) => Number(v.toFixed(places));

/** One line of it: how many a second, how much of each frame was the game's own work, and the share that came late. */
function told({ frames, ms, work, late, stuck, worst }) {
  if (!frames) return null;
  return {
    fps: round((frames * 1000) / ms),
    work: round(work / frames),
    late: round((late * 100) / frames),
    stuck,
    worst: Math.round(worst),
    seconds: Math.round(ms / 1000),
  };
}

export class FrameLog {
  constructor() {
    this.clear();
  }

  clear() {
    this.by = new Map();
    this.minutes = [];
    this.played = 0;
    this.recent = [];
  }

  /** A frame: `gap` ms since the last, `work` ms of it the game's own, and the `kind` of picture and its size, as words. */
  add(gap, work, kind, size) {
    if (gap > PAUSE) return;
    // (A menu may have no picture of the ground at all.)
    for (const key of size ? [kind, `${size} wide`] : [kind]) {
      if (!this.by.has(key)) this.by.set(key, empty());
      add(this.by.get(key), gap, work);
    }
    this.played += gap;
    // Minute by minute: a phone slows down as it warms up.
    add((this.minutes[Math.floor(this.played / 60000)] ??= empty()), gap, work);
    this.recent.push(gap);
    if (this.recent.length > 60) this.recent.shift();
  }

  /** Frames a second just now. */
  get fps() {
    const ms = this.recent.reduce((sum, g) => sum + g, 0);
    return ms ? Math.round((this.recent.length * 1000) / ms) : 0;
  }

  report() {
    const by = Object.fromEntries([...this.by].map(([key, one]) => [key, told(one)]));
    return { by, minutes: Array.from(this.minutes, (m) => (m ? told(m).fps : null)) };
  }
}
