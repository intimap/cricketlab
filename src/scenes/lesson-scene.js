import { keys, mouse } from "../engine/input.js";
import { sfx } from "../engine/audio.js";
import { load, save } from "../engine/storage.js";
import { Rng } from "../sim/rng.js";
import { NORMAL_CHARGE, SWING_TIME } from "../sim/batting.js";
import { BACKLIFT_TIME } from "../sim/shot-timing.js";
import { releaseError } from "../sim/runup.js";
import { FED_BALL, lessonMatch, setLessonBall, stagePlay } from "../sim/lesson-balls.js";
import * as rules from "../sim/lessons.js";
import { projectClose } from "../render/camera.js";
import { MENU_PAD } from "../engine/gamepad.js";
import { choiceAt, drawAimRing, drawLessonCard, drawLessonCue, drawLessonEnd, drawLessonStrip } from "../render/lesson-card.js";
import { endChoicesTop } from "../render/lesson-card.js";
import { hint } from "../render/text-styles.js";
import { cueNow, forgive, trying, warmUp } from "./lesson-cues.js";
import { cardFor, CUE_WORDS, deviceNow, inputOf, PRAISE, whyNot } from "./lesson-words.js";
import { dragAim } from "./bowling-controls.js";
import { MatchScene } from "./match.js";
import { aimTarget, runupRhythm } from "./match-input.js";
import { assistOf } from "./assists.js";
import { stepSwing } from "./step-swing.js";
import { onPhone } from "./voice-setting.js";

/**
 * A lesson (sim/lessons.js): the match itself, in the nets, with a coach over it. It bowls the ball the step wants,
 * stops or slows play at the moment there's something to do (scenes/lesson-cues.js), and judges the ball. Everything
 * the player does goes through the same controls and the same rules as a match.
 */

/** Counted in rather than stopped for: how slow play goes, from this long (s) before the moment. */
const SLOW = { rate: 0.4, from: 0.35 };
/** Held this long (s) with nothing done, play goes on, and the ball counts as a miss. */
const HOLD_FOR = 12;
/** A ball that's over stays up this long (s) before the next. */
const LINGER = 1.7;
/** Steps with nothing to bowl yet: the bowler waits till they're done. */
const BEFORE_BALL = new Set(["hands", "aim", "delivery"]);
/** Stuck on one of those this long (s), you can move on. */
const STUCK = 20;
/** AIM: where the ring starts, where it's wanted, and how near is there (m). */
const AIM = { from: { line: -0.25, length: 9.5 }, to: { line: 0.2, length: 6.5 }, near: { line: 0.08, length: 0.6 } };

export class LessonScene extends MatchScene {
  /** Real time (s), for what blinks while play is held. */
  realT = 0;
  progress = rules.newProgress();
  /** Progress made by the ball just played: the next ball's. */
  after = null;
  /** When this step began (realT). */
  stepAt = 0;
  result = null;
  tried = new Set();
  finished = null;
  /** The actions before this ball (scenes/player-actions.js), so `did` counts only this one's. */
  ballFrom = 0;

  constructor(game, id) {
    const lesson = rules.lessonOf(id);
    const cfg = { ...game.menu.cfg, format: "lesson", mode: lesson.mode, team: "AUS", opponent: "ENG", pitch: "green" };
    const seed = (Math.random() * 2 ** 31) | 0;
    // In a net, unless there's running or fielding to learn.
    const inNets = lesson.id !== "chase" && !lesson.steps.some((step) => step.stage);
    super(game, { ...cfg, inNets, light: "afternoon", lesson: lesson.id, seed }, lessonMatch(lesson, cfg, new Rng(seed)));
    this.lesson = lesson;
    this.steps = rules.stepsFor(lesson, onPhone(), stepSwing());
    // Straight into it: no walk-out for the last lesson's over.
    Object.assign(this, { teamWalked: true, walkOut: null, booth: null, callLine: null, banners: [] });
    this.nextBall();
  }

