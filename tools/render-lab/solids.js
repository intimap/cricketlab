// The 3D models for options B and C: everything is either a capsule (a rounded limb between two points, which
// can be flattened) or a flat face. Players are built from the game's own joints; the ground from its map.
import { PARKLANDS_MAP } from "../../src/render/venue/parklands-map.js";
import { treePlacement } from "../../src/render/venue/venue-parts.js";
import { polar } from "../../src/render/venue/venue-map.js";
import { frame } from "../../src/render/venue/venue-geometry.js";

/** Which ink option C prints a thing in. */
export const INK = { cream: 0, team: 1, trim: 2, skin: 3, wood: 4, leaf: 5, brick: 6, dark: 7, ground: 8, lamp: 9, away: 10 };
const MID = 10.06;
const rgb = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

const add = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });

/** Floats per capsule: end a and its radius, end b and its radius, colour and ink, the wide way and how wide. */
export const CAPSULE_FLOATS = 16;
export class Capsules {
  constructor(max) {
    this.data = new Float32Array(max * CAPSULE_FLOATS);
    this.count = 0;
  }
  clear() {
    this.count = 0;
  }
  add(a, ra, b, rb, colour, ink, side = null, wide = 1) {
    const i = this.count * CAPSULE_FLOATS;
    if (i >= this.data.length) return;
    this.data.set([a.x, a.y, a.z, ra, b.x, b.y, b.z, rb, colour[0], colour[1], colour[2], ink], i);
    this.data.set([side?.x ?? 1, side?.y ?? 0, side?.z ?? 0, wide], i + 12);
    this.count++;
  }
}

const colours = new Map();
const col = (hex) => colours.get(hex) ?? colours.set(hex, rgb(hex)).get(hex);

