# The arcade loop

Proposal of the lead, 2026-12-28. Bruno asked for the loop. Bruno did not confirm the details. Each number, each word on the screen and each key is PROPOSED, and each one is data.

## 1. The words of Bruno

2026-12-28, for this game:

> next, a full arcade loop: boot sequence, copyuright notice, attract screen, etc. look at gloridifed body's machina ex deus minigame for guidance on that if you've questions.

2026-12-21, for the Machina Ex Deus minigame of his other game. The lead uses these words as the guide:

> from bootup we should see the game system's logo, then a start up test, then the copyright notice, then the attract mode, then when start is pressed go to the character select, and from that the game, and after it the game over screen with high score initials input, then back to attract mode (copyright notice only plays at startup)

> add a insert coin, atrract screen, service menu, boot up sequence etc or at least space for it

> coin: adjustable on service menu, free play as default

## 2. The game is original

- The loop is a set of mechanics of arcade machines. Mechanics are free.
- Never copy a word, a logo, a sound or a screen of a real arcade board or of another game.
- The names of the maker and of the board are our own. No real maker, no real board, no slogan of a real machine.

## 3. The order of the loop

The cabinet is a state machine. It runs at 60 ticks for each second, as the fight does. A time below is in ticks.

| Phase | What the player sees | How it ends |
|---|---|---|
| `logo` | The logo of the system board, on black. | After 150 ticks. |
| `selftest` | SELF TEST: six rows, one at a time, each ends with OK. The rows: ROM, RAM, VIDEO, SOUND, INPUT, BACKUP DATA. BACKUP DATA says NEW when the cabinet has no stored data. | After 300 ticks. |
| `notice` | The copyright notice. | After 180 ticks. |
| `attract` | Four pages in a loop: `title` (480 ticks), `demo` (1200), `scores` (480), `howto` (480). The last line of each page is the coin line. | START with a credit, or in free play: `select`. The service button: `service`. |
| `select` | The roster in a grid, with a cursor (section 19). The view shows the fighter under the cursor. A count goes down from 20, or from 30 for a large roster. | An attack button or START takes the fighter. At 0 the cabinet takes the fighter under the cursor. Then `setup`, or `playing` when MODE SELECT is off. |
| `setup` | The rows MODE and SPEED (section 25), and the move list of the fighter (section 26). A count goes down from 10. | An attack button, START or the count of 0: `playing`. |
| `playing` | The game of section 6. START opens the page MOVE LIST, and the game stands (section 26). | The game ends: `gameover`. |
| `gameover` | GAME OVER and the score. | After 240 ticks, or START: `initials` if the score is in the table, or else `attract`. |
| `initials` | ENTER YOUR NAME: three letters. | After the third letter, or after 1800 ticks: `attract`, on the `scores` page. |
| `service` | The service menu of section 8. | EXIT or the service button: a new power-on (`logo`). |

Rules:

- The power-on is `logo`, `selftest` and `notice`. Only a power-on shows the notice. A page load is a power-on. The end of the service menu is a power-on.
- START skips the whole power-on. This is for a player in a hurry and for the tests.
- With one credit or more in a paid coin mode, the attract mode stays on its `title` page.
- The `demo` page shows a real fight that the game plays by itself (section 7).
- The cabinet keeps a `trail`: the list of the phases and attract pages that it showed, the newest last, 64 at most. Tests read it.

## 4. The inputs of the cabinet

A cabinet has the game controls and three more buttons.

| Input | Keyboard | Controller (standard mapping) |
|---|---|---|
| Stick, six attack buttons, jump, guard, two plane buttons | As in the training room. See "The controls of a fight" below. | As in the training room |
| START | Enter, and Digit1 | Start (button 9) |
| COIN | Digit5 | Back or Select (button 8) |
| SERVICE | F2 | none |

- A menu reads a button one time for each press, not while it is held.
- In a menu, any of the six attack buttons is the "take" button.

### The controls of a fight

**Proposal, not confirmed by Bruno.** Task 1116 wrote this part, 2026-12-29. These points are canon (`docs/RULINGS.md`, rounds 18 and 24):

- Up is the jump, and Down is the crouch.
- `Q` and `E` change the plane, and `Space` stays a jump key.
- LB and RB change the plane on the controller.

A fight has 14 inputs: the four directions of the stick and ten buttons. The keys and the controller buttons come from `src/shell/input.ts`.

| Input | Layout `arrows` | Layout `classic` | Controller |
|---|---|---|---|
| Move along the stage | Left and right arrow | A, D | Left stick or D-pad |
| Jump | Up arrow, or Space | W, or Space | Up, or the click of the left stick (LS) |
| Crouch | Down arrow | S | Down |
| Punches: light, medium, heavy | A, S, D | U, I, O | X, Y, LT |
| Kicks: light, medium, heavy | Z, X, C | J, K, L | A, B, RT |
| Guard and lock | Left Shift | Left Shift | LB and RB together |
| To the back plane | Q | Q | LB |
| To the front plane | E | E | RB |

- A menu reads Up and Down as the stick. The two plane buttons do nothing in a menu.
- The page CONTROLS changes each key (section 24). A controller has no remap.

## 5. Coins and credits

- Coin modes: `free` (FREE PLAY), `one` (1 COIN 1 CREDIT) and `two` (2 COINS 1 CREDIT). A new cabinet is on `free`.
- A coin gives a credit in the modes `one` and `two`. The cabinet holds 9 credits at most. In the mode `two` the first coin shows as 1/2.
- A game costs one credit. In free play a game costs nothing, and a coin only counts in the bookkeeping.
- The credits are not stored. A power-on starts with 0 credits.
- The coin line: `FREE PLAY - PRESS START`, or `INSERT COIN`, or `PRESS START - CREDITS 2`. It blinks: 30 ticks on, 30 ticks off.

## 6. The game in the loop: the score attack (placeholder)

The game has no stage fight yet. Until it has one, the loop plays a score attack in the training room. The stage fight replaces it later.

- The player fights the training dummy for 3600 ticks (60 seconds) with the fighter of the select screen.
- The rules of the fight are the rules of the training room: the dummy stands, and its health comes back after a combo.
- The page GAME SETTINGS can change the opponent, its action, the time, the input mode, the speed and the meter (section 23).
- Each hit of the player on the dummy gives points: the damage of the hit times (9 + the combo count of that hit). The combo count stops at 30 for this sum.
- The screen shows the score, the seconds left and the best score of the table.
- At 0 the fight stops, the screen shows TIME UP for 120 ticks, and the phase ends.
- CONTINUE has no place in a game with a clock. It comes with the stage fight, when Bruno decides the health rule (GDD, section 15).

## 7. The demo of the attract mode

- The demo is a real fight in the core, with real inputs from the real-input bot (`src/drivers/keys.ts`). It is not a video.
- The fighter of the demo changes each time: the next one of the roster that has moves.
- The demo has no sound. The coin line and the word DEMO show over it.
- A caller gives the commands of the bot to the cabinet for each tick of the demo. The cabinet tells the caller when a demo starts, so the caller makes a new bot.

