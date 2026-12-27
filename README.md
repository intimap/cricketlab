# BitWicket

(The repository is still `cricketlab`.) A 16-bit style cricket game (Australia, England, New Zealand, South Africa, India, Pakistan, Sri Lanka and the West Indies) for the browser. Play a five-day
Test, an ODI or a T20, or practise in the nets, on a green top, a dust bowl or a cracked
pitch, with a physics-based ball, wearing pitch and ageing ball, the weather, AI field placings and ball-by-ball
commentary.

Plain JavaScript modules and some images: no build step, and the game itself has no dependencies (`package.json`
is only for the Netlify score service). The one exception is spoken commentary: onnxruntime-web 1.20.1 and Piper's
British VCTK voice (dataset CC BY 4.0), pinned and fetched only when a player turns VOICE on, from `voice/` beside
the page (not in git: `tools/fetch-voices.sh` makes it).

## Run it

The game uses ES modules, so it has to be served over HTTP (opening `index.html` from disk won't work).
From the repo folder, either of these works:

```sh
python3 -m http.server 8000
# or
npx serve .
```

Then open http://localhost:8000. It plays with a keyboard, or with on-screen buttons on a phone or tablet. On a touch screen POWER (CONTROLS: BUTTONS) is a
tap rather than a hold: it lights up and stays on for that ball, then switches off.

It opens on the menu with a T20 chosen, so Enter goes on to choosing the teams, pitch, ground and time,
and Enter again starts it. The menu also has ODIs (50 overs), Tests (5 days), a
season and practice in the nets. All twelve ICC full members are there, each with a different side, batting order and
captain (C on the team sheet) for each format, from their 2026 squads with the names slightly changed.

New players are offered **HOW TO PLAY** the first time (it's always on the menu): five short lessons on the real
pitch, in the words of whatever they're playing with, a keyboard, a gamepad or a touch screen. Play stops at the
moment there's something to do, then slows, then doesn't. After three misses (or a while stuck) **N**, or MOVE ON on a
touch screen, goes on to the next step; Esc has SKIP THIS STEP too.

To publish it, turn on GitHub Pages (Settings → Pages → Deploy from branch → `main`, `/ (root)`).

## Controls

|                |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Menu           | First what to play (a match, and which kind, or practice), then the teams (your side on the left, the computer's on the right: Left/Right picks a side, Up/Down its team; practice instead picks one squad, batting or bowling, who bats, who bowls and, batting, the ball: side, delivery, length and line, each one or RANDOM), or a season (PLAY: A SEASON: pick a club for a NEW SEASON, or CONTINUE SEASON; saved as you go), then where and when (the ground first, with a picture of it beside the choices). Arrows to change, Enter to go on, Esc to go back; or tap (or click) any row, arrow or button. **CONTINUE MATCH** is at the top while one is saved: every match is kept in this browser after each ball, one ordinary and one season match, and the Esc menu's SAVE AND QUIT leaves it for later. Starting another over a saved one asks first. A season match left part-way can be carried on or, on the season page, played out by the computer (SIMULATE THE REST). In a practice session, Esc then PRACTICE changes any of it, and the pitch, from the next ball                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Batting        | Space to face up. **The arrows are your feet**: up is away from the camera (forward from behind the batter, back from behind the bowler), left and right as on screen. Push forward or back and he strides that way from then (strides take time: push late and he's caught part of the way); push forward twice quickly to go down the pitch; left or right takes him across towards the off side or away to leg while held, and he stays there. Held through the bowler's run-up, it's the trigger: he goes that way as the ball is let go. No push and he stays on the crease. **S** attack (a drive off the front foot, a cut, punch, pull or glance off the back), **A** defend, **W** loft, **D** improvise (a sweep; across to the off side, a reverse sweep; going back, the ramp). No button = leave. **The step is the backswing** (CONTROLS: STEP AND SWING, below): how long you wait between the two is how hard you hit it. Play late to go finer, early to go squarer. **↑** / **↓** after the shot to run or turn back; press the same way again while they're running to keep running (they turn and go again as they get in; turning back cancels it, and **+1** on the run bar shows each run asked for). When a batter is within 2 m of his crease, **DIVE!** flashes over the run bar: **Space** (gamepad A, or a tap on the picture) dives (the batter in danger, if both are close: the one the throw is going to), his bat grounding a metre sooner, but he's down for a second before he can run again |
| Bowling        | Arrows, or a drag of the mouse from anywhere, set line and length (Shift = fine), number keys pick the delivery (or click its name to see them all), **E** effort, **T** over/around the wicket, **F** field preset, **V** (or a click on the little map) drag fielders with the mouse, **N** new ball (after 80 overs), **Enter** takes the keeper's suggested ball (on a button bottom left until it's set). Space to run in, then Space on his last two footfalls before he leaps (the two notches on the meter: on the beat gives full pace and a tight line, off it slower and wilder; high effort tightens the beats and rewards them more) and Space at the delivery stride to release: early pitches it shorter, late fuller, very late is a no-ball (never let go on EASY, only a poor ball). Holding ←/→ adds aftertouch only if the rhythm earned it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Fielding       | While the ball is live (when bowling): **Space** as a catch arrives (well timed it helps, mistimed it hurts, no press leaves it to the fielder); **Z** / **X** call the throw to the keeper's or the bowler's end                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Celebrations   | Space, Enter or tap the game to skip a boundary or wicket celebration. A wicket, six, drop or near run-out is then replayed from another angle (the close view from the other end in slow motion, then the wide camera on the ball): Space, Enter or a tap skips it. In the POSTER and Y2K looks the replay's camera is free: the arrows, or a drag, turn it round the play. The walk-outs (each side at the start of an innings, each new batter) skip the same way; WALK-OUTS in the pause menu sets them ON, BATTERS ONLY or OFF. LOOK (there, and on the menu) changes between PIXEL, POSTER and Y2K                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Between balls  | **O** sim an over, **P** sim 5 overs, **V** view the field. In a Test: **L** sim to the next break (lunch, tea or stumps), and batting, **C** twice to declare                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Assist         | **EASY**, **NORMAL** or **HARD** on the where-and-when page (or in the Esc menu). EASY widens the beats (a miss costs little) and the gold zone, keeps the landing spot up as you run in and picks the keeper's ball for you; batting, it moves your feet to the length for you (you choose the shot and time it), widens the timing window by a third, shows the ring's true path and marks where the ball will land. HARD narrows the beats and zone, hides the aim once you run in, narrows the batting window (0.8 times) and turns the ring off. On NORMAL and HARD the landing mark only shows as the ball pitches. Batting on EASY and NORMAL, half a second before the bowler lets go a beep sounds and the zone the ball will pitch in flashes across the pitch in its ring colour (purple yorker, green full, gold good length, red short), so you can set your feet for it; nothing pauses. Not on HARD. Scores show the easiest level the match was played at                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Test matches   | Five days of 90 overs, with lunch, tea and stumps. The box says when it's time to declare; after the first innings each, a lead of 200 lets the captain enforce the follow-on (arrows and Enter when it's yours, with the dressing room's advice shown)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Appeals        | **H** to appeal for LBW when bowling (appealing for nothing irritates the umpire). **R** to review a decision that goes against you, or **Space** to accept it; play stops for up to 10 seconds while you decide (two unsuccessful reviews per innings). **Space**, **Enter** or a tap skips to the verdict. The umpire gets one in seven or so wrong                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Anytime        | **M** sound, **G** slow motion (to watch the bowler's action and the strokes), **−** / **+** lower or raise the close camera (five heights, also CAMERA in the Esc menu's settings: higher up, the ball's length and distance are easier to judge), **Esc** pause and scorecard (the camera follows the play on its own). Test builds only: **F1** freezes the game and opens the bug-report box (drag on the picture to mark the problem, type or speak a note, Ctrl+Enter sends, Esc cancels). On the scorecard, here or at the end of an innings, **Tab** or **C** turns to the CHARTS page (the wagon wheel and the pitch map), and **←** / **→** pick whose balls: the whole innings, one batter or one bowler                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Gamepad        | Any browser gamepad or arcade stick. Menus: stick or d-pad to move, **A** to choose, **B** back. Batting: the stick is your feet; **A** attack (and face up, skip, accept), **X** defend, **Y** loft, **B** improvise, or the right stick to swing (up attack, down block, out to a side sweep), **LB** review; **RB**/**RT** power on BUTTONS, back views the field, start pauses; after the shot the stick runs and **A** dives. Bowling: stick sets line and length, **A** runs in, taps the beats and lets go (and calls for a catch), **B** the keeper's ball, **X** effort, **Y** field, **RB** the next delivery, back over or around, **LB** appeal, **LT**/**RT** call the throw                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Touch          | On a phone or tablet held sideways the picture fills the screen (Android's bars go at the first touch; on an iPhone, Share then Add to Home Screen) and the controls are see-through over it: MENU top left, and the little map to see or set the field. Batting, the feet stick on the left and, on the right, a stick to swing with (up attack, down block, out to a side sweep) under a LOFT button; on STICK just the two sticks; on BUTTONS, DEFEND, ATTACK, LOFT, IMPROV and POWER; tap the picture to face up, skip or dive. Bowling, drag anywhere to aim; on the right are the ball (tap its name for the others, and over/around), the effort and BOWL. As he runs in, tap the right half on the beats and to let go, and lean the left thumb for aftertouch. APPEAL takes BOWL's place, and REVIEW comes up, only when there's one to make                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Step and swing | **CONTROLS: STEP AND SWING**, how everyone starts. Two moves: step (any arrow) and the bat goes back; then **S**, **W** or **D** (or the right stick) brings it down. The time between is the size of the swing: under 0.1 s a poke (soft hands, along the ground, the most room for error), about 0.2 s the usual shot, 0.32 s or more a full swing (all the power, 15% less room for error; a sweep is slogged). Past about 0.55 s it adds nothing and the timing goes loose. No step at all is a poke; a block (**A**) needs none. On EASY the feet still go to the length by themselves, so a step any way will do. The bar beside the batter fills with the gap, on EASY and NORMAL                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Buttons        | **CONTROLS: BUTTONS**, as it was before: one press lifts the bat and swings it. Hold **Shift** for power, or tap it to arm power for the ball (tap again to disarm); a power shot loads for 260 ms instead of 140, so play it earlier                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Stick          | **CONTROLS: STICK** (on the where-and-when page, or in the Esc menu) puts the whole bat on one stick: a gamepad's right stick (a DualShock's right thumb), or a second round stick on a touch screen, on the right. The other stick is still the feet. Pull back and the bat goes up; push forward and it swings, timed from the moment the stick passes the middle. No backswing (just push forward) blocks; pulled back a little attacks; pulled back to the stop lofts; pulled out to the side instead sweeps (to leg) or reverse sweeps (to the off side), or ramps off the back foot. Snap it forward from well back for power. Pull back and let go, or do nothing, to leave. The bat can go up while he runs in. On EASY and NORMAL a gauge beside him shows how far back you are and the shot it will be. The keyboard keeps its keys; a pad without a right stick keeps its buttons, and in STICK mode a pad's shot and power buttons do nothing (A still faces up, skips and dives).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Stick plus     | **CONTROLS: STICK PLUS** is STICK with two changes. Sweeps are a roll: out at one side, round through the bottom and up the other side; the ball goes the way the stick finishes (leg side round to off is the reverse sweep, off round to leg the sweep; the ramp off the back foot), played as it gets there; a fast roll is the slog-sweep or switch hit. And the follow-through aims: pulled straight back and pushed straight up is the shot's own line; move round to a corner first and push across through the middle, and it goes the way the stick travelled (up to 45 degrees, half that for a block; from the bottom-left to the top-right aims right). How far back counts only the straight-back part, so a corner doesn't make it a loft. Hitting across the line is riskier: an early or late bat finds an edge. The gauge adds an arrow for the aim                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

Sound uses the built-in Web Audio engine: layered bat contact sounds, a stereo crowd and short broadcast
cues. Esc → AUDIO MIX adjusts effects, crowd, broadcast and commentary voice volumes independently; arrows or tapping a bar
change its level, and settings are kept on this device. M still mutes everything, voices included.

**VOICE** (Esc menu, or the where-and-when page): TEXT ONLY (the default) or VOICE AND TEXT, the three commentators
spoken. The first time, a box explains the one-off download (about 20 MB, kept by the browser, then offline) with
DOWNLOAD and NOT NOW; REMOVE VOICES (Esc menu) forgets it. On a device that falls a ball behind, it goes back to text.

## The nets

Practice is ball after ball. You bat in a net on the practice ground, and Space (or a tap) brings the bowler in for
each one, as in a match. He's back at his mark about a second after you've played, off a shorter run-up but at his full
pace; press before then and he comes straight in. The camera stays behind you, the netting stops the ball, and a
wicket (LBW too) is called and forgotten: no appeal, review or replay. The coach gives one line on each ball, up till
the next is bowled; Esc then PRACTICE has all of it for the last one. Along the bottom are the balls, the good ones,
the times out and how many good ones in a row. Bowling, you pick each ball as in a match.

## High scores

Every finished match ends on an arcade high-score screen: the result (won or lost by so many
runs or wickets), a name of up to 15 letters (type it, or Up/Down to change a letter, Right for the next, Left to
take one back; on a phone, KEYBOARD opens the phone's own keyboard), then the table. Nets and single spells have no
table. Each kind of game has its own table (`match-20`, `match-50`, `test`; the old 10-over and Classic Match
scores are kept, off the menu); the menu's HIGH SCORES
row shows the one for the game chosen.

Ranking: wins above ties above losses. Wins by wickets (you chased it down) come first, more wickets in hand then
more balls to spare; then wins by runs, biggest margin first. Losses by runs (you fell short chasing) rank above
losses by wickets, narrowest first. In Tests, wins by an innings come top and innings defeats bottom, and draws
sit between ties and losses. Equal results keep the order they were set in.

The tables are shared by everyone playing the same copy of the game, kept in the first of these that works:

- **claude.ai artifact:** the artifact's shared database (publish it with the `db` capability).
- **Netlify:** the site's score service, `netlify/functions/scores.mjs` at `/api/scores`, which keeps each table
  in Netlify Blobs. Netlify installs its one package (`@netlify/blobs`, in `package.json`) and deploys the
  function along with the site; there's nothing to set up.
- **Anywhere else** (a local server, a saved file), or when the viewer isn't allowed to write to the shared table:
  this browser's storage, and the table says "on this device only".

The score service checks what it's sent (known table names, a name the font can draw, a possible rank) and stamps
each score with its own clock, but anyone who can reach the site can post a score, so treat the table as a game
between friends rather than a record.

## The weather

Every match (not the nets) starts with a weather report, and a Test has one each morning:
sunny, overcast, humid, hot and dry, or showers, with the commentators' take and an icon by the score. Cloud and
humidity help the ball swing; heat dries the pitch so it cracks and turns sooner, and quickens the outfield; rain
leaves a damp, seaming pitch and a slow outfield, and costs overs (a limited-overs game is cut short before the
start, down to no fewer than 5 overs a side). Each ground has its own climate, and a day's weather often carries
into the next. Cloud greys the light and fills the sky, humidity hazes it, heat sharpens it, and rain darkens it.

There's a wind too, blowing one way all day: the arrow and number (km/h) by the weather icon. It carries lofted
shots or holds them up, and as the bowling changes ends each over, so does which side it helps. Below 5 km/h
there's no arrow. The nets are still.

Rain can also stop play. The covers come on, a panel says what it cost, and Space carries on. In a Test the overs
come off the day, and a long enough stoppage ends it. In a limited-overs game both sides' overs are cut and the
side chasing gets a revised target, in proportion to the batting each side had left to use (the game's own rule
in `sim/rain.js`, not the official DLS tables).

The light changes through the day. TIME on the menu is when play starts: a Test moves on a time each session
(MIDDAY, then AFTERNOON after lunch and EVENING after tea; starting in the AFTERNOON it ends under floodlights),
back to the start each morning. A game of 20 overs a side or more plays its first innings in the starting light
and its chase in the next two. The nets and rain-shortened games keep the time chosen. Tests are played
with a red ball (pink if the day goes on under lights), limited-overs games with a white one and coloured kit
(the visitors change if the shirts clash).

## Batting: your eye

The striker's **eye** fills as he gets his eye in (it pulls the **PRESSURE** meter, top left, towards **BAT**: see below). Every well-timed shot fills it a little, and a perfectly
middled one fills it more; a well-timed block helps a bit. Being beaten (or bowled, or hit on the pad
playing a shot) knocks 15% off what's left and an edge 5%, while an air swing empties it; leaves and mistimed shots leave
it as it is. The fuller it is, the bigger the multiplier on every shot you play (up to x1.4): more bat
speed, and a slightly bigger timing window and sweet spot. Each batter has his own eye, so a new batter starts from
nothing, and off strike it fades slowly, by 0.05 over an over his partner faces. The computer's batters have an eye too,
built and lost by the same rules, so a set batter is harder to bowl to. The numbers, shared by both, are at the top of
`sim/eye.js`.

## Bowling: the battle

Each computer batter has a hidden weakness (loose outside off, a compulsive hooker, hates the short ball, shaky against spin early on, or late on the full inswinger). Watch for plays and misses: the commentators will hint at it, then call it, and it's tagged under his panel once it's plain (or once he's faced 24 balls: by then your side has worked him out). Batting, they read the bowler's plan for each new over (READ: SHORT BALL COMING).

- **Memory:** bowl the same ball over and over and he lines it up. Break a pattern (three going away, then one back in; three short, then a full one) and he's more likely to edge or miss. Switch between over and around the wicket with **T** while aiming; the target stays fixed and the release angle changes.
- **Pressure:** dots and maidens build the pressure; boundaries release it. The **PRESSURE** meter top left is one bar, **BAT** at the left end and **BALL** at the right: the striker's eye pulls its marker towards BAT and the pressure (counting one and a half times) towards BALL, and it glows at either end. Under pressure batters get impatient: slogs, charges and bad calls for runs.
- **Seeing the battle:** the keeper suggests each ball from the computer's own plan for the over (using his
  weakness only once it's been given away); **Enter** takes it. With the list of balls open, a pitch map of the last 12
  balls to this batter (a wicket red, a boundary gold, beaten blue, runs cream, a dot green). After each ball a
  word on how he read it (SURPRISE!, DIDN'T PICK IT, ON HIS WEAKNESS, HE'S LINED IT UP), and at the end of each
  over a summary: the balls, where they pitched, and a line on how it went. Batting, the delivery isn't on the
  score bar until he's played it; then the speed gun names it.
- **The ring:** a bold half ring round the ball in flight: its colour is the length it's going to (purple a yorker,
  green full, gold a good length, red short), its side the way it will move (both sides, fainter, when it's
  going straight on). Batting, it's your batter's read: it comes up once he's read the ball (earlier for a
  better batter with his eye in) and shows what he thinks, so a googly or slower ball he hasn't picked shows
  the decoy. Bowling, it's the truth from release.
- **Rhythm:** two taps on the bowler's last two footfalls before he leaps, then the release. An ordinary rhythm
  (about 60 ms off each beat) bowls the ball as it was; on the beat he's a touch quicker and tighter, and earns
  his aftertouch; off it he's slower and sprays it (`sim/rhythm.js`). Spinners' beats come slower.
- **Left-armers:** Stork (Australia), Janssen (South Africa), Afreedi (Pakistan) and Madushanko (Sri Lanka) bowl
  left-arm fast; Ravindran, Santna (New Zealand), Maharajh (South Africa), Jadeya (India) and Jayasuria (Sri
  Lanka) left-arm spin, which turns away from a right-hander. They run in and
  release from the other side of the stumps (the umpire stands on the other side too) and angle the ball across
  a right-hander, so aim a little straighter. Swing keeps its names by the batter: a left-armer's outswinger
  still goes away from a right-hander.
- **Release timing:** the meter starts slowly and accelerates smoothly towards the gold zone. Release there for a perfect delivery. The zone shrinks as the bowler tires. A mistimed release is a loose ball (early drops it short, late drags it full, either drifts wide of off); only very late, in the red, is a no-ball, followed by a free hit (not in a Test).
- **Variations:** quicks have bouncers (two an over that pass the batter above the shoulder; a third is a no-ball and a first and final warning, and the next time in the innings the bowler is taken off and someone else finishes the over), yorkers (overpitch it and it's a full toss), slower balls and cutters; spinners have an arm ball, a googly (leg-spinners), and flight (**E** cycles flighted, stock and flat): a big loop grips and turns but gives him time, a dart hurries him and hardly turns, and each spinner has a pace of his own. There are four kinds of pitch (green top, road, dust bowl, cracked) and no two of a kind are the same: what you see (grass, dust, cracks, a dark damp patch) is how it plays, and a crack only matters to a ball that lands on it. Against spin, get right to the pitch of the ball or right back; caught in between, step the way it turns (EASY does that for you). On a worn pitch, especially the dust bowl, footmarks appear outside leg (and off) and turn sharply.
- **Fields:** a new bowler starts with the field his captain would set. **F** cycles the presets (attacking, balanced, powerplay, spread, defensive, spin) and the traps (bouncer trap, leg slip, ring field); **V** lets you drag fielders.
- **Powerplay:** in a T20 only two may stand outside the ring (the line painted on the grass) for six overs, then five. In an ODI it's two for ten overs, four to the 40th, then five. It binds both sides: a fielder of yours dragged too far stops at the ring. Tests have no limit.
- **The captain adapts:** score in one place and the computer's captain puts a man there; hit one sort of ball and he bowls you another. The screen and the commentators say when someone moves for you. He's slow to notice on EASY, steadier on NORMAL, and on HARD he watches every ball. Hit somewhere else and the gap comes back.

## How the code is organised

```
index.html            page shell
assets/               the few images: layers painted over the map-built grounds (venues/), the clouds and the menus' backdrop;
                      the Y2K look's models (models/, built by tools/blender/: y2k-people, y2k-heads (heads.py, hair.py, make-heads.py) and y2k-ground)
src/
  main.js             boot, asset loading, game loop, scene switching
  assets.js           every image the game loads, by id
  math.js             clamp, easing, angle helpers
  version.js          the last merge's date, for the menu's LAST VERSION (the build fills it in from git)
  engine/             browser plumbing, no cricket in here
    screen.js         640x360 pixel frame buffer, scaling, drawing primitives; drawCut (a drawing with shapes cut out once),
                      layUnder (a sharper picture shown behind the frame)
    analog.js         a second analog stick (a pad's right stick, the touch swing stick), read as how far, not keys
    gl.js             small WebGL2 helpers: programs, textures, targets
    glb.js            reads a .glb model file: its meshes and pictures
    pace.js           how big a picture this machine can draw smoothly: smaller when frames come late, bigger again with time to spare
    text.js           drawing, measuring and wrapping text in the game font
    font-glyphs.js    the text font's letters: bold serif capitals and figures, seven pixels tall, each its own width
    font-field.js     the field font: wide, thin capitals for words that pop up over the play
    print.js          the printed frame (the POSTER look): the inks the pixel colours turn into, smooth shapes, panels, paper grain
    y2k-ui.js         the Y2K look's panels, and the colours the pixel look's turn into
    lettering.js      its typefaces, a set for each look (assets/fonts/): loading, measuring and setting a line
    silhouette.js     cast shadows: a sprite's shape sheared onto the ground, all of a frame's in one layer
    bug-report.js     test builds: F1 freezes the frame and sends a note, a marked box and the game's state to the artifact database
    outline.js        a sprite drawn with a 1px outline round its whole shape: one colour, or each edge a shade
                      darker than the kit it borders, darker still on the shadow side (the figures)
    input.js          keyboard and mouse state, polled per frame
    touch-hints.js    pointing at an on-screen control: a glow round it and a ghost thumb making the move (lessons)
    touch.js          see-through controls for phones (the sticks, MENU) and taps on the picture itself, pressing the same keys
    full-screen.js    filling a phone's screen at the first touch, where its browser allows
    frame-size.js     the frame's 640 by 360
    bleed.js          how far past the frame's sides the picture goes to fill a wider screen; everything keeps its place
    gamepad.js        the browser's gamepads: stick and d-pad as arrows, buttons as each screen's keys
    audio.js          synthesised sound effects, stereo crowd and audio mix
    audio-synth.js    generic enveloped oscillator and noise voices, and a sharp click
    music.js          plays a looping song from its notes, booked ahead on the audio clock
    storage.js        small settings, and saves, kept in this browser
    taps.js           what on the page takes a tap: what's drawn says so as it draws it, the page asks what was tapped
    speech.js         text to speech: the voice download (kept in Cache Storage), the worker, lines in priority order
    scores.js         high-score tables: the artifact's shared database, or this browser
  speech/             the commentary voice's worker side (no cricket): worker.js (download, load, synthesise),
                      piper.js (the Piper model on onnxruntime-web), phonemize.js and ear-text.js (our own text to RP phonemes:
                      CMUdict, rules, a names table), paths.js (where the worker and voice/ are)
  sim/                the cricket model, no drawing in here
    geometry.js       pitch dimensions and the world coordinate system
    net-lane.js       a practice net: where a ball meets the netting, how it bulges, and the ball dropping off it
    handedness.js     left-handers: the sim in the striker's frame, deliveries mirrored into it
    rng.js            seedable random numbers
    teams.js          how a squad becomes players: skills by role and class, bowling styles, looks
    ratings.js        the ratings out of 100 on the team sheets: each player's, and a side's BAT and BOWL
    team-list.js      every team the menu offers (the ICC's twelve full members)
    squads/           every country's squad, one file each: its players, and its XI, captain and keeper for each format (SIDES)
    conditions.js     the four kinds of pitch, this match's own (laid on dice of its own), wear and ball marks; ball wear (swing, reverse, grip)
    pitch-traits.js   what makes one pitch differ from the next of its kind: grass, crumble, cracks and damp, how ground and weather lean them
    spin.js           what a spinner puts on it: his own pace, loop and dart, drift, dip, and how far it turns or goes straight on
    spin-plan.js      how the computer's spinner mixes his flight, and aims at a crack
    spin-read.js      playing the turn: to the pitch of it, right back, or caught in between, and stepping the way it turns
    wind.js           the day's wind: how hard at each ground, turning round with the ends
    weather.js        the five weathers, what each does to the pitch and outfield, each ground's climate
    rain.js           rain stopping play: when, the overs lost, the revised target
    bowling-side.js   over/around release geometry and follow-through position
    delivery.js       bowling: what the bowler puts on it (release, swing, seam, spin, dip, bounce)
    bowled-flight.js  its path from hand to keeper: slowed by the air, late swing, dip, the bounce
    runup.js          the player's run-up and release meter: rhythm, ramp, stride surges
    bat-impact.js     blade contact coordinates: where on the blade, how thick an edge, toe/splice rebound
    bat-ball.js       the ball off the bat as a collision: bat weight, bounce, face angle and tilt, edges, spin
    feet.js           the batter's feet: where and when the bat meets the ball, how high and low it reaches, the computer's feet
    footwork-words.js the word by the timing meter for what the feet did (GOOD STRIDE, WRONG FOOT...), and the coach's tip
    strokes.js        the stroke matrix: button, feet and ball make the stroke, its variant (slog, aerial) and its name
    bats.js           each batter's bat (weight, edges, handle) from his ratings or his squad, and what it does
    styles.js         how the format and the batter change the computer's game: short-game hurry and death bowling,
                      Test patience, bowlers reading a batter's feet
    shot-timing.js    backlift durations, the player's timing window and power charge (input, animation, reports)
    step-swing.js     STEP AND SWING: the time between step and swing as power, timing window and soft hands
    batting.js        the shot: timing, where the bat goes, edges, LBW, bowled
    shot-choice.js    which shot suits which ball: front or back foot, the back-foot shot
    shot-direction.js where a shot goes and what it's called, finding the gap, and STICK PLUS's aim (and its risk)
    describe.js       where a shot went, as commentators say it, and its scoring zone
    over-review.js    a line on how an over went, from where it pitched and how he read it
    bouncer-law.js    too many bouncers: the no-ball, the warning, taking the bowler off
    rhythm.js         the player's run-up rhythm: the beats graded, and what it does to the ball
    eye.js            every batter's eye: built by well-timed shots, dented by misses and edges
    plans.js          the battle with the bowler: hidden weaknesses, memory of recent balls
    walkout-stats.js  the stat under a new batter's name as he walks out (and under a side's): a ranked list, best that applies wins
    nightwatchman.js  a Test's nightwatchman: a tail-ender sent in late in the day ahead of the top order
    booth-walkout-lines.js  the box on the walk-outs: a side taking the field, the openers, a new batter by how he comes in
    scouting.js       reading a batter's weakness from how he plays it: a hint, then given away
    ball-in-play.js   after the shot: the ball's flight, who fields it, boundaries, the outcome
    ball-flight.js    the air's push on the ball: drag, the bend from its spin, the wind
    ball-roll.js      a free ball in the air and along the ground: drag, bounce (topspin skids on), friction
    running.js        the batters' running: calling and abandoning runs, who's at risk, the computer's calls
    fielder-motion.js how fielders move: accelerating, turning, easing up, set, dive/get up, walking in
    fielder-ai.js     who chases the ball, who cuts it off, who covers the stumps
    fielder-catch.js  catches, stops and fumbles when the fielder gets to the ball
    fielder-throw.js  release time, stumps or back to the bowler (relayed from the deep), shies, wild throws; the throw arriving (run-outs)
    fielding-calls.js the player's calls while fielding: a timed press for a catch, the throw's end
    field.js          field presets and position names
    powerplay.js      the ring and how many may stand outside it, over by over
    captain.js        the computer's captain: the field for the over, then men moved to where you score and balls you haven't hit
    bowling-plan.js   who bowls when: long spells in a Test; in limited overs short ones, the two best finishers kept for the end
    finish.js         how much it's the finish (last quarter: by wickets in hand, or the rate), and how new a batter is
    ai.js             computer bowler, delivery and shot choices
    innings.js        scorebook, cards, strike, bowler fatigue
    innings-charts.js every ball for the charts (where it pitched, where the shot got to), whose balls to show
    match.js          plays innings ball by ball, swaps sides, works out the result
    formats.js        game formats, the menu's three kinds of match and which side plays in each
    match-saving.js   a match between balls as plain data and back, exactly (name a new class of the match's there)
    season.js         a season: home-and-away fixtures, the ladder (points, NRR), simulated matches, finals, stats
    season-clubs.js   the season's eight made-up Melbourne clubs and their generated squads
    lessons.js        the tutorial's lessons as data: steps, the ball each is asked of, what counts, how the help fades
    lesson-balls.js   a lesson's match, its next ball, and shots played for you that suit the step (a single, a catch…)
    practice.js       practice in the nets: one squad, the batter and bowler chosen, the ball asked for (side,
                      delivery, length, line, or RANDOM) aimed to arrive there; no overs, score, tiring or wear
    test-match.js     Tests: the five-day clock, declarations, the follow-on, the result or draw
    coach.js          the nets coach: a verdict on every ball faced or bowled
    leaderboard.js    high-score entries from a result, and how they rank
    call.js           the plain call (HPD): what was bowled, the shot, the result; what the commentary is checked against
    commentary.js     simulation commentary records, over summaries and sledges
    moments.js        spots situations worth talking about (droughts, pressure, near run-outs...)
    ball-tracking.js  what an LBW review shows: the three checks, the ball's path, how it met the stumps or by how much it missed
    big-ball.js       the big ball: a hat-trick ball, a last ball that can still win it, the winning hit, and what came of it
    match-memory.js   the match memory: ball by ball, named moments for the commentary (turning points, duels,
                      let-offs, the chase, phases); detectors in families, once per situation, cooldowns, a short wait list
    memory-moments.js the memory's moment types and each one's priority, cooldown and how long it may wait
    memory-duels.js   its duels (one bowler, one batter, across the match) and let-offs (drops, missed run-outs, lost reviews)
    memory-phases.js  its chase (rate thresholds with hysteresis, a boundary an over, checkpoints) and phases (new
                      ball, reverse swing, turn, powerplay's end, the light, the last over before a Test break)
    memory-input.js   the memory's plain inputs from a played ball and the match
    win-probability.js a simple, deterministic chance of winning, for the memory's turning points
    commentary-narrative.js  the innings' running story (spells, partnerships, pressure) for the box
    over-summary.js   a recap of the over just bowled
    commentators.js   commentary voices and compatible booth entry points
    lines.js          the commentary's words, loaded from lines/*.json: per voice, per case, by format
    lines/            the line files (JSON): calls, results, overs, stories, moments, colour, scene, reads,
                      finishes, banter, memory (the match memory's moments), depth (the deeper reads), jokes
                      (running jokes, a stage at a time), replies (one voice answering another)
    situations.js     every situation the lines are for: its rest, its {facts} and its cases
    booth-editor.js   every ball: the caller's call, then a remark (or an exchange) from the other two voices;
                      the run-up remark and the start-of-over remark; the voice lean and no-repeat memory
    ball-reads.js     the everyday reads of a ball: timing, feet, a charge, the bouncer, the yorker, a dive...
    match-situations.js  the end of a chase, the tail wagging, a Test's lead and draw; the powerplay, the follow-on
    runup-reads.js    the pattern of the over so far, read as the bowler runs in (never the ball in his hand)
    booth-caller.js   factual outcome classification and fresh calls for how the ball ended
    booth-context.js  read-only match situations and story priorities
    booth-depth.js    the deeper reads over several balls: a set-up paying off, a boundary against the field, a
                      batter's favourite side, the quickest ball, a first innings against par, amends, a let-off out
    booth-asides.js   the running jokes that build through a match, and the other voice's quick answer to a remark
    booth-chat.js     between-balls chat topics for the box
    booth-policy.js   final HPD duplication and booth line validation
    booth-beats.js    the caller's words for the start of the over, the run-up, the delivery and shot at the bat
    booth-moment-lines.js  how much each smaller moment (ducks, maidens, big overs, jaffas, the equation) is worth saying
    booth-drs-lines.js  the LBW decision and the review in stages: given, reviewed, tracking, verdict
    booth-venue-lines.js  scene-setting: each ground, and the pitch report at the start
    booth-law-lines.js the umpire's bouncer warnings and a bowler taken off
    booth-wrap-lines.js the box's wrap-up over the scorecard at the end of an innings or match
    booth-weather-lines.js the box on the weather, lunch, tea and stumps, and the call to declare
    field-reading.js  what the field says about the plan (slips, bat-pad, boundary riders, the ring)
    broadcast-context.js  broadcast pressure and tactics stories from the ball and the narrative
    field-chatter.js  fielders' send-offs and chirps, in each side's own voice
    pack-voice.js     picks commentary-pack lines that are true of the ball, fresh each time
    commentary-pack/  the commentary pack's factual ball calls (v1/ball_calls.json)
  render/             drawing, no game rules in here
    camera.js         projections for the close (either end) and wide views
    grounds.js        grounds as data: each one's map, name and ends, the square's colours, pitch looks
    home-grounds.js   each team's home ground (built from its map), and the pitch it usually has
    ground.js         the close view's field: outfield, pitch, creases and far stumps through the close camera
    ground-paint.js   the ground painter's kit: pitch sizes, colour helpers, noise, clouds, cracks
    near-stumps.js    the stumps behind the batter in the close view, upright or broken, drawn through the close camera
    side-stumps.js    the stumps through the side-on replay camera, standing or knocked back
    walk-out.js       a batter walking out: through the gate camera, and the caption with his name and a stat
    walk-out-poses.js the walk-outs' batters: gloves and helmet on as he walks, jogging in, the out batter's raised bat or bowed head
    poster/           the POSTER look: every view from solid shapes in flat inks (WebGL2)
      poster.js         the printer: the close view's scenery printed once and kept (`draw`), a moving camera's afresh (`drawMoving`)
      pitch-print.js    this match's pitch for the printer: its grass, dust, cracks and damp, the balls' marks, the puff off it
      poster-tell.js    what the printer tells its programs first: the light, the inks, the state of the ground
      poster-buffers.js its textures and lists of shapes on the graphics card
      poster-targets.js the pictures the printer draws to, all made afresh when their size changes
      slices.js         the scenery cut into slices round the ground, so only those in view are drawn
      lens.js           its camera, in camera.js's terms (setCloseLens), so markers land where it draws
      inks.js           the four printings (times of day), and what weather, the pitch and the ground do to them
      place-inks.js     each ground's own colours by day, and its own sunset
      shaders.js        its shaders: two flat tones each, the sky, the paper grain
      solids.js         capsules, faces and their paints; a player's melt into one skin (fuse)
      poster-figure.js  a player in solid shapes on the shared skeleton: build, headgear, hair, beard, pads
      poster-props.js   bats, stumps, the ball with its edge, its streak and where it pitched
      tracking-props.js the ball tracking's tube, and the stumps it hits
      poster-ground.js  a ground's scenery from its map: the turf, fence, pavilion, stands, banks and lights
      net-lane.js       practice nets: the steel frames, and the netting drawn over the picture with the ball in it
      poster-stadium.js the big bowls, the arcaded stands and the big screens
      poster-landmarks.js hills, the spire, the fort's wall, the lighthouse, the pier, yachts and bathing boxes
      poster-trees.js   each kind of tree
      poster-shapes.js  smooth 2D shapes for its small pictures
      poster-flags.js   the teams' flags
      poster-badges.js  the commentators' faces and the weather icons
      scenery.js        what they're all built with: quads, blocks, terraces of people, points round the ground
    y2k/              the Y2K look: the poster's scenery and players as an early-2000s console drew them
      y2k-shaders.js    what differs from the poster's shaders: soft light and shadows, blurred textures, haze, a glow on what's bright
      y2k-inks.js       its colours at each time of day
      y2k-figure.js     the Y2K look's players: rounder muscle, loose cloth, each part named by its paint
      y2k-files.js    fetches the model files once and hands them out when they've come
      y2k-buildings.js  pavilions, stands, scoreboards and the crowd: Blender pieces repeated to fit each ground
      y2k-models.js   the players' models (assets/models/, made by tools/blender/) on the graphics card: loading, posing, drawing
      y2k-bones.js    how the models follow the shared skeleton: a bone for each part, from the built pose to his joints
      y2k-wardrobe.js what each player wears: which models, in what colours; and the bat
      y2k-looks.js      which head, haircut and beard each player has
      y2k-moods.js      what his face is doing: a mood for each pose, and blinking
      y2k-face-shader.js  how a face moves, grows a beard, blinks and opens its mouth
      y2k-model-shader.js  their shaders: skinning, panels and trim, shine
      y2k-cloth.js      what's painted on them by the shader: folds, seams, pad ribs, hair and faces
      y2k-parts.js      what its pages are built from: metal headings, leaning buttons, meters, table stripes
      y2k-menu.js       its lists of choices: the title page's buttons and the settings rows
      y2k-teams.js      its team sheet, and the VS between two
      y2k-season.js     its ladder, next match, results and leading players
      y2k-card.js       its scorecard
      y2k-hud.js        its dashboard in a match: score, strip, radar, pressure
      y2k-callouts.js   what pops up over play: the speed gun, and what's said in the middle
      y2k-motion.js     how its screens move: gliding values, what's just changed, lists coming in a row at a time
      y2k-meters.js     its timing meters: the release, the swing, the run bar
      y2k-moments.js    its announcements and the walk-outs' captions
      y2k-busts.js      its portraits: the commentators and the players, from the same models as on the field, each rendered once and kept
      y2k-bust-shader.js  how they're lit, their backdrop, and the commentators' jackets
      y2k-boot.js       its start-up picture
      y2k-signs.js      the advertising boards (invented sponsors: SIGNS)
      y2k-crowd.js      the crowd: modelled people drawn many times over, only those in the picture; and where they sit, for the flashes
      y2k-trees.js      leafy trees: a heap of clumps for each crown
      y2k-contacts.js   the soft dark patch under feet
      y2k-crowd-shader.js how they move: swaying, getting up, jumping, a Mexican wave (how excited they are is scenes/crowd-life.js)
      y2k-flares.js     the sun and floodlights in the lens
      y2k-extras.js     what those need from the poster's press: the signs' sheet, the last picture for the replays' smear
      wipes.js          its television graphics: the blades that wipe between pictures, the spinning logo before a replay
      chrome-text.js    its big letters: leaning, polished metal, with a glow
    venue/            grounds built from a map of the ground, drawn through the game's cameras (Parklands, the City Bowl,
                      Bayside Oval and the teams' home grounds)
      venue-map.js      the map's format: its frame, bearings, the ends turning with the bowling, fingerprints, the players' gate
      parklands-map.js  Parklands as a map: pavilion, terrace, stands, banks, scoreboard, trees, lights
      nets-map.js       the practice ground, as a map: the lanes, a pavilion, sheds, trees, two floodlights
      venue-cameras.js  the close camera, the wide TV camera, the replays' side-on camera and the walk-outs' low gate
                        camera as pinholes in the map's frame
      venue-raster.js   the small renderer: faces with a depth test, sprites, the ground; per-pixel normals and layers
      venue-geometry.js walls, slopes, boxes, roofs and arcs from plan points
      venue-parts.js    the parts kit: each kind of thing round a ground, drawn from its map entry (a tunnel for the gate)
      venue-bay.js      a ground by the water: the beach and the sea, a pier, yachts, bathing boxes
      bayside-map.js    Bayside Oval's map: a clubhouse at one end, the bay at the other
      venue-shade.js    soft shade from distance fields: banded shadow edges, darker ground at the foot of things
      venue-stadium.js  a stadium's parts: the bowl (tiers, boxes, roof with lamps), the video screen, advertising boards
      city-bowl-map.js  the City Bowl's map: a two-tier stadium, the members' pavilion at one end, the screen at the other
      venue-landmarks.js landmarks for home grounds: far hills and mountains, a church spire, a fort's rampart, an
                        arcade stand, a lighthouse
      venue-palm.js     palm trees, as a kind of tree sprite
      ironbark-map.js   Australia's home: Ironbark Oval, a members' bowl and a grass Hill with gums
      abbeyfield-map.js England's home: Abbeyfield, a county ground with marquees and an abbey spire
      tussock-map.js    New Zealand's home: Tussock Park, grass banks in a valley, hills and a snowy range
      kloof-map.js      South Africa's home: Kloof Oval, oaks and picnic banks under a flat-topped mountain
      gulmohar-map.js   India's home: Gulmohar Stadium, a packed bowl and an arcaded pavilion
      five-rivers-map.js Pakistan's home: Five Rivers Stadium, open stands and old arches, palms
      fort-green-map.js Sri Lanka's home: Fort Green, a fort's rampart and the ocean, a lighthouse on the point
      tradewinds-map.js the West Indies' home: Tradewinds Oval, a party stand, green hills and the bay
      shapla-map.js     Bangladesh's home: Shapla Stadium, a green bowl and a white arcade, palms
      saffron-map.js    Afghanistan's home: Saffron Park, a high plain ringed with bare mountains
      loughside-map.js  Ireland's home: Loughside, a spire at one end and the lough at the other
      msasa-map.js      Zimbabwe's home: Msasa Park, rugs on the bank, msasa trees and granite hills
      venue-pavilion.js the pavilion: two storeys, verandah and balcony, clock gable, flag
      venue-materials.js the surfaces: weatherboard, brick, iron, windows, seating and crowd, pickets, boards
      venue-sprites.js  trees and spectators as pixel sprites
      venue-field.js    the outfield, rope, circle, pitch and creases at true size, in the map's frame
      venue-light.js    relighting for the time and weather, the sun's shadows from the map, night windows
      venue-build.js    builds and caches each view's picture, a slice a frame; the scoreboard's face
      venue-sky.js      the sky behind a picture and the floodlights' glow over it
      venue-paint-over.js layers painted over the drawn ones: laid in before relighting, stale ones left out
    light.js          times of day: tint, sky glow, stand shadows, shadow length, and each one's HD-2D look
    match-kits.js     what each side wears: the home side its own colours, the visitors their change kit if the shirts clash
    skins.js          skins as data: each team's kit beyond its colours, and player builds
    lighting.js       the HD-2D look: frame grading, dusk and night skies, dimmed scenery, floodlights, shadow direction
    sprites.js        the ball and its shadow; re-exports kit.js, batter/batter-rig.js and figures.js
    kit.js            kit colours, a player's looks (skin, hair, beard, height), mirroring, shadows
    figures.js        everyone else close up and zoomed in (keeper, fielders, umpires, runners), on render/rig/
    tiny-figures.js   the wide view's tiny figures, and the pose a fielder's state shows
    tiny-run.js       the small figures' run: four frames, side-on or face-on, the way they're going
    bowler-motion.js  where the bowler is through a ball, on the chosen side: his action for the close view, poses for the wide
    keyframes.js      keyframed motion on smooth curves, shared by the batter's and bowler's rigs
    rig/              the shared skeleton every figure is built on
      vec3.js           small 3D vector helpers
      body.js           one body for everyone in metres, scaled to a player's height, widths to his build
      limbs.js          elbows and knees: two-bone solves that never stretch or flip (towards a pole, or by a hinge)
      skeleton.js       the named joints (JOINTS): the trunk from the pelvis and its turn, legs to the feet, arms to the hands;
                        the pelvis drops to keep planted feet on the turf (plantedPelvis); the spine bends in two at the
                        chest, the neck and head stay up as he leans, shoulders ride up their collarbones (shoulderFor)
      extremities.js    beyond the wrists and ankles: the fingers, and each foot's heel, ball and toes (flat when planted)
      figure-poses.js   fielders', keeper's, umpires' and runners' poses by name, put on the shared skeleton
      figure-moves.js   the standing pose and the moves with a phase (throw, dive, catch) as eased keyframes
      figure-life.js    standing, crouching, the keeper coming up, appeals and celebrations, moving by the clock
      figure-gait.js    walk, run and sprint, and each player's own way of running (by build, height and name)
      figure-fielding.js a fielder's moves: taking, diving, getting up, throwing over and under, breaking the stumps
      figure-signals.js umpires' signals, applause, a raised bat, the huddle, a batter who's out
      figure-blend.js   easing one pose into the next, strides that never jump, the bowler out of his action
      cloth.js          loose cloth: shirt tail, sleeves and trouser legs trailing the movement, in both looks
      figure-draw.js    any skeleton drawn in pixel style: the parts in depth order, the bat, the outline once he's big enough
      figure-rings.js   the trunk's rings and the faces between them, eased into a smooth curve when he's drawn big
      figure-body.js    the trunk as shaded rings round the bending spine, legs and arms through the muscles' swell,
                        the seat and thigh tops as one shape (drawHips), mitten hands with a thumb, boots with a sole,
                        pads, collar, sleeve hems, knee creases; SHAPE holds the body's proportions
      figure-head.js    the head: skull, face, jaw, ears and nose in depth order, eyes and hair, cap, helmet and grille, hat
      figure-light.js   the sun's side of the screen (set by the scene), each colour's tones, shaded discs and
                        limbs in bands
      figure-ramps.js   each colour's four sprite tones (lit, base, shade, deep) by rule: cooler shadows, warmer
                        light, golds shading orange-brown; OVERRIDES for hand-picked ramps; setRampLight (contrast, warmth)
      limb-chain.js     a limb drawn through its joints in one piece, so knees and elbows bend round (the batter's too);
                        in sprite style in bands, and several chains as one shape (drawMergedBands)
    bowler/           the bowler
      bowler-styles.js  the actions as data: timing, distances, angles from take-off to follow-through; the fast
                        bowlers' express and slinging ones, and which of them a bowler has for good (actionOf)
      bowler-action.js  his pose through a ball: the run-up's gait, the keyed delivery, standing
      bowler-skeleton.js  his joints on the shared skeleton (render/rig/): his own height and build, the bowling arm straight
      bowler-draw.js    drawing him (render/rig/figure-draw.js) from either end
    batter/           the striker
      batter-rig.js     the striker's drawing (shadows, his bat); re-exports poses and the projected rig for older callers
      batter-figure.js  the striker on the shared figure drawing (render/rig/): his skeleton as the shared one, gloves
                        round the handle, his bat over him
      batter-poses.js   legacy stances, pose blending and whole-body reach
      batter-trunk.js   his two-part spine, collarbones and the way his elbows bend, side-on to the bowler
      batter-skeleton.js  canonical XYZ joints, fixed-length 3D IK, planted feet and rigid hand grip; sized from render/rig/,
                        and named as the shared skeleton's joints in metres (batterJoints)
      batter-projection.js  either close-camera view of the same skeleton, limb depth order and bat faces
      rig-3d.js         re-exports render/rig/'s vector maths and hinge solve, for older callers
      bat-mesh.js       the rigid 3D willow blade carried by the solved hands
      bat.js            draw the projected blade faces in depth order on the pixel grid
      batter-surfaces.js  rotating cloth panels and 3D boots, drawn on the pixel grid
      batter-footwork.js  shot-specific steps, planted-toe pivots, hip-led follow-through and recovery
      batter-backswing.js  higher hand lift and shoulder coil before attack contact
      batter-motion.js  the original straight drive, forward defence and pull
      batter-motion-all.js  all the stroke clips and the motion player
      batter-shot-extensions.js  composes authored data from batter-shots/
      batter-shots/     drive, back-foot, touch-shot pose families; pulls.js, sweeps.js, ramps.js; cover-drive.js the square, straight
                        and off-side drives, cuts.js, scoop.js and big-hits.js (slog, helicopter, whipped clip), all
                        posed from footage; variants.js builds strokes on them
                        (front-foot pull, slog-sweep, switch hit, smother, jab, fend, sway, duck)
      batter-catalog.js  input-family and shot-label routes to the 42 clips (charging and inside-out play their stroke's)
    hud.js            HUD entry points, mini-map, banners, scorecard, speech bubbles; the announcements' banner
    hint-line.js      one plain line on a strip: a new player's prompt, or what a big ball means
    display-font.js   the display font: the title and announcements (FOUR!, SIX!, WICKET!, LBW!, OUT) at any scale,
                      two-tone fill, line, base, outline and shadow, in a palette for each
    display-glyphs.js the display font's letters, digits and punctuation, as rows of cells
    text-styles.js    the named text styles (TEXT.panelTitle, TEXT.body, TEXT.hint ...) and hint(), which writes
                      key hints as KEY = ACTION, naming the on-screen buttons on a touch screen
    score-bar.js      the strip along the foot: who's in, the over, who's bowling, and a line of commentary
    practice-bar.js   practice's strip in place of the score bar: batter, bowler, the ball asked for, the count
    foot-keys.js      the keys along the foot of a menu page, ENTER and ESC tappable
    practice-panel.js practice's settings panel (the menu's practice page, the Esc menu's PRACTICE)
    nets-line.js      practice's one line from the coach, at the batter's feet
    coach-card.js     all he said about the last ball, on the Esc menu's PRACTICE screen
    call-line.js      the HUD's bottom line: the over's caller (little head and surname) calling the ball
    team-flag.js      pixel team flags framing the bottom score strip
    over-balls.js     shaded delivery spheres with runs, wickets and extras
    batter-meters.js  the PRESSURE meter: BAT vs BALL, one bar pulled by the striker's eye and the pressure
    swing-gauge.js    batting on the stick: the arc showing the backswing and the shot it will be, and the aim
    step-gauge.js     batting with STEP AND SWING: the bar that fills as the bat goes back
    chips.js          the see-through buttons over the picture, for a thumb, a mouse or a key
    match-broadcast.js the PIXEL look's DRS tracking, verdict cards and celebrations
    review/           an LBW review: when everything happens (review-times.js) and its graphics (review-graphics.js)
    ball-trail.js     the delivery's fading trail and the pitch-map landing reticle (close view)
    feedback.js       arcade feedback drawn: timing meter and callout, floating words, eased bars
    booth.js          commentator portraits and the commentary popup (the box's remarks)
    lesson-card.js    over a lesson: the coach's card, the key at the moment itself, the strip, the end page
    lesson-list.js    the HOW TO PLAY page drawn
    key-cap.js        a control drawn as a key, lit while it's pressed
    voice-box.js      the box before the voice download: its size, DOWNLOAD / NOT NOW, progress, failure
    commentary-case.js  the commentary set in sentences: capitals to start, and on names, grounds and teams
    commentator-looks.js  each commentator's colours, for the portrait and the HUD's little head
    ball-ring.js      the ring round the ball in flight: length and movement
    run-bar.js        the run bar above the score bar: the pitch on its side, each batter along it, in or out of his ground
    pitch-map.js      a pitch map: where balls pitched, by what came of them
    replay-overlay.js the replay's frame: black bars, the REPLAY tag, the angle, how to skip
    innings-charts.js the scorecard's CHARTS page: the wagon wheel (where the runs went) and the innings' pitch map
    over-summary.js   the end-of-over summary while the player bowls
    weather-icon.js   pixel weather icons (the HUD's beside the score box, and the report's)
    wind-tile.js      the wind beside the weather icon: an arrow that turns with the camera, and km/h
    weather-report.js the weather report panel before play and each Test morning, and the rain stoppage's
    weather-look.js   the weather laid over a time of day: tint, sky, clouds, shadows, haze
    rain.js           rain falling, and the covers on the pitch
    team-sheet.js     a team's flag and XI on the team-selection screen
  scenes/
    menu.js           title screen
    menu-teams.js     the menu's team-selection page: your side and the computer's
    lesson-scene.js   a tutorial lesson: the match in the nets, held or slowed at each cue, and judged
    lesson-cues.js    when each step's moments come and whether they've been done; the warm-up
    lesson-words.js   what a lesson says, and the controls' names on keys, a pad and a touch screen
    lessons-page.js   HOW TO PLAY: the lessons, ticked as they're done
    welcome.js        the first visit: LEARN TO PLAY or SKIP
    season-scene.js   the season screen: ladder, next match (play or sim), last results, season stats
    season-match.js   a season match over: its result into the season, the round played out
    match-store.js    the match in progress saved in the browser after every ball, for CONTINUE MATCH
    ball-in-air.js    a ball counts from the run-up: leave mid-ball and the computer plays it out, your shot and all, when you're back
    ask-box.js        a question over a menu page, with its choices
    season-store.js   the season saved in the browser, for CONTINUE SEASON
    menu-practice.js  the menu's practice page in its place: the squad, who bats and bowls, the ball asked for
    practice-rows.js  practice's choices as panel rows, and moving them (menu page and session)
    practice-session.js  practice in the match scene: the Esc menu's PRACTICE screen, the change action, the strip
    nets-flow.js      ball after ball in the nets: the short run-up, the call, the next ball, the ball in the netting
    match.js          the match scene: state, phases, camera, banners
    match-update.js   one frame of the match scene: pause and camera keys, then the phase's update
    match-shadows.js  the close view's cast shadows, laid before anyone is drawn; the players shaded from the sun's side
    effects-auto.js   the effects setting; AUTO steps down to SIMPLE on a slow machine (the printed looks change size instead: poster-press.js)
    bug-context.js    what a bug report says the game was doing: scene, phase, camera, score, ball, seed, actions
    ground-preview.js the setup page's picture of the chosen ground, drawn a slice a frame
    player-actions.js every player decision as a message (swing, bowl, review...): the one way input changes the match
    match-ball.js     a ball's life: next ball, release, dead ball, completing it, the walk back, simulating
    match-flight.js   the ball in flight: contact, the ball in play, its events, run calls
    hud-plan.js       what's on the screen at each moment, and nothing more
    touch-modes.js    what a touch screen's glass does at each moment of a match
    match-setup.js    between balls: bowling setup, choosing a bowler, field editing
    bowling-controls.js  bowling's buttons (the ball and its list, effort, BOWL, the keeper's) and dragging the aim
    field-editor.js   setting the field: the ready-made fields' names, DONE
    match-input.js    the player's controls: committing shots, defence and leaves, aiming, the run-up
    bat-stick.js      CONTROLS: STICK and STICK PLUS, the bat on one stick: the swing read from the stick (STICK PLUS:
                      rolled sweeps and the aimed follow-through), the gauge's reading
    bat-controls.js   batting: the arrows as the feet (trigger, charge, across), the four buttons, power
    step-swing.js     CONTROLS: STEP AND SWING: the time since the step, the right stick's shots, the bat going up, the bar
    pad-bindings.js   what a gamepad's buttons press in a match: batting, bowling, the pause menu
    match-decisions.js  LBW appeals, the umpire's decision and DRS reviews
    match-test.js     Tests and the weather in the scene: the report, breaks, declaring, the follow-on choice
    bowling-advice.js the keeper's suggested ball while the player bowls
    ball-ring.js      what the ring round the ball shows: the batter's read, or the truth
    match-ending.js   the end of an innings: the end screen's words, the wrap-up
    match-light.js    the light through the day, with the weather over it; the ball's colour
    assists.js        the assist level (EASY, NORMAL, HARD) and what each changes
    captain-notes.js  the captaincy on screen: powerplay notices, a man moved for you, the ring's limit on your own field
    big-ball.js       a big ball in the ground: the crowd clapping, then the hush, and a line for whatever comes of it
    new-player.js     a newcomer's plain lines: how to face up, and (EASY) why you missed or got out
    notices.js        where small notices go, clear of the panels
    match-rain.js     rain stopping play in the scene: the covers, the panel, carrying on
    match-feedback.js what feedback to show and when: shot words, +/-PRESSURE, hit-stop, shakes in three sizes, the punch-in, a catch's slow motion
    match-audio.js    contact timbres and broadcast sound cues
    bat-sound.js      bat on ball as synth layers: click, the blade's ring, knock, thump, the stands' slap back
    strike-presentation.js  full-pace launch after contact and the close-to-wide broadcast cut
    celebrations.js   skipping a wicket's or boundary's celebration
    walk-out.js       a new batter walking out after a wicket: when, the stat and tag, the walk (gate camera or close view)
                      passing the out batter, the crowd and the box, skip
    team-walk-out.js  the start of an innings: the fielders jogging out on the wide view, then the openers walking out
    replay.js         replays: every ball taped as it's drawn, and a wicket, six, drop or near run-out shown again from another angle
    replay-side.js    the replays' side-on look for run-outs, stumpings, lbws and bowleds: which stretch, and the window on the crease or the ball
    broadcast-commentary.js  the caller's and the box's calls for each ball
    booth-beats.js    who says what when: the caller on the HUD line through each ball, the box's remarks around it
    commentary-level.js  the COMMENTARY setting: FULL, QUIET or CALLS ONLY
    walkout-level.js  the WALK-OUTS setting: ON, BATTERS ONLY or OFF
    look-setting.js   the LOOK setting: Y2K or POSTER (PIXEL is parked: only for browsers that can't draw the others)
    voice-setting.js  the VOICE setting (TEXT ONLY / VOICE AND TEXT), its download box's input, REMOVE VOICES
    commentary-voice.js  the commentary spoken: each voice's speaker, big calls cut in, calls next, chat in gaps
    bowling-side.js   per-bowler side selection
    batter-pose.js    the striker's pose through a ball: stance, trigger, backlift, strokes, follow-throughs
    batter-blend.js   how a stroke joins the stance either side of it, eased in and out
    batter-stroke.js  presentation-only selection (named as sim/strokes.js names it) and the attack/block/leave clocks; what's hit hard gets its stroke's full flourish
    batter-trigger.js each batter's own movement as the bowler lets go: still, a press, or down deep with the bat high
    batter-line.js    the striker opening up, hips and shoulders round and front foot across, to a ball on his legs (the picture only)
    match-view.js     drawing for the match scene: the close and wide views (drawPicture, the field alone, for replays too)
    close-cast.js     who and what is in the close view just now, as data both looks draw from
    hero-camera.js    the close-ups after a ball: the bowler celebrating, the batter going, a raised bat, the umpire's six or the batter watching it land
    crowd-life.js     how excited the crowd is, moment by moment
    poster-press.js   the printer for this match in the POSTER and Y2K looks: which, and how big a picture (AUTO: engine/pace.js)
    poster-people.js  its people, put in the world from the game's skeletons
    poster-view.js    its close view
    poster-field.js   its wide view, and the replays' free camera
    poster-gate.js    its walk-outs, through the gate
    poster-cover.js   what's behind the menus: a poster of the chosen ground, printed once and kept (or the pixel painting)
    ground-marks.js   what's marked on the pitch: the length cue, the landing spot and the aim, all under the players
    y2k-cuts.js       when the Y2K look's wipes play: a new screen, a walk-out, a replay and back
    y2k-title.js      what's behind them in the Y2K look: your opener playing strokes, live, as the camera swings round him
    y2k-boot.js       the start-up before the menu: PRESS START
    y2k-flashes.js    cameras going off in the crowd
    y2k-impacts.js    the ball's tail of light, and the burst off the bat
    y2k-pages.js      the menu's pages laid out for the Y2K look (menu.js still holds the choices)
    y2k-season.js     the season's pages in it
    y2k-scores.js     the high scores in it
    y2k-sounds.js     its menu blips, start-up, big-moment stings, wipe whooshes, and when its music plays
    y2k-song.js       the notes of its menu music
    poster-board.js   the live score on its grounds' scoreboards
    wide-cast.js      everyone on the ground, as data, for poster-field.js
    fielder-cast.js   what each fielder's doing: running, going for the ball, applauding, joining the huddle
    close-catchers.js the slips and close fielders: down into a crouch as it's bowled, up again after
    fielding-moves.js his hands and dives timed to the ball in play
    runner-cast.js    the batters running: sliding the bat in, turning, diving, trudging off
    reactions.js      who applauds, raises a bat or walks off, and when
    review-show.js    an LBW review as television shows it: replay, ball tracking, the umpire's signal
    review-cameras.js its cameras: the one flight beside the pitch and round behind the stumps, and the one on the umpire
    umpire-signals.js what each umpire's signalling
    huddle.js         the side running in to whoever got the wicket
    stumps-fall.js    stumps and bails knocked over
    figure-life.js    which waiting or celebrating pose each player's in, and his clock, for every view
    replay-cameras.js the free camera's shots in a POSTER replay, and turning it with the arrows or a drag
    match-wide.js     the wide view: the whole ground with everyone as small figures
    venue-view.js     a map-built ground in the match: the bowling end, each view's picture, the live scoreboard
    wide-director.js  the wide view's TV camera directing itself: the shot for the moment, on a spring that overshoots, cutting for a catch
    wide-shots.js     the wide camera's shots: running, a chase to the rope, a six, a catch, a throw at the stumps, what each frames
    camera-height.js  the CAMERA setting: how high the close view looks from
    close-tilt.js     the close camera tilting up after a skied ball, sky filled in above the picture
    run-bar.js        when the run bar shows and what's on it (render/run-bar.js draws it)
    match-positions.js where the non-striker and bowler are, shared by both views
    match-striker.js  where the striker is drawn, and the blade onto the ball at contact
    match-panels.js   the panels over the picture: setup, speed gun, meters, the coach's line, release meter, feedback
    audio-mix.js      pause-menu controls for effects, crowd and broadcast volumes
    pause-menu.js     the Esc menu: scorecard, instructions, view, assists, commentary, screen, sound
    help-pages.js     its INSTRUCTIONS, for keys and for a touch screen
    scorecard-pages.js the scorecard's two pages, the card and the CHARTS: flipping them and picking whose balls
    scoreboard.js     the arcade high-score screen: name entry and the table
netlify/
  functions/scores.mjs  the shared high-score service on Netlify (/api/scores)
  score-table.mjs       its tables: checks scores, keeps each table's best 200, safe against saves at once
tools/                frame sheets (bowler-sheet.mjs, tools/sheets/figure-sheet.html for every figure pose, tools/sheets/batter-sheet.html for the striker's strokes, tools/sheets/head-sheet.html for the Y2K heads and hair (?far: from the pitch), tools/sheets/motion-sheet.html for any move as a strip of frames (rows in motion-rows.js), tools/sheets/body-sheet.html for anyone in the poster's shapes from any side, tools/sheets/text-sheet.html for every text style in groups, tools/sheets/kit-ramps.html for every kit's and skin's tones, ground-sheet.mjs for every view of a map-built ground, with tools/sheets/; ground-templates.mjs and fit-painted.mjs for painting over one), balance reports (sim-report.mjs; bowling-report.mjs for the player's bowling, batting-report.mjs for his batting, test-report.mjs for Tests, team-report.mjs for all twelve teams against each other, weather-report.mjs per weather), one-file build, the Y2K look's models (tools/blender/: make-models.py for the players from body.py and kit.py, make-buildings.py for the grounds from buildings.py), art generators (tools/art/), the commentary voice listening test (tools/voice-test/, models fetched by fetch-voices.sh, the game's voice/ packed by pack-voice.py), tests (*.test.mjs), batter-snaps.mjs (animation jolts)
```

The rule of thumb: `sim/` knows nothing about the screen, `engine/` knows nothing about cricket, and
`scenes/` connects them.

### World coordinates

Metres. The striker's stumps are at the origin and the bowler's stumps at `z = 20.12`. `x` runs across
the pitch, positive towards the off side (the batters are right-handed), and `y` is height. Bearings are
in degrees from the striker's stumps: 0 is straight back past the bowler and positive is the off side.

### Where to start for common changes

- **What's on the screen, and when:** `scenes/hud-plan.js`; bowling's buttons in `scenes/bowling-controls.js`, how a button looks in
  `render/chips.js`, a phone's sticks in `engine/touch.js`, the strip in `render/score-bar.js`.
- **Ball physics and difficulty:** `sim/delivery.js` (how balls are bowled; the path itself in `sim/bowled-flight.js`) and `sim/batting.js` (timing
  windows, edges, LBW); which shot suits a ball in `sim/shot-choice.js`, where it goes in `sim/shot-direction.js`,
  how it comes off the bat in `sim/bat-ball.js`, where and when the feet meet it in `sim/feet.js`.
- **Player ratings and squads:** a squad in `sim/squads/<country>.js` (a player's `class` sets how good he is
  for his role); how they become skills in `sim/teams.js`; the ratings shown in `sim/ratings.js`.
- **Pitch behaviour:** `PITCH_TYPES` in `sim/conditions.js`; how much one varies from the next, `TRAITS` in `sim/pitch-traits.js`; its look,
  `render/poster/pitch-print.js` and `inks.js`.
- **Spin:** what the ball does, `sim/spin.js`; how hard it is to play, `sim/spin-read.js`.
- **AI tactics:** `sim/ai.js`; who bowls when, `sim/bowling-plan.js`; the hitting at the end, `sim/finish.js`.
- **Captaincy:** which field when, and how the computer adapts, `sim/captain.js`; the ring's limits, `sim/powerplay.js`; the fields
  themselves, `sim/field.js`.
- **Fielding and running:** `sim/ball-in-play.js`; the batters' running in `sim/running.js`; fielders' movement,
  choices, catching and throwing in `sim/fielder-motion.js`, `fielder-ai.js`, `fielder-catch.js` and `fielder-throw.js`.
- **The Y2K look:** colours in `render/y2k/y2k-inks.js` (the ground and players) and `engine/y2k-ui.js` (panels and
  words), its big letters in `render/y2k/chrome-text.js`, light, textures and haze in `render/y2k/y2k-shaders.js`,
  its resolution in `render/poster/poster.js` (QUALITY `y2k`), its sponsors in `render/y2k/y2k-signs.js`. Everything else is the POSTER look's.
- **The POSTER look:** colours in `render/poster/inks.js` (a ground's own in `place-inks.js`), shapes in
  `poster-figure.js` and `poster-ground.js`, who's in it in `scenes/close-cast.js` and `wide-cast.js`, the replays'
  camera shots in `scenes/replay-cameras.js`. It covers every ground; a new kind of part in a map needs drawing in
  `PARTS` (`poster-ground.js`) too, or that ground stays pixel. The words and panels are the pixel look's own drawing calls
  on a finer sheet: their inks and shapes are in `engine/print.js`, their typeface in `engine/lettering.js`.
  The typeface is Jost by indestructible type\* (SIL Open Font Licence, `assets/fonts/jost-OFL.txt`), cut down to Latin.
  The Y2K look's are Orbitron (headings) and Michroma (everything else), under the same licence (`assets/fonts/orbitron-OFL.txt`,
  `assets/fonts/michroma-OFL.txt`), also only their Latin letters.
- **What's shown on screen:** `scenes/match-view.js` (the close view) and `match-wide.js`, `match-striker.js`,
  `match-panels.js` and `render/`.
- **Bug reports (test builds):** F1 in the play-test artifact saves `bugReports/<id>` (note, marked box, build stamp,
  context with the menu choice, seed and actions) and `bugShots/<id>` (the frame as a JPEG). Box in `engine/bug-report.js`,
  context in `scenes/bug-context.js`; a match started with `cfg.seed` uses the same dice.
- **A new player control:** turn the key into an action in `scenes/player-actions.js` (see the rule in CLAUDE.md).
- **Text styles:** draw text with a role from `render/text-styles.js` (`drawText(s, x, y, { ...TEXT.body })`) and
  build key hints with `hint(["SPACE", "PLAY"])`; `tools/text-styles.test.mjs` fails on written-out colours or
  hints. `tools/sheets/text-sheet.html` shows every style in groups.
- **Commentary lines:** append to `sim/lines/*.json`, then `npm test` and `node tools/lines-report.mjs thin`
  (see Commentary below); a new situation also needs `sim/situations.js` and its spotting code.
- **Left-handers:** a player's `hand` in `sim/teams.js`; the sim works in the striker's frame (`sim/handedness.js`),
  and `render/camera.js` `setFacing` mirrors it back to the world for the views. World-fixed things (bowler, umpire,
  non-striker, footmarks, the sun) are drawn at `x * viewFacing()`.
- **Fielding calls:** the player's catch press and throw call in `sim/fielding-calls.js`, sent as player actions.
- **Lighting and time of day:** each time's numbers, and its HD-2D look (`hd`), in `render/light.js`; how they're drawn in
  `render/lighting.js`. Floodlight heads are `lamps` on a ground's art layers in `render/grounds.js`. The menu's
  EFFECTS row picks AUTO, FULL, SIMPLE (grading and skies, round shadows) or OFF (the plain look).
- **Bowler animation:** each style's action is data in `render/bowler/bowler-styles.js` (the event times, distances
  and angles); `render/bowler/bowler-action.js` turns it into a pose. Review it with `node tools/bowler-sheet.mjs <dir>`
  (with a local server running) and **G** for slow motion in a match.
- **Fielder, keeper and umpire animation:** the poses and moves in `render/rig/figure-poses.js` and
  `render/rig/figure-moves.js`, those that run by the clock in `render/rig/figure-life.js`, running in `render/rig/figure-gait.js` (metres, [right, up, forward] for a figure facing the batter's end); which pose a
  fielder's state shows zoomed in is `closeMove` in `scenes/match-wide.js`. Review them on
  `tools/sheets/figure-sheet.html` (with a local server running; `?rows=THROW,DIVE&px=150`). How they're drawn (the
  shapes, kit and shading) is `render/rig/figure-body.js` and `figure-head.js`; each colour's tones are
  `render/rig/figure-ramps.js` (review every kit on `tools/sheets/kit-ramps.html`); `tools/figure-draw.test.mjs` draws
  every pose at every size.
- **Batter animation:** which pose or stroke when, in `scenes/batter-pose.js`; the poses, skeleton and drawing in
  `render/batter/batter-poses.js`, `render/batter/batter-skeleton.js` and `render/batter/batter-rig.js`;
  the skeleton has X across the pitch, Y up and Z towards the bowler, in local rig units (94 units per 1.8 m).
  `render/batter/batter-projection.js` projects the same joints from either end; `batterJointToWorld` converts a joint
  to match-world metres for visual tools. Clips can author `frontFootZ`, `backFootZ`, `pelvisZ`, `chestZ`, `headZ`
  and `handZ`; existing clips receive inferred depth keyframes. The rigid blade mesh is in `render/batter/bat-mesh.js`,
  with pixel drawing in `render/batter/bat.js`. `render/batter/batter-footwork.js` adds shot-specific strides, toe pivots
  and hip-led follow-through; `render/batter/batter-surfaces.js` makes cloth and boots follow those turns.
  These joints are visual and do not replace simulation contact physics;
  the expanded sampler in `render/batter/batter-motion-all.js` and poses in `render/batter/batter-shots/`;
  stroke selection and timing in `scenes/batter-stroke.js`, with routes in `render/batter/batter-catalog.js`.
- **Game modes:** `sim/formats.js` (`MATCH_TYPES`: T20, ODI and Test). AI chase and
  limited-overs tempo constants are at the top of `sim/ai.js`, with the Test-batting ones.
- **Tests and the weather:** the clock, declarations, follow-on and result in `sim/test-match.js` (check balance with
  `node tools/test-report.mjs`); each weather's effects and each ground's climate in `sim/weather.js`
  (`node tools/weather-report.mjs`); the scene's side in `scenes/match-test.js`. Rain stopping play in `sim/rain.js`
  and `scenes/match-rain.js`; how each weather looks in `render/weather-look.js`; when the light changes in
  `scenes/match-light.js`.
- **Ground art:** every ground is drawn from a map, with no images needed (see "Making a ground from a map" below):
  Parklands, the City Bowl (a stadium), Bayside Oval (on the foreshore, with a climate of its own in `sim/weather.js`)
  and each team's home ground (`src/render/home-grounds.js`; choosing your team on the menu takes you there).
  `src/render/grounds.js` lists them. The images in `assets/`, listed by id in `src/assets.js`, are the clouds,
  Bayside's painted-over layers and `menu-backdrop.png` (Parklands from the TV camera, behind the menus).
- **Commentary voices:** `tools/fetch-voices.sh` downloads Kitten, Piper (British) and Kokoro, the CMU dictionary
  and onnxruntime-web into `tools/voice-test/models/` (not in git; needs python3 with onnx, onnxruntime and numpy),
  then `tools/pack-voice.py` gzips the game's set into `voice/` (Piper int8, about 20 MB in parts under 14 MB).
  Serve `voice/` beside the page (and `speech-worker.js`, which the one-file build writes beside its output).
  Who speaks in which voice, and the rules for cutting in: `scenes/commentary-voice.js`. A word said wrong: add it
  to `NAMES` in `speech/phonemize.js` (ARPAbet, as in CMUdict). `tools/voice-test/index.html` (served locally)
  is the listening test that chose Piper: ten real lines through each engine and the browser's voice.
- **One-file builds:** `python3 tools/build-single.py out.html [--ref main] [--stamp]` bundles the game
  with its images inlined (needs esbuild).
- **Tests:** `npm test` runs every `tools/*.test.mjs` (node's built-in runner; no packages needed).
- **Balance checks:** `node tools/sim-report.mjs [innings] [pitch]` simulates AI-vs-AI innings and prints
  run rates, dismissals, plan figures and commentary moments. `OVERS=20` (or 50) plays the first innings of a
  match of that length at its tempo, `TESTMATCH=1` a Test's first innings; `node tools/team-report.mjs t20 6`
  (or `odi`, `test`) plays all twelve teams against each other; `node tools/test-report.mjs` whole
  Tests. `node tools/batting-report.mjs [innings]` bats
  scripted players (perfect, good or average timing; on the crease, always forward, always back, power on every attack)
  against the computer's bowling with the player's timing window; `FORMAT=t20`, `odi` (default) or `test`.
- **Commentary:** two jobs in two places. The over's caller (the three voices take an over each) calls the
  ball on the HUD's bottom line, with his little head and surname (`render/call-line.js`): who's bowling at
  the start of the over, the run-up, the delivery and the shot as it reaches the bat, then how it ended, as one
  sentence. The box (`render/booth.js`) carries the other two voices' remarks: the ground and the day, why the
  bowler's on and his plan, the moments after the ball, the over's recap. `scenes/booth-beats.js` decides who
  says what when; the pause menu's COMMENTARY setting (`scenes/commentary-level.js`) quietens the box to the
  notable moments, or leaves just the caller.
  **The words are data**, in `sim/lines/*.json`, read by `sim/lines.js`. Each file is a list of groups:
  `{ "situation", "case", "kind", "formats", "lines": { "ashby": [...], "bramley": [...], "hale": [...], "any": [...] } }`.
  A line is a string, or `{ "text", "formats": ["t20"], "when": { "need": [5, 6] } }` to narrow it to a format
  (t20, odi, test) or to the facts it needs. `{b}` and `{w}` are the batter and bowler; each situation's other
  facts, its cases and how long it rests are in `sim/situations.js`. Kinds: call (the caller's), shot, bowling,
  match, players, banter. **To add lines**, append them to the group and run `npm test`: `tools/lines.test.mjs`
  checks every situation, case, voice and {fact}, and that each line fits where it's said.
  `node tools/lines-report.mjs` (or `... thin`, or `... banter`) counts the lines per situation, voice and format
  and flags the thin ones: the place to write more. `node tools/commentary-transcript.mjs t20|odi|test [seed]`
  plays a match through the commentary and prints what's said, with how often the box spoke (aim: about two
  balls in three) and what it said most; `tools/commentary-play.mjs` is the match it plays, shared with
  `tools/commentary-truth.test.mjs`, which checks the box never claims what isn't so (a chase won before it is,
  an over's runs said twice, the equation ball after ball); `tools/commentary-variety.mjs` counts repeats (printed
  at the end of a transcript), and `tools/commentary-variety.test.mjs` keeps them low. **A new situation** needs an entry in `sim/situations.js`,
  its lines, and the code that spots it (`sim/booth-context.js` for remarks after the ball).
  **How the box chooses:** after each ball, every true situation is ranked (`sim/booth-context.js`: the big
  moments, `sim/match-situations.js`, the everyday reads in `sim/ball-reads.js` and the deeper reads over several
  balls in `sim/booth-depth.js`); the first that isn't
  resting is said, by the voice its kind leans to (Hale the bowling, Bramley the shots, Ashby the match, the
  players and the quips), never by the caller. Everyday reads are said on most balls, not all; no kind gets
  more than two in a row unless it's notable; a written line isn't said twice in a match until its pool runs
  dry. Quiet passages and quiet overs' ends can bring an exchange between two voices, or
  the next stage of the match's running joke (`sim/booth-asides.js`); now and then the other voice answers a
  remark (a dry word after Bramley's shouting over a boundary). The ball after a wicket breathes: only what's
  notable is said. As the bowler runs in,
  a pattern in the over so far (`sim/runup-reads.js`) gets a short word, once an over; at the start of an
  over, what's new (the powerplay, a Test's new day, the follow-on).
  The rest: `sim/call.js` owns the factual play description (HPD), which every line is checked against
  (`sim/booth-policy.js` rejects copies). `sim/booth-editor.js` picks each ball's calls: the caller's from
  `sim/booth-caller.js` (the 328 factual calls in `commentary-pack/v1/ball_calls.json`, through `pack-voice.js`,
  and the results lines), then one remark at most from read-only situations ranked in `sim/booth-context.js`,
  never by the caller. Topic rests and line memory avoid repetition. `sim/commentary-narrative.js` reads every
  applied ball without changing cricket state or drawing random numbers: dot streaks, the over, milestones in
  reach, the pitch; `sim/broadcast-context.js` ranks this evidence. `sim/booth-chat.js` recaps each over (the
  outgoing voice, before the change of ends). Fielders' chirps are in `sim/field-chatter.js`.
  Run `npm test` to check every-ball coverage, factual eligibility, freshness, duplicate protection,
  the lines and unchanged match records.

Bat contact resolves the ball against a simplified oriented blade: across its width and along its length
from toe to handle (`sim/bat-impact.js`). Cuts, pulls and sweeps use a horizontal blade; drives and defence use
an upright blade. The ball then comes off as a collision (`sim/bat-ball.js`): a 156 g ball meets a rigid bat
swung at up to about 27 m/s, with only part of its weight counting away from the balance point, a bounce of
0.5 for a new ball and 0.42 for an old one, and friction across the face that turns slide into spin. The face
is aimed so a well-played shot goes where it should; timing turns it (about 3 degrees per 10 ms) and a clearly
early shot lifts it. An edge turns the surface towards the ball's side, the thinner the more, and an outside
edge off an upright bat lifts a little so it carries. Topspin keeps a ball's pace at its first bounce and
backspin checks it. Pads, gloves and the toe still use simple rules.

The feet (`sim/feet.js`) decide where and when the bat meets the ball: a stride forward meets it about 2 m
from the stumps, back about 0.85 m, on the crease between and down the pitch about 3.4 m. A stride takes
0.15-0.45 s (quicker for nimble feet), and one started late is caught part of the way. How he stands sets
how high and low the middle of the bat can get, so forward to a short ball finds the splice and gloves and
back to a full one the toe. His weight goes into a drive off the front foot and a pull off the back. Played
late, a bat coming down steeply from the back foot is still above a low ball. A mistimed shot meets the
ball where it has moved to, which a straight bat swung through the line mostly follows and a cross bat
can't. His pads and reach go with him across the crease, with less reach behind him to leg. Shots say
their feet as `shot.feet` ({ stride, across, from }); today's keys give the shot's own foot, started as
you commit. The computer picks its feet from its read of the length: sometimes stuck on the crease with
heavy feet, sometimes down the pitch to spin.

By the timing meter a word says what your feet did (`sim/footwork-words.js`): GOOD STRIDE, CAUGHT ON THE CREASE
(no stride, or less than three quarters of one), WRONG FOOT (forward to a short one, back to a pitched-up one),
ACROSS THE LINE (gone across with the ball passing behind your legs), OUT OF REACH, or ROOM TO WORK (backed away
with the ball wide of you). The nets coach says it too, with a tip, and the wrong feet keep a ball from grading
good.

The stroke comes from the button, the feet and the ball (`sim/strokes.js`):

| Button    | Forward (or on the crease)                                                                        | Back                                                                       | Down the pitch        |
| --------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------- |
| Attack    | drive by line; at a ball up around the waist, the front-foot pull                                 | cut, late cut, upper cut (short, wide and high), punch, pull, hook, glance | charging drive        |
| Loft      | lofted drive by line, slog over midwicket                                                         | lofted pull, hook, upper cut in the air                                    | charging lofted drive |
| Improvise | sweep, paddle sweep; across to the off side the reverse sweep. With power: slog-sweep, switch hit | ramp over the keeper or slips, scoop over fine leg                         | sweep                 |
| Defend    | forward defence; smother to a pitched-up spinner; on the crease a jab, or digging out a yorker    | back-foot defence; fend when it's up at him                                | forward defence       |

Gone right across the crease (beyond a shuffle) turns your angles: backed away, a straight ball is driven
inside-out or cut; across to the off side, it's whipped to leg or pulled from inside the line. With no button,
a ball up at you is swayed out of the way if you went back, ducked under otherwise. Your stride shows as you
make it, and a charge carries you down the pitch.

Every batter has his own bat (`sim/bats.js`). It weighs 1.1-1.4 kg, has edges of 36-44 mm and a short, normal
or long handle. It comes from his power and height unless his squad gives it (`blade: { weight, edges,
handle }` in `sim/teams.js` or `sim/squads/`).

- A heavier bat hits harder (more of it meets the ball) but swings a touch slower, comes down later and has a
  narrower timing window.
- Big edges keep more pace off an edge.
- A long handle reaches a little further and swings a little faster; a short one widens the window a touch.
- The team sheet shows each bat: its weight, + for big edges, L or S for a long or short handle. Run `node tools/bat-impact.test.mjs` and
  `node tools/bat-ball.test.mjs` and `node tools/feet.test.mjs` for contact geometry, the collision, the feet and
  seeded simulation checks.

Over/around selection is remembered per bowler for the innings and can be changed with T, the SIDE touch
button, or GO AROUND / GO OVER at the top of the list of balls. It locks when the run-up starts. The current action model
is right-arm; changing sides moves the release, run-up and follow-through rather than mirroring the arm.
The non-striker automatically stands on the opposite side of the run-up when the side is changed.
The eye/pressure panel is hidden during bowling setup and returns for the run-up.
Run `node tools/bowling-side.test.mjs` to check the side geometry, delivery angles and selection controls.

### Making a ground from a map

Parklands is drawn from a map of the ground (`src/render/venue/`) rather than paintings, so every
view shows the same place at true scale, both ends look like their own ends, and the views turn round with
the bowling each over. To make another ground this way:

1. **Write its map** (`src/render/venue/<name>-map.js`, the format in `venue-map.js`): the rope and fence,
   the grass, the two ends' names (end 0 is bearing 0), and its parts by bearing and radius from the middle
   of the pitch: `pavilion`, `terrace`, `stand`, `bank` (with spectators), `scoreboard`, `tents`,
   `floodlight`, `sightscreen`, `trees` (`bush` for shrubs), `carpark`, `nets`, `shed`, `path`
   and for a stadium `bowl` (a run of tiers and roof round the arc; `members: true` for a pavilion front),
   a `scoreboard` with `style: "screen"`, and `fence.style: "boards"` (`venue-stadium.js`; the City Bowl's map shows them)
   and by the water `shore`, `pier`, `yachts` and `bathingBoxes` (`venue-bay.js`; Bayside Oval's map shows them),
   and the landmarks `ridge` (hills on the skyline), `spire`, `rampart`, `arcade` and `lighthouse`
   (`venue-landmarks.js`; the home grounds' maps show them) and `palm` trees
   (`venue-parts.js` lists what each takes). A new kind goes in `venue-parts.js`, and in `venue-light.js`
   `castersOf` if it should throw a shadow.
2. **Add the ground**: a team's home ground is an entry in `HOME_GROUNDS` (`src/render/home-grounds.js`); any other
   goes in `GROUNDS` (`src/render/grounds.js`) as `fromMap(<MAP>)`, which puts it on the menu. Then its commentary lines as a `venue` case in
   `sim/lines/scene.json` (and the case in `sim/situations.js`), and its weather in `sim/weather.js` if it has its own.
3. **Look at it**: `node tools/ground-sheet.mjs <dir> <ground> [white|red] [weather] [lights]` (with the
   page served on port 8000) draws every view, end and time of day on one sheet, and says how long each
   light took. Things to know about the cameras:
   - The close camera sees about 60 m across at the far rope (76 m from the striker, screen row 72). Things
     taller than about 10 m at 100 m from the middle run off the top; the sightscreen hides what's straight
     behind it up to about 14 px above the horizon. Far hills show only what's under about 0.055 m up for
     every metre out (a 130 m mountain 2.5 km away just fits), and need low trees in front of them.
   - The TV camera is 1.1 km off and 20 degrees up, with the whole ground in its 640 x 360 frame. It zooms
     in to 3x on the square, where the middle of the frame (`HI_REGION`) is drawn at 3x detail.
4. **Check it**: `npm test` (`tools/venue.test.mjs`, and `tools/home-grounds.test.mjs` for the home grounds) checks the rope, fence and sightscreen land where the
   cameras put them at both ends, each end shows its own end, the TV camera has the whole ground in shot,
   painted layers fit, and drawing stays quick. In the game the menu draws the scenery while the teams are
   picked. The first view at the start of a match takes about 60-100 ms in the test browser; the rest is
   drawn a few milliseconds a frame (`venue-build.js` `work`).
5. **Paint over it** (optional): `node tools/ground-templates.mjs <dir> <ground>` exports every view, end and
   layer as the code draws it, with a guide showing what's off screen, the rope, fence, horizon and panels.
   Paint over one (or generate one from it), then `node tools/fit-painted.mjs <image> <view>-<end>-<layer>
--install` fits it: scaled to the layer, cut to its shape, holes filled from the drawn layer, colours
   snapped to a palette, with a before-and-after preview (leave off `--install` to look first; `--remove`
   takes it out again). Painted layers are relit with the rest; one painted before the map changed is left
   out until it's repainted. Keep them under 3 MB a ground (a fully painted ground, every view, is about 2 MB).
