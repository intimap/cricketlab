import { WIDTH, HEIGHT } from "../engine/screen.js";

/**
 * The HD-2D look on top of the pixel art: grading each frame, the evening and night skies and dimmed
 * scenery (painted into the ground once, when it's built), floodlight glow, and which way shadows fall.
 * Each effect can be turned down (EFFECTS) for slower machines; "off" is the plain look, unchanged.
 */

/** AUTO is full, stepping down to simple on a slow machine (scenes/effects-auto.js). */
export const EFFECTS = ["auto", "full", "simple", "off"];
/** A new player starts on AUTO: full effects, stepped down to simple on a machine that draws slowly. */
export const DEFAULT_EFFECTS = "auto";
export const EFFECT_NAMES = { auto: "AUTO", full: "FULL", simple: "SIMPLE", off: "OFF" };

const NONE = { grade: false, shadows: false, bloom: false };

/**
 * The light (render/light.js) as the renderer uses it at an effects level: its HD-2D look merged in, and
 * `fx` saying what's on. "simple" grades and repaints the sky but keeps the round shadows and no glow.
 */
export function lookFor(light, effects = "full") {
  const hd = light.hd;
  if (effects === "off" || !hd) return { ...light, fx: NONE };
  const full = effects === "full";
  return {
    ...light,
    tint: hd.tint ?? light.tint,
    glow: hd.glow ?? (hd.sky ? undefined : light.glow),
    sky: hd.sky,
    dim: hd.dim,
    grade: hd.grade,
    casts: full ? hd.casts : [],
    lamps: !!hd.lamps,
    // Cast shadows replace the drawn-out round ones; the round ones stay as contact shadows under the feet.
    shadow: full ? { stretch: 1 } : light.shadow,
    fx: { grade: true, shadows: full, bloom: full },
  };
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const rgba = (hex, a) => `rgba(${rgb(hex).join(",")},${a})`;

/**
 * The frame's grade, over the field and everyone on it (before the scoreboard and panels): the time of
 * day's tint, then with effects a warm light from the far side, where the sun is, and a vignette.
 */
export function gradeFrame(ctx, look) {
  ctx.save();
  if (look.tint) {
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = look.tint;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
  const grade = look.fx.grade && look.grade;
  if (grade) {
    // Gradients are slow to fill every frame on a small machine: each is drawn once, then copied.
    let layers = gradeLayers.get(grade);
    if (!layers) gradeLayers.set(grade, (layers = buildGradeLayers(grade)));
    if (layers.warm) {
      ctx.globalCompositeOperation = "soft-light";
      ctx.drawImage(layers.warm, 0, 0);
    }
    if (layers.haze) {
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(layers.haze, 0, 0);
    }
    if (layers.vignette) {
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(layers.vignette, 0, 0);
    }
  }
  ctx.restore();
}

/** Each look's grade, drawn once into canvases: { warm?, haze?, vignette? }. */
const gradeLayers = new Map();

function buildGradeLayers(grade) {
  const layer = (paint) => {
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const g = canvas.getContext("2d");
    g.fillStyle = paint(g);
    g.fillRect(0, 0, WIDTH, HEIGHT);
    return canvas;
  };
  return {
    warm:
      grade.warm &&
      layer((g) => {
        const warm = g.createLinearGradient(0, 0, 0, HEIGHT);
        warm.addColorStop(0, rgba(grade.warm.colour, grade.warm.amount));
        warm.addColorStop(0.7, rgba(grade.warm.colour, grade.warm.amount * 0.25));
        warm.addColorStop(1, rgba(grade.warm.colour, 0));
        return warm;
      }),
    // Humid haze: a pale wash, thickest towards the horizon at the top of the picture.
    haze:
      grade.haze &&
      layer((g) => {
        const haze = g.createLinearGradient(0, 0, 0, HEIGHT);
        haze.addColorStop(0, rgba(grade.haze.colour, grade.haze.amount));
        haze.addColorStop(1, rgba(grade.haze.colour, grade.haze.amount * 0.3));
        return haze;
      }),
    vignette:
      grade.vignette &&
      layer((g) => {
        const edge = g.createRadialGradient(WIDTH / 2, HEIGHT * 0.55, HEIGHT * 0.35, WIDTH / 2, HEIGHT * 0.55, WIDTH * 0.62);
        edge.addColorStop(0, "rgba(0,0,0,0)");
        edge.addColorStop(1, `rgba(0,0,0,${grade.vignette})`);
        return edge;
      }),
  };
}

/**
 * Which way a figure's shadow falls on screen for one of the look's casts: screen px per px of height,
 * for a figure `heightM` tall and `heightPx` on screen with its feet at (x, z), through `project`.
 */
export function shadowSlope(project, x, z, heightM, heightPx, cast) {
  const len = Math.hypot(cast.x, cast.z) || 1;
  const reach = (cast.length * heightM) / len;
  // Shadows reaching back past the camera are held at its edge.
  const toZ = Math.max(-4, z + cast.z * reach);
  const foot = project(x, 0, z);
  const tip = project(x + cast.x * reach, 0, toZ);
  return { gx: (tip.x - foot.x) / heightPx, gy: (tip.y - foot.y) / heightPx };
}