### The combos come first

**Proposal, not confirmed by Bruno.** Task 0723 built it, 2026-12-29.

- The script of the bot has a part for each move and for each combo of the fighter. The seed gives the order.
- In the demo, the parts with a combo come first, and the other parts follow. The seed gives the order in each of the two groups.
- So a demo shows a combo of 3 hits or more, also when a fighter gets more moves.
- Only the demo has this order. The training room and the headless run of section 18 use one group.

## 8. The service menu

The service button opens it from the attract mode. Stick up and down move the cursor. An attack button takes a row. The service button goes back, or leaves the menu from its top level.

| Row | What it does |
|---|---|
| COIN MODE | Changes the coin mode: FREE PLAY, 1 COIN 1 CREDIT, 2 COINS 1 CREDIT. |
| GAME SETTINGS | Opens the page of the game settings (section 23). |
| CONTROLS | Opens the page that changes the keys (section 24). |
| BOOKKEEPING | Shows the counts: coins in, credits used, games started, games finished, play time, best score. |
| INPUT TEST | Shows the stick, each button, START and COIN, live. |
| SOUND TEST | An attack button plays the next sound of the game or of the cabinet, and shows its name (section 20). |
| SCREEN TEST | Eight colour bars and a grid. |
| CLEAR DATA | The second press clears the counts and the table. |
| EXIT | A new power-on. |

## 9. The stored data

- One record with a version number: the coin mode, the counts of the bookkeeping, and the table of five scores (a name of three letters, the score, the fighter id).
- The pure cabinet never reads or writes a store. A caller gives the record at the power-on, or nothing for a new cabinet. The cabinet emits `data_changed` with the full record when it changes.
- The page keeps the record in `localStorage`, key `fb.arcade.v1`. A record that does not pass its schema counts as no record.
- The first table has five placeholder rows. Their names are three letters with no meaning in another game.
- The settings have their own record, with the key `fb.settings.v1` (section 21).

## 10. The words on the screen (placeholders)

All words are data in `content/arcade.json`. All are capitals.

| Item | Placeholder |
|---|---|
| The maker | RFAB GAMES |
| The system board | RF-60 BOARD |
| The year | 2026 |
| The title | `FUR & IRON`, and under it `REPRISAL`. Not a placeholder: Bruno chose it (`docs/RULINGS.md`, rounds 19 and 20). |
| The notice | (C) 2026 RFAB GAMES. ALL RIGHTS RESERVED. / ALL CHARACTERS IN THIS GAME ARE ORIGINAL. |
| The hit counter | HITS, in `words.playing.hits`. A word has 1 to 6 characters of the bold font. |
| The how to play page | The stick, the ten buttons, and five lines: chain light to heavy, launch and follow, change the plane, a quarter circle for a special move, two buttons for a special move in the easy mode. Section 17 has the page. |

### The bold texts of the title, the select screen and the end screen

**Proposal, not confirmed by Bruno.** Task 0822 built them, 2026-12-29.

| Screen | Texts in the bold font | Texts in the small font |
|---|---|---|
| The title | `words.title` | The subtitle, the year with the maker, and the coin line |
| The select screen | `words.select.title`, the name of the fighter, and the count | The style, the word TIME, the page number and the names in the grid |
| The end screen (`gameover`) | `words.gameover.title` and the score | The word SCORE |

- The title of each of the three screens has three flat bands of gold and a red shade.
- `words.title` has 1 to 3 lines, with 14 letters or fewer in each line. A line breaks only at a space. The check of the data refuses each other title.
- The page selects the size. A title with 9 letters or fewer in each line has letters of size 3. A longer one has size 2.
- The subtitle is one line, and it is smaller than the title.

## 11. The events of the cabinet

The cabinet emits its own events. They are not core events. Add an event to this table before code emits it.

| Event | Detail |
|---|---|
| `phase_changed` | from, to |
| `page_changed` | page (an attract page) |
| `selftest_row` | row, text |
| `coin_in` | coins, credits, halves |
| `credit_used` | credits (left) |
| `cursor_moved` | where (select, setup, service, settings, controls, initials), index. `settings` is the page GAME SETTINGS, and `controls` is the page CONTROLS. |
| `fighter_taken` | fighterId |
| `demo_started` | fighterId, seed |
| `setup_changed` | row (`mode` or `speed`), value (the new choice of the setup step) |
| `game_started` | fighterId, inputMode, speed |
| `list_changed` | open (true: the page MOVE LIST opened), left (the ticks that the page has left in this game) |
| `time_up` | score |
| `game_finished` | score, rank (1 to 5, or 0 when the score is not in the table) |
| `initial_taken` | index, letter |
| `table_changed` | rank, name, score |
| `service_row` | row, value. The row is one of the menu, of the page GAME SETTINGS or of the page CONTROLS. |
| `sound_test` | name |
| `settings_changed` | part (`keys`, `play`, `game` or `look`), settings (the full settings record). Section 22 has its rules. |
| `data_changed` | data (the full stored record) |

## 12. The parts in the code

```
shell  -> arcade, core, content, drivers
arcade -> core, content, drivers
```

- `src/arcade/` is a new pure layer: no DOM, no clock, no storage, no unseeded randomness. Lint enforces it. The core and the drivers never import it.
- `stepCabinet(state, input, ctx)` is the one way to change the cabinet. It returns the new state, the cabinet events and the core events of the fight of that tick.
- The cabinet state is plain data with integers, strings, booleans, arrays and plain objects. It holds the fight state of the demo or of the game.
- `src/shell/arcade/` draws the screens and plays the sounds from the state and the events. It never writes the cabinet state.
- The page is `arcade.html`. The training room stays at `index.html`.

## 13. Not in this version

- CONTINUE, the stage fight, two players.
- A difficulty row and a volume row in the service menu.
- An intro film, and the story screens.
- The cabinet as the first page of the game.

## 14. Open for Bruno

1. The names of the maker and of the board.
2. The keys for START, COIN and SERVICE.
3. The score rule and the 60 seconds of the score attack.
4. Does the cabinet become the first page, with the training room as a mode of it?

## 15. Decisions of the builder, 2026-12-28

Task 0501 found gaps in the design. Each decision here is PROPOSED.

Power-on and attract mode:

- PROPOSED: a row of the self test ends each 45 ticks. The full list then stays for 30 ticks.
- PROPOSED: a new cabinet starts in `logo` with no event. Its trail already holds `logo`.
- PROPOSED: the trail holds the name of the attract page, and not the word `attract`. It goes on after a service menu.
- PROPOSED: a coin that gives a credit moves the attract mode to the `title` page at once.
- PROPOSED: after a name entry, the `scores` page shows for its full time, also with a credit. Then `title` comes and stays.
- PROPOSED: the service button does nothing outside the attract mode and the service menu.
- PROPOSED: the demos go round a list of fighters in the data: `fox`, `quad`, `slime`. Each fighter has its own list of seeds, and each round uses the next seed. The bot lands a combo of 3 hits or more on each seed.

