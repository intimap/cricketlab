import { MOST_CRACKS, rollCracks, usualTraits } from "../../sim/pitch-traits.js";
import { PITCH_LENGTH } from "../../sim/geometry.js";
import { Rng } from "../../sim/rng.js";
import { PAINT, colour } from "./solids.js";

/**
 * A match's own pitch as the poster prints it (poster-tell.js tells the shader): its colours, the grass and the
 * crumbling on it, its real cracks, and the marks balls have left. What matters to the ball is what's drawn.
 */

const tenths = (v) => Math.round(v * 10) / 10;

/**
 * What to print of `pitch` (sim/conditions.js) with the bowling at end `end`:
 * { key, id, strip: [grass, crumble, damp, wear], cracks: [{ x, lean, z0, z1 }], craze (0..1) }.
 */
export function pitchPrint(pitch, end) {
  const { grass, crumble, cracks } = pitch.traits;
  const strip = [grass, crumble, tenths(pitch.damp), tenths(pitch.wear)];
  return {
    key: [pitch.type.id, ...strip, cracks].join("/"),
    id: pitch.type.id,
    strip,
    craze: cracks,
    // This end's where they are, and the far end's as seen from this one.
    cracks: [
      ...pitch.cracks[end],
      ...pitch.cracks[1 - end].map((c) => ({ x: -c.x, lean: c.lean, z0: PITCH_LENGTH - c.z1, z1: PITCH_LENGTH - c.z0 })),
    ],
  };
}

/** A usual pitch of a kind, for the menus' pictures. */
export function usualPitchPrint(id) {
  const traits = usualTraits(id);
  const dice = new Rng(11);
  const cracks = [rollCracks(traits.cracks, dice), rollCracks(traits.cracks, dice)];
  return pitchPrint({ type: { id }, traits, damp: 0, wear: 0, cracks }, 0);
}

/** Tell a program that draws the ground about the strip. */
export function tellStrip(p, print) {
  p.f("strip", ...(print?.strip ?? [0, 0, 0, 0]));
  p.f("craze", print?.craze ?? 0);
  const lines = new Float32Array(MOST_CRACKS * 2 * 4);
  print?.cracks.forEach((c, i) => lines.set([c.x, c.lean, c.z0, c.z1], i * 4));
  p.v4s("crackLines", lines);
}

/** How far in front of the near stumps (m) a mark can still be seen from the close view. */
const SEEN_FROM = 1.2;
/** The scuffs balls have left at this end: a spinner's is a short scrape, a quick's a dent. */
export function addMarks(out, pitch, end) {
  const scuff = colour(SCUFF[pitch.type.id]);
  for (const mark of pitch.marks) {
    const near = mark.end === end;
    const x = near ? mark.x : -mark.x;
    const z = near ? mark.z : PITCH_LENGTH - mark.z;
    if (z < SEEN_FROM || Math.abs(x) > 1.5) continue;
    const long = mark.spin ? 0.05 : 0.09;
    const r = mark.spin ? 0.016 : 0.012;
    const [a, b] = [
      { x, y: 0.003, z: z - long },
      { x, y: 0.003, z: z + long },
    ];
    out.add(a, r, b, r * 0.6, PAINT.kit, scuff, { x: 1, y: 0, z: 0 }, 3);
  }
}

/** Each surface broken: darker than itself, and never the outfield's green. */
const SCUFF = { green: "#5d5636", road: "#8d8368", dust: "#6b4b38", cracked: "#5f5b55" };

/** The puff where a ball pitches: big and the pitch's own colour off a dusty one, hardly there off grass. */
export function puffOf(pitch) {
  const { grass, crumble } = pitch.traits;
  const dry = 1 - pitch.damp;
  const size = Math.max(0.35, 0.8 + 1.5 * crumble - 0.7 * grass + 0.5 * pitch.wear) * (0.5 + 0.5 * dry);
  return { size, bits: Math.round(8 + 26 * crumble * dry), tint: PUFF[pitch.type.id] ?? null };
}
const PUFF = { dust: "#e2c2a2", cracked: "#c8c0ae", road: "#eadfbe" };
