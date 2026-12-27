import { eventTime, pressKey, releaseKey } from "./input.js";
import { setStick, clearStick, setStickPresent } from "./analog.js";
import { toGameCoords } from "./screen.js";
import { tapAt } from "./taps.js";
import { touchHints } from "./touch-hints.js";

/**
 * The see-through controls over the picture on a phone or tablet: each presses a key the game already reads, so the
 * scenes don't know the difference. Only built on a touch screen. What's there follows the moment (the scene's
 * `touchMode`: scenes/touch-modes.js, or "menu", or "entry" for typing a name): the sticks while there's something to do
 * with them, and between times nothing but MENU, as a tap on the picture carries on. The buttons bowling needs are drawn
 * on the picture itself (render/chips.js), and a tap on one of those is never GO as well. In a lesson MOVE ON shows when
 * it's offered (the scene's `touchCalls`), and the control to use is pointed at (its `touchHint`: engine/touch-hints.js).
 *
 * Buttons: [label, key code, style?]. POWER is a plain button the game reads as a tap to arm it. Batting with the bat on
 * a stick ("batStick"), the shot buttons give way to a second stick, the analog one the scene reads for the swing
 * (engine/analog.js); stepping and swinging ("batStep"), it's that stick with a LOFT button over it.
 */

/** Top left, clear of the picture's own corner: the pause menu in a match, a step back on a page. */
const MENU = ["MENU", "Escape"];
const BACK = ["BACK", "Escape"];
/** Shown only while the call can be made: [label, key, the scene's name for it]. (REVIEW and APPEAL are drawn on the picture.) */
const CALLS = [["MOVE ON", "KeyN", "skip"]];
/** Where a tap on the picture is GO. */
const TAP_GO = ["bat", "batStick", "batStep", "batRun", "tap"];
/** Those with the feet's stick, and with the second, for the bat. */
const FEET_STICK = ["bat", "batStick", "batStep", "batRun"];
const SWING_STICK = ["batStick", "batStep"];

const ACTIONS = {
  entry: [
    // Not a real key: the name entry opens the phone's own keyboard when it sees this.
    ["KEYBOARD", "OpenKeyboard"],
    ["DELETE", "ArrowLeft"],
    ["OK", "Enter", "big"],
  ],
  bat: [
    ["DEFEND", "KeyA"],
    ["ATTACK", "KeyS"],
    ["LOFT", "KeyW"],
    ["IMPROV", "KeyD"],
    ["POWER", "ShiftLeft", "wide"],
  ],
  batStep: [["LOFT", "KeyW", "wide"]],
};

const CSS = `
.tc { position: fixed; inset: 0; pointer-events: none; z-index: 10; font: 700 12px/1.1 system-ui, -apple-system, "Segoe UI", sans-serif;
  letter-spacing: 0.04em; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.tc button { pointer-events: auto; touch-action: none; font: inherit; letter-spacing: inherit; color: #fff; background: rgba(3, 8, 30, 0.45);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9); border: 1.5px solid rgba(223, 234, 255, 0.7); border-radius: 10px; padding: 0 2px;
  -webkit-tap-highlight-color: transparent; }
.tc button.on { background: #e06a10; }
.tc-left, .tc-act { position: absolute; top: max(8px, env(safe-area-inset-top)); bottom: max(40px, calc(30px + env(safe-area-inset-bottom)));
  display: flex; flex-direction: column; justify-content: space-between; }
.tc-left { left: max(12px, env(safe-area-inset-left)); align-items: flex-start; }
.tc-act { right: max(12px, env(safe-area-inset-right)); align-items: flex-end; justify-content: flex-end; }
.tc-grid { display: grid; grid-template-columns: 74px 74px; gap: 8px; }
.tc-menu { height: 34px; width: 58px; font-size: 11px; }
.tc-calls { margin-bottom: auto; }
.tc-calls button { height: 46px; padding: 0 16px; font-size: 14px; }
.tc-stick { pointer-events: auto; touch-action: none; position: relative; width: 116px; height: 116px; box-sizing: border-box;
  border-radius: 50%; border: 1.5px solid rgba(223, 234, 255, 0.55); background: rgba(3, 8, 30, 0.3); margin-top: auto; }
.tc-stick.swing { margin-top: 12px; }
.tc-stick i { position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin: -23px 0 0 -23px;
  border-radius: 50%; background: rgba(255, 255, 255, 0.45); border: 1.5px solid rgba(255, 255, 255, 0.8); box-sizing: border-box; pointer-events: none; }
.tc-stick.held i { background: #e06a10; }
.tc-grid button { height: 46px; }
.tc-grid button.big { grid-column: span 2; height: 54px; font-size: 15px; }
.tc-grid button.wide { grid-column: 2; }
.tc-rotate { position: fixed; inset: 0; z-index: 20; display: none; align-items: center; justify-content: center; text-align: center;
  background: #030716; color: #fff; font: 700 20px/1.5 system-ui, sans-serif; padding: 24px; }
@media (orientation: portrait) { .tc-rotate { display: flex; } }
`;