Coins:

- PROPOSED: START takes the credit when it opens the select screen.
- PROPOSED: a coin counts in each phase except `service`. There, the input test shows the button.
- PROPOSED: at 9 credits, a coin counts in the bookkeeping and gives nothing.
- PROPOSED: a half shows in the coin line as `INSERT COIN - CREDITS 1/2`, or `PRESS START - CREDITS 2 1/2`.
- PROPOSED: `coins` of `coin_in` is the count of the bookkeeping. `halves` is the number of coins in the open credit.

Select screen and game:

- PROPOSED: the count goes down by one each 60 ticks. Section 19 has the moves of the cursor.
- PROPOSED: an attack button that the player holds at the start of a game does nothing until its release.
- PROPOSED: the points come from the `hit` events only. The core emits no `hit` when a throw connects, so a throw gives no points.
- PROPOSED: a score that is equal to a row of the table goes under that row. An equal score on the last row is not in the table.

Name entry:

- PROPOSED: stick up gives the next letter, and stick down gives the letter before. The ends go round.
- PROPOSED: stick left goes one step back, to the letter that the player took last.
- PROPOSED: the cursor stays on the same letter after a take. At the time limit, that letter fills the places that are left.
- PROPOSED: START does nothing in the name entry.

Service menu and stored data:

- PROPOSED: the cursor goes round the ends, as on the select screen.
- PROPOSED: COIN MODE, SOUND TEST and CLEAR DATA act on their row. BOOKKEEPING, INPUT TEST and SCREEN TEST open a page, and only the service button closes it.
- PROPOSED: the first press on CLEAR DATA asks for the second one. A move of the cursor takes the question away. The coin mode stays.
- PROPOSED: `value` of `service_row` is the coin mode, the sound name, `open`, `closed`, `confirm`, `cleared` or `power-on`. For a game setting, it is the new choice as a text. Section 24 has the values of the page CONTROLS.
- PROPOSED: the best score of the bookkeeping is the best score of a finished game. The play screen shows the best score of the table.
- PROPOSED: the play time counts the ticks of the finished games.
- PROPOSED: `data_changed` comes at most one time on a tick, as the last event.

## 16. The page

Task 0502 built the page `arcade.html`, 2026-12-28. `pnpm dev` serves it at `/arcade.html`. Each decision here is PROPOSED.

The files in `src/shell/arcade/`:

| File | Purpose |
|---|---|
| `main.ts` | The frame loop, the key events, the cabinet step, the demo pilot, the storage and the test hook. |
| `keys.ts` | The keys and the controller buttons of the cabinet. Pure. |
| `pad.ts` | Reads the controller, with START and COIN. |
| `options.ts` | The URL options. Pure. |
| `screen-parts.ts` | The texts and the shapes of a screen record, and their places. Pure. |
| `screen-model.ts` | The record of what each screen shows. Pure. |
| `service-model.ts` | The records of the service menu. Pure. |
| `controls-model.ts` | The stick and the buttons as shapes, for the input test and the how to play page. Pure. |
| `moves-model.ts` | The rows and the lines of the move list. Pure. |
| `loop-speed.ts` | The ticks of the cabinet in one real second. Pure. |
| `pixel-font.ts` | Our own letters of 5 x 7 dots, and the bold font of 9 x 11 dots, with its outline and its block shade. Pure. |
| `screens.ts` | Draws the record with DOM elements. The style sheet is in `arcade.html`. |
| `fighter-view.ts` | The camera of the select screen, and the copy of the fight with no dummy. Pure. |
| `cabinet-sounds.ts` | Which cabinet sound starts on a tick, and its recipe. It also has the rule for a clock that stands (`clockStood`), and it makes the context of the cabinet, with the list of the sound test. Pure. |
| `cabinet-sound.ts` | Plays the cabinet sounds. |
| `storage.ts` | Reads and writes the stored record. The caller gives the store. Pure. |

The picture:

- PROPOSED: the picture is 320 x 240 dots, in the ratio 4:3, and the page scales it to the window.
- PROPOSED: no text is nearer than 8 dots to the edge. A test checks each screen for text out of the picture and for text over text.
- PROPOSED: the logo of the board is a ring of six tiles with 60 degrees each, for the name RF-60. The tiles come in one after the other.
- PROPOSED: the self test shows the rows that ended and the row that it tests now.
- PROPOSED: the rows of the score table come in one after the other, 8 ticks apart.
- PROPOSED: the select screen shows no dummy. The camera is near the fighter and swings slowly. The fight state does not change.
- PROPOSED: the last 5 counts of the select screen and the last 10 seconds of the game are red.
- PROPOSED: at TIME UP the picture stands, and the flash of the last hit goes away.
- PROPOSED: the name entry shows all letters in a row, with a frame on the letter of now.
- Section 17 has the screens of the service menu and the how to play page.
- The parts "The bars of a fight" and "The backdrops" at the end of this section have the look of the fight and of three screens.

The sounds:

- PROPOSED: START has its sound when it opens the select screen. It has no sound when it skips the power-on.
- PROPOSED: a row of the self test has the same sound for OK and for NEW.
- PROPOSED: a row of the service menu has the sound of a take. The sound test plays the fight sound that it names.
- PROPOSED: the coin and the menus have their sounds also while a demo plays. Only the fight of the demo is silent.

The keys of the page, as in the training room: P stops the clock, N steps one tick while it stands, and V turns the sound off and on.

URL options:

| Option | Effect |
|---|---|
| `seed=N` | The seed of the score attack. Default: the seed of `content/arcade.json`. The demos keep their own seeds. |
| `skip=N` | Steps N ticks with no input before the first frame. The demo bot plays in them. |
| `pause=1`, `sound=0`, `volume=N`, `greybox=1` | As on the training page (`docs/CONTRACT.md`, section 7). |
| `store=0` | No storage, so each load is a new cabinet with no settings. |
| `coin=free`, `coin=one`, `coin=two` | The coin mode of this load. The store keeps its own mode, until the service menu changes the mode. |
| `playticks=N` | The length of the score attack in ticks. It wins against the stored game time. |
| `dot=1`, `dot=2`, `dot=3` | The size of a dot of the 3D picture. It wins against the stored value. |
| `twos=0`, `twos=1` | The poses on twos: off or on. It wins against the stored value. |
| `flashes=0`, `flashes=1` | The large flashes: off or on. It wins against the stored value. |

The test hook `window.__fb` has the fields of the training page and these:

| Field | Value |
|---|---|
| `tick` | The tick of the cabinet, not of the fight. |
| `statuses` | The status of each fighter. Empty on a screen with no fight. |
| `phase` | The phase of the cabinet. |
| `page` | The attract page, or null outside the attract mode. |
| `credits` | The credits. |
| `score` | The score of the game, also in GAME OVER and in the name entry. 0 on the other screens. |
| `trail` | The trail of the cabinet. |

