import { padInUse } from "../engine/gamepad.js";
import { hasSecondStick } from "../engine/analog.js";
import { batWithStick } from "./bat-stick.js";
import { stepSwing } from "./step-swing.js";
import { onPhone } from "./voice-setting.js";
import { CHASE } from "../sim/lesson-balls.js";

/**
 * What a lesson says, and what it calls the controls: the keys, a gamepad's buttons, or what's on a touch screen,
 * following whichever the player has in hand. One set of words, with the controls' names put in ({attack}).
 */

/** "touch", "pad" or "keys": what the player is playing with now. */
export const deviceNow = () => (onPhone() ? "touch" : padInUse() ? "pad" : "keys");

/**
 * Each input on each device: [as a sentence says it, the cap drawn for it, the keys it presses (to light the cap)].
 * On touch the last part is what to point at on the glass (engine/touch-hints.js): { codes, stick, thumb }.
 */
const at = (stick, thumb) => ({ stick, thumb });
const press = (...codes) => ({ codes });
const INPUTS = {
  keys: {
    go: ["PRESS SPACE", "SPACE", ["Space"]],
    feet: ["THE ARROW KEYS", "ARROWS", ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]],
    up: ["THE UP ARROW", "UP", ["ArrowUp"]],
    down: ["THE DOWN ARROW", "DOWN", ["ArrowDown"]],
    attack: ["S", "S", ["KeyS"]],
    defend: ["A", "A", ["KeyA"]],
    loft: ["W", "W", ["KeyW"]],
    bowl: ["SPACE", "SPACE", ["Space"]],
    choose: ["2, 3, 4 OR 5", "2", ["Digit2", "Digit3", "Digit4", "Digit5"]],
    dive: ["SPACE", "SPACE", ["Space"]],
    throw: ["Z FOR THE KEEPER'S END, X FOR THE BOWLER'S", "Z / X", ["KeyZ", "KeyX"]],
    skip: ["N", "N", ["KeyN"]],
  },
  pad: {
    go: ["PRESS A", "A", ["Space"]],
    feet: ["THE LEFT STICK", "LEFT STICK", ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]],
    up: ["UP ON THE LEFT STICK", "UP", ["ArrowUp"]],
    down: ["DOWN ON THE LEFT STICK", "DOWN", ["ArrowDown"]],
    attack: ["A", "A", ["KeyS"]],
    defend: ["X", "X", ["KeyA"]],
    loft: ["Y", "Y", ["KeyW"]],
    bowl: ["A", "A", ["Space"]],
    choose: ["RB", "RB", ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"]],
    dive: ["A", "A", ["Space"]],
    throw: ["LT FOR THE KEEPER'S END, RT FOR THE BOWLER'S", "LT / RT", ["KeyZ", "KeyX"]],
    skip: ["START, THEN SKIP THIS STEP", "START", []],
  },
  touch: {
    go: ["TAP THE PICTURE", "TAP", ["Space"], {}],
    feet: ["THE LEFT STICK", "LEFT STICK", ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"], at("feet", "round")],
    up: ["UP ON THE LEFT STICK", "UP", ["ArrowUp"], at("feet", "up")],
    down: ["DOWN ON THE LEFT STICK", "DOWN", ["ArrowDown"], at("feet", "down")],
    attack: ["ATTACK", "ATTACK", ["KeyS"], press("KeyS")],
    defend: ["DEFEND", "DEFEND", ["KeyA"], press("KeyA")],
    loft: ["LOFT", "LOFT", ["KeyW"], press("KeyW")],
    bowl: ["A TAP", "TAP", ["Space"], press("Space")],
    choose: [
      "THE BUTTON WITH ITS NAME",
      "BALL",
      ["Digit2", "Digit3", "Digit4", "Digit5"],
      press("Digit2", "Digit3", "Digit4", "Digit5"),
    ],
    dive: ["A TAP ON THE PICTURE", "TAP", ["Space"], {}],
    throw: ["", "", [], {}],
    skip: ["MOVE ON", "MOVE ON", ["KeyN"], press("KeyN")],
  },
};
/** The bat's own stick, the same on a pad and on the glass. */
const STICK = {
  pull: ["THE RIGHT STICK BACK", "PULL BACK", [], at("swing", "pull")],
  pullFar: ["THE RIGHT STICK ALL THE WAY BACK", "ALL THE WAY BACK", [], at("swing", "pull")],
  push: ["PUSH IT UP", "PUSH UP", [], at("swing", "push")],
  tap: ["PUSH IT UP", "PUSH UP", [], at("swing", "up")],
};
/** STEP AND SWING on a pad or the glass: the same stick is only pushed, one way or the other. */
const PUSH = {
  attack: ["THE RIGHT STICK UP", "PUSH UP", [], at("swing", "up")],
  defend: ["THE RIGHT STICK DOWN", "PUSH DOWN", [], at("swing", "down")],
};
/** Bowling, the glass has BOWL on it, and a finger drags the aim. */
const TOUCH_BOWLING = {
  go: ["TAP BOWL", "BOWL", ["Space"], press("Space")],
  feet: ["YOUR FINGER", "DRAG", [], {}],
};
/** The same press under another name, where it's a different thing to be doing. */
const ALIAS = { step: "up", run: "up", again: "up", sendBack: "down", catch: "bowl" };

