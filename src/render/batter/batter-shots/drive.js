// Authored poses on the current Cricket Lab rig.
import { extendOffSideDrives } from "./cover-drive.js";

export function extendDriveShots({ clip, stance, clips }) {
  // The straight drive hit hard is the one the drives below are shaped from; timed, he holds the full face up to it.
  const out = { ...extendOffSideDrives({ clip, stance }), straightDriveFull: clips.straightDrive };
  const weight = (phase) => (phase === "Load" ? 0.3 : phase === "Stride" ? 0.65 : phase === "Recover" ? 0.4 : 1);
  function drive(id, name, offsets, contacts, finish) {
    const source = out.straightDriveFull;
    const frames = source.frames.map((f, i) => {
      if (i === 0 || i === source.frames.length - 1) return [f.time, f.phase, stance(), f.ease];
      const pose = { ...f.pose };
      const w = weight(f.phase);
      for (const [key, delta] of Object.entries(offsets)) pose[key] += delta * w;
      if (f.time === 0) Object.assign(pose, contacts);
      if (f.phase === "Finish" || f.phase === "Hold") Object.assign(pose, finish);
      return [f.time, f.phase, pose, f.ease];
    });
    return (out[id] = clip(name, source.downswing, source.plant, frames, { group: "Front-foot drives" }));
  }
  drive(
    "squareDrive",
    "Square drive",
    { frontFootX: 5, chestX: 4, headX: 4, px: 6, py: -3, shoulderTurn: 16 },
    { px: 26, py: -49, angle: 32, plane: 0.08, batFace: 1, chestX: 17 },
    { px: 18, py: -66, angle: 108, plane: 0.08, batFace: 0.5 },
  );
  drive(
    "onDrive",
    "On drive",
    { frontFootX: -5, chestX: -4, headX: -4, px: -4, shoulderTurn: -8 },
    { px: 12, py: -43, angle: -6, plane: 0.72, batFace: 1 },
    { px: -7, py: -76, angle: -158, plane: 0.65, batFace: 0.38 },
  );

  function loft(id, sourceId, name, finish, planted = {}) {
    const source = out[sourceId];
    const frames = source.frames.map((f, i) => {
      if (i === 0) return [f.time - 0.03, f.phase, stance(), f.ease];
      if (i === source.frames.length - 1) return [1.05, "Ready", stance(), f.ease];
      const pose = { ...f.pose, ...(f.phase === "Load" ? {} : planted) };
      let time = f.time;
      if (time < 0) time *= 0.1 / source.downswing;
      if (f.phase === "Load" || f.phase === "Stride" || f.time === -source.downswing) {
        pose.py -= 3;
        pose.angle += 14;
        pose.bowlerGripLift = -4;
      }
      if (f.time === 0) {
        pose.batFace = 1;
        pose.angle -= 5;
      }
      if (f.phase === "Extension") {
        time = 0.085;
        pose.py -= 4;
      }
      if (f.phase === "Finish") {
        time = 0.31;
        Object.assign(pose, finish);
      }
      if (f.phase === "Hold") {
        time = 0.48;
        Object.assign(pose, finish);
      }
      if (f.phase === "Recover") time = 0.72;
      return [time, f.phase, pose, f.ease];
    });
    return (out[id] = clip(name, 0.1, { front: [-0.065, 0.48], back: [frames[0][0], 0.48] }, frames, { group: "Lofted shots" }));
  }
  // Hands right up over his head, the bat laid flat behind it.
  loft("loftedStraightDrive", "straightDriveFull", "Lofted straight drive", {
    px: 6,
    py: -98,
    // Up in front of him, so his front elbow stays ahead of his face.
    handZ: 45,
    angle: -248,
    plane: 0.74,
    toOff: 45,
    batFace: 0.5,
  });
  loft("loftedOffDrive", "offDrive", "Lofted off drive", { px: 14, py: -96, angle: -135, plane: 0.7, toOff: 45, batFace: 0.6 });
  // A long stride and the hands thrown high after it, his chest opening up.
  loft(
    "loftedCoverDrive",
    "coverDrive",
    "Lofted cover drive",
    { px: 13, py: -101, angle: -128, plane: 0.5, toOff: 88, batFace: 0.6, shoulderTurn: 44, hipTurn: 50 },
    { frontFootX: 17, frontFootY: -18 },
  );
  loft("loftedOnDrive", "onDrive", "Lofted on drive", { px: -8, py: -80, angle: -156, plane: 0.48, batFace: 0.38 });
  loft("loftedSquareDrive", "squareDrive", "Lofted square drive", { px: 20, py: -76, angle: 128, plane: 0.08, batFace: 0.48 });

  return out;
}
