/**
 * How big a picture this machine can draw smoothly: smaller when frames come late, bigger again when there's been time to
 * spare. It's told the time between frames, the only thing that counts the graphics card's work too, and changes size only
 * when it's told it may, so never in the middle of anything.
 */

/** Frames left out after a change, then how many are timed before deciding: fewer if they've taken this long (ms). */
const SETTLE = 15;
const SAMPLE = 45;
const LONG_ENOUGH = 1500;
const FEWEST = 10;
/** Slower than this on average, it's too much; quicker than this, there may be room for more. */
const SLOW_MS = 21;
const EASY_MS = 18.5;
/** A gap this long is a pause (another tab, a load), not a slow frame. */
const PAUSE_MS = 300;
/** How long it's been easy (ms) before trying bigger, and how much longer after each try that fails. */
const PATIENCE = 12000;
const LONGER = 3;
const MOST_PATIENCE = 300000;
/** A bigger picture costs nothing worth having back if it's no slower than this many times the quickest. */
const AS_GOOD = 1.07;
/** Slow at every size: how long (ms) before trying them all again (a phone cools, a battery saver's turned off), and at most. */
const REST = 180000;
const MOST_REST = 900000;

/** The mean without the odd hitch, or a run of quick frames. */
function typical(gaps) {
  const s = [...gaps].sort((a, b) => a - b);
  const cut = Math.floor(s.length * 0.1);
  const mid = s.slice(cut, s.length - cut);
  return mid.reduce((sum, g) => sum + g, 0) / mid.length;
}

export class Pace {
  /** Frames being timed (ms), by the kind of picture: a camera that moves costs more. */
  gaps = {};
  settling = SETTLE;
  kind = null;
  /** What each size cost when it was last tried (ms a frame), by kind. */
  costs = new Map();
  /** Something's been timed since the last change of size. */
  fresh = false;
  easy = 0;
  patience = PATIENCE;
  /** The bigger size it last tried because there was time to spare, or null. */
  grewTo = null;
  /** The size it was slow at when it started looking for a better one, or null. */
  slowFrom = null;
  /** Slow at every size: at rest on the best of them this much longer (ms). */
  resting = 0;
  rest = REST;

  /** `size`: 0 the biggest, to `sizes` - 1. */
  constructor(size, sizes) {
    this.size = Math.max(0, Math.min(sizes - 1, size));
    this.sizes = sizes;
  }

  go(size) {
    this.size = size;
    this.costs.delete(size);
    this.gaps = {};
    this.settling = SETTLE;
    this.fresh = false;
    this.easy = 0;
    return size;
  }

  /** The time since the last frame (ms), the `kind` of picture it was, and whether a change of size would do no harm just now (`free`). The new size, or null for no change. */
  tick(gap, kind = "still", free = true) {
    if (gap > PAUSE_MS) return null;
    this.resting = Math.max(0, this.resting - gap);
    if (kind !== this.kind) {
      this.kind = kind;
      this.settling = Math.max(this.settling, 3);
    }
    if (this.settling > 0) this.settling--;
    else this.time(gap);
    return free && this.fresh && !this.resting ? this.decide() : null;
  }

  time(gap) {
    const gaps = (this.gaps[this.kind] ??= []);
    gaps.push(gap);
    const took = gaps.reduce((sum, g) => sum + g, 0);
    if (gaps.length < SAMPLE && (took < LONG_ENOUGH || gaps.length < FEWEST)) return;
    this.gaps[this.kind] = [];
    const ms = typical(gaps);
    this.costs.set(this.size, { ...this.costs.get(this.size), [this.kind]: ms });
    this.easy = ms < EASY_MS ? this.easy + took : 0;
    this.fresh = true;
  }

  /** The dearest kind of picture at a size (ms a frame). */
  cost(size) {
    return Math.max(...Object.values(this.costs.get(size) ?? { untried: Infinity }));
  }

  decide() {
    if (this.cost(this.size) > SLOW_MS) return this.smaller();
    this.slowFrom = null;
    this.rest = REST;
    if (this.easy > this.patience && this.size > 0) {
      this.grewTo = this.size - 1;
      return this.go(this.grewTo);
    }
    return null;
  }

  smaller() {
    // Bigger was a step too far: leave it longer before trying again.
    if (this.grewTo === this.size) this.patience = Math.min(MOST_PATIENCE, this.patience * LONGER);
    this.grewTo = null;
    this.slowFrom ??= this.size;
    if (this.size < this.sizes - 1) return this.go(this.size + 1);
    // Slow at every size. The sharpest of those as quick as any, short of the one it was struggling with.
    const last = this.sizes - 1;
    const tried = Array.from({ length: this.sizes }, (_, i) => i).filter((i) => i > this.slowFrom && this.cost(i) < Infinity);
    const quickest = Math.min(...tried.map((i) => this.cost(i)));
    const best = tried.find((i) => this.cost(i) <= quickest * AS_GOOD) ?? last;
    this.resting = this.rest;
    this.rest = Math.min(MOST_REST, this.rest * 2);
    this.slowFrom = null;
    this.fresh = false;
    return best === this.size ? null : this.go(best);
  }
}
