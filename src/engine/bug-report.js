/**
 * The bug-report box, for test builds only (main.js turns it on when the build has a stamp).
 *
 * F1 freezes the game, keeps the frame it last drew (the frame buffer, so the box itself is
 * never in it), and opens a box over the game: drag on the picture to mark the problem, type a note (or
 * speak it, where the viewer offers dictation), and SEND. Each report goes to the artifact's shared
 * database as two documents, so Claude can list reports without loading every picture:
 *   bugReports/<id>  { id, at, status: "new", note, box, stamp, context }
 *   bugShots/<id>    { id, jpeg }   (a data URL, kept under the database's 256 KiB a document)
 * Reports pile up until Claude marks them done, so several can be sent in one play.
 */

const REPORTS = "bugReports";
const SHOTS = "bugShots";
/** Room left in a document for the rest of the row, under the 256 KiB cap. */
const MAX_SHOT = 220_000;

let state = null;

/** Something the test page's host offers ("db", "dictation"), or null. */
export function useClaude(name) {
  const claude = typeof window !== "undefined" ? window.claude : undefined;
  return claude?.use ? claude.use(name).catch(() => null) : Promise.resolve(null);
}

/** Whether the box is open (main.js holds the game still while it is). */
export const bugReportOpen = () => !!state?.open;

/**
 * Turn the box on. opts: { container (the element the game sits in), frame () => the frame-buffer canvas,
 * context () => what the game is doing, as plain JSON, stamp (the build's "branch @ commit") }.
 */
export function initBugReport({ container, frame, context, stamp }) {
  state = { open: false, frame, context, stamp, db: useClaude("db"), dictation: null, ui: null };
  useClaude("dictation").then((d) => {
    state.dictation = d;
    if (state.ui) state.ui.mic.hidden = !d;
  });
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.code === "F1") {
        e.preventDefault();
        e.stopPropagation();
        if (!state.open) openBox(container);
        return;
      }
      if (!state.open) return;
      // While the box is open no key reaches the game; the box's own keys work wherever the focus is.
      if (e.code === "Escape") closeBox();
      else if (e.code === "Enter" && (e.ctrlKey || e.metaKey)) send();
      else if (state.ui.root.contains(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
}

function openBox(container) {
  // The picture first, before anything else changes.
  const canvas = state.frame();
  const shot = jpegOf(canvas);
  let context = null;
  try {
    context = JSON.parse(JSON.stringify(state.context() ?? null));
  } catch (err) {
    context = { error: String(err) };
  }
  const ui = (state.ui ??= buildBox(container));
  ui.img.src = shot;
  ui.note.value = "";
  ui.status.textContent = "Drag on the picture to mark it (optional). Ctrl+Enter sends, Esc cancels.";
  ui.send.disabled = false;
  ui.mic.hidden = !state.dictation;
  state.report = { shot, context, box: null, size: { w: canvas.width, h: canvas.height } };
  drawMark(ui);
  ui.root.hidden = false;
  state.open = true;
  ui.note.focus();
}

function closeBox() {
  if (!state.ui) return;
  state.dictation?.stop().catch(() => {});
  state.ui.root.hidden = true;
  state.open = false;
}

/** The frame as a JPEG data URL, at the best quality that fits a document. */
function jpegOf(canvas) {
  for (const q of [0.88, 0.75, 0.6, 0.45]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (url.length <= MAX_SHOT) return url;
  }
  return canvas.toDataURL("image/jpeg", 0.3);
}

async function send() {
  const ui = state.ui;
  const report = state.report;
  const note = ui.note.value.trim();
  if (!note && !report.box) {
    ui.status.textContent = "Add a note or mark the picture first.";
    return;
  }
  ui.send.disabled = true;
  ui.status.textContent = "Sending...";
  const db = await state.db;
  if (!db) {
    ui.status.textContent = "No shared database in this view (open the test build on claude.ai), so it can't be sent.";
    ui.send.disabled = false;
    return;
  }
  const at = Date.now();
  const id = `r${at.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const row = { id, at, status: "new", note, box: report.box, size: report.size, stamp: state.stamp, context: report.context };
  try {
    await db.collection(SHOTS).doc(id).set({ id, jpeg: report.shot });
    await db.collection(REPORTS).doc(id).set(row);
  } catch (err) {
    // A context too big for one document: send it without the action log rather than not at all.
    try {
      if (row.context?.actions) row.context = { ...row.context, actions: row.context.actions.slice(-40), trimmed: true };
      await db.collection(REPORTS).doc(id).set(row);
    } catch {
      ui.status.textContent = `Not sent: ${err?.message ?? err}`;
      ui.send.disabled = false;
      return;
    }
  }
  let waiting = "";
  try {
    const snap = await db.collection(REPORTS).where("status", "==", "new").get();
    waiting = ` ${snap.size} waiting.`;
  } catch {}
  ui.status.textContent = `Sent.${waiting}`;
  setTimeout(closeBox, 700);
}

async function toggleMic() {
  const d = state.dictation;
  const ui = state.ui;
  if (!d) return;
  if (ui.mic.dataset.on === "1") return d.stop().catch(() => {});
  // start() straight from the click, nothing awaited before it.
  const started = d.start();
  ui.mic.dataset.on = "1";
  ui.mic.textContent = "STOP";
  const base = ui.note.value ? ui.note.value.replace(/\s*$/, " ") : "";
  let said = "";
  const offs = [
    d.onPartial(({ text }) => (ui.note.value = base + said + text)),
    d.onFinal(({ text }) => {
      said += text + " ";
      ui.note.value = base + said;
    }),
    d.onState(({ state: s }) => {
      if (s !== "idle") return;
      ui.mic.dataset.on = "";
      ui.mic.textContent = "SPEAK";
      offs.forEach((off) => off?.());
    }),
  ];
  started.catch((err) => {
    if (err?.code !== "stopped") ui.status.textContent = `Can't listen: ${err?.message ?? err?.code ?? err}`;
  });
}