/** A player's body on his joints. */
export function addFigure(out, f) {
  const j = f.joints;
  const { kit } = f;
  const shirt = col(kit.shirt);
  const pants = col(kit.pants);
  const skin = col(kit.skin);
  const cap = col(kit.cap);
  const team = f.role === "umpire" ? INK.cream : f.batter ? INK.trim : INK.team;
  const legs = f.role === "umpire" ? INK.dark : f.batter ? INK.leaf : team;
  const hat = f.batter ? INK.leaf : team;
  const across = j.across;
  const size = (kit.height ?? 1.8) / 1.8;
  const r = (m) => m * size;
  // Trunk: hips, waist, ribs, shoulders, each wider than it is deep.
  out.add(j.hipL, r(0.105), j.hipR, r(0.105), pants, legs);
  out.add(mix(j.pelvis, j.chest, -0.05), r(0.108), mix(j.pelvis, j.chest, 0.6), r(0.1), shirt, team, across, 1.42);
  out.add(mix(j.pelvis, j.chest, 0.55), r(0.105), mix(j.chest, j.neck, 0.55), r(0.112), shirt, team, across, 1.55);
  out.add(j.shoulderL, r(0.072), j.shoulderR, r(0.072), shirt, team);
  out.add(j.neck, r(0.055), mix(j.neck, j.head, 0.7), r(0.052), skin, INK.skin);
  for (const s of ["L", "R"]) {
    const hip = j["hip" + s];
    const knee = j["knee" + s];
    const ankle = j["ankle" + s];
    out.add(hip, r(0.1), knee, r(0.068), pants, legs);
    out.add(knee, r(0.069), ankle, r(0.052), pants, legs);
    out.add(j["heel" + s], r(0.04), j["ball" + s], r(0.042), col("#f0efe8"), INK.cream);
    out.add(j["ball" + s], r(0.04), j["toe" + s], r(0.028), col("#f0efe8"), INK.cream);
    const shoulder = j["shoulder" + s];
    const elbow = j["elbow" + s];
    const hand = j["hand" + s];
    const sleeve = mix(shoulder, elbow, 0.72);
    out.add(shoulder, r(0.07), sleeve, r(0.062), shirt, team);
    out.add(sleeve, r(0.043), elbow, r(0.041), skin, INK.skin);
    out.add(elbow, r(0.042), hand, r(0.031), skin, INK.skin);
    const gloved = f.batter || f.role === "keeper";
    const fingers = j["fingers" + s];
    out.add(
      hand,
      r(gloved ? 0.055 : 0.036),
      mix(hand, fingers, gloved ? 0.7 : 0.8),
      r(gloved ? 0.056 : 0.028),
      gloved ? col("#f6f4ec") : skin,
      gloved ? INK.cream : INK.skin,
    );
    if (f.batter || f.role === "keeper") {
      // Pads: broad and flat in front of the shin, over the knee and onto the boot.
      const front = add({ x: 0, y: 0, z: 0 }, j.hipFacing ?? j.facing, 0.045);
      const top = add(mix(knee, hip, f.batter ? 0.24 : 0.1), front);
      out.add(top, r(0.072), add(knee, front), r(0.082), col("#f8f7f0"), INK.cream, across, 1.22);
      out.add(add(knee, front), r(0.082), add(ankle, front, 0.8), r(0.06), col("#f8f7f0"), INK.cream, across, 1.2);
    }
  }
  // Head, and what's on it.
  const look = j.headFacing;
  const up = j.headUp;
  const chin = add(add(j.head, up, r(-0.05)), look, r(0.018));
  const crown = add(j.head, up, r(0.035));
  out.add(chin, r(0.07), crown, r(0.09), skin, INK.skin);
  const right = { x: up.y * look.z - up.z * look.y, y: up.z * look.x - up.x * look.z, z: up.x * look.y - up.y * look.x };
  for (const s of [-1, 1]) {
    const eye = add(add(add(j.head, look, r(0.093)), right, r(0.034 * s)), up, r(0.008));
    out.add(eye, r(0.013), eye, r(0.013), col("#20140e"), INK.dark);
  }
  out.add(add(j.head, look, r(0.1)), r(0.016), add(add(j.head, look, r(0.108)), up, r(-0.02)), r(0.018), skin, INK.skin);
  const top = add(add(j.head, up, r(0.062)), look, r(-0.012));
  const brow = add(add(j.head, up, r(0.062)), look, r(0.09));
  if (f.headwear === "helmet") {
    out.add(add(top, up, r(-0.05)), r(0.113), add(top, up, r(-0.034)), r(0.109), cap, hat);
    out.add(brow, r(0.018), add(brow, look, r(0.045)), r(0.012), cap, hat, right, 5);
    out.add(
      add(add(j.head, up, r(-0.035)), look, r(-0.012)),
      r(0.098),
      add(j.head, look, r(-0.02)),
      r(0.1),
      cap,
      hat,
      right,
      1.02,
    );
    const jaw = add(add(j.head, up, r(-0.05)), look, r(0.05));
    out.add(jaw, r(0.07), add(jaw, up, r(0.05)), r(0.07), skin, INK.skin, right, 1.1);
    for (const h of [-0.02, -0.055]) {
      const bar = add(add(j.head, up, r(h)), look, r(0.13));
      out.add(add(bar, right, r(-0.07)), r(0.007), add(bar, right, r(0.07)), r(0.007), col("#c9ccd2"), INK.dark);
    }
  } else if (f.headwear === "hat") {
    out.add(add(top, up, r(0.0)), r(0.1), add(top, up, r(0.045)), r(0.088), cap, INK.cream);
    const brim = add(top, up, r(-0.004));
    out.add(add(brim, look, r(-0.1)), r(0.02), add(brim, look, r(0.12)), r(0.02), cap, INK.cream, right, 8);
  } else if (f.headwear === "cap") {
    out.add(top, r(0.103), add(top, up, r(0.012)), r(0.1), cap, hat);
    out.add(brow, r(0.014), add(brow, look, r(0.065)), r(0.01), cap, hat, right, 5.5);
  } else {
    const hair = col(kit.hair);
    out.add(add(top, look, r(-0.02)), r(0.1), add(top, up, r(0.01)), r(0.101), hair, INK.dark);
    out.add(add(add(j.head, look, r(-0.035)), up, r(-0.02)), r(0.085), top, r(0.09), hair, INK.dark);
  }
  if (f.carries) {
    // The non-striker's bat, hanging from his hand.
    const top_ = j.handR;
    const way = { x: 0.08, y: -0.98, z: 0.12 };
    out.add(top_, 0.018, add(top_, way, 0.24), 0.018, col("#22262e"), INK.dark);
    out.add(add(top_, way, 0.27), 0.02, add(top_, way, 0.78), 0.022, col("#e2c084"), INK.wood, { x: 1, y: 0, z: 0 }, 2.5);
  }
}

