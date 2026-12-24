import { PITCH_LENGTH } from "../sim/geometry.js";
import { CLOSE_Y_OFFSET, closeGroundY, closeRowDepth, projectFromStriker } from "./camera.js";
import {
  W,
  H,
  PITCH_HALF,
  PITCH_FROM,
  PITCH_TO,
  POPPING,
  POPPING_HALF,
  RETURN_X,
  CREASE_HALF,
  STUMP_X,
  STUMP_HEIGHT,
  rgb,
  mix,
  shade,
  texture,
  pitchColours,
  cracks,
} from "./ground-paint.js";

/**
 * The close view's field, drawn from the camera's own geometry so the outfield, pitch, creases and stumps
 * always line up. The scenery round it, and the wide view, come from the ground's map (render/venue/).
 */

/**
 * The close view's field into `px` (anything with put and blend): the outfield, the worn surround, the
 * pitch, cracks, scuffs, creases and the far stumps, from row `groundFrom` down, through the close camera
 * (which widens the stumps, so this is drawn here rather than as scenery). `grass(y, z)` gives a row's
 * colour, or a function of x giving each pixel's (null leaves it, past a ground's fence); `afterGrass`
 * runs once the grass is down. Rows `groundFrom` to `to` only, and the marks (cracks, creases, stumps)
 * unless `marks` is false, so it can be painted in slices.
 */
export function paintCloseField(px, ground, pitch, seed, { groundFrom, grass: grassOf, afterGrass, to = H - 1, marks = true }) {
  const surround = rgb(ground.surround.colour);
  const fleck = rgb(ground.surround.fleck);
  const edge = rgb(ground.surround.edge);
  const sw = ground.surround.width;
  const { look, base: pitchBase, speck } = pitchColours(pitch);
  // File row for a depth z (the painting is drawn CLOSE_Y_OFFSET higher than its rows).
  const rowOf = (z) => closeGroundY(z) - CLOSE_Y_OFFSET;
  const xAt = (wx, z) => projectFromStriker(wx, 0, z).x;

  // Outfield stripes, the worn surround and the pitch, row by row.
  for (let y = groundFrom; y <= to; y++) {
    const z = closeRowDepth(y + CLOSE_Y_OFFSET);
    const grass = grassOf(y, z);
    const onPitch = z >= PITCH_FROM && z <= PITCH_TO;
    const onSurround = z >= PITCH_FROM - sw * 2 && z <= PITCH_TO + sw * 2;
    const pL = xAt(-PITCH_HALF, z);
    const pR = xAt(PITCH_HALF, z);
    const sL = xAt(-PITCH_HALF - sw, z);
    const sR = xAt(PITCH_HALF + sw, z);
    // The dark edge line is a couple of pixels wide close up, one far away.
    const edgeW = Math.max(1, Math.round((sR - pR) * 0.18));
    for (let x = 0; x < W; x++) {
      let c;
      if (onPitch && x >= pL && x < pR) c = texture(pitchBase, x, y, seed + 3, speck);
      else if (onSurround && x >= sL && x < sR) {
        const outer = x < sL + edgeW || x >= sR - edgeW;
        c = outer ? texture(edge, x, y, seed + 5) : texture(surround, x, y, seed + 4, fleck);
      } else c = typeof grass === "function" ? grass(x) : texture(grass, x, y, seed);
      if (c) px.put(x, y, c);
    }
  }
  afterGrass?.();
  if (!marks) return;

  // Fill a world-space rectangle on the ground (x1..x2 across, z1..z2 along); at least one pixel each way.
  const fillWorld = (x1, x2, z1, z2, colour, blend = 1) => {
    const yTop = Math.round(rowOf(z2));
    const yBot = Math.max(yTop, Math.round(rowOf(z1)) - 1);
    for (let y = yTop; y <= yBot; y++) {
      const z = yBot === yTop ? (z1 + z2) / 2 : closeRowDepth(y + CLOSE_Y_OFFSET);
      const a = Math.round(xAt(x1, z));
      const b = Math.max(a + 1, Math.round(xAt(x2, z)));
      for (let x = a; x < b; x++) px.blend(x, y, colour, blend);
    }
  };

  // Cracks, if this pitch has them.
  if (look.cracks) {
    const crackColour = shade(speck, -26);
    for (const line of cracks(look.cracks, seed + 9)) {
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1];
        const b = line[i];
        const steps = 8;
        for (let s = 0; s <= steps; s++) {
          const wx = a.x + ((b.x - a.x) * s) / steps;
          const wz = a.z + ((b.z - a.z) * s) / steps;
          px.blend(Math.round(xAt(wx, wz)), Math.round(rowOf(wz)), crackColour, 0.8);
        }
      }
    }
  }

  // Scuffed earth where the bowlers land and the batters stand.
  const scuff = shade(mix(pitchBase, rgb(look.worn), 0.6), -18);
  fillWorld(-0.45, 0.45, -0.3, 0.4, scuff, 0.45);
  fillWorld(-0.45, 0.45, PITCH_LENGTH - 0.4, PITCH_LENGTH + 0.3, scuff, 0.45);

  // Creases: bowling, popping and return, at both ends.
  const white = rgb(ground.crease);
  for (const [zBowl, sign] of [
    [0, 1],
    [PITCH_LENGTH, -1],
  ]) {
    const zPop = zBowl + sign * POPPING;
    fillWorld(-RETURN_X, RETURN_X, zBowl - CREASE_HALF, zBowl + CREASE_HALF, white);
    fillWorld(-POPPING_HALF, POPPING_HALF, zPop - CREASE_HALF, zPop + CREASE_HALF, white);
    for (const x of [-RETURN_X, RETURN_X]) {
      const zBack = zBowl - sign * POPPING;
      fillWorld(x - CREASE_HALF * 1.6, x + CREASE_HALF * 1.6, Math.min(zPop, zBack), Math.max(zPop, zBack), white);
    }
  }

  // The far stumps (the near ones are a separate sprite, drawn over the striker).
  const wood = rgb(ground.stumps.wood);
  const woodShade = rgb(ground.stumps.shade);
  const bail = rgb(ground.stumps.bail);
  let top = H;
  for (const sx of STUMP_X) {
    const base = projectFromStriker(sx, 0, PITCH_LENGTH);
    const tip = projectFromStriker(sx, STUMP_HEIGHT, PITCH_LENGTH);
    const x = Math.round(base.x);
    top = Math.round(tip.y - CLOSE_Y_OFFSET);
    for (let y = top; y <= Math.round(base.y - CLOSE_Y_OFFSET); y++) {
      px.put(x, y, wood);
      px.put(x + 1, y, woodShade);
    }
  }
  const bl = Math.round(projectFromStriker(STUMP_X[0], 0, PITCH_LENGTH).x);
  const br = Math.round(projectFromStriker(STUMP_X[2], 0, PITCH_LENGTH).x) + 1;
  for (let x = bl; x <= br; x++) px.put(x, top - 1, bail);
}
