/**
 * Whether anyone can see the game: not while its page is hidden (another tab or app, a locked phone), nor while a
 * phone's held upright, when engine/touch.js covers the picture to say so.
 */

/** Put away, by a phone that only says so as the app goes. Not all of them say when it's back: a touch will do. */
let gone = false;
let portrait = null;
export const away = () => gone || !!globalThis.document?.hidden || !!portrait?.matches;

/** `onLeave` as the player goes, inside the event (a hidden page draws no more frames), and `onBack` when they're back. */
export function watchAway(onLeave, onBack) {
  let was = false;
  const look = () => {
    if (away() === was) return;
    was = !was;
    (was ? onLeave : onBack)();
  };
  const here = () => {
    gone = false;
    look();
  };
  document.addEventListener("visibilitychange", here);
  for (const sign of ["pageshow", "focus", "pointerdown", "touchstart", "keydown"])
    window.addEventListener(sign, here, { capture: true, passive: true });
  window.addEventListener("pagehide", () => {
    gone = true;
    look();
  });
  if (matchMedia("(pointer: coarse)").matches) portrait = matchMedia("(orientation: portrait)");
  portrait?.addEventListener("change", look);
  look();
}
