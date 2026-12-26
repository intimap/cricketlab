import { keys } from "../engine/input.js";
import { act } from "./player-actions.js";

export function selectedWicketSide(scene) {
  return scene.bowlingSides?.get(scene.inn.currentBowler) ?? "over";
}

/** A run-up keeps its original selection even if a button is pressed after it starts. */
export function activeWicketSide(scene) {
  return scene.cur?.intent.wicketSide ?? selectedWicketSide(scene);
}

export function updateBowlingSide(scene) {
  if (scene.phase !== "setup" || !keys.pressed("KeyT")) return;
  act(scene, { type: "wicketSide", side: selectedWicketSide(scene) === "over" ? "around" : "over" });
}
