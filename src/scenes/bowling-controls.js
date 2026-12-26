import { keys, mouse } from "../engine/input.js";
import { tapAt, tapped } from "../engine/taps.js";
import { WIDTH } from "../engine/screen.js";
import { reach } from "../render/chips.js";
import { touchScreen } from "../render/text-styles.js";
import { projectClose } from "../render/camera.js";
import { deliveryName, SPIN_EFFORT_NAMES } from "../sim/delivery.js";
import { clamp } from "../math.js";
import { selectedWicketSide } from "./bowling-side.js";

/**
 * Bowling's controls over the picture. The left thumb (or the mouse) drags the aim about from wherever it starts, so
 * it never covers the pitch; on the right are the ball, which opens to the bowler's others by name, the effort, and
 * BOWL. In the run-up the right half of the glass taps the beats; after it APPEAL takes BOWL's place, if there's
 * something to appeal for. Here's what's shown and where; render/chips.js draws them.
 */

/** BOWL, and whatever takes its place: where the right thumb rests. */
const BIG = 80;
const corner = () => ({ x: WIDTH + reach() - BIG - 10, y: 232, w: BIG, h: BIG, round: true });
const WIDE = 122;
const ROW = 30;

const TO_LET_GO = "LET GO";

/** The chips for this moment, in the order they're drawn: see render/chips.js. */
export function bowlingChips(scene) {
  if (scene.human !== "bowl") return [];
  if (scene.phase === "setup") return scene.aimOnly ? [] : settingUp(scene);
  const big = corner();
  if (scene.phase === "runup" && !scene.fed && touchScreen()) {
    const tapped = (scene.cur.beats ?? []).every((b) => b.error !== null || b.missed);
    return [{ ...big, label: tapped ? TO_LET_GO : "TAP", pressed: keys.down("Space"), point: pointed(scene, "Space") }];
  }
  if (scene.touchCalls.includes("appeal"))
    return [{ ...big, label: "APPEAL", letter: "H", on: Math.floor(scene.now * 3) % 2 === 0, does: { key: "KeyH" } }];
  return [];
}

const pointed = (scene, code) => !!scene.touchHint?.codes?.includes(code);

function settingUp(scene) {
  const { inn } = scene;
  const skills = inn.bowler.p.bowl;
  const big = corner();
  const x = big.x - WIDE - 10;
  const bottom = big.y + BIG;
  const effort = scene.spinner ? SPIN_EFFORT_NAMES[scene.effort] : { low: "EASY", med: "MEDIUM", high: "FAST" }[scene.effort];
  const tired = inn.bowler.stamina < 0.6;
  const chips = [
    { ...big, label: "BOWL", letter: "SPACE", does: { key: "Space" }, point: pointed(scene, "Space") },
    {
      x,
      y: bottom - ROW,
      w: WIDE,
      h: ROW,
      label: tired && scene.effort === "high" ? "FAST: TIRED" : effort,
      letter: "E",
      does: { key: "KeyE" },
      ...(tired && { meter: inn.bowler.stamina }),
    },
  ];
  const ball = { x, w: WIDE, h: ROW };
  const top = bottom - ROW * 2 - 6;
  const balls = skills.repertoire;
  if (!scene.fanOpen) {
    chips.push({
      ...ball,
      y: top,
      label: deliveryName(scene.deliveryType, skills),
      letter: `1-${balls.length}`,
      does: { control: "fan" },
      point: balls.some((_, i) => i && pointed(scene, `Digit${i + 1}`)),
    });
    if (inn.newBallAvailable) chips.push({ ...ball, y: top - ROW - 6, label: "NEW BALL", letter: "N", does: { key: "KeyN" } });
    const advice = keeperChip(scene);
    if (advice) chips.push(advice);
    return chips;
  }
  // Open: every ball he has, and which side of the wicket at the top, the last where the thumb is.
  const rows = balls.map((type, i) => ({
    label: deliveryName(type, skills) + bouncersLeft(type, inn),
    letter: `${i + 1}`,
    on: type === scene.deliveryType,
    does: { key: `Digit${i + 1}` },
    point: i > 0 && pointed(scene, `Digit${i + 1}`),
  }));
  rows.push({
    label: selectedWicketSide(scene) === "around" ? "GO OVER" : "GO AROUND",
    letter: "T",
    does: { key: "KeyT" },
  });
  rows.forEach((row, i) => chips.push({ ...ball, ...row, y: top - i * (ROW + 3) }));
  return chips;
}

/** Two bouncers an over are allowed: said once one's gone. */
const bouncersLeft = (type, inn) =>
  type !== "bouncer" || !inn.overBouncers ? "" : inn.overBouncers > 1 ? ": NONE LEFT" : ": 1 LEFT";

/** The keeper's ball, to take with a tap; gone once it's what's set. */
function keeperChip(scene) {
  const { advice } = scene;
  if (!advice || scene.lesson) return null;
  const { type, effort, line, length } = advice.intent;
  const same = scene.deliveryType === type && scene.effort === effort;
  if (same && Math.hypot(scene.target.line - line, scene.target.length - length) < 0.01) return null;
  return { x: 6 - reach(), y: 290, w: 214, h: 26, label: `KEEPER: ${advice.short}`, letter: "ENTER", does: { key: "Enter" } };
}

/** Opening and shutting the list of balls; true if the tap was only for that. */
export function updateFan(scene) {
  const tap = tapped();
  if (scene.fanOpen && [1, 2, 3, 4, 5, 6].some((n) => keys.pressed(`Digit${n}`))) scene.fanOpen = false;
  else if (tap?.control === "fan") scene.fanOpen = true;
  else if (scene.fanOpen && mouse.pressed && !tap) {
    scene.fanOpen = false;
    return true;
  }
  return false;
}

/** The aim moves this share of what the finger does: less across, where a stump is only a few px. */
const DRAG = { x: 0.6, y: 0.85 };
/** How long (s) where it's aimed is spelt out after it moves. */
export const AIM_WORDS_FOR = 1.3;

/** The aim dragged about from wherever the finger went down. */
export function dragAim(scene) {
  if (mouse.pressed && !tapAt(mouse.x, mouse.y)) {
    const from = projectClose(scene.target.line, 0, scene.target.length);
    scene.aimDrag = { x: mouse.x, y: mouse.y, from };
  }
  const drag = scene.aimDrag;
  if (!drag) return;
  if (!mouse.down) return void (scene.aimDrag = null);
  const [dx, dy] = [mouse.x - drag.x, mouse.y - drag.y];
  // (A tap isn't a drag.)
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  drag.moved = true;
  scene.target = groundAt(drag.from.x + dx * DRAG.x, drag.from.y + dy * DRAG.y);
  scene.aimedAt = scene.now;
}

/** The reach of the aim (m). */
export const AIM = { line: [-0.9, 1.1], length: [0.5, 12.5] };

/** Where on the pitch the close camera shows at (x, y), within the aim's reach: { line, length }. */
export function groundAt(x, y) {
  let [lo, hi] = AIM.length;
  // Which way up the screen is further: it depends on the end the camera's at.
  const down = projectClose(0, 0, lo).y > projectClose(0, 0, hi).y;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (projectClose(0, 0, mid).y > y === down) lo = mid;
    else hi = mid;
  }
  const length = clamp((lo + hi) / 2, ...AIM.length);
  const [a, b] = [projectClose(0, 0, length).x, projectClose(1, 0, length).x];
  return { line: clamp((x - a) / (b - a), ...AIM.line), length };
}