/** Build the controls if this is a touch screen; returns update(mode, epoch, calls, hint), called each frame. */
export function initTouch() {
  if (!matchMedia("(pointer: coarse)").matches) return () => {};
  document.documentElement.classList.add("touch-device");
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement("div");
  root.className = "tc";
  const rotate = document.createElement("div");
  rotate.className = "tc-rotate";
  rotate.textContent = "TURN YOUR PHONE SIDEWAYS";
  document.body.append(root, rotate);
  // Long-presses and double-taps shouldn't select, zoom or open menus.
  for (const type of ["contextmenu", "gesturestart", "dblclick"]) document.addEventListener(type, (e) => e.preventDefault());

  const shown = [];
  /** Key code → the buttons that press it. */
  const pressing = new Map();
  const button = (parent, [label, code, extra], modes) => {
    const b = document.createElement("button");
    b.textContent = label;
    if (extra) b.classList.add(extra);
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      b.setPointerCapture?.(e.pointerId);
      b.classList.add("on");
      pressKey(code, eventTime(e));
    });
    for (const type of ["pointerup", "pointercancel"])
      b.addEventListener(type, (e) => {
        e.preventDefault();
        b.classList.remove("on");
        releaseKey(code);
      });
    parent.appendChild(b);
    shown.push({ el: b, modes });
    pressing.set(code, [...(pressing.get(code) ?? []), b]);
    return b;
  };
  const box = (cls, parent = root) => {
    const d = document.createElement("div");
    d.className = cls;
    parent.appendChild(d);
    return d;
  };

  const left = box("tc-left");
  for (const [which, modes] of [
    [MENU, [...TAP_GO, "bowlRun", "look"]],
    [BACK, ["menu", "entry"]],
  ])
    button(left, which, modes).classList.add("tc-menu");
  const stick = feetStick(left);
  shown.push({ el: stick.el, modes: FEET_STICK });
  const actions = box("tc-act");
  const calls = box("tc-calls", actions);
  const callButtons = CALLS.map((c) => ({ name: c[2], el: button(calls, c.slice(0, 2), []) }));
  const grid = box("tc-grid", actions);
  for (const [mode, list] of Object.entries(ACTIONS)) for (const a of list) button(grid, a, [mode]);
  // The bat on a stick: where the thumb rests.
  const swing = swingStick(actions);
  shown.push({ el: swing.el, modes: SWING_STICK });

  let current = null;
  onThePicture(() => current);

  const point = touchHints(pressing, { feet: stick.el, swing: swing.el });
  let callsShown = "";
  return (mode, wanted = [], hint = null) => {
    point(hint);
    const now = wanted.join(",");
    if (mode === current && now === callsShown) return;
    if (FEET_STICK.includes(current) && !FEET_STICK.includes(mode)) stick.letGo();
    if (SWING_STICK.includes(current) && !SWING_STICK.includes(mode)) swing.letGo();
    current = mode;
    callsShown = now;
    for (const s of shown) s.el.style.display = !s.modes || s.modes.includes(mode) ? "" : "none";
    for (const c of callButtons) c.el.style.display = wanted.includes(c.name) ? "" : "none";
  };
}

/** How far (px) a thumb leans before it counts, bowling. */
const LEAN = 14;

/**
 * Fingers on the picture itself, each pressing its key till it lifts: GO anywhere, or in the bowler's run-up (`mode()`
 * "bowlRun") GO on the right half and the way the thumb leans on the left. A button drawn there keeps its own tap.
 */
