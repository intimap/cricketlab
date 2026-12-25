/**
 * What the poster is built from: capsules (a rounded limb between two points, which can be flattened) and flat
 * faces. Each carries its colour and a paint, which says how it's printed (render/poster/shaders.js).
 */
export const PAINT = {
  /** Its own colour, tinted by the light or mixed with the shade ink: the players' kit and skin. */
  kit: 0,
  paper: 1,
  wood: 2,
  leaf: 3,
  brick: 4,
  dark: 5,
  turf: 6,
  lamp: 7,
  /** Its own colour, never shaded: the ball. */
  bright: 8,
  /** Its own colour in diagonal hatching: the streak behind the ball. */
  hatched: 9,
  /** Printed as the turf's shade: shadows out in the field. */
  shadow: 10,
  /** A slope of seats and the people in them, drawn by the shader: its own colour is the seats'. */
  seats: 11,
  /** Far hills: its three numbers say how it's lit rather than a colour (poster-landmarks.js ridge). */
  hill: 12,
  stone: 13,
  /** Glass: dark, but at night lit from inside where its own colour is white (black: nobody's in). */
  window: 14,
  /** An advertising board (render/y2k/y2k-signs.js). */
  sign: 15,
  /** The Y2K look's players, part by part (render/y2k/y2k-figure.js); anywhere else these print as kit. */
  shirt: 20,
  hem: 21,
  sleeve: 22,
  thigh: 23,
  shin: 24,
  skin: 25,
  face: 26,
  stubble: 27,
  beard: 28,
  moustache: 29,
  hair: 30,
  boot: 31,
  glove: 32,
  pad: 33,
  shell: 34,
};

export const add = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
export const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });

const colours = new Map();
/** "#rrggbb" as three 0..1 numbers. */
export function colour(hex) {
  let c = colours.get(hex);
  if (!c) colours.set(hex, (c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)));
  return c;
}
const NONE = [0, 0, 0];

/**
 * Floats per capsule: end a and its radius, end b and its radius, colour and paint, the wide way and how wide, and
 * who it melts into (Capsules.fuse): the first of them, how many, over what distance (m), and which end's cut square.
 */
export const CAPSULE_FLOATS = 20;
/** The same list as a texture, so a capsule's corners can see its neighbours: texels each, and across the texture. */
export const CAPSULE_TEXELS = CAPSULE_FLOATS / 4;
export const SHAPES_ACROSS = CAPSULE_TEXELS * 64;

/** A list of capsules, as the graphics card takes them. */
export class Capsules {
  /** Whole models to be drawn with them (render/y2k/y2k-models.js), if the look has any. */
  models = null;
  /** Where things stand on the ground (render/y2k/y2k-contacts.js), if the look darkens it there. */
  contacts = null;

  constructor(max) {
    this.data = new Float32Array(max * CAPSULE_FLOATS);
    this.count = 0;
  }

  clear() {
    this.count = 0;
    this.models?.clear();
    this.contacts?.clear();
  }

  /** Everything added since the list held `from`, `k` times as big about the ground at `foot`. */
  swell(from, foot, k) {
    const d = this.data;
    for (let i = from * CAPSULE_FLOATS; i < this.count * CAPSULE_FLOATS; i += CAPSULE_FLOATS)
      for (const end of [i, i + 4]) {
        d[end] = foot.x + (d[end] - foot.x) * k;
        d[end + 1] *= k;
        d[end + 2] = foot.z + (d[end + 2] - foot.z) * k;
        d[end + 3] *= k;
      }
    for (let i = from * CAPSULE_FLOATS; i < this.count * CAPSULE_FLOATS; i += CAPSULE_FLOATS) d[i + 18] *= k;
  }

  /**
   * Melt the capsules from `first` on into one smooth skin: `ranges` has [from, to, cut?] for each in turn, the ones
   * (counted from `first`) it runs into, then 1 or 2 where its near or far end is a hem (1, and 3: over what it hangs on). `over`: how softly (m).
   */
  fuse(first, over, ranges) {
    ranges.forEach(([from, to, cut = 0], i) => {
      if (first + i < this.count) this.data.set([first + from, to - from, over, cut], (first + i) * CAPSULE_FLOATS + 16);
    });
  }

  /** From `a` (radius ra) to `b` (radius rb); `wide` times as broad along `side`. */
  add(a, ra, b, rb, paint, rgb = NONE, side = null, wide = 1) {
    const i = this.count * CAPSULE_FLOATS;
    if (i >= this.data.length) return;
    const d = this.data;
    d[i] = a.x;
    d[i + 1] = a.y;
    d[i + 2] = a.z;
    d[i + 3] = ra;
    d[i + 4] = b.x;
    d[i + 5] = b.y;
    d[i + 6] = b.z;
    d[i + 7] = rb;
    d[i + 8] = rgb[0];
    d[i + 9] = rgb[1];
    d[i + 10] = rgb[2];
    d[i + 11] = paint;
    d[i + 12] = side ? side.x : 1;
    d[i + 13] = side ? side.y : 0;
    d[i + 14] = side ? side.z : 0;
    d[i + 15] = wide;
    d.fill(0, i + 16, i + CAPSULE_FLOATS);
    this.count++;
  }
}

/**
 * A unit capsule, `n` round, `rings` from pole to equator and `waists` extra rings along its sides (to bend where it
 * melts into another): corners as how far along (-1 to 1) then the way out, and the triangles between them.
 */
export function capsuleMesh(n, rings, waists = 0) {
  const rows = [];
  for (let k = 0; k <= rings; k++) rows.push([-1, -Math.PI / 2 + (k / rings) * (Math.PI / 2)]);
  for (let k = 1; k <= waists; k++) rows.push([-1 + (2 * k) / (waists + 1), 0]);
  for (let k = 0; k <= rings; k++) rows.push([1, (k / rings) * (Math.PI / 2)]);
  const corners = [];
  const index = [];
  rows.forEach(([along, lat], k) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      corners.push(along, Math.cos(a) * Math.cos(lat), Math.sin(a) * Math.cos(lat), Math.sin(lat));
      if (k === rows.length - 1) continue;
      const [p, q] = [k * n + i, k * n + ((i + 1) % n)];
      index.push(p, q, q + n, p, q + n, p + n);
    }
  });
  return { corners: new Float32Array(corners), index: new Uint16Array(index) };
}
