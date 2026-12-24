import { pressKey, releaseKey } from "./input.js";
import { setStick, clearStick, setStickPresent } from "./analog.js";
import { touchHints } from "./touch-hints.js";

/**
 * On-screen buttons for phones and tablets: each one presses a key the game
 * already reads, so the scenes don't know the difference. Only built on a
 * touch screen. The buttons shown follow what the player is doing (the
 * scene's `touchMode`: "menu", "entry" (typing a name), "bat" or "bowl"), and
 * a REVIEW or APPEAL (or, in a lesson, MOVE ON) button appears only while it can be made (the scene's
 * `touchCalls`). A lesson points at the one to use (its `touchHint`: engine/touch-hints.js). In a match a MENU button sits top left; batting, a tap on the
 * picture is GO (face up, skip, dive), so the sticks have the sides to themselves.
 *
 * Buttons: [label, key code, modes they show in (all if omitted), style?]. A
 * "toggle" button stays pressed until tapped again or the scene's
 * `touchEpoch` moves on (a new ball), since holding it down with a thumb
 * while playing a shot with the other is awkward. Batting, the d-pad becomes
 * a stick for the batter's feet (it presses the arrows, two at once on a
 * diagonal); POWER is a plain button the game reads as a tap to arm it. Batting
 * with the bat on a stick ("batStick"), the shot buttons give way to a second
 * stick, the analog one the scene reads for the swing (engine/analog.js); stepping
 * and swinging ("batStep"), it's that stick with a LOFT button over it.
 */
const PAD = [
  ["▲", "ArrowUp", "up"],
  ["◀", "ArrowLeft", "left"],
  ["▶", "ArrowRight", "right"],
  ["▼", "ArrowDown", "down"],
];

/** In a match, top left: the pause menu (field, sim, sound and the rest are in it). */
const MENU = ["MENU", "Escape"];
/** Shown only while the call can be made: [label, key, the scene's name for it]. */
const CALLS = [
  ["REVIEW", "KeyR", "review"],
  ["APPEAL", "KeyH", "appeal"],
  ["MOVE ON", "KeyN", "skip"],
];
/** The batting modes: a tap on the picture is GO, and the feet have their stick. */
const TAP_GO = ["bat", "batStick", "batStep"];
/** Those with the second round stick, for the bat. */
const SWING_STICK = ["batStick", "batStep"];

const ACTIONS = {
  menu: [
    ["OK", "Enter", "big"],
    ["BACK", "Escape"],
  ],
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
    ["POWER", "ShiftLeft"],
  ],
  batStick: [],
  batStep: [["LOFT", "KeyW", "big"]],
  bowl: [
    ["1", "Digit1", "small"],
    ["2", "Digit2", "small"],
    ["3", "Digit3", "small"],
    ["4", "Digit4", "small"],
    ["5", "Digit5", "small"],
    ["EFFORT", "KeyE"],
    ["SIDE", "KeyT"],
    ["OK", "Enter"],
    ["GO", "Space", "big"],
  ],
};