The tools: `pnpm fb shots --page arcade.html --shot name 'query'` and `pnpm fb perf --page arcade.html --query 'query'`. A page that is not `index.html` has no standard shots.
Each shot in `summary.json` has the number of sounds that the page played (`sounds`).

### The bars of a fight

**Proposal, not confirmed by Bruno.** Task 0821 built them, 2026-12-29. The places are in `HUD` of `screen-model.ts`, and the sizes are in `screen-parts.ts`. All lengths are dots of the picture of 320 x 240 dots.

The bars:

- A life bar has 166 x 11 dots inside its frame. The frame is 3 dots wide on each side. The lost part is dark red.
- The bar of the player is at the top left. The name of the fighter is under it.
- The bar of the enemy is one row lower, at the right, with the name of the enemy under it.
- The enemy bar shows after the first hit or guard. It shows the enemy that the player hit last, or that hit the player last.
- The meter is at the bottom left. It has three segments of 32 x 7 dots, one for each level. A full segment is lighter.
- The number of the full levels stands to the left of the meter in the bold font.

The hit counter:

- It stands at the left, under the score, in the bold font. The word comes from `words.playing.hits`.
- It shows from 2 hits. It stays for 45 ticks after the end of a combo.

The texts of a game:

- The line `START - MOVE LIST` stands over the meter. It shows only while the page MOVE LIST has time left, and not at TIME UP.
- SCORE is under the name of the fighter. BEST and TIME are to the right of the bar of the player. The three words are gold.
- TIME UP is on the floor, under the feet of the fighters. It covers no head and no bar.
- Each text of the cabinet has a dark outline of one dot, so a player reads it over each part of the stage.

The demo shows the bars, the names, the meter and the hit counter too. Its meter is 16 dots higher, because the coin line is under it. It has no score, no clock and no line of the move list.

#### The mass of the player

**Proposal, not confirmed by Bruno.** Task 0748 built it, 2026-12-31. It shows only for a fighter with mass data, and now these are the three slimes.

- A row of boxes stands under the name of the fighter. It has a dark place for each point of the maximum, and a green box for each point that the fighter has.
- A light line stands before the first box of each step above the first one.
- The word beside the boxes names the step: `SIZE 1`, `SIZE 2` or `SIZE 3`.
- For 60 ticks after a new step, the word is `SIZE UP` or `SIZE DOWN`, and it is gold.
- The three words are `size`, `sizeUp` and `sizeDown` in `words.playing` of `content/arcade.json`. Each one has 10 letters or fewer.
- For a fighter with mass data, the score and the hit counter are 9 dots lower, because the boxes need the space.
- The mass of the enemy does not show.

#### A meter that is too low for a hyper

**Proposal, not confirmed by Bruno.** Task 0751 built it, 2026-12-31. It is the cue of the training room.

- The core event `meter_short` of the player starts the cue. The input of the hyper was right, and only the meter was too low.
- The empty part of the meter is red for 20 ticks.
- For 90 ticks, a red text over the meter says what the hyper needs: `HYPER NEEDS 1 BAR` or `HYPER NEEDS 2 BARS`.
- The text takes the place of the line `START - MOVE LIST` for that time.
- The start of a hyper ends the cue. The cue does not show at TIME UP, because the fight stands there.
- The demo shows the cue too.
- The words are `needsBar` and `needsBars` in `words.playing` of `content/arcade.json`. Each one has 24 letters or fewer.

### The backdrops

**Proposal, not confirmed by Bruno.** Task 0822 built them, 2026-12-29. The title, the select screen and the end screen each have a backdrop. Section 10 has their bold texts.

- Rays in three flat tones turn around one point, by about 11 degrees in one second. The tones change on each second tick only.
- One dot changes its tone at most 3 times in one second (the look rule L17).
- The backdrop is a canvas of 320 x 240 dots, so it has the grid of the letters.

| Screen | Rays | Shapes over the rays |
|---|---|---|
| The title | Violet and red | The fire, the city with its clock tower and the cathedral. A red panel is behind the subtitle. Four dark shapes come out of the earth: a quadruped, a biped, a slime and a tentacle creature. |
| The select screen | Blue | A hole with a gold edge. The fighter shows through it. The rays are behind the texts of the head and behind the grid. |
| The end screen | Dark red | The same city, cathedral and earth, with nobody there and no fire. A red panel is behind the words. |

- Each dark shape stands for one body plan of the game, and not for one fighter.
- The shapes are data in `screen-parts.ts`: `titleBackdrop`, `selectBackdrop` and `endBackdrop`.

## 17. The screens of the service menu

Task 0503 built them, 2026-12-28. Each decision here is PROPOSED. The rules of the menu in the sections 8 and 15 did not change.

The top level:

- PROPOSED: the nine rows stand on the left, with a cursor. The last line says which button does what. Section 23 has the two rows of task 0715.
- PROPOSED: COIN MODE, SOUND TEST and CLEAR DATA act on their row, so they open no page. Their screen is a panel to the right of the list. It shows while the cursor is on the row.
- PROPOSED: BOOKKEEPING, INPUT TEST and SCREEN TEST fill the picture. Their last line is `SERVICE - BACK`. The sections 23 and 24 have the two other pages.

| Row | What its screen shows |
|---|---|
| COIN MODE | The three modes. A mark and the gold color show the mode of now. |
| BOOKKEEPING | The six counts with their names. The play time is hours, minutes and seconds: `01:02:03`. |
| INPUT TEST | The stick as a cross with a knob, the ten game buttons, START and COIN. Each one is orange while it is held. |
| SOUND TEST | The sounds of the game and then the sounds of the cabinet, with their numbers. The last one that played stands large over the list. Section 20 has the list and its pages. |
| SCREEN TEST | Eight full colours, a grid of 8 x 6 square cells, and the size of the frame in pixels. |
| CLEAR DATA | What goes away. The first press shows ARE YOU SURE, and the second press shows DONE. |

- PROPOSED: the outer lines of the grid are the outer dots of the frame. If a line is not on the screen, the screen cuts the picture.
- PROPOSED: the size of the frame is in pixels of the screen, so the zoom of the browser changes it.
- PROPOSED: the sound test plays no menu sound with the sound that it tests.

The controller:

- START is button 9 and COIN is button 8 of the standard mapping. A new press of a button wakes the sound. A move of the stick does not, because a browser does not accept it.
- PROPOSED: no controller button gives SERVICE.

The how to play page:

- PROPOSED: the stick and the ten buttons are shapes, with the key name on or near each one. The words LIGHT, MEDIUM, HEAVY, PUNCH, KICK, JUMP and GUARD say what they do. The five lines of section 10 stand below.
- PROPOSED: while a controller with the standard mapping is connected, the page shows the controller names. The names come from the layout in `src/shell/input.ts`.

### The stick and the planes on the how to play page

**Proposal, not confirmed by Bruno.** Task 1116 built it, 2026-12-29.