/** The marked box over the picture, in the picture's own pixels. */
function drawMark(ui) {
  const g = ui.mark.getContext("2d");
  g.clearRect(0, 0, ui.mark.width, ui.mark.height);
  const b = state.report?.box;
  if (!b) return;
  g.lineWidth = 3;
  g.strokeStyle = "#000";
  g.strokeRect(b.x, b.y, b.w, b.h);
  g.lineWidth = 2;
  g.strokeStyle = "#ff3b5c";
  g.strokeRect(b.x, b.y, b.w, b.h);
}

function buildBox(container) {
  const root = document.createElement("div");
  root.hidden = true;
  root.innerHTML = `
    <style>
      .bugbox { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center;
        background: rgba(4, 12, 7, 0.82); font: 14px/1.4 system-ui, sans-serif; color: #f4ecd0; padding: 12px; }
      .bugbox[hidden] { display: none; }
      .bugbox .card { width: min(760px, 100%); max-height: 100%; overflow: auto; background: #12301d;
        border: 2px solid #e8b931; border-radius: 6px; padding: 12px; box-sizing: border-box; }
      .bugbox h2 { margin: 0 0 8px; font-size: 15px; color: #e8b931; letter-spacing: 0.05em; }
      .bugbox .pic { position: relative; width: 100%; aspect-ratio: 16 / 9; touch-action: none; cursor: crosshair; }
      .bugbox .pic img, .bugbox .pic canvas { position: absolute; inset: 0; width: 100%; height: 100%;
        image-rendering: pixelated; }
      .bugbox textarea { width: 100%; box-sizing: border-box; margin-top: 8px; min-height: 64px; resize: vertical;
        background: #0b1f13; color: #f4ecd0; border: 1px solid #3c6b4a; border-radius: 4px; padding: 6px; font: inherit; }
      .bugbox .row { display: flex; gap: 8px; align-items: center; margin-top: 8px; flex-wrap: wrap; }
      .bugbox button { font: inherit; font-weight: 600; padding: 6px 14px; border-radius: 4px; border: 0; cursor: pointer;
        background: #3c6b4a; color: #f4ecd0; }
      .bugbox button.go { background: #e8b931; color: #1f1a10; }
      .bugbox button:disabled { opacity: 0.5; cursor: default; }
      .bugbox .status { flex: 1; min-width: 160px; font-size: 13px; color: #c8d8c0; }
    </style>
    <div class="bugbox">
      <div class="card">
        <h2>BUG REPORT</h2>
        <div class="pic"><img alt="The frame when F1 was pressed"><canvas></canvas></div>
        <textarea placeholder="What's wrong here?"></textarea>
        <div class="row">
          <span class="status"></span>
          <button class="mic" hidden>SPEAK</button>
          <button class="clear">CLEAR MARK</button>
          <button class="cancel">CANCEL</button>
          <button class="go">SEND</button>
        </div>
      </div>
    </div>`;
  (container?.parentElement ?? document.body).appendChild(root);
  const box = root.querySelector(".bugbox");
  const ui = {
    root,
    img: root.querySelector("img"),
    mark: root.querySelector("canvas"),
    note: root.querySelector("textarea"),
    status: root.querySelector(".status"),
    mic: root.querySelector(".mic"),
    send: root.querySelector(".go"),
  };
  // Keys typed here stay here (keyup still reaches the game, so nothing it held sticks).
  box.addEventListener("keydown", (e) => e.stopPropagation());
  root.querySelector(".cancel").onclick = closeBox;
  root.querySelector(".go").onclick = send;
  ui.mic.onclick = toggleMic;
  root.querySelector(".clear").onclick = () => {
    state.report.box = null;
    drawMark(ui);
  };
  // Drag to mark: in the picture's own pixels.
  const pic = root.querySelector(".pic");
  let from = null;
  const at = (e) => {
    const r = pic.getBoundingClientRect();
    const { w, h } = state.report.size;
    return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
  };
  pic.addEventListener("pointerdown", (e) => {
    from = at(e);
    pic.setPointerCapture(e.pointerId);
  });
  pic.addEventListener("pointermove", (e) => {
    if (!from) return;
    const p = at(e);
    const x = Math.round(Math.min(from.x, p.x));
    const y = Math.round(Math.min(from.y, p.y));
    state.report.box = { x, y, w: Math.round(Math.abs(p.x - from.x)), h: Math.round(Math.abs(p.y - from.y)) };
    drawMark(ui);
  });
  pic.addEventListener("pointerup", () => {
    from = null;
    const b = state.report.box;
    if (b && (b.w < 3 || b.h < 3)) state.report.box = null;
    drawMark(ui);
    ui.note.focus();
  });
  ui.img.onload = () => {
    ui.mark.width = ui.img.naturalWidth;
    ui.mark.height = ui.img.naturalHeight;
    drawMark(ui);
  };
  return ui;
}
