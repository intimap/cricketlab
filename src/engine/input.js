// Keyboard and mouse state, polled once per frame. "Pressed" flags last for
// the frame in which the key/button went down; call endFrame() after update.
// On-screen touch buttons press the same keys (pressKey/releaseKey), and a finger on the game acts as the mouse.

const held = new Set();
/** Key -> when it went down (ms, as performance.now()). */
const pressedThisFrame = new Map();
/** Characters typed this frame (outside a text field), in order. */
const typedThisFrame = [];
/** Called the moment a key goes down, inside the event (for things only a user gesture may do). */
const keyListeners = new Set();
const CAPTURED_KEYS = new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"]);

/** When a real key last went down (ms, performance.now()): not a pad's or an on-screen button's. */
let keyAt = -1;
export const lastKeyAt = () => keyAt;

/** The frame being played: when it began, and how long it is since the one before (ms). */
let frame = { at: 0, ms: 0 };
export const startFrame = (at, ms) => (frame = { at, ms });
/**
 * How long before this frame something happened, as a share of the time since the last one: 0 just now, 1 a whole frame
 * ago. A screen drawn 30 times a second is 33 ms late to hear of a tap; whatever's timed counts back by this.
 */
export const shareSince = (at) => (frame.ms > 0 ? Math.max(0, Math.min(1, (frame.at - at) / frame.ms)) : 0);

/** When an event really happened (ms, as performance.now()), or now if the browser won't say. */
export function eventTime(e) {
  const now = performance.now();
  const at = e?.timeStamp;
  return at > 0 && at <= now && now - at < 1000 ? at : now;
}

/** Mouse position in frame-buffer coordinates plus button state. */
export const mouse = { x: 0, y: 0, down: false, pressed: false, released: false };

export const keys = {
  down: (code) => held.has(code),
  pressed: (code) => pressedThisFrame.has(code),
  /** For one pressed this frame, how long ago (see shareSince); 0 if it wasn't. */
  since: (code) => (pressedThisFrame.has(code) ? shareSince(pressedThisFrame.get(code)) : 0),
  any: () => pressedThisFrame.size > 0,
  typed: () => typedThisFrame,
};

/** Listen for keys going down, synchronously; returns a function that stops listening. */
export function onKeyDown(fn) {
  keyListeners.add(fn);
  return () => keyListeners.delete(fn);
}

/**
 * @param target element receiving mouse events
 * @param toGameCoords maps a mouse event to frame-buffer coordinates
 * @param onGesture called on every key/mouse press (used to unlock audio)
 */
export function initInput(target, toGameCoords, onGesture) {
  gesture = onGesture;
  window.addEventListener("keydown", (e) => {
    // A focused text field (name entry) types its own characters, Space included.
    const typing = e.target instanceof HTMLInputElement;
    if (CAPTURED_KEYS.has(e.code) && !(typing && e.code === "Space")) e.preventDefault();
    if (!typing && e.key.length === 1 && !e.ctrlKey && !e.metaKey) typedThisFrame.push(e.key);
    keyAt = performance.now();
    pressKey(e.code, eventTime(e));
  });
  window.addEventListener("keyup", (e) => releaseKey(e.code));
  window.addEventListener("blur", () => held.clear());
  target.addEventListener("mousemove", (e) => {
    const p = toGameCoords(e);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  target.addEventListener("mousedown", (e) => {
    const p = toGameCoords(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.pressed = true;
    onGesture();
  });
  window.addEventListener("mouseup", () => {
    if (mouse.down) mouse.released = true;
    mouse.down = false;
  });
  // The last finger down on the game is the mouse (dragging fielders); no scrolling or zooming the page.
  let finger = null;
  const touchAt = (e) => {
    e.preventDefault();
    const touch = [...e.changedTouches].find((t) => t.identifier === finger);
    if (!touch) return false;
    const p = toGameCoords(touch);
    mouse.x = p.x;
    mouse.y = p.y;
    return true;
  };
  target.addEventListener(
    "touchstart",
    (e) => {
      finger = e.changedTouches[0].identifier;
      touchAt(e);
      mouse.down = true;
      mouse.pressed = true;
      onGesture();
    },
    { passive: false },
  );
  target.addEventListener("touchmove", touchAt, { passive: false });
  const touchEnd = (e) => {
    if (!touchAt(e)) return;
    if (mouse.down) mouse.released = true;
    mouse.down = false;
  };
  target.addEventListener("touchend", touchEnd, { passive: false });
  target.addEventListener("touchcancel", touchEnd, { passive: false });
}

let gesture = () => {};

/** A key goes down, from the keyboard or an on-screen button, at `at` (eventTime). */
export function pressKey(code, at = performance.now()) {
  gesture();
  if (!held.has(code) && !pressedThisFrame.has(code)) pressedThisFrame.set(code, at);
  held.add(code);
  for (const fn of keyListeners) fn(code);
}

export function releaseKey(code) {
  held.delete(code);
}

/** Let go of everything: whatever's still held was for before. */
export function dropKeys() {
  held.clear();
  mouse.down = false;
}

export function endFrame() {
  pressedThisFrame.clear();
  typedThisFrame.length = 0;
  mouse.pressed = false;
  mouse.released = false;
}
