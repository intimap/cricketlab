// Keyboard and mouse state, polled once per frame. "Pressed" flags last for
// the frame in which the key/button went down; call endFrame() after update.
// On-screen touch buttons press the same keys (pressKey/releaseKey), and a finger on the game acts as the mouse.

const held = new Set();
const pressedThisFrame = new Set();
/** Characters typed this frame (outside a text field), in order. */
const typedThisFrame = [];
/** Called the moment a key goes down, inside the event (for things only a user gesture may do). */
const keyListeners = new Set();
const CAPTURED_KEYS = new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"]);

/** When a real key last went down (ms, performance.now()): not a pad's or an on-screen button's. */
let keyAt = -1;
export const lastKeyAt = () => keyAt;

/** Mouse position in frame-buffer coordinates plus button state. */
export const mouse = { x: 0, y: 0, down: false, pressed: false, released: false };

export const keys = {
  down: (code) => held.has(code),
  pressed: (code) => pressedThisFrame.has(code),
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
    pressKey(e.code);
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

/** A key goes down - from the keyboard or an on-screen button. */
export function pressKey(code) {
  gesture();
  if (!held.has(code)) pressedThisFrame.add(code);
  held.add(code);
  for (const fn of keyListeners) fn(code);
}

export function releaseKey(code) {
  held.delete(code);
}

export function endFrame() {
  pressedThisFrame.clear();
  typedThisFrame.length = 0;
  mouse.pressed = false;
  mouse.released = false;
}
