import { add3, cross3, dot3, length3, mix3, mul3, sub3, unit3, v3 } from "./vec3.js";

/**
 * A trunk's surface as rings round the spine and the faces between them (rig/figure-body.js says how big each ring
 * is). Drawn big, more rings are eased in between on a smooth curve, so his outline and shading bend, not step.
 */

/** Sides to each ring round the trunk, and rings eased in between its own: fewer where he's too small to show them. */
const SIDES = { small: 10, big: 20 };
const BETWEEN = { small: 0, big: 3 };
/**
 * A ring round the trunk at `c`, in the plane square to `up`: half-width `w` along `across` (or, where that
 * runs along the spine, as he'd be across facing `ahead`: lying on his side), half-depth `d`. Its points
 * start on the same side as the ring before it, so the faces between them don't twist.
 */
function ring(c, across, up, w, d, ahead, before, sides) {
  const u = unit3(up);
  let a = sub3(across, mul3(u, dot3(across, u)));
  a = unit3(length3(a) < 0.5 * length3(across) ? cross3(ahead, u) : a, v3(1, 0, 0));
  if (before && dot3(a, before.a) < 0) a = mul3(a, -1);
  const forward = cross3(u, a);
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const turn = (i / sides) * Math.PI * 2;
    pts.push(add3(c, add3(mul3(a, w * Math.cos(turn)), mul3(forward, d * Math.sin(turn)))));
  }
  return { c, up: u, a, pts };
}

/** A number, or a 3D point, on a smooth curve from b to c, `t` of the way, on from a and towards d. */
const curved = (a, b, c, d, t) => {
  const at = (p, q, r, s) => q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
  if (typeof b === "number") return at(a, b, c, d);
  return v3(at(a.x, b.x, c.x, d.x), at(a.y, b.y, c.y, d.y), at(a.z, b.z, c.z, d.z));
};

/** Rings in a run, each turned to match the one before (see ring), with `big` more eased in between them. */
export function rings(specs, big) {
  const sides = big ? SIDES.big : SIDES.small;
  const steps = (big ? BETWEEN.big : BETWEEN.small) + 1;
  const units = specs.map(([c, across, up, w, d, ahead, slope]) => [c, unit3(across), unit3(up), w, d, ahead, slope]);
  const run = [];
  units.forEach((spec, i) => {
    run.push(spec);
    const next = units[i + 1];
    if (!next) return;
    const [before, after] = [units[Math.max(0, i - 1)], units[Math.min(units.length - 1, i + 2)]];
    for (let k = 1; k < steps; k++) {
      const eased = [0, 1, 2, 3, 4, 5].map((n) => curved(before[n], spec[n], next[n], after[n], k / steps));
      run.push([...eased, spec[6]]);
    }
  });
  const out = [];
  for (const [c, across, up, w, d, ahead, slope] of run)
    out.push({ ...ring(c, across, up, w, d, ahead, out.at(-1), sides), slope });
  return out;
}

/**
 * A face through `pts` with its normal pointing away from `inside`. Its tone goes by the way it faces round
 * the body (square to `along`, if given), so the shading runs in bands down his side as a painted sprite's does.
 */
function face(pts, inside, along = null) {
  const mid = mul3(pts.reduce(add3, v3(0, 0, 0)), 1 / pts.length);
  let n = unit3(cross3(sub3(pts[1], pts[0]), sub3(pts.at(-1), pts[0])));
  if (dot3(n, sub3(mid, inside)) < 0) n = mul3(n, -1);
  const round = along ? unit3(sub3(n, mul3(along, dot3(n, along))), n) : n;
  return { pts, mid, n, round };
}

/** The faces of a run of rings, closed over the top or the bottom ring if asked. */
export function shell(rings, caps = {}) {
  const faces = [];
  for (let r = 0; r + 1 < rings.length; r++) {
    const lo = rings[r];
    const hi = rings[r + 1];
    const axis = mix3(lo.c, hi.c, 0.5);
    // A band marked `slope` (over the shoulders, under the seat) takes the light on its slope.
    const along = lo.slope ? null : unit3(sub3(hi.c, lo.c));
    const sides = lo.pts.length;
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      faces.push(face([lo.pts[i], lo.pts[j], hi.pts[j], hi.pts[i]], axis, along));
    }
  }
  const top = rings.at(-1);
  const bottom = rings[0];
  if (caps.top) faces.push(face(top.pts, sub3(top.c, top.up)));
  if (caps.bottom) faces.push(face(bottom.pts, add3(bottom.c, bottom.up)));
  return faces;
}
