/**
 * How big a picture this machine can draw smoothly: smaller when frames come late, bigger again when there's been time to
 * spare. It's told the time between frames, the only thing that counts the graphics card's work too.
 */

/** Frames left out after a change, then frames timed (ms) before deciding. */
const SETTLE = 15;
const SAMPLE = 45;
/** Slower than this on average, it's too much; quicker than this, there may be room for more. */
const SLOW_MS = 21;
const EASY_MS = 18.5;
/** A gap this long is a pause (another tab, a load), not a slow frame. */
const PAUSE_MS = 300;
/** How long it's been easy (ms) before trying bigger, and how much longer after each try that fails. */
const PATIENCE = 12000;
const LONGER = 3;
const MOST_PATIENCE = 300000;
/** A smaller picture ought to be at least this much quicker, or it isn't the picture that's slow. */
const HELPS = 0.93;

/** The mean without the odd hitch, or a run of quick frames. */
function typical(gaps) {
  const s = [...gaps].sort((a, b) => a - b);
  const cut = Math.floor(s.length * 0.1);
  const mid = s.slice(cut, s.length - cut);
  return mid.reduce((sum, g) => sum + g, 0) / mid.length;
}

export class Pace {
  gaps = [];
  settling = SETTLE;
  easy = 0;
  patience = PATIENCE;
  /** The size it was too slow at and how slow, while it finds out if a smaller one helps. */
  slowAt = null;
  /** Given up: the picture's size makes no difference here (a screen held to 30 a second, or a slow processor). */
  still = false;

  /** `size`: 0 the biggest, to `sizes` - 1. */
  constructor(size, sizes) {
    this.size = Math.max(0, Math.min(sizes - 1, size));
    this.sizes = sizes;
  }

  go(size) {
    this.size = size;
    this.gaps = [];
    this.settling = SETTLE;
    this.easy = 0;
    return size;
  }

  /** The time since the last frame (ms); `cut`: the picture's just changed altogether, so a change of size won't show. The new size, or null for no change. */
  tick(gap, cut = false) {
    if (gap > PAUSE_MS || this.still) return null;
    if (cut && this.easy > this.patience && this.size > 0) {
      this.tried = true;
      return this.go(this.size - 1);
    }
    if (this.settling > 0) return this.settling--, null;
    this.gaps.push(gap);
    if (this.gaps.length < SAMPLE) return null;
    const ms = typical(this.gaps);
    const took = this.gaps.reduce((sum, g) => sum + g, 0);
    this.gaps = [];
    if (this.slowAt) {
      const { size, ms: before, tries } = this.slowAt;
      if (ms > before * HELPS) {
        if (tries < 2 && this.size < this.sizes - 1) {
          this.slowAt = { size, ms: before, tries: tries + 1 };
          return this.go(this.size + 1);
        }
        this.still = true;
        return this.go(size);
      }
      this.slowAt = null;
    }
    if (ms > SLOW_MS) {
      // Bigger was a step too far: leave it longer before trying again.
      if (this.tried) this.patience = Math.min(MOST_PATIENCE, this.patience * LONGER);
      else this.slowAt = { size: this.size, ms, tries: 1 };
      this.tried = false;
      return this.size < this.sizes - 1 ? this.go(this.size + 1) : ((this.slowAt = null), null);
    }
    this.tried = false;
    this.easy = ms < EASY_MS ? this.easy + took : 0;
    return null;
  }
}
