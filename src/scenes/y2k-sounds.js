import { musicOut, playSound, setClick } from "../engine/audio.js";
import { keys } from "../engine/input.js";
import { playSong, stopSong, tickSong } from "../engine/music.js";
import { load, save } from "../engine/storage.js";
import { y2kWanted } from "./look-setting.js";
import { MENU_SONG } from "./y2k-song.js";

/**
 * The Y2K look's own sounds: a blip for each kind of menu key in place of the click, a whoosh for its wipes
 * (scenes/y2k-cuts.js) and its menu music, which plays on the pages outside a match unless it's switched off.
 */

const BLIPS = {
  move: () => playSound({ tones: [[1320, 0.05, 0.1, "triangle"]] }),
  change: (up) => playSound({ tones: [[up ? 880 : 740, 0.07, 0.12, "triangle", 0, up ? 300 : -200]] }),
  go: () =>
    playSound({
      tones: [
        [660, 0.09, 0.12, "triangle"],
        [990, 0.1, 0.12, "triangle", 0.05],
        [1980, 0.25, 0.05, "sine", 0.09],
      ],
    }),
  back: () => playSound({ tones: [[700, 0.12, 0.12, "triangle", 0, -340]] }),
};

/** The blip for the key that's just been pressed. */
function blip() {
  if (keys.pressed("Escape") || keys.pressed("Backspace")) return BLIPS.back();
  if (keys.pressed("ArrowLeft")) return BLIPS.change(false);
  if (keys.pressed("ArrowRight")) return BLIPS.change(true);
  if (keys.pressed("ArrowUp") || keys.pressed("ArrowDown")) return BLIPS.move();
  return BLIPS.go();
}

/** The blades going across: air rising then falling, and for the replay's logo a low hit and a shimmer as it lands. */
export function playWipe(kind) {
  const air = [900, 1800, 3400, 2200].map((freq, i) => [0.2, freq, 1.1, 0.13, i * 0.06, 0.07]);
  if (kind !== "logo") return playSound({ bursts: air });
  playSound({
    bursts: [...air, ...air.map(([d, f, q, v, late, a]) => [d, f, q, v, late + 0.95, a])],
    tones: [
      [110, 0.7, 0.4, "sine", 0.3, -60],
      [784, 0.6, 0.06, "triangle", 0.32],
      [1175, 0.6, 0.05, "triangle", 0.38],
      [1568, 0.7, 0.05, "triangle", 0.44],
    ],
  });
}

/** Past the start-up: a low swell, the ball through the glass, and a chord left hanging. */
export function playStart() {
  const glass = [3100, 4200, 5300, 6700, 7900].map((freq, i) => [0.35 + i * 0.05, freq, 9, 0.1, 0.02 + i * 0.045]);
  playSound({
    tones: [
      [55, 1.6, 0.4, "sine", 0, -14],
      ...[196, 293.7, 440, 587.3, 880].map((freq, i) => [freq, 2.4 - i * 0.2, 0.06, "triangle", 0.1 + i * 0.09]),
      [1760, 1.6, 0.02, "sine", 0.6],
    ],
    bursts: [[0.5, 420, 0.8, 0.3, 0], ...glass],
  });
}

/** Under each big announcement: a boundary climbs, a six climbs further, a wicket drops. */
const MOMENTS = {
  four: [392, 523.3, 659.3, 784],
  six: [392, 523.3, 659.3, 784, 1046.5, 1318.5],
  wicket: [440, 349.2, 293.7, 220],
};

function playMoment(kind) {
  const notes = MOMENTS[kind];
  playSound({
    tones: [
      [kind === "wicket" ? 82 : 110, 0.8, 0.32, "sine", 0, -40],
      ...notes.map((freq, i) => [freq, i === notes.length - 1 ? 0.7 : 0.16, 0.07, "triangle", i * 0.075]),
      ...notes.map((freq, i) => [freq * 2, 0.12, 0.02, "square", i * 0.075]),
    ],
    bursts: [[0.35, 1500, 0.9, 0.16, 0, 0.05]],
  });
}

/** The ball whose announcement's been played, so each is once. */
let announced = null;
function watchMoments(scene) {
  const rec = scene.phase === "after" ? scene.cur?.done?.rec : null;
  if (!rec || rec === announced || !(rec.wicket || rec.boundary)) return;
  announced = rec;
  playMoment(rec.wicket ? "wicket" : rec.boundary === 6 ? "six" : "four");
}

let wanted = load("menuMusic", true) !== false;
export const menuMusic = () => wanted;
export function toggleMenuMusic() {
  wanted = !wanted;
  save("menuMusic", wanted);
}

/** Each frame: the right clicks for the look, a big moment's notes, and the music in or out: `playing` is false in a match. */
export function tickSounds(scene, playing) {
  if (y2kWanted()) watchMoments(scene);
  setClick(y2kWanted() ? blip : null);
  if (playing && wanted && y2kWanted()) playSong(MENU_SONG, musicOut());
  else stopSong();
  tickSong();
}