- The stick has JUMP at Up, CROUCH at Down, and MOVE at its left and at its right.
- JUMP is also over the jump button, because the two inputs jump.
- The two plane buttons are under the kicks, in a row with the name PLANE. BACK is over the button to the back plane, and FRONT is over the button to the front plane.
- One line says why a player uses them: `CHANGE THE PLANE TO DODGE OR TO FLANK`.
- The words are data, in `words.howto` of `content/arcade.json`. The places are in `HOWTO` of `controls-model.ts`.
- A key name that is too long for its place shows cut. A left key has 5 letters, and an attack key or a plane key has 6. A preset has no such name, but a custom layout can have one.
- A test checks the page with the two presets, with a controller and with the longest key names. No word is out of the picture, over another word or over a shape.

### The easy mode on the how to play page

**Proposal, not confirmed by Bruno.** Task 0738 built it, 2026-12-30.

- The last line of the page is for the easy mode: `EASY MODE: TWO BUTTONS START A SPECIAL MOVE`.
- The line names no buttons, because the easy mode has more than one chord. The move list shows the buttons of each move (section 26).
- The words are data, in `words.howto.lines` of `content/arcade.json`.

## 18. The headless run

Task 0504 built it, 2026-12-28. Each decision here is PROPOSED. No rule of the cabinet changed.

`pnpm fb arcade [--seed N | --seeds A..B] [--coin free|one|two] [--fighter <id>] [--games N]` plays the whole loop with no browser. The default is seed 1, the coin mode of the data and two games. The seed picks the fighter of each game when `--fighter` names none.

The files:

| File | Purpose |
|---|---|
| `src/arcade/player.ts` | The bot player. It reads the state and gives held inputs. |
| `src/arcade/run.ts` | One run, its stored inputs, and the replay. Pure. |
| `src/arcade/check.ts` | The checks of a run. Pure. |
| `tools/arcade.ts` | The command and the run folder. |

The bot player:

- PROPOSED: on 60% of the seeds it presses START in the power-on. On some of these seeds it is too late, and the power-on ends by itself.
- PROPOSED: it looks at the attract mode for 20 to 900 ticks before each game, so some seeds see the demo.
- PROPOSED: it buys one credit for each game, when the coin mode wants one. It never presses SERVICE.
- PROPOSED: it gives the same three letters for each score of one run.
- PROPOSED: it uses the keys of `makeKeyPlayer` that a cabinet has. The training keys of that bot do nothing.
- PROPOSED: the training bot needs its reset key to stand in front of the dummy. The cabinet has no reset. When the stick is held for 80 ticks and the fighter walks away from the dummy or stands, the player is lost. Then it walks back in front of the dummy, and the training bot starts again with a new seed.

The run:

- PROPOSED: a run ends on the first tick of the attract mode after its last game.
- PROPOSED: the tick limit is the full power-on, and for each game one attract loop and the limit of each phase.
- PROPOSED: the stored inputs hold the commands of the demo too. The replay needs no bot.

The checks:

| Check | A problem is |
|---|---|
| order | A phase or page that section 3 does not allow after the one before it. In free play, the attract pages keep their order. |
| time | A phase or page that is longer than its limit. With a credit, the title page can last 60 ticks more. |
| games | A run that does not end, a game with no `game_finished`, or a wrong number of games. |
| score | A score of 0 for a fighter that has moves, or a score below 0. |
| table | A rank or a row that the scores of the run do not give. |
| counts | A count of the bookkeeping that is not the sum of the events. |
| credits | A number of credits below 0 or above the limit. |
| replay | Another final hash from the stored inputs. |

The run folder:

- One seed: `summary.json`, `events.jsonl` with the cabinet events, and `inputs.json`.
- A sweep: `summary.json` with a row for each seed. A crash is a problem of its seed, and the sweep goes on.
- `pnpm fb triage <folder>` reads both. `pnpm fb replay` does not read them, because each run does its own replay.

## 19. The roster and the grid of the select screen

Task 0505 built it, 2026-12-28. Each decision here is PROPOSED. The code is in `src/arcade/roster.ts`.

The roster:

- PROPOSED: the roster comes from the content. It is each fighter that has a style with moves, in the order of `content/fighters.json`. A new fighter needs no change of the arcade data.
- PROPOSED: `select.hidden` in `content/arcade.json` names the fighters that are not on the select screen. The training dummy is hidden.
- The check of the data finds an unknown hidden fighter, and a roster with no fighter.
- The demos keep their own list of fighters with seeds.

The data of the grid, in `select` of `content/arcade.json`:

| Value | PROPOSED | What it is |
|---|---|---|
| `grid.columns`, `grid.rows` | 5, 2 | The cells of one page. The limits are 8 columns and 4 rows. |
| `countFrom` | 20 | The first count. |
| `largeRoster.above`, `largeRoster.countFrom` | 8, 30 | A roster with more than 8 fighters starts at 30. |
| `countTicks` | 60 | The ticks of one count. |

The cursor:

- The cells go from left to right, then to the next row, then to the next page. `cursor_moved` has the index of the fighter in the roster.
- PROPOSED: left and right stay in the row. Up and down stay in the column. The cursor jumps over an empty cell.
- PROPOSED: at each of the four edges of a page, the cursor goes to the page after it or before it. The last page and the first page are neighbors. With one page, the cursor goes round the ends of its row and its column.
- PROPOSED: when the new page has no cell in that row or column, the cursor stops on the nearest fighter there.
- PROPOSED: when the stick goes left or right and up or down on the same tick, only left or right counts.
- PROPOSED: a move that ends on the same cell does nothing: no event, no sound and no new fight.

The picture:

- PROPOSED: the name of the fighter under the cursor stands large at the top left, with the name of its style under it. A name that is too long for the large letters gets smaller letters. Then it shows cut.
- PROPOSED: a name that is longer than its cell shows cut. With 5 columns, a cell has 9 letters.
- PROPOSED: `PAGE 1/2` stands over the right end of the grid when there is more than one page. The grid has the same place on each page.
- PROPOSED: a roster of one page has only the rows and columns that it needs, in the middle of the picture.
- PROPOSED: a long name also shows cut on the scores page and in the game.

The bot player takes a shortest way to its fighter, also round an end and over a page.

## 20. The list and the pages of the sound test

Task 0506 built them, 2026-12-28. Each decision here is PROPOSED.

The list:

- The code makes the list: each name of `SOUND_NAMES` (`src/shell/sound-cues.ts`), then each name of `CABINET_SOUNDS` (`src/shell/arcade/cabinet-sounds.ts`). A new sound needs no change of the arcade data.
- `makeArcadeContext` in `cabinet-sounds.ts` gives the list to the cabinet as `sounds` of the context. The page and `pnpm fb arcade` both use this function. `src/arcade/` knows no sound.
- A sound of the game and a sound of the cabinet never have the same name. A test checks it.

The data, in `soundTest` of `content/arcade.json`:

