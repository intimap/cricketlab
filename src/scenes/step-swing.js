import { COLORS } from "../engine/screen.js";
import { hasSecondStick } from "../engine/analog.js";
import { GAP, SPIN_PATIENCE, swingFrom } from "../sim/step-swing.js";
import { isSpinner } from "../sim/teams.js";
import { assistOf } from "./assists.js";
import { stickSamples } from "./press-time.js";
import { controlsSetting } from "./bat-stick.js";

/**
 * CONTROLS: STEP AND SWING, the way a new player bats. Any step takes the bat back; a shot button brings it down, and
 * the time between them is how hard it's hit (sim/step-swing.js). On a gamepad or a touch screen the right stick
 * swings too: up attacks, down blocks, out to a side sweeps that way.
 */

export const stepSwing = () => controlsSetting() === "step";

/**
 * Note the first step this ball, at ball time t: the bat starts back from then (drawn by batter-pose.js heldPose).
 * A stride counts whenever it comes: a shuffle to the line before it doesn't start the clock on his swing.
 */
export function loadUp(cur, t, stride = true) {
  if (stride && !cur.strode) {
    cur.strode = true;
    cur.loadedAt = t;
  }
  cur.loadedAt ??= t;
}

/** Whether it's a spinner's ball he's facing. */
export const facingSpin = (scene) => isSpinner(scene.inn?.bowler?.p?.bowl ?? {});

/** How long since he stepped (s of ball time), now or at `t`; 0 if he hasn't. */
export const gapNow = (scene, t = scene.clock()) =>
  Number.isFinite(scene.cur?.loadedAt) ? Math.max(0, t - scene.cur.loadedAt) : 0;

/** The right stick this far out is a shot, once it's been back within MIDDLE of the centre since the ball was let go. */
const OUT = 0.5;
const MIDDLE = 0.3;

/** Read the right stick: the shot { button, side (+1 the screen's right, -1 its left, 0 straight) } as it goes out, else null. */
export function readPush(track, { x, y }) {
  const far = Math.hypot(x, y);
  if (far <= MIDDLE) track.centred = true;
  if (far < OUT || !track.centred) return null;
  track.centred = false;
  if (Math.abs(x) > Math.abs(y)) return { button: "improvise", side: Math.sign(x) };
  return { button: y < 0 ? "attack" : "defend", side: 0 };
}

/** The right stick's shot this frame: { button, side: "off", "leg" or null, share (how long ago) }, or null. */
export function pushedShot(scene) {
  if (!hasSecondStick()) return null;
  const track = (scene.cur.push ??= {});
  for (const at of stickSamples(scene)) {
    const read = readPush(track, at);
    if (!read) continue;
    const side = read.side ? (read.side * (scene.screenTurn ?? 1) > 0 ? "off" : "leg") : null;
    return { button: read.button, side, share: at.share };
  }
  return null;
}

/** How long the gauge stays up after the shot (s), showing the swing it was. */
const GAUGE_AFTER = 0.9;

/** The gauge (render/step-gauge.js): { size, name, colour, marks }, while the ball's on its way; not on HARD. */
export function stepGauge(scene) {
  const { cur } = scene;
  if (scene.human !== "bat" || !cur?.delivery || !stepSwing() || !assistOf(scene).gauge) return null;
  if (cur.shot && (!cur.stepped || scene.now - cur.stepped.at > GAUGE_AFTER)) return null;
  const gap = cur.stepped?.gap ?? gapNow(scene);
  const spin = facingSpin(scene);
  const { size, name } = swingFrom(gap, spin);
  return {
    size,
    name: cur.stepped ? name : "",
    colour:
      gap > GAP.stale * (spin ? SPIN_PATIENCE : 1)
        ? COLORS.red
        : size >= 1
          ? COLORS.gold
          : gap <= GAP.poke
            ? COLORS.blue
            : COLORS.mint,
    marks: [GAP.poke / GAP.full, GAP.normal / GAP.full],
  };
}