/** An input as it is on this device: { say, cap, codes, point }. */
export function inputOf(name, device = deviceNow(), bowling = false) {
  const key = ALIAS[name] ?? name;
  const table = INPUTS[device];
  const pushed = device !== "keys" && !bowling && stepSwing() && hasSecondStick() && PUSH[key];
  const [say, cap, codes, point = null] =
    (device === "touch" && bowling && TOUCH_BOWLING[key]) || pushed || (STICK[key] ?? table[key] ?? table.go);
  return { say, cap, codes, point };
}

/** Over the play at the moment itself: what to do, in a word or two. */
export const CUE_WORDS = {
  attack: "HIT IT",
  defend: "BLOCK IT",
  loft: "OVER THE TOP",
  pull: "LIFT THE BAT",
  pullFar: "LIFT IT RIGHT UP",
  push: "SWING",
  tap: "BLOCK IT",
  step: "STEP",
  up: "STEP FORWARD",
  down: "STEP BACK",
  run: "RUN",
  again: "AND ANOTHER",
  sendBack: "NO, GO BACK",
  dive: "DIVE",
  bowl: "NOW",
  catch: "CATCH IT",
  throw: "WHICH END?",
};

/** A step's words: `title`, what it says ({name}: a control), `stick` instead when the bat's on a stick and `step` when
 * it's STEP AND SWING, the caps shown. */