  get step() {
    return this.steps[this.progress.step];
  }
  /** Running and fielding lessons play the ball out; the nets would stop it. */
  get playsOut() {
    return !!this.step?.stage;
  }
  /** The fielding lesson's balls are bowled for you. */
  get fed() {
    return this.playsOut && this.human === "bowl";
  }
  /** A lesson is always seen from behind the batter, so up is always forward. */
  get closeEnd() {
    return "bat";
  }
  toggleCloseEnd() {
    this.say("THE VIEW STAYS PUT IN A LESSON.", false);
  }
  get padBinding() {
    return this.finished ? MENU_PAD : super.padBinding;
  }
  get touchMode() {
    return this.finished ? "menu" : super.touchMode;
  }
  get touchCalls() {
    return this.offering ? ["skip"] : super.touchCalls;
  }
  get touchHint() {
    if (!this.lesson || this.finished || this.phase === "pause" || !onPhone()) return null;
    if (this.cue) return this.cue.due <= rules.CATCH_ON_TIME ? this.input(this.cue.input).point : null;
    if (this.step.id === "hands") return this.input(warmUp().find((name) => !this.tried.has(name)) ?? "feet").point;
    if (this.step.id === "delivery") return this.input("choose").point;
    if (this.step.id === "aim") return this.input("feet").point;
    return this.phase === "setup" ? this.input("go").point : null;
  }
  /** Between balls, after a few misses (or a while with no ball to miss): move on if you like. */
  get offering() {
    if (this.finished || !this.nets || !this.waiting) return false;
    return this.progress.misses >= rules.OFFER_AFTER || (BEFORE_BALL.has(this.step.id) && this.realT - this.stepAt > STUCK);
  }
  /** Nothing to learn yet but where it lands: no buttons to press. */
  get aimOnly() {
    return this.step?.id === "aim";
  }
  get waiting() {
    return this.phase === "ready" || this.phase === "setup";
  }
  input(name) {
    return inputOf(name, deviceNow(), this.human === "bowl");
  }
  /** Has the player done this (at least `times`) this ball? */
  did(type, times = 1) {
    return (this.actions ?? []).slice(this.ballFrom).filter((a) => a.type === type).length >= times;
  }

  // --- The next ball. ---

  nextBall() {
    // (The match sets itself up before the lesson is there.)
    if (!this.lesson) return super.nextBall();
    if (this.after) this.progress = this.after;
    this.stepAt = this.realT;
    this.after = null;
    if (!this.step) return this.finish(true);
    this.ballFrom = (this.actions ?? []).length;
    this.catchAt = null;
    this.heldFor = 0;
    this.judged = false;
    this.commentary = "";
    if (!this.nets) return super.nextBall();
    this.assist = this.step.assist ?? "easy";
    setLessonBall(this.match, rules.ballFor(this.step, this.progress.hits), this.step.field);
    super.nextBall();
    if (this.step.id === "aim") this.target = { ...AIM.from };
    if (!this.fed) return;
    this.cur = this.newBall({ ...FED_BALL }, 0);
    this.setPhase("ready");
  }

  newBall(intent, error) {
    const cur = super.newBall(intent, error);
    // The run-up's beats are the last thing taught: till then they look after themselves.
    if (this.lesson && this.step?.id !== "rhythm") cur.beats?.forEach((b) => Object.assign(b, { error: 0, given: true }));
    return cur;
  }

  // Nothing but the lesson between balls (no simulating, no setting the field).
  betweenBalls() {
    return false;
  }
  updateReady() {
    if (!BEFORE_BALL.has(this.step.id)) super.updateReady();
  }
  updateSetup() {
    // The aim moves, or a delivery's chosen, but the bowler waits.
    if (this.aimOnly) {
      aimTarget(this);
      dragAim(this);
    } else if (this.step.id !== "delivery" || !(keys.pressed("Space") || keys.pressed("Enter"))) super.updateSetup();
  }

  updateRunup(dt) {
    if (!this.fed) return super.updateRunup(dt);
    this.cur.tRun += dt;
    if (this.cur.tRun >= this.cur.runupDur) this.release(0);
  }

  release(error, rhythm) {
    super.release(error, rhythm);
    const cur = this.cur;
    if (this.step.stage) this.playFor(cur);
    else if (this.human === "bowl") {
      const gold = cur.runup.zone;
      const at = releaseError(cur.runup, cur.releaseMark ?? 1);
      this.judgeBall({ error: at, gold, rhythm: runupRhythm(cur, assistOf(this)) });
    }
  }

  /** The shot played for you: sure to give you something to run, catch or throw. */
  playFor(cur) {
    cur.play = stagePlay(this.match, cur.intent, cur.delivery, this.step.stage);
    const shot = (cur.shot = cur.play.shot);
    cur.swingType = shot.type;
    cur.swingAt = this.arrival(shot.type, null, shot.feet) - SWING_TIME[shot.type] + shot.timingError;
    cur.backliftAt = cur.swingAt - BACKLIFT_TIME;
    cur.defendAt = cur.leaveAt = null;
    if (shot.charge > NORMAL_CHARGE * 1.2) cur.backliftAt -= 0.05;
  }

  // --- Frame by frame. ---

  /** The coach does the talking: a banner would land on the cue. */
  banner(...args) {
    if (!this.lesson || !this.nets) super.banner(...args);
  }
  flash(...args) {
    if (!this.lesson || !this.nets) super.flash(...args);
  }