| Value | PROPOSED | What it is |
|---|---|---|
| `columns`, `rows` | 2, 14 | The cells of one page. The limits are 3 columns and 14 rows. |

The pages:

- The rule of section 8 did not change: each press of an attack button plays the next sound. The last sound that played is the cursor. It is gold in the list.
- PROPOSED: the list goes down a column, then to the next column, then to the next page. The page of the cursor shows. After the last sound, the first sound and the first page come again.
- PROPOSED: `PAGE 1/2` stands under the list when there is more than one page. The list has the same place on each page.
- PROPOSED: two rows are 9 dots apart with 14 rows, and never more than 10 dots.
- PROPOSED: a name that is longer than its place shows cut. With 2 columns, a place has 12 letters. The large name over the list gets smaller letters first, and then it shows cut.

## 21. The settings record

**Proposal, not confirmed by Bruno.** Task 0704 built it, 2026-12-28.

The record holds the values that the player changed. So a change of a setting needs no rebuild.

- The training room reads the record since task 0713, and its keys save a part of it.
- The cabinet reads the record since task 0714 (section 22). Its page GAME SETTINGS changes the parts `play` and `game` since task 0715 (section 23). Its page CONTROLS changes the part `keys` since task 0716 (section 24).
- The part `look` is new since task 0824. The two pages read it, and the page GAME SETTINGS changes it.

The files:

| File | Purpose |
|---|---|
| `src/arcade/settings.ts` | The type, the check, the overlay on the arcade data and the rule of the remap. Pure. |
| `src/shell/settings-store.ts` | Reads and writes the record. The caller gives the store. |

The record:

```json
{
  "version": 1,
  "keys": { "layout": null, "custom": null },
  "play": { "inputMode": null, "speed": null, "setup": null, "turboTicks": null, "turbo2Ticks": null },
  "game": { "ticks": null, "opponent": null, "opponentMode": null, "meterBars": null, "meterMode": null },
  "look": { "dot": null, "twos": null, "flashes": null }
}
```

- The page keeps it in `localStorage`, key `fb.settings.v1`. The record of section 9 did not change.
- `null` means the value of `content/arcade.json`. So a new value of the data file reaches each browser that made no choice for it.
- The key layout has no value in the data file. Its default is `DEFAULT_LAYOUT` in `src/shell/input.ts`.
- `keys.layout` is `arrows`, `classic` or `custom`. `keys.custom` is a map from a key code to an input.
- A record from before task 0824 has no part `look`. It is still good: its other choices stay, and the look has the values of the data file.
- The empty record has no part `look` too. The first change of the look adds it.

The rules:

- `checkSettings` gives the empty record for another version and for a value that is not an object.
- It checks each of the four parts alone. A bad value empties its part, and the other parts stay.
- A number must be one of the choices in the data file. The opponent must be a fighter of the content.
- A custom layout has 14 inputs, 14 different keys and no reserved key. The layout `custom` needs a custom layout.
- PROPOSED (task 1105): a stored custom layout with no plane button is from before those buttons. It gets `KeyQ` for `plane-back` and `KeyE` for `plane-front`, and its 12 keys stay.
- PROPOSED (task 1105): if the player uses one of those two keys, that plane button gets the first free key of `KeyF`, `KeyT`, `KeyG`, `KeyH` and `KeyY`. If all five are in use, it gets the first free letter that is not reserved.
- `effectiveData(data, settings, locked)` gives the arcade data with each choice in its place. A setting of `locked` keeps the value of the data. A URL option locks its setting: for example, `playticks` locks `game.ticks`.
- `withKey(layout, input, code, reservedKeys)` gives a key to an input. If another input has that key, the two inputs change keys. For a reserved key, it gives `null`.
- `load` gives the empty record when the store has no text, bad JSON or no permission.
- `savePart` reads the stored text again, changes one part and writes. So it keeps a change that the other page made.

The data in `content/arcade.json`:

| Key | PROPOSED | What it is | Its setting |
|---|---|---|---|
| `play.inputMode` | `easy` | The input mode: `easy` or `manual`. | `play.inputMode` |
| `play.speed` | `normal` | The game speed: `normal`, `turbo` or `turbo2`. | `play.speed` |
| `play.setup` | `true` | The step after the fighter pick. | `play.setup` |
| `play.setupCountFrom` | 10 | The first count of that step. | none |
| `play.speeds` | 60, 72, 84 | The ticks of each speed in one second. The normal speed is always 60. | `play.turboTicks`, `play.turbo2Ticks` |
| `game.ticks` | 3600 | The length of a game. | `game.ticks` |
| `game.opponent` | `dummy` | The opponent of a game. | `game.opponent` |
| `game.opponentMode` | `stand` | `stand`, `jump`, `guard-all` or `guard-after-first`. | `game.opponentMode` |
| `game.meterBars` | 0 | The meter bars of the player at the start. | `game.meterBars` |
| `game.meterMode` | `normal` | `normal` or `refill`. | `game.meterMode` |
| `game.listTicks` | 1200 | The time that the move list can show in one game. | none |
| `demo.opponent` | `dummy` | The opponent of the demo. | none |
| `look.dot` | 2 | The size of a dot of the 3D picture: 1, 2 or 3. Bruno chose 2. | `look.dot` |
| `look.twos` | `true` | A body shows a new pose on each second tick only. | `look.twos` |
| `look.flashes` | `true` | The large flashes (section 23). | `look.flashes` |
| `settings.gameTicks` | 1800, 3600, 5400, 7200, 10800 | The choices of the game time. | |
| `settings.meterBars` | 0, 1, 2, 3 | The choices of the meter at the start. | |
| `settings.speedTicks` | 66, 72, 75, 78, 84, 90, 96 | The choices of the two turbo speeds. | |

- The check of the data finds a value that is not one of its choices, and a choice that comes two times.
- The setup step uses `play.setup` and `play.setupCountFrom` (section 25). The page MOVE LIST uses `game.listTicks` (section 26).

## 22. The settings in the cabinet

**Proposal, not confirmed by Bruno.** Task 0714 built it, 2026-12-28.

The state and the context:

- `CabinetState.settings` holds the settings record of now. `createCabinet(ctx, record, settings)` gets it. With no third value, the record is empty.
- `CabinetState.version` is 2 since this change.
- `ArcadeContext.data` has no setting of the player in it. `effectiveContext(state, ctx)` in `src/arcade/readout.ts` puts the settings into the data.
- Each step of the cabinet uses the effective data. The screens, the sounds and the checks of a run use it too.
- `ArcadeContext.locked` names the settings that keep the value of the data. The page puts `game.ticks` there when the address has `playticks`. It puts `look.dot`, `look.twos` and `look.flashes` there for `dot`, `twos` and `flashes`.
- `ArcadeContext.keys` has the two presets, the default layout and the reserved keys. `makeArcadeContext` fills it from `src/shell/input.ts`.
- `layoutOf(state, ctx)` gives the keys of the layout of now.

The rules:

- When a step changes a part of the settings, the cabinet emits one `settings_changed` for that part. It comes before `data_changed`.
- The page GAME SETTINGS changes the parts `play`, `game` and `look` (section 23). The page CONTROLS changes the part `keys` (section 24).
- The game uses `game.opponent`. The demo and the select screen use `demo.opponent`, so a setting never changes them.
- CLEAR DATA and a power-on keep the settings.

The page:

- It loads the record at its start. A change from the training room shows after a new load.
- It saves the part that `settings_changed` names. The other parts stay as the store has them.
- It plays with the stored layout, and HOW TO PLAY shows the key names of that layout. `PageInfo.layout` gives the layout to the screens.
- With `store=0`, it reads and writes no settings.

The headless run:

- `runArcade` takes `settings` as an option, and the run keeps them. `replayArcade` starts with the same settings.
- `pnpm fb arcade` has no option for the settings. Its runs have the empty record.

## 23. The page GAME SETTINGS

**Proposal, not confirmed by Bruno.** Task 0715 built it, 2026-12-28.

The top level of the service menu has nine rows: COIN MODE, GAME SETTINGS, CONTROLS, BOOKKEEPING, INPUT TEST, SOUND TEST, SCREEN TEST, CLEAR DATA and EXIT.

The rows of the page:

| Row | Choices | Value of the data file | Its setting |
|---|---|---|---|
| INPUT MODE | EASY, MANUAL | EASY | `play.inputMode` |
| GAME SPEED | NORMAL, TURBO, TURBO 2 | NORMAL | `play.speed` |
| MODE SELECT | ON, OFF | ON | `play.setup` |
| TURBO TICKS | 66, 72, 75, 78, 84, 90, 96 | 72 | `play.turboTicks` |
| TURBO 2 TICKS | the same seven values | 84 | `play.turbo2Ticks` |
| GAME TIME | 30, 60, 90, 120, 180 seconds | 60 | `game.ticks` |
| OPPONENT | each fighter of the content | the training dummy | `game.opponent` |
| OPPONENT ACTION | STAND, JUMP, GUARD ALL, GUARD AFTER HIT | STAND | `game.opponentMode` |
| METER AT START | 0, 1, 2, 3 bars | 0 | `game.meterBars` |
| METER MODE | NORMAL, REFILL | NORMAL | `game.meterMode` |
| DOT SIZE | 1, 2, 3 | 2 | `look.dot` |
| POSES ON TWOS | ON, OFF | ON | `look.twos` |
| LARGE FLASHES | ON, OFF | ON | `look.flashes` |
| FACTORY SETTINGS | none | | |

- The words are data, in `words.service.settings` of `content/arcade.json`. `ROW_SETTINGS` in `src/arcade/settings.ts` gives each row its setting and its choices.
- MODE SELECT turns the setup step on or off (section 25). INPUT MODE and GAME SPEED are the first values of that step.

The controls of the page:

- Stick up and down move the cursor, and it goes round the ends. The event is `cursor_moved` with `settings`.
- Stick right or an attack button gives the next choice. Stick left gives the choice before. The ends go round.
- When the stick goes two ways on one tick, only left or right counts.
- Each change emits `service_row` and then `settings_changed`. The page saves it at once, and the next game uses it.
- An attack button on FACTORY SETTINGS asks for a second press. The second press empties `play`, `game` and `look`. The keys stay.
- A move of the cursor or SERVICE takes the question away. Stick left and right do nothing on this row.
- SERVICE closes the page.
- A setting that a URL option gives does not change, and its value is dim. For example, `playticks` holds GAME TIME.

The game:

- Its first state has the opponent, the input mode and the meter of the settings.
- Its first tick gets `set-dummy-mode` and `set-meter-mode`, when the values are not those of the core.
- `speed` of the screen `playing` holds the name of the speed. `stepCabinet` does one tick for each call at each speed.
- The demo and the select screen read no game setting. The demo plays with the manual inputs.

The speed of the page:

- `loopTicks` in `src/shell/arcade/loop-speed.ts` gives the ticks of the game speed while the clock of a game counts. In each other case, it gives 60. The page MOVE LIST is such a case.
- The clock of the game counts ticks. So a game of 60 seconds takes 50 real seconds at 72 ticks.

### The look settings

**Proposal, not confirmed by Bruno.** Task 0824 built the rows DOT SIZE, POSES ON TWOS and LARGE FLASHES, 2026-12-29.

- The settings change only the picture. The rules of a fight, its score and its hash do not change.
- DOT SIZE is the size of a dot of the 3D picture. A larger dot gives a picture with fewer dots. The texts of the cabinet keep their size.
- With POSES ON TWOS off, a body shows a new pose on each tick.
- The setting LARGE FLASHES is for a player who does not want strong light changes. With the value OFF:
  - A body that takes a blow does not become white, and a guard gives no tint.
  - A spark has no white first drawing. Each hit keeps its small star.
  - Each dust cloud is small.
  - A hyper keeps the stage. Its pattern does not replace the room.
- With LARGE FLASHES on, the flash limit of `src/shell/feel.ts` still applies (the look rule L17): one body gets at most 3 flashes in 64 ticks, and the hits in a hold give at most 2 of them.
- The demo and the games of the cabinet use the look settings.
- A change shows at once. There is one exception: the smooth edges of a dot of 1 come with the next load of the page, because a canvas cannot change them later.
- The training room reads the same settings when it loads. With `bot=1`, it reads no stored setting.
- An option of the address wins: `dot`, `twos` and `flashes` (section 16). The row then has a dim value and does not change.

Section 24 has the page CONTROLS.

## 24. The page CONTROLS

**Proposal, not confirmed by Bruno.** Task 0716 built it, 2026-12-28.

The page gives a new key to an input. The browser keeps the choice, and the two pages of the game play with it.

The rows:

- The first row is LAYOUT: ARROWS, CLASSIC or CUSTOM.
- Each other row is one input with the name of its key. The order is UP, DOWN, LEFT, RIGHT, LP, MP, HP, LK, MK, HK, JUMP, GUARD, PLANE BACK, PLANE FRONT.
- The rows come from the list `LAYOUT_INPUTS` in `src/arcade/data.ts`. A new input gets its row with no change of the page.
- The words are data, in `words.service.remap` of `content/arcade.json`. The names of the buttons are those of the input test.
- The page shows the keys of the keyboard, also while a controller plays. A controller has no remap.

The rules of the remap:

1. Each input has one key, and one key has one input.
2. An attack button on an input starts the wait for a key. The row shows PRESS A KEY.
3. The next key that goes down becomes the key of that input.
4. If another input has that key, the two inputs change keys.
5. A reserved key changes nothing. The row shows USE ANOTHER KEY, and the page still waits.
6. Then the cursor goes to the next input, and the page waits again. After the last input, the wait stops.
7. SERVICE stops the wait. The next SERVICE closes the page.
8. The first new key makes the layout `custom`. The custom layout starts as a copy of the layout of now.
9. The row LAYOUT goes round `arrows`, `classic` and `custom`. A preset never changes, and the custom layout stays in the store.