// The game shrinks to leave a column either side for thumbs: menu keys and the d-pad on the left, actions on the right.
const SIDE = 116;
const CSS = `
.touch-device #game { margin: 0 calc(${SIDE}px + env(safe-area-inset-right)) 0 calc(${SIDE}px + env(safe-area-inset-left)); }
.tc { position: fixed; inset: 0; pointer-events: none; z-index: 10; font: 600 10px/1.1 ui-monospace, "SF Mono", Menlo, monospace;
  -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.tc button { pointer-events: auto; touch-action: none; font: inherit; color: #f4ecd0; background: #12321f;
  border: 1px solid #b8862a; border-radius: 8px; padding: 0 2px; -webkit-tap-highlight-color: transparent; }
.tc button.on { background: #e8b931; color: #0f2a1c; }
.tc-left, .tc-act { position: absolute; top: max(6px, env(safe-area-inset-top)); bottom: max(6px, env(safe-area-inset-bottom));
  width: ${SIDE - 10}px; display: flex; flex-direction: column; justify-content: space-between; }
.tc-left { left: calc(5px + env(safe-area-inset-left)); }
.tc-act { right: calc(5px + env(safe-area-inset-right)); justify-content: flex-end; }
.tc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
.tc-menu { height: 30px; width: 64px; font-size: 11px; }
.tc-calls { display: flex; flex-direction: column; gap: 6px; margin-bottom: auto; }
.tc-calls button { height: 58px; font-size: 15px; background: #e8b931; color: #0f2a1c; border-color: #f4ecd0; }
.tc-pad { display: grid; grid-template: "a up b" 34px "left c right" 34px "d down e" 34px / 1fr 1fr 1fr; gap: 2px; }
.tc-pad button { font-size: 16px; }
.tc-stick { pointer-events: auto; touch-action: none; position: relative; width: 98px; height: 98px; margin: 0 auto;
  border-radius: 50%; border: 1px solid #b8862a; background: rgba(18, 50, 31, 0.8); }
.tc-stick.swing { width: 104px; height: 104px; margin-top: 8px; }
.tc-stick i { position: absolute; left: 50%; top: 50%; width: 40px; height: 40px; margin: -20px 0 0 -20px;
  border-radius: 50%; background: #e8b931; opacity: 0.85; pointer-events: none; }
.tc-grid button { height: 40px; }
.tc-grid button.big { grid-column: span 2; height: 54px; font-size: 15px; }
.tc-grid .row { grid-column: span 2; display: grid; grid-template-columns: repeat(5, 1fr); gap: 3px; }
.tc-grid .row button { height: 32px; font-size: 12px; }
.tc-rotate { position: fixed; inset: 0; z-index: 20; display: none; align-items: center; justify-content: center; text-align: center;
  background: #07140c; color: #e8b931; font: 600 18px/1.5 ui-monospace, Menlo, monospace; padding: 24px; }
@media (orientation: portrait) { .tc-rotate { display: flex; } }
`;