  update(dt) {
    this.realT += dt;
    if (this.finished) return this.updateFinished();
    if (this.phase === "pause") return super.update(dt);
    this.cue = this.nets ? cueNow(this, this.step) : null;
    const rate = this.rate();
    if (this.held) {
      this.heldFor += dt;
      forgive(this, this.cue);
    }
    super.update(dt * rate);
    if (this.finished || this.phase === "pause") return;
    // What's shown is the cue as it is after this frame.
    this.cue = this.nets ? cueNow(this, this.step) : null;
    if (this.offering && keys.pressed("KeyN")) return this.skipStep();
    // Nobody timed a shot that was played for them.
    if (this.playsOut) Object.assign(this.juice, { timing: null, footwork: null, floats: [] });
    this.watch();
    if (this.nets && this.phase === "after" && this.phaseT > LINGER) this.setPhase("return");
  }

  /** How fast play runs: held for the player, slowed for them, or as it is. */
  rate() {
    const { cue } = this;
    const help = rules.helpLevel(this.progress);
    this.help = help;
    this.held = !!cue && help === 0 && cue.due <= 0 && this.heldFor < HOLD_FOR;
    if (this.held) return 0;
    return cue && help === 1 && cue.due < SLOW.from && cue.due > -SLOW.from ? SLOW.rate : 1;
  }

  /** The steps done without a ball, and a shot judged as it's played. */
  watch() {
    const { id } = this.step;
    if (id === "hands") {
      for (const name of trying()) this.tried.add(name);
      if (warmUp().every((name) => this.tried.has(name))) this.done();
    } else if (id === "faceUp" && this.phase === "runup") this.done(false);
    else if (id === "aim" && this.onSpot) this.done();
    else if (id === "delivery" && this.did("delivery")) this.done();
    else if (this.human === "bat" && this.nets && !this.playsOut && this.cur?.contactDone && !this.judged) this.judgeShot();
  }

  get onSpot() {
    const off = (key) => Math.abs(this.target[key] - AIM.to[key]) <= AIM.near[key];
    return off("line") && off("length");
  }

  // --- Judging. ---

  judgeShot() {
    const { shot, play } = this.cur;
    const { stride } = shot.feet ?? {};
    const timing = shot.timingError ?? 0;
    const { touchedBat: touched } = play.res;
    const gap = this.cur.stepped?.gap ?? 0;
    this.judgeBall({ shot: shot.type, gap, aerial: shot.variant === "aerial", touched, timing, stride });
  }

  ballDead() {
    // No appeals in a lesson.
    return this.nets ? this.completeBall() : super.ballDead();
  }

  completeBall() {
    super.completeBall();
    if (!this.nets) return;
    this.feedback = null;
    if (!this.playsOut) return;
    const { live } = this.cur.play;
    const out = live.outcome();
    const press = live.catchPressAt == null || this.catchAt === null ? null : live.catchPressAt - this.catchAt;
    this.judgeBall({
      runs: out.runs,
      out: !!out.wicket,
      recalled: this.did("run", 2),
      dived: this.did("dive"),
      called: this.did("throwCall"),
      press,
    });
  }

  judgeBall(ball) {
    if (this.judged) return;
    this.judged = true;
    const { step, progress } = this;
    const { ok, why } = rules.judge(step, ball);
    const said = PRAISE[step.id];
    this.say(ok ? said[Math.min(progress.hits, said.length - 1)] : whyNot(why, step), ok);
    if (ok) sfx.beep();
    this.after = rules.advance(progress, this.steps, ok);
  }

  /** A step with no ball to it: straight on to the next. */
  done(tell = true) {
    if (tell) {
      this.say(PRAISE[this.step.id][0], true);
      sfx.beep();
    }
    this.progress = rules.nextStep(this.progress);
    this.stepAt = this.realT;
    // EASY has the keeper's ball chosen already: back to the bowler's stock one, so there's a choice to make.
    if (this.step.id === "delivery") this.deliveryType = this.inn.bowler.p.bowl.repertoire[0];
  }

  say(text, ok) {
    this.result = { text, ok, at: this.realT };
  }

  // --- Moving on. ---

  skipStep() {
    this.progress = rules.nextStep(this.progress);
    this.after = null;
    this.result = null;
    this.nextBall();
  }
  again() {
    this.game.startLesson(this.lesson.id);
  }
  quit() {
    this.game.showLessons(this.lesson.id);
  }

  /** The last lesson's over is up: won or not. */
  endInnings() {
    this.finish(!!this.match.result && this.match.result.winner === this.match.humanTeam);
  }

