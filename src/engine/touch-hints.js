/**
 * Pointing at the on-screen controls (engine/touch.js): a pulsing ring round a button or a stick, and on a stick a
 * ghost thumb making the move. A scene says what to point at in its `touchHint`: { codes (the keys the buttons press),
 * stick ("feet" or "swing"), thumb ("up", "down", "pull", "push" or "round") }.
 */

const CSS = `
.tc-point { box-shadow: 0 0 0 3px #fff6c8, 0 0 14px 6px #e8b931 !important; animation: tc-point 0.8s ease-in-out infinite alternate; }
@keyframes tc-point { to { box-shadow: 0 0 0 5px #e8b931, 0 0 20px 10px rgba(232, 185, 49, 0.5); } }
.tc-stick b { position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%;
  border: 3px solid #fff; background: rgba(255, 255, 255, 0.35); pointer-events: none; opacity: 0; }
.tc-stick b.up { animation: tc-up 1.4s infinite; }
.tc-stick b.down { animation: tc-down 1.4s infinite; }
.tc-stick b.pull { animation: tc-pull 1.6s infinite; }
.tc-stick b.push { animation: tc-push 1.4s infinite; }
.tc-stick b.round { animation: tc-round 2.4s linear infinite; }
@keyframes tc-up { 0%, 15% { opacity: 1; transform: none; } 45%, 80% { opacity: 1; transform: translateY(-34px); } 100% { opacity: 0; transform: translateY(-34px); } }
@keyframes tc-down { 0%, 15% { opacity: 1; transform: none; } 45%, 80% { opacity: 1; transform: translateY(34px); } 100% { opacity: 0; transform: translateY(34px); } }
@keyframes tc-pull { 0%, 10% { opacity: 1; transform: none; } 50%, 90% { opacity: 1; transform: translateY(34px); } 100% { opacity: 0; transform: translateY(34px); } }
@keyframes tc-push { 0%, 30% { opacity: 1; transform: translateY(34px); } 50%, 80% { opacity: 1; transform: translateY(-34px); } 100% { opacity: 0; transform: translateY(-34px); } }
@keyframes tc-round { 0% { opacity: 1; transform: rotate(0) translateY(-28px); } 100% { opacity: 1; transform: rotate(360deg) translateY(-28px); } }
`;

/**
 * `buttons`: a map of key code → the button elements that press it; `sticks`: { feet, swing }, their elements.
 * Returns point(hint), called each frame.
 */
export function touchHints(buttons, sticks) {
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);
  const thumbs = {};
  for (const [name, el] of Object.entries(sticks)) {
    thumbs[name] = document.createElement("b");
    el.appendChild(thumbs[name]);
  }
  let shown = "";
  return (hint) => {
    const now = hint ? JSON.stringify(hint) : "";
    if (now === shown) return;
    shown = now;
    for (const [code, els] of buttons) for (const el of els) el.classList.toggle("tc-point", !!hint?.codes?.includes(code));
    for (const [name, el] of Object.entries(sticks)) {
      const on = hint?.stick === name;
      el.classList.toggle("tc-point", on);
      thumbs[name].className = on ? (hint.thumb ?? "") : "";
    }
  };
}