More decisions, each PROPOSED:

- On the row LAYOUT, stick right or an attack button gives the next layout. Stick left gives the layout before.
- The row LAYOUT shows `custom` only when the player has a custom layout. The training room does the same.
- A new key on a preset makes a new custom layout, so it replaces an old one. To change the old one, put CUSTOM in the row LAYOUT first.
- If the player gives an input the key that it has already, the cursor goes on and the layout does not change.
- A key with no code, or with the code `Unidentified`, counts as a reserved key.

The input `key`:

- `CabinetInput.key` is the code of a key that went down on this tick, or `null`. The cabinet reads it only during the wait.
- A stored input of a run keeps `key`. It counts on its own tick only, as the demo commands do.
- `createKeyFeed` in `src/shell/arcade/keys.ts` gives the first new key of a tick. It ignores the other new keys of the tick and each repeat of a held key.
- During the wait, P, N and V are refused keys and do nothing more. While the clock stands, they keep their use, so P can start the clock again.
- `pnpm fb shots` presses P before each picture. So a picture of the wait shows USE ANOTHER KEY. For PRESS A KEY, stop the clock with `down:KeyP up:KeyP` first, and start the wait with N steps.

The rule of the release:

- After each change of the layout, the cabinet reads no press of the stick and the buttons until the player releases all of them. The field `stale` of the screen says so.
- So a key that changes its input during a press gives no false press.
- SERVICE has a fixed key, so it always counts.
- The wait reads keys and not inputs. So a fast hand can press the next key before it releases the last one.

The events:

- `cursor_moved` with `controls` has the index of the row. The row 0 is LAYOUT.
- `service_row` has the row `layout` with the new layout, or the name of the input. For an input, the value is `wait`, `stopped`, `refused` or the code of the new key.
- `settings_changed` with the part `keys` follows each change, and the page saves it at once.

## 25. The setup step

**Proposal, not confirmed by Bruno.** Task 0717 built it, 2026-12-29.

The phase `setup` comes after the fighter pick and before the game. The player picks how the next game plays.

| Row | Choices | First value |
|---|---|---|
| MODE | EASY, MANUAL | INPUT MODE of GAME SETTINGS |
| SPEED | NORMAL, TURBO, TURBO 2 | GAME SPEED of GAME SETTINGS |

The rules:

- Stick up and down change the row. Stick left and right change the value. The ends go round.
- When the stick goes two ways on one tick, only left or right counts.
- An attack button or START starts the game with the values of now.
- A count goes down from `play.setupCountFrom`. One count has `select.countTicks` ticks, as on the select screen. At 0 the game starts.
- A choice counts for one game. The stored settings do not change.
- An attack button that the player holds at the start of the game does nothing until its release.
- With MODE SELECT off, the cabinet has no such step. The game starts with the two stored values.
- The demo has no setup step. It plays in manual mode at normal speed.

The state and the events:

- The screens `setup` and `playing` hold `inputMode` and `speed`. The type is `GameChoice` in `src/arcade/types.ts`.
- `cursor_moved` with `setup` has the index of the row. `setup_changed` has the row and the new value.
- `game_started` has the two choices, so the summary of `pnpm fb arcade` shows them for each game.

The picture and the sounds:

- Each row shows all its choices, with a frame on the choice of now. The words of the choices are those of GAME SETTINGS.
- The move list stands under the two rows (section 26). It needs the width of the picture, so the step shows the name of the fighter and not its body.
- The game shows the two choices as two short words at the bottom right. The name of the fighter is not before them: it is at the top left, under the life bar (section 16). There, a long name shows cut.
- A change has the sound of the cursor. The start of the game has the sound of a take. The last 5 counts have the sound of a count.
- A refused key on the page CONTROLS has its own sound, `refused`. It is short and low.

The headless run:

- The bot player picks a mode and a speed for each game. The seed decides them.
- The check of the order wants `setup` after `select`, only when the step is on.
- The tick limit of a run and the check of the time have the time of the step.

## 26. The move list

**Proposal, not confirmed by Bruno.** Task 0718 built it, 2026-12-29.

The player sees the moves of the fighter in two places:

1. On the setup step, with the inputs of the mode in the row MODE.
2. On the page MOVE LIST in a game, with the inputs of the mode of the game.

The rows:

- One row is one family of moves, as in the training room. `moveList` in `src/shell/move-list.ts` gives the rows, and `moves-model.ts` gives the texts.
- The order is the hypers, the specials, the throw, and the command moves with the moves from a run. The list has no row for a plain normal.
- The columns are the name, the input, the bars of the meter and one kind.
- In easy mode, a move of the easy table has its easy input. Each other move has the same input as in manual mode.
- The third chord shows in the same way, for example `S+X` or `→ S+X` (task 0738). No style has a move for it yet.
- A move from a run has the word RUN before its button. A move in the air has IN AIR after its kind.
- The last row is CHAIN, with the attack keys in the order of the chain. In easy mode it is COMBO, with the key of the combo.
- When the fighter looks to the left, each arrow is its mirror.
- The names are those of the layout of now. While a controller plays, they are the names of its buttons.
- A layout of the player can have key names that are too long for a row. Then that row has PUNCH, KICK, or the names of the buttons, such as LP.
- The words are data, in `words.moves` of `content/arcade.json`.

The room for the rows (proposal, not confirmed by Bruno. Task 0751 built it, 2026-12-31):

- A list of 20 rows fits on one page of the two screens. So the list has no second page. The limit is `LIST_MOST_ROWS` in `moves-model.ts`.
- Two rows are 9 dots apart. When the list is too long for this step, they are 8 dots apart. Then one dot divides the letters of two rows.
- The step of 9 dots has room for 17 rows on the setup step, and for 18 rows on the page MOVE LIST.
- On the setup step, the rows MODE and SPEED are 14 dots apart, and the name of the fighter has the small letters. The list needs that space.
- A test gives each style 20 rows, and it checks each row on the two screens.

The page MOVE LIST:

- START opens it. The fight, the score and the clock of the game stand while it shows.
- START or an attack button closes it.
- Each button that the player holds at the close does nothing until its release.
- A game has a budget of `game.listTicks` for the page. The tick that opens the page and the tick that closes it count too.
- The page shows the seconds that are left. At 0 it closes, and START does not open it again in that game.
- The page does not open while TIME UP shows.
- The page runs at 60 ticks in one second at each game speed.
- The page has the sound of a take when it opens and when it closes.
- The last 10 seconds of a game have the sound of the clock. While the clock stands, that sound does not play.

The state and the event:

- The screen `playing` has `list` and `listLeft`. Its `ticks` is the clock of the game, so it stands too.
- `list_changed` comes when the page opens and when it closes.

The headless run:

- In about half of its games, the bot player opens the page one time, reads it for 30 to 200 ticks and closes it.
- The tick limit of a run and the time limit of `playing` have the budget of the page.