const STEPS = {
  hands: {
    title: "WARM UP",
    say: "{feet} MOVE YOUR FEET. {attack} ATTACKS, {defend} BLOCKS AND {loft} HITS IT IN THE AIR. TRY EACH ONE.",
    step: "TWO MOVES. FIRST THE FEET, WITH {feet}: THAT TAKES THE BAT BACK. THEN SWING: {attack} HITS, {defend} BLOCKS, {loft} GOES IN THE AIR.",
    stick: "LEFT STICK: YOUR FEET. RIGHT STICK: THE BAT. PULL IT BACK TO LIFT THE BAT, PUSH IT UP TO SWING. TRY THEM.",
  },
  faceUp: { title: "FACE UP", say: "THE BOWLER WAITS FOR YOU. {go} WHEN YOU'RE READY.", caps: ["go"] },
  hit: {
    title: "HIT IT",
    say: "{go} TO START, THEN {attack} TO SWING. THE BAT TAKES A MOMENT TO COME THROUGH, SO GO WHILE THE BALL'S STILL ON ITS WAY.",
    stick: "{go} TO START. PULL {pull} AS THE BALL'S LET GO, THEN PUSH UP JUST BEFORE IT REACHES YOU.",
    step: "{go} TO START. STEP WITH {up} AND THE BAT GOES BACK, THEN SWING WITH {attack} JUST BEFORE THE BALL REACHES YOU.",
    caps: ["attack"],
    stickCaps: ["pull", "push"],
    stepCaps: ["step", "attack"],
  },
  side: {
    title: "EITHER SIDE",
    say: "THE SAME SHOT GOES WHERE THE BALL LETS IT: WIDE OF YOU, TO THE OFF SIDE; AT YOUR LEGS, TO THE LEG SIDE. HIT ONE OF EACH.",
    caps: ["attack"],
    stickCaps: ["pull", "push"],
    stepCaps: ["step", "attack"],
  },
  poke: {
    title: "SMALL SWING",
    step: "THE TIME BETWEEN STEP AND SWING IS HOW HARD YOU HIT IT. STEP LATE, THEN SWING STRAIGHT AWAY: A SOFT POKE, HARD TO MISS WITH.",
    caps: ["step", "attack"],
  },
  big: {
    title: "BIG SWING",
    step: "NOW STEP EARLY AND WAIT. THE BAR FILLS, THEN SWING: MUCH MORE POWER, LESS ROOM FOR ERROR. ONCE IT'S FULL, WAITING ADDS NOTHING.",
    caps: ["step", "attack"],
  },
  block: {
    title: "BLOCK IT",
    say: "A GOOD BALL AT THE STUMPS? KEEP IT OUT. {defend} BLOCKS, AND IT'S HARD TO GET WRONG.",
    stick: "A GOOD BALL AT THE STUMPS? KEEP IT OUT. DON'T PULL BACK: JUST PUSH THE RIGHT STICK UP.",
    step: "A GOOD BALL AT THE STUMPS? KEEP IT OUT. {defend} BLOCKS, WITH A STEP OR WITHOUT, AND IT'S HARD TO GET WRONG.",
    caps: ["defend"],
    stickCaps: ["tap"],
  },
  loft: {
    title: "OVER THE TOP",
    say: "{loft} HITS IT IN THE AIR, OVER THE FIELDERS. BIG RUNS, BUT A MISTIMED ONE CAN BE CAUGHT.",
    stick: "PULL {pullFar} BEFORE YOU SWING AND IT GOES IN THE AIR. BIG RUNS, BUT A MISTIMED ONE CAN BE CAUGHT.",
    step: "STEP EARLY, THEN {loft} HITS IT IN THE AIR. BIG RUNS, BUT A MISTIMED ONE CAN BE CAUGHT, AND A SMALL GAP WON'T CLEAR ANYONE.",
    caps: ["loft"],
    stepCaps: ["step", "loft"],
    stickCaps: ["pullFar", "push"],
  },
  leave: {
    title: "LEAVE IT",
    say: "NOT EVERY BALL NEEDS A SHOT. THIS ONE'S GOING WIDE OF THE STUMPS: DO NOTHING AND LET IT GO.",
    caps: [],
  },
  forward: {
    title: "STEP FORWARD",
    say: "TO A FULL BALL, STEP FORWARD WITH {up} AS IT'S LET GO, THEN HIT IT. (ON EASY YOUR FEET DO THIS FOR YOU.)",
    step: "THE WAY YOU STEP MATTERS TOO. TO A FULL BALL, STEP FORWARD WITH {up}, THEN HIT IT. (ON EASY YOUR FEET CHOOSE FOR YOU.)",
    caps: ["up", "attack"],
    stickCaps: ["up", "pull", "push"],
  },
  back: {
    title: "STEP BACK",
    say: "A SHORT BALL BOUNCES HIGH. STEP BACK WITH {down} TO MAKE ROOM, THEN HIT IT.",
    caps: ["down", "attack"],
    stickCaps: ["down", "pull", "push"],
  },
  run: {
    title: "TAKE A RUN",
    say: "{go}, AND THE SHOT IS PLAYED FOR YOU. IF IT'S AWAY FROM THE FIELDERS, RUN WITH {run}.",
    caps: ["run"],
  },
  two: {
    title: "COME BACK FOR TWO",
    say: "THIS ONE'S A LONG WAY FROM ANYONE. PRESS {again} AGAIN WHILE THEY'RE RUNNING TO TURN FOR A SECOND.",
    touch: "THIS ONE'S A LONG WAY FROM ANYONE. PUSH {again} AGAIN WHILE THEY'RE RUNNING TO TURN FOR A SECOND.",
    caps: ["run", "again"],
  },
  sendBack: {
    title: "SEND THEM BACK",
    say: "SET OFF, AND A FIELDER'S ON TO IT. CALL IT OFF WITH {sendBack} BEFORE THEY'RE TOO FAR DOWN THE PITCH.",
    caps: ["run", "sendBack"],
  },
  dive: {
    title: "DIVE",
    say: "WHEN IT'S TIGHT AND DIVE! FLASHES, {dive} THROWS THE BATTER AT THE LINE. IT GETS THEM IN A METRE SOONER.",
    caps: ["run", "dive"],
  },
  aim: {
    title: "PICK YOUR SPOT",
    say: "THE GOLD RING IS WHERE THE BALL WILL LAND. MOVE IT TO THE MARK WITH {feet}. THAT'S A GOOD LENGTH.",
    touch: "THE GOLD RING IS WHERE THE BALL WILL LAND. DRAG ANYWHERE TO MOVE IT TO THE MARK. THAT'S A GOOD LENGTH.",
    caps: ["feet"],
  },
  delivery: {
    title: "PICK A BALL",
    say: "EACH BOWLER HAS SEVERAL DELIVERIES, AND THE BUTTON SAYS WHICH IS NEXT. CHANGE IT WITH {choose}.",
    touch: "EACH BOWLER HAS SEVERAL DELIVERIES. TAP THE NAME OF THE BALL TO SEE THEM ALL, THEN TAP ANOTHER.",
    caps: ["choose"],
  },
  release: {
    title: "LET IT GO",
    say: "{go} TO RUN IN, THEN {bowl} AGAIN WHEN THE MARKER REACHES THE GOLD. EARLY LANDS SHORT, LATE LANDS FULL.",
    caps: ["bowl"],
  },
  rhythm: {
    title: "FIND THE RHYTHM",
    say: "NOW ALL THREE: {bowl} ON EACH NOTCH AS THE BOWLER STRIDES IN, THEN ONCE MORE ON THE GOLD. IT ADDS PACE AND CONTROL.",
    caps: ["bowl"],
  },
  catch: {
    title: "TAKE THE CATCH",
    say: "{go} TO BOWL. IT GOES UP IN THE AIR: {catch} JUST AS IT REACHES THE FIELDER HELPS THEM HOLD ON.",
    caps: ["catch"],
  },
  throw: {
    title: "CALL THE THROW",
    say: "IT'S HIT ALONG THE GROUND. AS IT'S PICKED UP, CALL THE END: {throw}. PICK THE ONE A BATTER IS FURTHEST FROM.",
    caps: ["throw"],
  },
  chase: { title: `${CHASE.target} TO WIN`, say: "", caps: [] },
};

