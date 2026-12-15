# Roadmap

What's still to do, and the decisions later work should build on rather than re-ask. Finished streams and their
before/after numbers are in git history (this file before December 2026) and in the commit messages. Each new
stream is **High** usage (see CLAUDE.md) unless marked, so it waits for a go-ahead.

## What the game is

- A pub arcade game that also stands alone on desktop and mobile. Multiplayer is a later layer on top.
- Realistic sim, arcade presentation: the cricket should feel like cricket; the banners, juice and booth sell it.
- Keyboard first; touch, gamepad and an arcade stick also work. Controls are built round a stick: its direction
  is the feet, buttons what you do with the bat.
- Runs smoothly on a 2022 MacBook Air, an iPhone 14 and a **Raspberry Pi 5** (the budget-setter). Every effect
  is cheap or pre-baked and can be switched off.
- Real names for now; go fully fictional (grounds, teams, players, booth) before any pub install. No licensed fonts.
- Art: Claude builds templates and generators; the user supplies hero art (stadiums, scenery).

## Decisions in force

- **Assists** (EASY / NORMAL / HARD, default NORMAL), on the where-and-when page and in the pause menu. High-score
  entries show the easiest level used in the match.

  |                      | EASY                            | NORMAL              | HARD                |
  | -------------------- | ------------------------------- | ------------------- | ------------------- |
  | Rhythm taps          | wide beats, a miss costs little | as designed         | narrow beats        |
  | Gold zone            | wider                           | as now              | narrower            |
  | Aim after running in | landing marker stays            | crosshair stays     | crosshair hides     |
  | Ring batting         | true path from release          | your batter's read  | off                 |
  | Ring bowling         | truth after release             | truth after release | truth after release |
  | Suggestion           | shown and selected              | shown               | shown               |
  | Batting feet         | moved to the length             | as designed         | narrower window     |

- **Bowling:** a good player who mixes it up does about what the computer's bowlers do. A missed release gives a
  loose ball more than extras. The bouncer law (Law 41.6) applies. The run-up is three taps, with aftertouch earned
  by on-beat taps. The ring's colour is the length and its side the swing or turn.
- **Batting:** the feet decide where and when the bat meets the ball; ratings only add the error. The ball off the
  bat is a collision in the sim. The computer bats on the same rules.
- **Grounds:** one map of the ground drives every view. The close camera stays as it is; the far end is drawn at
  its true distance. The wide view is a TV camera far off and high that turns and zooms from one spot. Any layer
  can be painted over with the template tools (README, "Making a ground from a map").
- **Players:** 16-bit sprite art (render/rig/figure-ramps.js tones, banded shading, selective outline). Extra
  detail only on big figures: faces above about 80 px, hands and boots above about 60 px, none under 40 px.

## Balance targets

Your batting against the computer's bowling (tools/batting-report.mjs), and the computer's own (sim-report):

| Format | Good timing, right feet | Computer |
|---|---|---|
| T20 | 8.5-10 an over, out every 18-28 | about 8.2, a wicket every 19 |
| ODI | 5-6, out every 40-60 | about 4.68, a wicket every 38 |
| Test | 3-3.8, out every 70-110 | about 3.2, a wicket every 55-70 |

- Wrong feet (ODI): on the crease out every 15-25 balls, always forward every 15-20.
- Your bowling, mixing it up over 50 overs (tools/bowling-report.mjs): 4.5-4.8 rpo, a wicket every 30-35 balls.
- Run-outs as a share of dismissals, AI vs AI: 40+ overs 4-5%, 20 overs 6-8%, 10 overs 8-10%.

## Still to come

- **Players:** sprite art build 2 (faces and expressions, creases that follow the pose, contact shadows, hands,
  boots, gloves and bat detail, dithering above 80 px, evening and floodlight light on the tones); drawn
  celebrations and appeals for the bowler; per-player quirks in the action.
- **Batting:** still short of the targets: the wrong feet in the ODI, Test survival (good timing out every 45
  balls; Tests end on day 3), the computer's T20 a little fast and safe. The Classic Matches' targets have
  drifted (the chaser wins 15-80% against 30-40%). The paddle and switch hit have no clip of their own; aiming
  where to hit it (perhaps on HARD); the reverse sweep and scoop's bat turn at contact.
- **Bowling:** a decision for you: allowing for the angle to left-handers (`aimAllowance` in sim/delivery.js)
  takes the computer's bowling from 4.68 to 4.45 rpo and 37.9 to 27.8 balls a wicket. Around-the-wicket choices
  for the computer, a left-armer's own footmarks.
- **Fielding:** outfield catches are still rare, the direct-hit aim, fielding cards in the field editor, commentary
  on fielders' arms and hands, the field crossing over visibly between balls for a left-hander.
- **Tests and weather:** bad light, light rain while play goes on, a gloomier painting for each ground under
  cloud, attacking fields for a declaration and saving the draw. England's batting is weaker than Australia's
  (3.5 vs 4.6 rpo): worth a look.
- **Grounds and look:** the other grounds rebuilt from maps like Parklands; life in the ground (the crowd, flags);
  painting over layers; a night painting for The G; measuring on the Pi 5.
- **Commentary and GUI:** more drama and personality, the bottom ticker and bowling setup panel, commentary on
  fielders and left-handers.

## Later

- Fictional names and art before any pub install.
- Cabinet: attract mode, credits, a quick pub-match format, joystick and buttons.
- Better touch controls; multiplayer; signature stances; DualShock 4 support.

## Not applicable to the game (yet)

Drinks breaks, DLS (rain shortens a limited-overs game only before the start), net run rate, venue records and
career stats: the game has none of these to talk about.