function onThePicture(mode) {
  const game = document.getElementById("game");
  /** Finger → { key (the one it's pressing), x (where a leaning one went down) }. */
  const fingers = new Map();
  const hold = (id, key, at) => {
    const finger = fingers.get(id);
    if (finger.key === key) return;
    if (finger.key) releaseKey(finger.key);
    finger.key = key;
    if (key) pressKey(key, at);
  };
  game?.addEventListener("pointerdown", (e) => {
    const running = mode() === "bowlRun";
    if (!running && !TAP_GO.includes(mode())) return;
    const at = toGameCoords(e);
    if (tapAt(at.x, at.y)) return;
    const leaning = running && e.clientX < window.innerWidth / 2;
    fingers.set(e.pointerId, { key: null, x: leaning ? e.clientX : null });
    if (!leaning) hold(e.pointerId, "Space", eventTime(e));
  });
  window.addEventListener("pointermove", (e) => {
    const finger = fingers.get(e.pointerId);
    if (!finger || finger.x === null) return;
    const by = e.clientX - finger.x;
    hold(e.pointerId, Math.abs(by) < LEAN ? null : by > 0 ? "ArrowRight" : "ArrowLeft", eventTime(e));
  });
  for (const type of ["pointerup", "pointercancel"])
    window.addEventListener(type, (e) => {
      if (!fingers.has(e.pointerId)) return;
      hold(e.pointerId, null);
      fingers.delete(e.pointerId);
    });
}

/**
 * The batting stick: put a thumb on it and lean. Past a third of the way out it presses that arrow (two on
 * a diagonal); lift the thumb and it lets go.
 */
function feetStick(parent) {
  const el = document.createElement("div");
  el.className = "tc-stick";
  const knob = document.createElement("i");
  el.appendChild(knob);
  parent.appendChild(el);
  const pushed = new Set();
  let finger = null;
  const aim = (e) => {
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const k = Math.min(1, 1 / (Math.hypot(dx, dy) || 1));
    el.classList.add("held");
    knob.style.transform = `translate(${dx * k * 34}px, ${dy * k * 34}px)`;
    const want = new Set();
    if (dy < -0.35) want.add("ArrowUp");
    if (dy > 0.35) want.add("ArrowDown");
    if (dx < -0.35) want.add("ArrowLeft");
    if (dx > 0.35) want.add("ArrowRight");
    for (const code of [...pushed]) {
      if (want.has(code)) continue;
      releaseKey(code);
      pushed.delete(code);
    }
    for (const code of want) {
      if (pushed.has(code)) continue;
      pressKey(code, eventTime(e));
      pushed.add(code);
    }
  };
  const letGo = () => {
    for (const code of pushed) releaseKey(code);
    pushed.clear();
    finger = null;
    el.classList.remove("held");
    knob.style.transform = "";
  };
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    finger = e.pointerId;
    try {
      el.setPointerCapture?.(e.pointerId);
    } catch {
      // A pointer the browser no longer tracks: it still steers until it lifts.
    }
    aim(e);
  });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerId === finger) aim(e);
  });
  for (const type of ["pointerup", "pointercancel"]) {
    el.addEventListener(type, (e) => {
      if (e.pointerId === finger) letGo();
    });
  }
  return { el, letGo };
}

/**
 * The swing stick (batting with the bat on a stick): a thumb on it sets the second analog stick, how far and
 * which way; lifting it lets the stick spring back to the middle.
 */
function swingStick(parent) {
  const el = document.createElement("div");
  el.className = "tc-stick swing";
  const knob = document.createElement("i");
  el.appendChild(knob);
  parent.appendChild(el);
  setStickPresent("touch", true);
  let finger = null;
  /** Everywhere the thumb's been since the last word of it: a browser tells a page once a frame, however far it's gone. */
  const follow = (e) => {
    const r = el.getBoundingClientRect();
    const steps = e.getCoalescedEvents?.() ?? [];
    for (const step of steps.length ? steps : [e]) aim(step, r);
  };
  const aim = (e, r) => {
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const k = Math.min(1, 1 / (Math.hypot(dx, dy) || 1));
    dx *= k;
    dy *= k;
    el.classList.add("held");
    knob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
    setStick("touch", dx, dy, eventTime(e));
  };
  const letGo = (e) => {
    finger = null;
    el.classList.remove("held");
    knob.style.transform = "";
    clearStick("touch", eventTime(e));
  };
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    finger = e.pointerId;
    try {
      el.setPointerCapture?.(e.pointerId);
    } catch {
      // A pointer the browser no longer tracks: it still swings until it lifts.
    }
    follow(e);
  });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerId === finger) follow(e);
  });
  for (const type of ["pointerup", "pointercancel"]) {
    el.addEventListener(type, (e) => {
      if (e.pointerId === finger) letGo(e);
    });
  }
  return { el, letGo };
}