/** The last lesson's advice, a line for each ball. */
const CHASE_TIPS = [
  "SIX BALLS, EIGHT RUNS. THERE'S NO RUSH: TIME THE FIRST ONE AND LOOK FOR A SINGLE.",
  "AFTER A SHOT, RUN WITH {run}. SEND THEM BACK WITH {sendBack}.",
  "A FOUR IS WORTH TWO TWOS. A FULL BALL IS THE ONE TO HIT.",
  "IF YOU NEED A BIG ONE, HIT IT IN THE AIR.",
  "KNOW WHAT YOU NEED BEFORE YOU FACE UP. IT'S UNDER THE SCORE.",
  "LAST BALL. WATCH IT, WAIT FOR IT, HIT IT.",
];

/** Said instead of the third, STEP AND SWING. */
const BIG_ONE = "IF YOU NEED A BIG ONE, STEP EARLY. IF IT'S A GOOD BALL, STEP LATE AND POKE IT.";

const fill = (words, device, bowling) => words.replace(/\{(\w+)\}/g, (_, name) => inputOf(name, device, bowling).say);

/** This step's card: { title, words, caps: [input names] }. `ball` counts the last lesson's balls. */
export function cardFor(step, { device = deviceNow(), bowling = false, ball = 0 } = {}) {
  const s = STEPS[step.id];
  const stick = !bowling && batWithStick();
  let words = s.say;
  const stepping = !bowling && stepSwing();
  if (step.id === "chase") words = stepping && ball === 2 ? BIG_ONE : CHASE_TIPS[Math.min(ball, CHASE_TIPS.length - 1)];
  else if (stepping && s.step) words = s.step;
  else if (stick && s.stick) words = s.stick;
  else if (device !== "keys" && s.touch) words = s.touch;
  return {
    title: s.title,
    words: fill(words, device, bowling),
    caps: (stick && s.stickCaps) || (stepping && s.stepCaps) || s.caps || [],
  };
}

