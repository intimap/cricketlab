/**
 * Filling a phone's screen: the browser's own bars go, where it lets a page do that (Android does; an iPhone only from
 * its home screen). Asked for on the first touch, as a browser wants a press before it will, and never again unbidden.
 */

const page = () => document.documentElement;
export const canFill = () => typeof document !== "undefined" && !!document.fullscreenEnabled && !!page().requestFullscreen;
export const filling = () => typeof document !== "undefined" && !!document.fullscreenElement;

export async function fill() {
  try {
    await page().requestFullscreen({ navigationUI: "hide" });
    // (Only a phone turns, and only some will be told to.)
    await screen.orientation?.lock?.("landscape");
  } catch {
    // It said no: the page is as big as it was.
  }
}

export const toggleFill = () => (filling() ? document.exitFullscreen() : fill());

/** On a touch screen, fill it at the first touch. */
export function fillOnTouch() {
  if (!canFill() || !matchMedia("(pointer: coarse)").matches) return;
  window.addEventListener("pointerup", () => filling() || fill(), { once: true });
}

/** An iPhone's or iPad's browser, which only gives up its bars to a page kept on the home screen. */
export const wantsHomeScreen = () =>
  typeof navigator !== "undefined" &&
  (/iPhone|iPod|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) &&
  !navigator.standalone &&
  window.self === window.top;