/** The striker's bat, both sets of stumps and the ball. */
export function addProps(out, state) {
  const wood = col("#e8cf9a");
  const face = state.bat.faces.find((f) => f.kind === "face");
  const back = state.bat.faces.find((f) => f.kind === "back");
  if (face && back) {
    const mid = (a, b) => mix(a, b, 0.5);
    const [p, q, s, t] = face.points;
    const thick = mix(mid(p, s), mid(back.points[0], back.points[2]), 0.5);
    const centre = mid(mid(p, q), mid(s, t));
    const shift = add(thick, centre, -1);
    // The longer way is the blade's length.
    const long = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) > Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z);
    const [e0, e1, w0, w1] = long ? [mid(p, t), mid(q, s), p, t] : [mid(p, q), mid(s, t), p, q];
    const l = Math.hypot(w0.x - w1.x, w0.y - w1.y, w0.z - w1.z) || 1;
    const side = { x: (w0.x - w1.x) / l, y: (w0.y - w1.y) / l, z: (w0.z - w1.z) / l };
    out.add(add(e0, shift), 0.024, add(e1, shift), 0.024, wood, INK.wood, side, l / 0.048);
  }
  const grip = state.bat.grip;
  out.add(grip[0], 0.019, grip[grip.length - 1], 0.019, col("#1f5a32"), INK.dark);
  for (const z of [0, 20.12]) {
    for (const x of [-0.095, 0, 0.095]) out.add({ x, y: 0, z }, 0.019, { x, y: 0.7, z }, 0.019, col("#f0d488"), INK.wood);
    out.add({ x: -0.11, y: 0.722, z }, 0.01, { x: 0.11, y: 0.722, z }, 0.01, col("#f0d488"), INK.wood);
  }
  const b = state.ball;
  out.add(b, 0.042, b, 0.042, col("#ffffff"), INK.cream);
}

