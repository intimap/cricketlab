/**
 * Filling a phone's screen: the browser's own bars go, where it lets a page do that (Android does; an iPhone only from
 * its home screen). Asked for on a touch, as a browser wants a press before it will, and not again once the
 * player has come out of it.
 */

const page = () => document.documentElement;
export const canFill = () => typeof document !== "undefined" && !!document.fullscreenEnabled && !!page().requestFullscreen;
export const filling = () => typeof document !== "undefined" && !!document.fullscreenElement;

/** It's how the player wants it: filled, and they haven't come out of it since. */
let wanted = false;

export async function fill() {
  wanted = true;
  try {
    await page().requestFullscreen({ navigationUI: "hide" });
    // (Only a phone turns, and only some will be told to.)
    await screen.orientation?.lock?.("landscape");
  } catch {
    // It said no: the page is as big as it was.
  }
}

export function toggleFill() {
  if (!filling()) return fill();
  wanted = false;
  return document.exitFullscreen();
}

/** Coming out of it any other way than by going off to another app is the player's choice too. */
const CHOSE = 1000;

/** On a touch screen, fill it at the first touch, and at the next one after another app has taken the screen away. */
export function fillOnTouch() {
  if (!canFill() || !matchMedia("(pointer: coarse)").matches) return;
  wanted = true;
  window.addEventListener("pointerup", () => wanted && !filling() && fill());
  let went = -Infinity;
  document.addEventListener("visibilitychange", () => (went = performance.now()));
  document.addEventListener("fullscreenchange", () => {
    if (filling()) return;
    const at = performance.now();
    setTimeout(() => {
      if (!document.hidden && !filling() && Math.abs(went - at) > CHOSE) wanted = false;
    }, CHOSE);
  });
}

/** An iPhone's or iPad's browser, which only gives up its bars to a page kept on the home screen. */
export const wantsHomeScreen = () =>
  typeof navigator !== "undefined" &&
  (/iPhone|iPod|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) &&
  !navigator.standalone &&
  window.self === window.top;