  finish(won) {
    const { lesson } = this;
    if (won) save("lessons", { ...load("lessons", {}), [lesson.id]: true });
    if (won) sfx.cheer(1);
    else sfx.groan();
    const next = won ? rules.lessonAfter(lesson.id) : null;
    const rows = next ? [["next", `NEXT: ${next.name}`]] : won ? [["play", "PLAY A MATCH"]] : [["again", "TRY AGAIN"]];
    if (won) rows.push(["again", "DO IT AGAIN"]);
    rows.push(["quit", "ALL LESSONS"]);
    const { inn } = this;
    const words = !this.nets
      ? won
        ? `WON WITH ${inn.ballsLeft} BALL${inn.ballsLeft === 1 ? "" : "S"} TO SPARE. THAT'S EVERYTHING YOU NEED: GO AND PLAY A MATCH.`
        : `${inn.runs} THIS TIME. YOU NEEDED ${inn.target}. HAVE ANOTHER GO.`
      : lesson.done;
    this.finished = { title: won ? "WELL DONE" : "SO CLOSE", words, rows, sel: 0, next };
  }

  updateFinished() {
    const { rows, words } = this.finished;
    const step = (keys.pressed("ArrowDown") ? 1 : 0) - (keys.pressed("ArrowUp") ? 1 : 0);
    if (step) sfx.click();
    this.finished.sel = (this.finished.sel + step + rows.length) % rows.length;
    if (keys.pressed("Escape")) return this.quit();
    const tapped = mouse.pressed ? choiceAt(mouse.x, mouse.y, endChoicesTop(words), rows.length) : -1;
    if (tapped < 0 && !keys.pressed("Enter") && !keys.pressed("Space")) return;
    sfx.click();
    const [pick] = rows[tapped < 0 ? this.finished.sel : tapped];
    if (pick === "next") this.game.startLesson(this.finished.next.id);
    else if (pick === "play") this.game.toMenu();
    else this[pick]();
  }

  // --- Drawing. ---

  draw() {
    super.draw();
    if (this.phase === "pause" || !this.lesson) return;
    if (this.finished) {
      const { title, words, rows, sel } = this.finished;
      const shown = rows.map(([, label], i) => [label, i === sel]);
      return drawLessonEnd({ title, words, rows: shown, foot: hint(["UP/DOWN", "CHOOSE", null], ["ENTER", "OK", null]) });
    }
    if (this.step.id === "aim") {
      const p = projectClose(AIM.to.line, 0, AIM.to.length);
      drawAimRing(p, 170 * p.s, this.onSpot, this.realT);
    }
    if (this.view === "close" || this.waiting) this.drawCard();
    this.drawCue();
  }

  drawCard() {
    const device = deviceNow();
    const card = cardFor(this.step, { device, bowling: this.human === "bowl", ball: this.inn.legal });
    const names = this.step.id === "hands" ? warmUp() : card.caps;
    const caps = names.map((name) => {
      const { cap, codes } = this.input(name);
      return { cap, down: codes.some((c) => keys.down(c)), done: this.step.id === "hands" && this.tried.has(name) };
    });
    const offer = this.offering && device !== "touch" ? `STUCK? MOVE ON WITH ${this.input("skip").say}.` : null;
    // The bowler's own panel is on the left.
    drawLessonCard({ ...card, caps, result: this.recent, offer, right: this.human === "bowl" });
  }

  /** What was just said, till the next ball is on its way. */
  get recent() {
    if (!this.result) return null;
    const fresh = this.realT - this.result.at < 2.5;
    return fresh || (!this.waiting && this.judged) ? this.result : null;
  }

  drawCue() {
    const { cue, step } = this;
    if (!cue) return;
    if (this.help === 2 && !this.held) return;
    const { cap, codes } = this.input(cue.input);
    const named = step.id === "throw" ? CUE_WORDS.throw : (CUE_WORDS[cue.input] ?? "NOW");
    drawLessonCue({ word: named, cap, due: cue.due, held: this.held, down: codes.some((c) => keys.down(c)) }, this.realT);
  }

  /** The strip along the bottom, in place of the nets' (scenes/match-view.js). */
  drawStrip() {
    const { progress, steps, step, lesson } = this;
    drawLessonStrip({
      name: lesson.name,
      step: progress.step,
      steps: steps.length,
      hits: progress.hits,
      need: step?.need ?? 1,
      line:
        this.recent?.text ??
        (this.waiting && step && !BEFORE_BALL.has(step.id) ? `${this.input("go").say} WHEN YOU'RE READY` : ""),
      menu: hint(["ESC", "MENU", null]),
    });
  }
}