/** The ground's scenery: { faces: Float32Array of position, normal, colour, ink per corner; capsules }. */
export function groundSolids() {
  const faces = [];
  const caps = new Capsules(6000);
  const at = (p, y) => [p.x, y, p.z + MID];
  const quad = (a, b, c, d, hex, ink) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    n = n.map((k) => k / l);
    // Seen from the middle of the ground, whichever way its corners were given.
    const toMiddle = -(a[0] * n[0]) + (6 - a[1]) * n[1] - (a[2] - MID) * n[2];
    if (toMiddle < 0) n = n.map((k) => -k);
    const c3 = rgb(hex);
    for (const p of [a, b, c, a, c, d]) faces.push(...p, ...n, ...c3, ink);
  };
  const block = (c, bearing, w, d, y0, y1, hex, ink, topHex = hex) => {
    const f = frame(c, bearing);
    const [A, B, C, D] = [f.point(-w / 2, 0), f.point(w / 2, 0), f.point(w / 2, d), f.point(-w / 2, d)];
    quad(at(A, y0), at(B, y0), at(B, y1), at(A, y1), hex, ink);
    quad(at(B, y0), at(C, y0), at(C, y1), at(B, y1), hex, ink);
    quad(at(D, y0), at(A, y0), at(A, y1), at(D, y1), hex, ink);
    quad(at(A, y1), at(B, y1), at(C, y1), at(D, y1), topHex, ink);
  };
  const shirts = ["#e8e4d8", "#c8433a", "#2f6fb0", "#f2c230", "#3a8a4a", "#e8e4d8", "#d88a5a"];
  let seed = 1;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const person = (p, y) => {
    const base = { x: p.x, y: y + 0.2, z: p.z + MID };
    const s = Math.floor(dice() * shirts.length);
    caps.add(
      base,
      0.22,
      { ...base, y: y + 0.62 },
      0.2,
      rgb(shirts[s]),
      [INK.cream, INK.brick, INK.team, INK.trim, INK.leaf][s % 5],
    );
    caps.add({ ...base, y: y + 0.98 }, 0.13, { ...base, y: y + 1.02 }, 0.13, rgb("#c89070"), INK.skin);
  };
  const terrace = (c, bearing, w, d, y0, rise, rows, full, hex = "#b9b2a0") => {
    const f = frame(c, bearing);
    for (let i = 0; i < rows; i++) {
      block(f.point(0, (d * i) / rows), bearing, w, d / rows, 0, y0 + (rise * (i + 1)) / rows, hex, INK.cream);
      for (let x = -w / 2 + 0.6; x < w / 2 - 0.4; x += 0.95)
        if (dice() < full) person(f.point(x + dice() * 0.3, (d * (i + 0.6)) / rows), y0 + (rise * (i + 1)) / rows);
    }
  };
  const roof = (c, bearing, w, d, eave, ridge, hex, ink = INK.brick) => {
    const f = frame(c, bearing);
    const o = 0.8;
    const [A, B] = [f.point(-w / 2 - o, -o), f.point(w / 2 + o, -o)];
    const [C, D] = [f.point(w / 2 + o, d + o), f.point(-w / 2 - o, d + o)];
    const [R, S] = [f.point(-w / 2 - o, d / 2), f.point(w / 2 + o, d / 2)];
    quad(at(A, eave), at(B, eave), at(S, ridge), at(R, ridge), hex, ink);
    quad(at(C, eave), at(D, eave), at(R, ridge), at(S, ridge), hex, ink);
  };
  for (const p of PARKLANDS_MAP.parts) {
    const c = p.radius ? polar(p.bearing, p.radius) : null;
    const front = ((p.bearing ?? 0) + 180) % 360;
    if (p.kind === "sightscreen") block(c, front, p.width, 0.4, 0, p.height, "#20242a", INK.dark);
    if (p.kind === "terrace") terrace(c, front, p.width, p.depth, 0.6, p.rise, 6, 0.55);
    if (p.kind === "stand") {
      terrace(c, front, p.width, p.depth * 0.85, p.wall ?? 0.8, p.rise ?? 2.6, p.rise ? 8 : 4, 0.6);
      const f = frame(c, front);
      block(f.point(0, p.depth), front, p.width, 0.5, 0, p.eave, "#8a4a38", INK.brick);
      for (let x = -p.width / 2; x <= p.width / 2 + 0.1; x += p.width / Math.round(p.width / 6)) {
        const q = f.point(x, 0.4);
        caps.add({ x: q.x, y: 0, z: q.z + MID }, 0.12, { x: q.x, y: p.eave, z: q.z + MID }, 0.12, rgb("#f0ece0"), INK.cream);
      }
      roof(c, front, p.width, p.depth, p.eave, p.eave + 2.6, "#a83e30");
    }
    if (p.kind === "pavilion") {
      const f = frame(c, front);
      block(c, front, p.width, p.depth, 0, 9, "#ece4d0", INK.cream);
      for (const y of [3.8, 7.2])
        for (let x = -p.width / 2 + 2.4; x < p.width / 2 - 1; x += 3.3)
          block(f.point(x, -0.08), front, 1.6, 0.1, y - 1, y + 0.9, "#3c4a5e", INK.dark);
      block(f.point(0, -2.4), front, p.width, 2.4, 5.1, 5.4, "#f4f0e4", INK.cream);
      roof(c, front, p.width, p.depth, 9, 13.6, "#a83e30");
      const mid = f.point(0, -1.2);
      block(mid, front, 8, 4, 0, 12, "#f4efe0", INK.cream);
      roof(mid, front, 8, 4, 12, 15.6, "#a83e30");
      const clock = f.point(0, -1.35);
      caps.add(
        { x: clock.x, y: 10.6, z: clock.z + MID },
        1,
        { x: clock.x, y: 10.6, z: clock.z + MID + 0.02 },
        1,
        rgb("#fffbe8"),
        INK.cream,
      );
      for (const s of [-1, 1]) {
        const q = f.point((s * p.width) / 2 - s * 3, 3);
        block(q, front, 5, 5, 9, 14, "#ece4d0", INK.cream);
        roof(q, front, 5, 5, 14, 17.5, "#a83e30");
      }
    }
    if (p.kind === "scoreboard") {
      block(c, front, p.width, 1.5, p.base, p.base + 7.5, "#22352c", INK.dark);
      block(frame(c, front).point(0, -0.1), front, p.width * 0.8, 0.1, p.base + 4.5, p.base + 6.4, "#d8d2b8", INK.cream);
    }
    if (p.kind === "tents")
      p.colours.forEach((hex, i) => {
        const b = p.from + ((p.to - p.from) * (i + 0.5)) / p.colours.length;
        const q = polar(b, p.radius);
        block(q, b + 180, 5, 5, 0, 2.4, "#f4f0e4", INK.cream);
        roof(q, b + 180, 5, 5, 2.4, 4.6, hex, [INK.brick, INK.team, INK.leaf][i % 3]);
      });
    if (p.kind === "bank") {
      const span = (p.to - p.from + 360) % 360;
      for (let i = 0; i < span; i += 6) {
        const [a, b] = [p.from + i, p.from + Math.min(span, i + 6)];
        quad(
          at(polar(a, p.r0), 0),
          at(polar(b, p.r0), 0),
          at(polar(b, p.r1), p.height),
          at(polar(a, p.r1), p.height),
          "#5c9a3c",
          INK.leaf,
        );
        quad(
          at(polar(a, p.r1), p.height),
          at(polar(b, p.r1), p.height),
          at(polar(b, p.top), p.height),
          at(polar(a, p.top), p.height),
          "#558f38",
          INK.leaf,
        );
        for (let k = 0; k < 12; k++) {
          const t = dice() * 0.9;
          person(polar(a + dice() * 6, p.r0 + (p.r1 - p.r0) * t), p.height * t - 0.15);
        }
      }
    }
    if (p.kind === "floodlight") {
      const f = frame(c, front);
      const y = (h) => ({ x: c.x, y: h, z: c.z + MID });
      caps.add(y(0), 0.55, y(p.height), 0.34, rgb("#9aa2aa"), INK.dark);
      block(f.point(0, -0.5), front, 8.4, 0.6, p.height - 2, p.height + 4.4, "#59616b", INK.dark);
      for (let i = 0; i < 5; i++)
        for (let k = 0; k < 4; k++) {
          const q = f.point(-3.3 + i * 1.65, -0.75);
          const e = { x: q.x, y: p.height - 1.1 + k * 1.5, z: q.z + MID };
          caps.add(e, 0.55, e, 0.55, rgb("#fff6d8"), INK.lamp);
        }
    }
    if (p.kind === "trees")
      for (let i = 0; i < p.count; i++) {
        const t = treePlacement(p, i);
        const g = { x: t.x, y: t.base, z: t.z + MID };
        const green = rgb(
          { oak: "#3f7a34", elm: "#4c8a3a", gum: "#6a8f4c", pine: "#2c5f3c", bush: "#4a8236" }[t.kind] ?? "#457f36",
        );
        const h = t.height;
        const lift = (y, dx = 0) => ({ x: g.x + dx, y: t.base + y, z: g.z });
        if (t.kind === "bush") {
          caps.add(lift(h * 0.35), h * 0.45, lift(h * 0.5), h * 0.4, green, INK.leaf, null, 1.6);
          continue;
        }
        caps.add(g, 0.4, lift(h * 0.5), 0.25, rgb("#5a4632"), INK.dark);
        if (t.kind === "pine") caps.add(lift(h * 0.25), h * 0.24, lift(h * 0.95), h * 0.03, green, INK.leaf);
        else {
          caps.add(lift(h * 0.5), h * 0.27, lift(h * 0.72), h * 0.24, green, INK.leaf);
          caps.add(
            lift(h * 0.45, h * 0.2),
            h * 0.17,
            lift(h * 0.6, h * 0.16),
            h * 0.16,
            green.map((v) => v * 0.86),
            INK.leaf,
          );
          caps.add(
            lift(h * 0.42, -h * 0.2),
            h * 0.16,
            lift(h * 0.56, -h * 0.17),
            h * 0.15,
            green.map((v) => v * 1.12),
            INK.leaf,
          );
        }
      }
  }
  // The picket fence: a rail all the way round with a post every few metres.
  const { radius, height } = PARKLANDS_MAP.fence;
  for (let b = 0; b < 360; b += 3) {
    quad(
      at(polar(b, radius), height * 0.25),
      at(polar(b + 3, radius), height * 0.25),
      at(polar(b + 3, radius), height),
      at(polar(b, radius), height),
      "#f2efe4",
      INK.cream,
    );
  }
  return { faces: new Float32Array(faces), corners: faces.length / 10, capsules: caps };
}
