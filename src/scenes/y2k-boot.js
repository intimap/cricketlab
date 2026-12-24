import { WIDTH, ctx } from "../engine/screen.js";
import { keys, mouse } from "../engine/input.js";
import { drawText } from "../engine/text.js";
import { TEXT } from "../render/text-styles.js";
import { BOOT, drawBoot } from "../render/y2k/y2k-boot.js";
import { playStart } from "./y2k-sounds.js";

/**
 * The Y2K look's start-up (render/y2k/y2k-boot.js), once each time the game's opened, before the menu: any key or tap
 * goes on to it, at any time. (It's also the first touch a browser wants before it will play a sound.)
 */
export class BootScene {
  touchMode = "menu";
  /** No menu music until he's started. */
  quiet = true;
  t = 0;

  constructor(game) {
    this.game = game;
  }

  update(dt) {
    this.t += dt;
    if (!keys.any() && !mouse.pressed) return;
    playStart();
    this.game.toMenu();
  }

  draw() {
    drawBoot(ctx, this.t);
    if (this.t < BOOT.still || Math.floor((this.t - BOOT.still) * 1.7) % 2) return;
    drawText("PRESS START", WIDTH / 2, 282, { align: "center", ...TEXT.value, ...TEXT.overPlay });
  }
}