/** Build the buttons if this is a touch screen; returns update(mode, epoch, calls, hint), called each frame. */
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
  rotate.textContent = "TURN YOUR PHONE SIDEWAYS TO PLAY";
  document.body.append(root, rotate);
  // Long-presses and double-taps shouldn't select, zoom or open menus.
  for (const type of ["contextmenu", "gesturestart", "dblclick"]) document.addEventListener(type, (e) => e.preventDefault());

  const shown = [];
  /** Key code → the buttons that press it. */
  const pressing = new Map();
  /** Release functions for the toggles that are on. */
  const latched = new Set();
  const button = (parent, [label, code, extra], modes) => {
    const b = document.createElement("button");
    b.textContent = label;
    if (extra === "big") b.classList.add("big");
    if (parent.className === "tc-pad") b.style.gridArea = extra;
    const release = () => {
      b.classList.remove("on");
      releaseKey(code);
      latched.delete(release);
    };
    const down = (e) => {
      e.preventDefault();
      if (extra === "toggle" && latched.has(release)) {
        release();
        return;
      }
      b.setPointerCapture?.(e.pointerId);
      b.classList.add("on");
      pressKey(code);
      if (extra === "toggle") latched.add(release);
    };
    const up = (e) => {
      e.preventDefault();
      if (extra !== "toggle") release();
    };
    b.addEventListener("pointerdown", down);
    b.addEventListener("pointerup", up);
    b.addEventListener("pointercancel", up);
    parent.appendChild(b);
    shown.push({ el: b, modes });
    pressing.set(code, [...(pressing.get(code) ?? []), b]);
    return b;
  };
  const box = (cls) => {
    const d = document.createElement("div");
    d.className = cls;
    root.appendChild(d);
    return d;
  };

  const left = box("tc-left");
  const menu = button(left, MENU, [...TAP_GO, "bowl"]);
  menu.classList.add("tc-menu");
  const pad = document.createElement("div");
  pad.className = "tc-pad";
  left.append(pad);
  for (const p of PAD) button(pad, p, null);
  shown.push({ el: pad, modes: ["menu", "entry", "bowl"] });
  const stick = feetStick(left);
  shown.push({ el: stick.el, modes: TAP_GO });
  const act = document.createElement("div");
  act.className = "tc-grid";
  const actions = box("tc-act");
  // A call to make (a review, an appeal), big and at the top of the right-hand side while it can be made.
  const calls = document.createElement("div");
  calls.className = "tc-calls";
  actions.appendChild(calls);
  const callButtons = CALLS.map((c) => ({ name: c[2], el: button(calls, c, []) }));
  actions.appendChild(act);
  // The bat on a stick: under GO, where the thumb rests.
  const swing = swingStick(actions);
  shown.push({ el: swing.el, modes: SWING_STICK });
  for (const [mode, list] of Object.entries(ACTIONS)) {
    // Small buttons (the numbered balls) share a row along the top.
    if (list.some((a) => a[2] === "small")) {
      const row = document.createElement("div");
      row.className = "row";
      act.appendChild(row);
      shown.push({ el: row, modes: [mode] });
      for (const a of list) if (a[2] === "small") button(row, a, [mode]);
    }
    for (const a of list) if (a[2] !== "small") button(act, a, [mode]);
  }

  // The game's column has narrowed: let it fit itself again.
  window.dispatchEvent(new Event("resize"));

  // Batting, a tap on the picture is GO: down with the finger, up as it lifts.
  const game = document.getElementById("game");
  let tapping = false;
  game?.addEventListener("pointerdown", () => {
    if (!TAP_GO.includes(current)) return;
    tapping = true;
    pressKey("Space");
  });
  for (const type of ["pointerup", "pointercancel"])
    window.addEventListener(type, () => {
      if (!tapping) return;
      tapping = false;
      releaseKey("Space");
    });

  const point = touchHints(pressing, { feet: stick.el, swing: swing.el });
  let current = null;
  let epoch;
  let callsShown = "";
  return (mode, nextEpoch, wanted = [], hint = null) => {
    point(hint);
    if (nextEpoch !== epoch) {
      epoch = nextEpoch;
      for (const release of [...latched]) release();
    }
    const now = wanted.join(",");
    if (now !== callsShown) {
      callsShown = now;
      for (const c of callButtons) c.el.style.display = wanted.includes(c.name) ? "" : "none";
    }
    if (mode === current) return;
    if (TAP_GO.includes(current)) stick.letGo();
    if (SWING_STICK.includes(current)) swing.letGo();
    current = mode;
    for (const s of shown) s.el.style.display = !s.modes || s.modes.includes(mode) ? "" : "none";
    for (const c of callButtons) c.el.style.display = wanted.includes(c.name) ? "" : "none";
  };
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
    knob.style.transform = `translate(${dx * k * 30}px, ${dy * k * 30}px)`;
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
      pressKey(code);
      pushed.add(code);
    }
  };
  const letGo = () => {
    for (const code of pushed) releaseKey(code);
    pushed.clear();
    finger = null;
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
  const aim = (e) => {
    const r = el.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const k = Math.min(1, 1 / (Math.hypot(dx, dy) || 1));
    dx *= k;
    dy *= k;
    knob.style.transform = `translate(${dx * 32}px, ${dy * 32}px)`;
    setStick("touch", dx, dy);
  };
  const letGo = () => {
    finger = null;
    knob.style.transform = "";
    clearStick("touch");
  };
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    finger = e.pointerId;
    try {
      el.setPointerCapture?.(e.pointerId);
    } catch {
      // A pointer the browser no longer tracks: it still swings until it lifts.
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
