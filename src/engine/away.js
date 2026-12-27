/**
 * Whether anyone can see the game: not while its page is hidden (another tab or app, a locked phone), nor while a
 * phone's held upright, when engine/touch.js covers the picture to say so.
 */

let hidden = false;
let upright = false;
export const away = () => hidden || upright;

/** `onLeave` as the player goes, inside the event (a hidden page draws no more frames), and `onBack` when they're back. */
export function watchAway(onLeave, onBack) {
  const change = (set) => {
    const was = away();
    set();
    if (away() !== was) (was ? onBack : onLeave)();
  };
  document.addEventListener("visibilitychange", () => change(() => (hidden = document.hidden)));
  // (Some phones only say this as an app's put away.)
  window.addEventListener("pagehide", () => change(() => (hidden = true)));
  window.addEventListener("pageshow", () => change(() => (hidden = document.hidden)));
  if (!matchMedia("(pointer: coarse)").matches) return;
  const portrait = matchMedia("(orientation: portrait)");
  portrait.addEventListener("change", () => change(() => (upright = portrait.matches)));
  change(() => (upright = portrait.matches));
}