/** What's said when a ball did it, and why one didn't. */
export const PRAISE = {
  hit: ["GOOD TIMING", "THAT'S IT", "ALL YOUR OWN WORK"],
  side: ["OFF SIDE", "LEG SIDE"],
  poke: ["SOFT HANDS"],
  big: ["THAT'S POWER", "BIG SWING"],
  block: ["SOLID"],
  loft: ["UP AND AWAY", "BIG HIT"],
  leave: ["WELL LEFT"],
  forward: ["GOOD STRIDE"],
  back: ["ROOM TO HIT"],
  run: ["EASY RUN", "GOOD CALL"],
  two: ["TWO MORE"],
  sendBack: ["SAFE"],
  dive: ["FULL LENGTH!"],
  aim: ["GOOD LENGTH"],
  delivery: ["GOOD CHOICE"],
  hands: ["YOU'VE GOT IT"],
  release: ["PERFECT", "AND AGAIN", "ALL YOUR OWN WORK"],
  rhythm: ["IN RHYTHM", "THAT'S BOWLING"],
  catch: ["PERFECT PRESS", "SAFE HANDS"],
  throw: ["GOOD CALL", "GOOD CALL"],
};
const WHY = {
  early: "TOO EARLY. WAIT A LITTLE LONGER.",
  late: "TOO LATE. GO A LITTLE SOONER.",
  missed: "MISSED IT. WATCH THE BALL.",
  tooBig: "THAT WAS A BIG SWING. STEP LATER.",
  tooSmall: "ONLY A SMALL SWING. STEP SOONER.",
  noShot: "NO SHOT THAT TIME. HAVE A GO.",
  blocked: "THAT WAS A BLOCK. SWING AT IT.",
  swung: "THAT WAS A SWING. JUST BLOCK IT.",
  notLofted: "THAT STAYED DOWN. THIS ONE GOES UP.",
  playedAt: "LEAVE IT ALONE. DON'T TOUCH A THING.",
  wrongFoot: "THE FEET DIDN'T MOVE THAT WAY.",
  runOut: "RUN OUT. IT HAPPENS TO EVERYONE.",
  noRun: "THERE WAS A RUN THERE. CALL IT.",
  onlyOne: "ONLY ONE. ASK FOR THE SECOND AS THEY RUN.",
  ranIt: "THEY MADE IT, BUT CALL THEM BACK THIS TIME.",
  neverSet: "SET OFF FIRST, THEN CALL THEM BACK.",
  noDive: "THEY RAN IT IN. TRY THE DIVE.",
  offBeat: "OFF THE BEAT. ONE ON EACH NOTCH.",
  noPress: "PRESS AS IT REACHES THE FIELDER.",
  noCall: "CALL AN END AS IT'S PICKED UP.",
};
const LATE_BOWLING = { early: "TOO EARLY: IT LANDS SHORT.", late: "TOO LATE: HOLD ON LESS." };
export const whyNot = (why, step) => (step.wants === "release" && LATE_BOWLING[why]) || WHY[why] || WHY.missed;
