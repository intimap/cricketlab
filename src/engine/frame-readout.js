import { FrameLog } from "./frame-log.js";
import { useClaude } from "./bug-report.js";

/**
 * Frames a second, small at the top of the picture, in test builds only (main.js). A tap on it opens the numbers so far
 * (engine/frame-log.js), and SEND puts them in the test page's database, `frameReports/<id>`, for Claude to read.
 */

const REPORTS = "frameReports";
let state = null;

export const readoutOpen = () => !!state?.open;

/** `about()`: what else to say with it, as plain JSON (the picture setting, the phone's screen). */
export function initReadout({ about, stamp }) {
  const root = document.createElement("div");
  root.innerHTML = `
    <style>
      .fps { position: fixed; z-index: 15; top: max(2px, env(safe-area-inset-top)); left: 50%; transform: translateX(-50%); border: 0;
        background: rgba(2, 6, 24, 0.5); color: #dfeaff; font: 600 11px/1 system-ui, sans-serif; padding: 5px 9px; border-radius: 9px;
        touch-action: none; -webkit-tap-highlight-color: transparent; }
      .fpscard { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center;
        background: rgba(2, 6, 24, 0.8); color: #dfeaff; font: 13px/1.45 system-ui, sans-serif; padding: 10px; }
      .fpscard[hidden] { display: none; }
      .fpscard > div { width: min(560px, 100%); max-height: 100%; overflow: auto; box-sizing: border-box; background: #0a1638;
        border: 1px solid #5c84d8; border-radius: 8px; padding: 12px; touch-action: pan-y; }
      .fpscard table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
      .fpscard th { text-align: left; font-weight: 600; color: #9fd0ff; }
      .fpscard button { font: 600 14px system-ui, sans-serif; padding: 10px 16px; margin: 10px 8px 0 0; border: 0; border-radius: 6px;
        background: #26407c; color: #fff; }
      .fpscard button.go { background: #e06a10; }
    </style>
    <button class="fps"></button>
    <div class="fpscard" hidden><div>
      <table></table><p class="minutes"></p>
      <button class="go">SEND</button><button class="again">START AGAIN</button><button class="close">CLOSE</button>
      <span class="status"></span>
    </div></div>`;
  document.body.appendChild(root);
  const find = (what) => root.querySelector(what);
  const log = new FrameLog();
  state = { open: false, log, tag: find(".fps"), shown: 0 };
  const db = useClaude("db");
  /** Into the database; false if there isn't one in this view. */
  const send = async (what) => {
    const store = await db;
    if (!store) return false;
    const at = Date.now();
    const id = `f${at.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    await store
      .collection(REPORTS)
      .doc(id)
      .set({ id, at, status: "new", stamp, about: about(), ...what });
    return true;
  };
  state.send = send;
  const show = (open) => {
    state.open = open;
    find(".fpscard").hidden = !open;
    if (!open) return;
    find(".status").textContent = "";
    const { by, minutes } = log.report();
    find("table").innerHTML =
      "<tr><th></th><th>FPS</th><th>WORK ms</th><th>LATE %</th><th>WORST ms</th><th>TIME s</th></tr>" +
      Object.entries(by)
        .map(
          ([key, r]) =>
            `<tr><th>${key}</th>${[r.fps, r.work, r.late, r.worst, r.seconds].map((v) => `<td>${v}</td>`).join("")}</tr>`,
        )
        .join("");
    find(".minutes").textContent = `FPS each minute: ${minutes.map((m) => m ?? "-").join(", ")}`;
  };
  // (On the press, not the click after it, and kept from the game.)
  const press = (el, fn) =>
    el.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.blur();
      fn();
    });
  press(state.tag, () => show(true));
  press(find(".close"), () => show(false));
  press(find(".again"), () => (log.clear(), show(false)));
  press(find(".go"), async () => {
    const say = (words) => (find(".status").textContent = words);
    say("Sending...");
    try {
      if (!(await send({ report: log.report() })))
        return say("No database in this view: open the test build on claude.ai, or send a screenshot of this.");
      say("Sent. Carrying on...");
      setTimeout(() => show(false), 900);
    } catch (err) {
      say(`Not sent (${err?.message ?? err}). A screenshot of this will do.`);
    }
  });
}

/** A frame: see FrameLog.add. */
export function noteFrame(gap, work, kind, size) {
  if (!state) return;
  state.log.add(gap, work, kind, size);
  if (++state.shown % 30 === 0) state.tag.textContent = `${state.log.fps} FPS ${size || ""}`;
}

/** At most this many errors are sent, so a game going wrong every frame doesn't fill the database. */
let errorsLeft = 5;
/** Something went wrong, in this `phase` of a match (or scene): sent by itself, as a game that's stopped can't be asked. */
export function noteError(what, phase) {
  if (!state || errorsLeft-- <= 0) return;
  state.tag.style.background = "#a01818";
  state.send({ error: what.slice(0, 2000), phase, report: state.log.report() }).catch(() => {});
}
