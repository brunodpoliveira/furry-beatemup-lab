# Furry beat-em-up — Game Design Document

Draft 0.2, 2026-12-27. Status: Bruno accepted the rules and the brawler list of draft 0.1 in round 3. Every number is still a first proposal that a playtest must tune. Section 15 lists the open questions.

Sources: `docs/RULINGS.md` (Bruno's words), `docs/PROJECT.md` (the intake) and `README.md` (the art method test).

## 1. Summary

A furry 2D beat-em-up in the browser, for one player. The player builds a fighter in a character creator: a body type, a species and a fighting style. The fighter walks through belt-scroll stages and fights groups of enemies. Each style has a moveset as complex as a fighting game: six attack buttons, chain combos, motion inputs, specials and a hyper.

The game is original. It uses free mechanics of arcade fighters and beat-em-ups. It has its own cast, its own move names and its own look.

## 2. Pillars

1. **A fighting game moveset in a beat-em-up.** Frame data, cancels and motion inputs are exact and readable. A player can practise a combo and repeat it.
2. **One fighter, many bodies.** A move is made one time. Each body type and each species plays it. The creator changes the look and the reach, not the rules.
3. **Shared move logic.** Each move is data with a move type. A beam hyper of one style and a beam hyper of a different style use the same code.
4. **Crowds stay readable.** Depth, guard and facing have clear rules, so a fight against six enemies is fair.
5. **The body plan changes the play.** Later, a quadruped, a slime and a tentacle creature each play in a different way.

## 3. The first slice: the training room

One flat room. One fox with the brawler style. One training dummy. No enemy AI, no stage and no goal.

The player moves, attacks the dummy and reads the displays. The slice proves the move system: frame data, hit boxes, guard, cancels, chains, motion inputs, hit stop, the projectile, the beam and the throw.

The slice has no character creator. Sections 13 and 14 list what comes later. Section 16 has the fighters that came after the slice.

## 4. Controls

Ten buttons and one stick or eight directions. Guard and facing lock are one button (Bruno, round 3). Bruno tests with the keyboard, so the keyboard layout comes first.

| Action | Name in this document | Keyboard, layout `arrows` | Keyboard, layout `classic` (proposal) | Gamepad (proposal, Xbox names) |
|---|---|---|---|---|
| Move | stick | arrow keys | W A S D | left stick or D-pad |
| Light, medium, heavy punch | LP, MP, HP | A, S, D | U, I, O | X, Y, RB |
| Light, medium, heavy kick | LK, MK, HK | Z, X, C | J, K, L | A, B, RT |
| Jump | JMP | Space (proposal) | Space | LB |
| Guard and facing lock | GRD | Left Shift (proposal) | Left Shift | LT |
| To the back plane | PLB (proposal) | Q | Q | none yet |
| To the front plane | PLF (proposal) | E | E | none yet |

- The keys Q and E are from Bruno (2026-12-28, round 24). The input reads the two plane buttons, but no rule uses them yet. They are not attack buttons.
- Left and right move along the stage. Up and down move in the depth of the belt.
- A motion input uses the stick directions relative to the facing: forward, back, and the two depth directions.
- In a motion, "down" is the direction toward the camera. A quarter circle forward is: down, down-forward, forward.

### The key layouts

**Proposal, not confirmed by Bruno.** The keys for the stick, the punches and the kicks of `arrows` are from Bruno (2026-12-28): "i feel that arrow keys + asd zxc are more intuitive to me". Each other rule of this section is PROPOSED.

- The training room starts with the stored layout. With no stored layout, it starts with `arrows`.
- The key 0 changes the layout: `arrows`, then `classic`, then `custom`, then `arrows` again. With no stored custom layout, the key 0 does not go to `custom`.
- The page stores the choice.
- A change of the layout stops each held key. The key counts again after a new press.
- The key line shows the key names of the layout of now. A name is the name of the key place on a US keyboard.
- The bots play with `classic`. With the URL option `bot=1`, the key 0 does nothing.
- Each layout has one key for each of the 14 inputs: the four directions and the ten buttons.
- A stored custom layout from before the plane buttons keeps its 12 keys. `docs/ARCADE.md`, section 21, has the rule for the two new inputs.
- A layout cannot have a key that the pages, the browser or the system use. `RESERVED_KEYS` in `src/shell/input.ts` holds the list.
- Shift with R gives the reset at the wall in each layout, with each of the two Shift keys.

### The easy mode in the training room

**Proposal, not confirmed by Bruno.** Bruno wrote that he cannot start a hyper by hand (2026-12-28). This mode is the answer. Each rule of this section is PROPOSED.

- In the easy mode, two buttons together start a special or a hyper. The stick chooses the move. `docs/styles/EASY.md` has the rules and the table of each style.
- MP with HP gives a special, and MK with HK gives a hyper. With the layout `arrows`, these keys are S with D, and X with C.
- The third chord is MP with MK. It gives a new special, and the stick chooses it. With the layout `arrows`, these keys are S with X. Bruno chose this pair (`docs/RULINGS.md`, round 25). The other rules of the chord are PROPOSED.
- No style has a move for the third chord yet. In such a style, MP with MK gives a normal.
- When the buttons fit two chords, the hyper comes first, then the old special, then the new special. The first move that can start wins. So MP, MK and HK with too little meter give the new special.
- The manual inputs also work in the easy mode.
- The training room starts in the stored mode. With no stored mode, it starts in the mode `play.inputMode` of `content/arcade.json`. The value is `easy` now.
- The key 7 changes the mode: easy, then manual, then easy again. The page stores the choice.
- The panel of the player shows EASY or MANUAL. A reset and a change of the fighter keep the mode.
- The meter starts full, and it fills again when a combo ends. So a hyper is possible at once. The key M changes the meter mode.
- With the URL option `bot=1`, the room starts in the manual mode with an empty meter that does not fill again. The key 7 then does nothing.

### The game speeds in the training room

**Proposal, not confirmed by Bruno.** Bruno asked for the three speeds (2026-12-27 and 2026-12-28): "normal and turbo, turbo 2 speeds". Each value and each other rule of this section is PROPOSED.

| Speed | Ticks in one real second | Factor |
|---|---|---|
| normal | 60 | 100 % |
| turbo | 72 | 120 % |
| turbo 2 | 84 | 140 % |

- A speed gives the core more ticks in each real second. No rule and no value of a move changes. A move has the same frames, and it takes less real time.
- The ticks come from `play.speeds` of `content/arcade.json`. A stored value for turbo or turbo 2 replaces the value of the file.
- The room starts with the stored speed. With no stored speed, it starts with `play.speed` of that file. The value is `normal` now.
- The key 8 changes the speed: normal, then turbo, then turbo 2, then normal again. The page stores the choice.
- The panel of the clock shows the name of the speed and its ticks.
- One picture gives 10 ticks at most at each speed. On a very slow PC, the game then runs slower than its speed.
- Two ticks of one picture read the same keys. So a window of one tick is harder at turbo.
- A sound keeps its pitch and its length. The sounds come closer together.
- A paused room gets no tick at each speed. The key N gives one tick.
- With the URL option `bot=1`, the room runs at normal speed. The key 8 then does nothing.

### The stored settings of the training room

**Proposal, not confirmed by Bruno.** Each rule of this section is PROPOSED.

| Key | What it saves | Place in the settings record |
|---|---|---|
| 0 | the key layout | `keys.layout` |
| 7 | the input mode | `play.inputMode` |
| 8 | the game speed | `play.speed` |

- The browser keeps the record, with the key `fb.settings.v1`. `docs/ARCADE.md`, section 21, has its shape and its checks.
- The page reads the record one time, at its start. It uses the layout, the input mode, the speed and the ticks of the two turbo speeds.
- With no stored choice, the value comes from `content/arcade.json`. For the layout, it comes from the code.
- Each press saves its own value at once. The other choices of the record stay.
- The room does not save the meter mode, the mode of the dummy, the boxes, the sound and the move list panel.
- When the browser forbids the store, the keys still work. The choice then stays until the page closes.
- With the URL option `bot=1`, the room uses no stored choice and saves nothing.

## 5. Movement

| Item | Proposal | Note |
|---|---|---|
| Walk speed along the stage | 2.4 m/s | |
| Walk speed in depth | 1.6 m/s | Slower, as in the genre |
| Dash | Tap forward two times in 12 ticks | 5.5 m/s for 18 ticks. A normal or a special cancels it. PROPOSED: the two taps go to the same side. Two taps to the side behind the fighter give a turn and then a dash. |
| Back dash | With GRD held, tap back two times | 14 ticks, no hit on the fighter for the first 6 |
| Jump | JMP | Apex 1.3 m, 44 ticks in the air |
| Jump direction | The stick at the moment of the jump | Straight up, forward or back. Depth does not change in the air. |
| Follow jump | JMP after the launcher hits | See below |
| Double jump | JMP in the air, one time (`airJumps` 1) | The speeds of a normal jump. The held stick gives the direction. |
| Room size | 12 m long, 3 m deep | Walls stop the fighter and the dummy |

### The follow jump and the double jump

Bruno chose both rules on 2026-12-27.

- A jump cancel from a move that launched its target on this hit is a follow jump. It is higher and faster than a normal jump.
- The follow jump needs no stick. The core sets its speeds one time, at its start. The stick does not steer the fighter after that.
- The first speed comes from the arc of the target. After 10 ticks, the fighter is 0.35 m from the target and 0.2 m under it.
- The rules limit the speed: up from 1,250 to 1,900, and at most 1,200 along the stage (tenths of a millimetre for each tick). A normal jump has 1,188 and 400.
- When the target is on the ground again, the cancel gives a normal jump.
- The double jump needs a new press and a free fighter in the air. An air normal can also cancel into it, on hit.
- A follow jump counts as the jump from the ground, so one double jump is left. The landing gives the double jump back.
- Each jump starts a new air chain.

**Proposal, not confirmed by Bruno** (task 0690): the fighter stays beside its target.

- From the tick on which the fighter is 0.35 m or less from its target along the stage, it has the x speed of the target.
- The fighter stops along the stage when the target stops there: at a wall, or where the target lands. So it does not pass the target.
- The core computes this way one time, at the start of the jump. A later change of the target does not change it.
- Each of these ends the rule: a hit that the fighter makes in the air, a spike, a dash in the air, a double jump, a flight, a landing, a hit on the fighter and a reset of the room.
- A grab, a warp and a move with its own speed along the stage also end it, because they set the way of the fighter.
- A hit that the armor of the fighter takes does not end it. The fighter goes on with what it does.

The values are in `movement` of `content/rules.json`: `airJumps` and `followJump`. With `airJumps` 0 or `followJump.ticks` 0, that rule is off.

### Facing

- A press of left or right turns the fighter to that side. This is the belt-scroll rule.
- While GRD is held, the facing does not change. The fighter walks backward at 60% of the walk speed.
- The fighter cannot turn during a move.
- A motion input reads forward and back from the facing at the moment of each stick change.
- PROPOSED: the stick press that turns the fighter reads as forward. So a motion can start with the turn: with the fox to the right, left, down, down-left with HP gives the rising special to the left. The stick changes before that press keep their reading.
- PROPOSED: a turn that the stick did not make changes no reading. Examples are a warp with a turn and the reset of the training room.

**Proposal, not confirmed by Bruno** (task 0691): the stick turns the fighter before a new move starts.

- The rule is for a fighter that is free on the ground, with the stick on its other side and a new attack press.
- The fighter turns first. Then the move starts on the same tick, and it goes to the side of the stick. So fast presses do not stop a turn.
- The stick that made the turn reads as forward. So the stick to the other side with HP on one tick gives the move of forward + HP to that side.
- A back motion with no GRD can end while another move plays. When its button waits for the end of that move, the fighter turns first, and the back motion does not count. With GRD held, it counts.
- With GRD held, the facing does not change.
- A run, a dash and a back dash do not turn the fighter before a move.
- A cancel, a step of the auto list and a chord that replaces a normal keep the facing.

## 6. Guard

- Hold GRD on the ground to guard. The guard starts on the next tick.
- The guard stops strikes, projectiles and beams from both sides.
- A guarded hit gives block stun and a small push. A guarded special or hyper gives chip damage: 10% of its damage.
- A throw beats the guard.
- The fighter cannot guard in the air (Bruno, round 3) or during a move.
- Any attack button starts a move from the guard. So a held GRD plus a motion gives the back motions and the charge moves.
- The guard has no limit and no guard meter (Bruno, round 3). The stage fight can show that a limit is necessary. Then the designer asks again.

## 7. The move system

### Move data

A move is one record in `content/moves.json`. The core never has code for one named move.

| Field | Meaning |
|---|---|
| id, name | Kebab-case id and an original name |
| type | The move type: `strike`, `rush`, `projectile`, `beam`, `grab`. PROPOSED: `self`, a move with no hit (see below). |
| startup, active, recovery | Frame data in ticks |
| hit boxes | Boxes relative to the fighter, for each active window: x toward the facing, y up, and a half width in depth |
| reach down (optional) | How far the hit also goes under its box, so a high move touches a low body (section 16) |
| shot (optional) | PROPOSED: the hit window is a shot, and this is its direction (see "The shot with no object" below) |
| damage, hit stun, block stun | Integers |
| hit stop | Ticks that both fighters freeze on a hit |
| push, launch, knockdown | What the hit does to the target |
| spike (optional) | What the hit does to a target in the air: the speed down, the speed along the stage and the speed of the bounce |
| motion of the fighter | Speeds during the move, for a rush or a rising strike |
| cancels | The list of moves or move groups that can cancel this move, and the window |
| input | The buttons, and the motion if any |
| meter | Meter gain on hit, on guard and on whiff. Meter cost for a hyper. |
| `endsOnGuard` | PROPOSED: a guarded hit ends the active frames (see "The contact of a hyper"). Only for a strike or a rush. |
| armor (optional) | PROPOSED: frames in which the move takes some hits with no interrupt (see "Move armor" below) |
| warp (optional) | PROPOSED: the fighter goes to a new place at once (see "The warp" below) |
| air recovery (optional) | PROPOSED: the move can end in the air (see "The air recovery" below) |
| buff (optional) | PROPOSED: the move changes its own fighter for a set time (see "The timed buff", "Flight" and "The borrow" below) |
| drain (optional) | PROPOSED: each hit takes health or meter for the attacker (see "The drain" below) |
| mass (optional) | PROPOSED: the step of mass that the move needs, and the points that it costs (see "The mass" below) |
| form (optional) | PROPOSED: the form that the move gives, and the form that it needs (see "The forms" below) |
| only from (optional) | `run`: the move starts only from a run (see "The run" below). PROPOSED: `link`, the move is a part of a series. |
| link (optional) | PROPOSED: the next part of a series, which starts by itself (see "The series and the volley" below) |
| type data | For a projectile: speed, life, size, and PROPOSED a volley. For a beam: length, duration, hits. For a grab: see "Grabs" below. A strike or a rush can also have grab data. |

The animation is a second record with the same id: a list of key poses for the sampler of the lab. The shell reads it. The core does not.

### Body boxes

- Each fighter has hurt boxes: a body box for the standing pose, and one for the air.
- A push box keeps two fighters apart on the ground.
- A hit happens when a hit box and a hurt box overlap in x and y, and the depth distance is inside the sum of the two half widths.
- Body type scales the boxes: cub 75%, normal 100%, large 125%. The slice uses the normal body. The numbers wait for the creator.

### Hits

- **Hit stop:** light 6 ticks, medium 9, heavy 12, hyper 16.
- **Hit stun and block stun:** from the move data. The frame advantage on hit and on guard follows from them.
- **Launch:** the target goes into the air with a set speed. A target in the air can take more hits (a juggle).
- **Knockdown:** the target lies for 30 ticks, then gets up in 20 ticks. No hit touches it while it gets up.
- **Combo:** a combo continues while the target stays in hit stun, in the air after a launch, or in a throw. The counter shows hits and damage.
- **Damage scale:** hit 1 and hit 2 do 100%. Each later hit loses 10%, down to 30%. PROPOSED: a hyper has one scale for all its hits (see "The contact of a hyper").
- **Gravity scale:** each hit on a target in the air adds 8% to its fall speed, so a juggle ends.
- **Hang:** a strike in the air that hits a target in the air stops the fall of the attacker (Bruno, 2026-12-27).
  - The attacker gets an up speed of 250 (tenths of a millimetre for each tick). For 16 ticks after the hit stop, half of the gravity pulls it.
  - The attacker also takes the speed of the target along the stage, so the push does not take the target out of reach.
  - A guarded hit and a hit on a target on the ground give no hang.
  - The values are in `hit.hang` of `content/rules.json`. With `ticks` 0, the rule is off.
- **Spike:** a hit with `spike` data sends a target in the air down to the floor (Bruno, 2026-12-27).
  - The target stays in the launched state. At the floor it bounces one time, and a hit can touch it there. At the next landing it is knocked down.
  - Each combo has one bounce. After a second spike in the same combo, the target is knocked down when it lands.
  - The last hit decides the motion. A normal hit before the floor takes the bounce away.
  - The attacker does not hang. It stops its rise and falls straight down, so it lands near the bounce.
  - A target on the ground takes a normal hit with the knockdown rule of the move. The guard stops a spike as it stops each strike.
  - The two heavy air normals have a spike: 1,500 down, 40 along the stage and 1,500 up for the bounce. The values are in `content/moves.json`.

The air combo that these rules must connect: the launcher, the follow jump, four air normals, the double jump, two air normals. That is 7 hits. It connects when each press comes from 0 to 3 ticks after the first possible tick. A heavy air normal then spikes the target (hit 8), and a ground normal hits it in the bounce (hit 9).

### Armor

**Proposal, not confirmed by Bruno.** The idea is from Bruno (2026-12-27): "large characters stagger when hit (i.e the hit registers but it doesn't interrupt anim/attack)". The strengths are a proposal of the lead.

- The large body type has armor against light and medium hits. The other body types have no armor.
- An armored hit does its damage, and the combo counts it. It uses the damage scale and gives meter as a normal hit does. Both fighters get the hit stop.
- The target goes on with what it does. It keeps its status, its move and its frame. It gets no hit stun, no push, no launch and no knockdown.
- The attacker gets the push. It slides away as far as a target would. A projectile and a beam give no push to their owner.
- A heavy hit, a special and a hyper interrupt as before. A grab and the guard work as before.
- The armor works in each state where a hit connects. In hit stun or in the air after a heavy hit, a weak hit does not change the stun or the fall.
- The target is free after an armored hit, so the combo ends after the hit stop. The next hit starts a new combo.
- The attacker can cancel an armored hit as each other hit. So a chain into a heavy normal breaks through.
- The light and medium air normals do not juggle a large body. So the 8-hit air combo of "Hits" does not work on it.
- A strike of "on hit, grab" with an armored strength starts no hold. No move has this now.
- The body flinches one time and does not flash. The sound is a dull thud.

The strengths for each body type are in `hit.armor` of `content/rules.json`. An empty list is no armor.

### Move armor

**Proposal, not confirmed by Bruno.** PROPOSED: each rule of this section. The source is rule 1 of `docs/styles/CORE-RULES.md`. Three moves of the bruiser use it (section 21), and the hyper of the grappler (section 22).

A move can have armor in some of its frames. The data is `armor` of the move:

| Field | Meaning |
|---|---|
| `fromFrame`, `toFrame` | The first and the last frame with armor |
| `hits` | The number of hits that the armor takes in one play of the move |
| `strengths` | The strengths of the attacking moves that the armor takes. `hyper` is not possible: a hyper always interrupts. |

- An armored hit has the same result as with the armor of the body (see "Armor"). It does its damage, and the move goes on.
- The hit after the last armored hit interrupts. A hit outside the window interrupts. A hit of another strength interrupts too.
- The armor of the body comes first. The move armor does not count the hits that the body takes.
- A new play of the move has all its armor again.
- A throw or another grab connects in the window. A strike of "on hit, grab" that the armor takes starts no hold.
- Each hit of a beam is one hit. So a beam uses the armor fast, and then it interrupts.
- The hit stop and the freeze of a hyper stop the frames of the move. So they use no armor frames.
- The armor works in the air. The arc of the jump does not change.
- An attacker that waits for its hold stands on its last active frame. When that frame has armor, the armor works for the whole hold.

### A move with no hit

**Proposal, not confirmed by Bruno.** PROPOSED: each rule of this section. The source is rule 3 of `docs/styles/CORE-RULES.md`.

A move of the type `self` has no hit and no object. It acts only on its own fighter: it moves the fighter, it warps the fighter, or it gives the fighter a buff.

- A ground normal can cancel into it on hit or on guard, as into each special.
- A hit in its startup interrupts it, and then its effect does not come. A grab takes the fighter as usual.
- It touches nobody, so its result stays "whiff" and it gives no meter. A cancel out of it needs the cause `whiff`.

### The warp

**Proposal, not confirmed by Bruno.** PROPOSED: each rule of this section. The source is rule 4 of `docs/styles/CORE-RULES.md`.

A move can put its fighter at a new place at once. The data is `warp` of the move:

| Field | Meaning |
|---|---|
| `frame` | The frame of the warp |
| `x` | The distance toward the facing, before the turn |
| `y` | The height over the place of the fighter |
| `turn` | `true`: the facing changes after the warp |

- The warp looks for no target. It is the same against one opponent and against a crowd.
- It goes past other bodies. The walls stop it, and the depth stays.
- The speed of the fighter is 0 after it. With a height, the fighter is in the air and falls from there. A ground move can end there, and the fighter is then free in the air.
- The warp gives no safe frames. The move needs them in its own data.
- A strike or a grab that is active on the frame of the warp looks at the new place.
- The hit stop and the freeze of a hyper stop the frames of the move, so the warp waits.
- PROPOSED: a landing before the frame of the warp takes the warp away.

### The air recovery

**Proposal, not confirmed by Bruno.** PROPOSED: each rule of this section. The source is rule 5 of `docs/styles/CORE-RULES.md`.

An air move ends at the landing. An air move with `airRecovery` also ends this number of ticks after its last active frame.

- The fighter is then free in the air and keeps its speed. It can start a new move, an air jump or an air dash in the same jump.
- A new air chain can start then.
- A landing before that time ends the move as usual, with the landing recovery.
- The fighter falls for the whole move. The cancel windows do not change.
- The ticks of a hit stop and of a freeze do not count.

### The air dash

**Proposal, not confirmed by Bruno.** PROPOSED: each rule of this section. The source is rule 6 of `docs/styles/CORE-RULES.md`.

A fighter can have a dash in the air. The data is `movement.airDash` of the fighter: `speed`, `backSpeed`, `ticks` and `max`.

- Two taps forward start it, with the time of the ground dash. Two taps back with GRD held start the back dash.
- The facing stays. In the air, the stick does not turn a fighter, so two taps back with no GRD do nothing.
- For `ticks` ticks, the fighter has the speed of the dash and does not fall. After that it falls, and it keeps its speed along the stage.
- `max` is the number of air dashes for each time in the air. The landing gives them back.
- The fighter is free in the dash. A move or an air jump ends the dash at once. A second dash waits for the end of the first one.
- A hit or a grab ends the dash. A hit that the armor of the body takes does not.
- The ticks of a hit stop and of a freeze do not count.

### A shot at an angle

**Proposal, not confirmed by Bruno.** PROPOSED: each rule of this section. The source is rule 7 of `docs/styles/CORE-RULES.md`.

A projectile can have `speedY`, a speed up or down for each tick.

- A shot that goes down ends at the floor, when the low edge of its box is there. The reach down of its hit does not count for this.
- A shot that goes up ends at a wall or at the end of its life. The room has no ceiling.
- A hit, the guard, the armor and the freeze work as for each projectile.
- A shot from the air starts at the height of its fighter.

### The shot with no object

**Proposal, not confirmed by Bruno.** PROPOSED: each rule of this section (task 0760). The idea is from Bruno (2026-12-28): "the pistols don't use projectiles, but a large muzzle flash indicates the range instead".

**What works now:** the rule, the event and the content check. No move of the content has a mark yet, and the page draws no flash yet.

A hit window of a strike or a rush can have a shot mark. The mark is `shot`, and its value is the direction of the weapon: `forward`, `back`, `up` or `down`.

- The weapon makes no object. The hit touches the whole box on the same tick, so the far end hits as early as the near end.
- The mark changes no result. Damage, stun, guard, chip damage, armor and reach work as for each other strike.
- The core emits `shot_fired` on the first frame of the window. It does this on a hit, on a guard and on a miss.
- The event has the box in the room. The shell must draw the flash on that box, so the flash shows the true range.
- The box of the event does not show the reach down of the hit.
- A small body has a shorter box, and a large body has a longer one. So the flash changes with the body.
- A move can have more than one shot. Two shots on the same frames can go to the front and to the back.
- A hit that ends the move before a later window takes that shot away.
- The damage does not fall with the range. One shot has one damage value.

A target can guard the shot. It can also change its plane when the box has a `reach` of 0. It can jump over a low shot.

### The forms

**Proposal, not confirmed by Bruno.** PROPOSED: each rule of this section (task 0761). The idea is from Bruno (2026-12-28): the moves of the pistol fighter flow, as the moves of a kung fu fighter with stances do.

**What works now:** the rule, the two events and the content check. No style of the content has a form yet, and the page shows no form yet.

A style can have forms. A form is a named pose with a time. A move can give a form, and a move can need a form.

| Word | Meaning |
|---|---|
| form frame | The recovery frame on which a move gives its form |
| form time | The ticks that the form lasts. They count from the form frame. |
| follow move | A move that starts only in one form |
| plain end | The last frame of a move by its data: startup, active and recovery |
| flow | The moves from the first move of a free fighter until the fighter is free again |

- **The start:** the form starts on the form frame. A hit, a guard and a miss give it.
- **The wait:** in the form, the fighter stays in its move. It does not walk, turn, jump, dash or guard. The move does not end at its plain end: it waits for the end of the form.
- **The follow move:** it can start on each tick of the form. The result of the move before it does not matter. A follow grab can start too.
- **Only in the form:** no free fighter starts a follow move, and no cancel starts it.
- **The cancels:** until the plain end, the cancels of the move work as before. After it, only follow moves start.
- **The button:** a follow move and a normal can have the same button. In the form, the follow move comes first in its group.
- **The limit:** each form comes one time in a flow. A move that gives a used form ends at its plain end.

The form ends in one of four ways:

| Reason | When |
|---|---|
| `time` | The form time is over |
| `move` | A follow move or a cancel starts, also a jump cancel |
| `hit` | A hit or a grab takes the fighter |
| `guard` | GRD is down at the plain end or after it |

The details:

- When the form ends by its time or by GRD, the move ends at its plain end. After the plain end, it ends on that tick. The fighter is free on the next tick.
- So a player that wants no form holds GRD. The move then ends as a move with no form.
- The fighter has no guard in a form, also with GRD held.
- A hit that armor takes does not end the form.
- A hit stop and a freeze do not use the form time.
- Only a strike or a rush on the ground gives a form. A lent move has no form data.

### The timed buff

**Proposal, not confirmed by Bruno.** PROPOSED: each rule of this section. The source is rule 8 of `docs/styles/CORE-RULES.md`.

A move can give its own fighter a buff for a set time. The data is `buff` of the move:

| Field | Meaning |
|---|---|
| `on` | What starts the buff. `active`: the first active frame. `hit`: the first hit with no guard. `hold`: the start of the hold. |
| `ticks` | The time of the buff |
| `damagePermille` | The part of the damage that each hit of the fighter does. 1200 is 20% more. |
| `speedPermille` | The part of the speed of the walk, the dash, the run and the back dash |
| `flight` | The flight (see below) |
| `borrow` | The borrow (see below) |

- A fighter has one buff at a time. A new buff takes the place of the old one.
- The damage part comes before the damage scale of the combo. It counts for strikes, shots, beams, grabs, the hits in a hold and the chip damage.
- The hit that starts a buff does not have that buff.
- A shot uses the buff that its fighter has at the moment of the hit.
- The speed part does not change a jump, a dash in the air or the motion of a move.
- A hit, a knockdown, a hold or a guard does not end a plain buff. Only its time or a new buff ends it.
- An armored hit is a hit, so it starts a buff with `hit`. A guarded hit does not.
- The ticks of a hit stop and of a freeze do not count. The reset of the training room takes the buff away.

### Flight

**Proposal, not confirmed by Bruno.** PROPOSED: each rule of this section. The source is rule 9 of `docs/styles/CORE-RULES.md`.

A buff can have `flight` data: `speedX`, `speedY` and `maxYTmm`, the highest place of the feet. While the buff runs, the fighter does not fall.

- Left and right on the stick move the fighter along the stage and turn it. With GRD held, the facing stays.
- Up and down on the stick move the fighter up and down. It does not move in the depth of the belt.
- The air normals, the air specials and the air dash work. The fighter cannot guard.
- In a move, the fighter stays at its place. A self motion of the move moves it for its frames, with no fall.
- A hit in the air gives no hang to a fighter in flight.
- A fighter in the air does not push. So it can fly over the opponent. The walls stop it.

The flight ends when the time of the buff ends. Four more things end it:

- A hit that interrupts, or a grab. A hit that armor takes does not end it.
- The floor. The fighter lands as after a jump.
- A new press of JMP. The fighter falls, and this press gives no jump. In a move, the move goes on. The next press gives the air jump.
- A new buff.

A flight starts in the air, so its move needs a jump before its first active frame. Each air move of a style with a flight needs an air recovery.

### The drain

**Proposal, not confirmed by Bruno.** PROPOSED: each rule of this section. The source is rule 10 of `docs/styles/CORE-RULES.md`.

Each hit of a move can take something for the attacker. The data is `drain` of the move:

| Field | Meaning |
|---|---|
| `healPermille` | The part of the damage that the attacker gets back as health. 300 is 30%. |
| `meter` | The meter points that go from the target to the attacker, for each hit |

- The health comes from the damage after the damage scale. So a drain late in a combo gives less. The health stops at the full health of the fighter.
- A target with fewer points gives what it has. The meter of the attacker stops at 3 bars, and the target still loses its points.
- Strikes, shots, beams, the damage of a grab and the hits in a hold drain. A grab with a damage of 0 does not.
- A guarded hit does not drain, and the chip damage does not. A hit that armor takes drains, because it does its damage.
- The attacker still gets the usual meter for its hit.
- When two fighters drain each other on one tick, no fighter has an advantage.

### The borrow

**Proposal, not confirmed by Bruno.** PROPOSED: each rule of this section. The source is rule 11 of `docs/styles/CORE-RULES.md`.

A buff can borrow one special of the opponent. Each style can name the special that it lends: `lends` in `content/styles.json` holds its light, medium and heavy record. `borrow` of the buff has one value, `slot`: 0 is the light record, 1 the medium one and 2 the heavy one.

- The buff starts on a hit or with a hold, and it stores the style of that target. When the style lends nothing, the buff does not start. Then the move does only its damage.
- While the buff runs, the input of a move with borrow data gives the lent record of its slot in place of that move. After the buff, the input gives its own move again.
- The lent move plays as a move of the fighter. The body of the fighter scales its boxes, and its shot belongs to the fighter.
- The motion of the lent move does not count. The player gives the usual motion of the fighter.
- A lent move starts on the ground only. It brings its own armor, and it can be a grab with the usual grab rules.
- A cancel out of a lent move goes into the moves of the fighter. So a lent shot cancels into the hyper of the fighter.
- A style lends to itself too. The tendril style lends nothing now: its special is OPEN for Bruno.

### The run

A fighter can have a run in place of the dash. The data is `movement.run` of the fighter. The back dash stays.

- Two taps forward start the run. It goes on while forward is held. Its speed is `dashSpeed`, and `dashTicks` has no use.
- It ends on a release, a turn, a jump or a move. After a release or a turn, the fighter is free on the same tick.
- The guard button does not end it. The player releases forward first.
- A jump from the run has the speed `run.jumpSpeedX` along the stage, and the height of a normal jump.
- A move with `onlyFrom: "run"` starts only from the run. It can have the same buttons as a standing move, and then it wins in the run.
- In a run, forward is always held. So a normal of the run also wins over a command normal with forward.
- No cancel goes into a move of the run. The window for the second button works for it, when the first normal started from the run.

### Grabs

Each grab uses the same data, in `grab` of the move. The status of the target is `thrown` for the whole hold.

| Field | Meaning |
|---|---|
| `rangeTmm`, `depthTmm` | The far edge and the half width of the grab box, to the position of the target |
| `nearTmm` (optional) | The near edge of the grab box. Default: 0. |
| `height` (optional) | The low edge and the size of the grab box. The body box of the target must touch it. A grab for the air needs it. |
| `targets` (optional) | `ground`, `air` or `both`. Default: `ground`. |
| `damage` | The damage of the connection. With 0, the connection is no hit of the combo. |
| `holdTicks` | The length of the hold |
| `attackerWaits` (optional) | The move of the attacker stands still for the hold. Its recovery comes after the hold. |
| `pull` (optional) | The target gets to the hold point (`x`, `y`) in `ticks` ticks. Then it stays with the attacker. |
| `holdHits` (optional) | `count` hits of `damage`. The first one is on hold tick `firstTick`. The next ones come every `gapTicks`. |
| `hide` (optional) | The target has no body box in the hold, and the shell does not show it. This is the devour. |
| `feed` (optional) | PROPOSED: the points of mass that the attacker gets at the end of the hold (see "The mass" below) |
| `throw`, `slam`, `release` or `pin` | The end of the hold. A grab has exactly one of them. |

The four ends:

- **Throw** (`vx`, `vy`): the target flies, and it lies when it lands.
- **Slam** (`vx`, `speedDown`, `bounceSpeed`): the target goes to the floor and bounces. It counts as the one bounce of the combo (see "Spike").
- **Release** (`stunTicks`): the target is free at the hold point after this hit stun. Over the floor, it falls with no stun.
- **Pin**: the target lies on the floor at the place of the attacker. The two bodies do not push until the target gets up.

A release and a pin need a pull.

PROPOSED: each grab has a pull, or it hides its target. So a held target stands in front of the attacker, and the two body boxes do not go into each other. The table shows the hold place of the grabs that got one in task 0622. Each pull takes 4 ticks. The body scale of the attacker multiplies the place.

| Grab | Style | Data | Place in front of the fighter of the style |
|---|---|---|---|
| Scruff toss | `brawler` | `x 0.60` | 0.60 m |
| Quarry toss | `bruiser` | `x 0.60` | 0.75 m |
| Windthrow | `grappler` | `x 0.60` | 0.75 m |
| Salmon scoop | `grappler` | `x 0.60` | 0.75 m |
| Deadfall drop | `grappler` | `x 0.60, y 0.20` | 0.75 m, and 0.25 m over the floor |
| Nightfall toss | `shadow` | `x 0.60` | 0.60 m |
| Static hurl | `beamtech` | `x 0.60` | 0.60 m |

The rules of all grabs:

- A throw beats the guard, and no cancel goes into a move of the type `grab`. This is true in each group, so a special grab does not come from a chain.
- A target in hit stun or block stun on the ground is safe. A launched target in the air is not safe from a grab for the air.
- A grab in the air adds 8% to the fall speed of the target, as a hit does.
- Each hold hit is a hit of the combo. It uses the damage scale, and it gives meter. It has no hit stop, so the gap is exact.
- A hit on an attacker that waits breaks the hold. The target is then free where it is.
- An attacker that does not wait can lose its move, and the throw goes on. The brawler throw works in this way.
- An attacker that waits cannot act or cancel before the end of the hold. A miss has only the normal recovery.
- PROPOSED: A move of the type `grab` looks for a target on each active frame, until it connects (see "The contact of a hyper").
- PROPOSED: When two fighters grab each other on one tick, nobody grabs. On its last active frame, each of the two moves is a miss, with its normal recovery. Bruno did not confirm this rule.
- PROPOSED: An attacker that waits does not move along the stage or in depth. In the air, it falls straight down, lands and stands there until the hold ends. Bruno did not confirm this rule.

**On hit, grab.** A strike or a rush can have grab data and a hit window with `grabs: true`. A hit with no guard then starts the hold.

- It is a strike first: the guard stops it, and it can come from a chain.
- The hit box finds the target, so this grab has no range of its own. It needs `attackerWaits`.
- The hold starts after the hit stop. The other active frames of the move do not play.
- When two fighters hit each other on one tick, nobody grabs.

### Cancels (the chain series of the brawler)

| From | To | Window |
|---|---|---|
| A normal on the ground, on hit or on guard | A normal of a higher step in the series LP, LK, MP, MK, HP, HK | Active and recovery frames |
| A normal on the ground, on hit or on guard | A command normal, a special or the hyper | Active and recovery frames |
| The launcher, on hit | Follow jump (section 5) | Recovery frames |
| An air normal, on hit or on guard | An air normal of a higher step in the series | Active and recovery frames |
| An air normal, on hit | Double jump (section 5) | Active and recovery frames |
| A special, on hit or on guard | The hyper | Active frames and the first 8 recovery frames |
| A dash | A normal or a special | Any frame |

Each step in a chain can be used one time for each combo on the ground and one time for each jump.

### Inputs

| Rule | Proposal |
|---|---|
| Input buffer | A button press stays valid for 6 ticks. A move that is not possible now starts at the first possible tick inside that time. PROPOSED: the ticks in which the fighter is in a hit stop, or the game is in a freeze, do not use the 6 ticks. So a press in the hit stop of a hit starts the next move of the chain when the hit stop ends. The core chooses the move at that first free tick, from the stick moves until then. |
| Two-button window | The second button of a two-button move can come up to 3 ticks after the first one. The move then replaces the move of the first button, if that move is in its startup with no hit. The throw replaces only a normal from a free state. PROPOSED: each other two-button move also replaces a command move or a special (see "The input of a hyper"). |
| Motion window | Each step of a motion must come within 10 ticks of the step before it. The button must come within 10 ticks of the last step. PROPOSED: the player can hold the first direction for any time. The 10 ticks to the second step start when the stick leaves the first direction. A button press does not end that hold. A hold of a later direction gives no more time. The charge has its own rule. PROPOSED: the ticks of a hit stop of the fighter and of a freeze do not count for the time from the last step to the button. They count for the time from step to step, for the hold of a charge, for a double tap and for the two-button window. |
| Motions | Quarter circle forward (QCF), quarter circle back (QCB), rising motion (forward, down, down-forward), double QCF, double tap |
| Charge | Hold back for 40 ticks, then forward and a button. The player holds GRD too, because back alone turns the fighter. The brawler does not use it. The bruiser does (section 21). |
| Priority | Hyper, then special, then command normal, then normal. With two buttons on one tick, the throw input wins. |
| Strength | The button of a special gives its strength: light is fast and short, heavy is slow and strong. |

### The input of a hyper

**Proposal, not confirmed by Bruno.** PROPOSED: each rule and each value of this section (task 0720).

A hyper can need one quarter circle forward and two buttons together. Hyper 1 of each style has this input. The brawler, the feral and the ooze also have hyper 2 and hyper 3 (task 0726). The tendril, the bruiser and the grappler have them too (task 0727). The shadow, the beamtech and the leech have them since task 0728. The gunslinger has its three hypers since task 0762.

| Slot | Input | Cost | Freeze |
|---|---|---|---|
| Hyper 1 | QCF, then LP and MP | 1 bar | 30 ticks |
| Hyper 2 | QCF, then LK and MK | 1 bar | 30 ticks |
| Hyper 3 | QCF, then HP and HK | 2 bars | 45 ticks |

**The second button.** Two fingers do not come down on the same tick. The first button alone starts a special. When the second button comes 1 to 3 ticks later, the hyper replaces that special.

- The old move can be a normal, a command move or a special. A hyper and a throw are never replaced.
- The old move is in its startup and has no result. The two moves have the same stance.
- The new move needs each button that started the old move, and more. For a lent move, the button of the player counts.
- After a cancel, the new move starts only if the move before the cancel could cancel into its group on that tick.
- After a cancel, a grab, a throw, a normal and a move of the run replace nothing.
- The two buttons of the easy mode keep their own rule (`docs/styles/EASY.md`, section 5).

**Too little meter.** When the input of a hyper is complete and only the meter is too low, the core emits `meter_short`. One input gives one event. The special of the first button still starts.

**The kind.** A hyper can have a word in `hyperKind`: `beam`, `beatdown`, `grab` or `martial`. No rule of the core reads it. The content check makes sure that the word fits the data.

### Hyper 1 of each style

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this section (task 0724).

The hyper that each style had is now its hyper 1. It is one move: the input is QCF + LP and MP, the cost is 1 bar, and the freeze is 30 ticks. The damage is for the hyper alone on the training dummy.

| Style | Hyper 1 | Kind | Damage |
|---|---|---|---|
| brawler | Nine-tail flare | beam | 289 |
| feral | Bramble frenzy | beatdown | 295 |
| ooze | High tide | beam | 299 |
| tendril | Six-line squall | beam | 300 |
| bruiser | Bedrock breaker | martial | 330 |
| grappler | Heartwood crush | grab | 360 |
| shadow | Longest night | beatdown | 300 |
| beamtech | Prism flood | beam | 300 |
| leech | Lean season | beatdown | 270 |

### Hyper 2 and hyper 3 of the brawler, the feral and the ooze

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this section (task 0726).

The frames are startup / active / recovery. The hits and the damage are for the hyper alone on a standing target. The ticks are from the runs of the bot with seed 1, on a near target. They count the freeze, the hit stop and the recovery.

| Style | Slot | Hyper | Kind | Frames | Hits | Damage | Ticks |
|---|---|---|---|---|---|---|---|
| brawler | 2 | Fang ladder | martial | 6 / 6 / 2, then 3 / 6 / 2, then 3 / 9 / 26 | 3 | 290 | 182 |
| brawler | 3 | Wildfire chase | beatdown | 8 / 22 / 34 | 13 | 470 | 164 |
| feral | 2 | Undergrowth maul | grab | 6 / 14 / 30 | 1 grab and 8 hits | 306 | 113 |
| feral | 3 | Thornball tumble | martial | 8 / 40 / 2, then 4 / 10 / 26 | 11 | 440 | 167 |
| ooze | 2 | Five wells | martial | 12 / 25 / 26 | 5 | 300 | 173 |
| ooze | 3 | Sinkhole feast | grab | 10 / 12 / 36 | 1 grab and 10 hits | 460 | 162 |

- In the easy mode, the side and the chord of the hyper give hyper 2. Down and the chord give hyper 3.
- Fang ladder and Thornball tumble are a series. The later parts have no input and no cost.
- A guard stops Wildfire chase at once. The guard does not stop the two grabs.
- A guard takes no launch. So the first leap of Fang ladder goes over a target that guards, and the later leaps miss it.
- Five wells hits by the distance. A target at 0.7 m takes five hits, and a target at 3.5 m takes one.
- Undergrowth maul takes only a target on the ground. Sinkhole feast and Wildfire chase also take a target in the air.

### Hyper 2 and hyper 3 of the tendril, the bruiser and the grappler

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this section (task 0727).

The columns have the same meaning as in the section before this one.

| Style | Slot | Hyper | Kind | Frames | Hits | Damage | Ticks |
|---|---|---|---|---|---|---|---|
| tendril | 2 | Mooring knot | grab | 10 / 1 / 38 | 1 grab and 6 hits | 310 | 141 |
| tendril | 3 | Riptide reel | martial | 10 / 38 / 34 | 4 | 450 | 191 |
| bruiser | 2 | Caldera vent | beam | 14 / 44 / 36 | 11 | 297 | 124 |
| bruiser | 3 | Summit collapse | martial | 10 / 8 / 1, then 2 / 16 / 40 | 3 | 470 | 210 |
| grappler | 2 | Sawmill spin | martial | 8 / 28 / 32 | 3 | 300 | 146 |
| grappler | 3 | Cordwood stack | grab | 8 / 16 / 44 | 1 grab and 4 hits | 500 | 182 |

- In the easy mode, the side and the chord of the hyper give hyper 2. Down and the chord give hyper 3.
- A guard does not stop the two grabs. The other four play in full on a guard and on a miss.
- A missed grab gives one miss and the full recovery.
- Mooring knot takes a target from 0.3 m to 3.4 m away. Cordwood stack runs, and it takes the first target in 1.2 m. The two grabs also take a target in the air.
- Summit collapse is a series. The later part has no input and no cost. Its last hit is a ring on the floor. The ring hits a target 3.5 m behind, and a target at the top of a jump is over it.
- A light hit on Scoria does not end Caldera vent, because the body armor takes it.
- Sawmill spin is the only hyper of the grappler that is not a grab. So it is the only one that a normal can cancel into.

### Hyper 2 and hyper 3 of the shadow, the beamtech and the leech

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this section (task 0728).

The columns have the same meaning as in the two sections before this one.

| Style | Slot | Hyper | Kind | Frames | Hits | Damage | Ticks |
|---|---|---|---|---|---|---|---|
| shadow | 2 | Owl-light volley | martial | 8 / 40 / 28 | 10 | 280 | 106 |
| shadow | 3 | Moonless hour | grab | 8 / 14 / 36 | 1 grab and 14 hits | 488 | 156 |
| beamtech | 2 | Raster sweep | martial | 8 / 15 / 2, then 2 / 15 / 2, then 2 / 15 / 30 | 15 | 300 | 121 |
| beamtech | 3 | Flashover ring | beam | 12 / 40 / 40 | 10 | 440 | 137 |
| leech | 2 | Midwinter marrow | grab | 8 / 1 / 34 | 1 grab and 10 hits | 320 | 137 |
| leech | 3 | Hollowbelly howl | beam | 14 / 48 / 36 | 12 | 432 | 143 |

- In the easy mode, the side and the chord of the hyper give hyper 2. Down and the chord give hyper 3.
- A guard does not stop the two grabs. The other four play in full on a guard and on a miss.
- A missed grab gives one miss and the full recovery. The two grabs take a target on the ground only.
- Owl-light volley throws 10 shots, one each 4 ticks. A hit on Gloam ends the volley.
- Moonless hour runs 2.1 m at most, and it takes the first target in 0.8 m. The target lies on the floor for the 14 hits.
- Raster sweep is a series of three beams: low, level and high. The later parts have no input and no cost. The third beam hits a target at the top of a jump.
- Flashover ring reaches 3 m to each side. It hits in front and behind at the same time.
- Midwinter marrow takes a target from 1.1 m. Each hit gives Tithe 40 percent of its damage as health, and it takes 20 meter points.
- Each hit of Hollowbelly howl gives Tithe 20 percent of its damage as health, and it takes 25 meter points. A guarded hit drains nothing.
- The move lists show 16 letters of a name. So the name is Hollowbelly howl, with no hyphen.

### The three hypers of the gunslinger

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this section (task 0762).

The columns have the same meaning as in the sections before this one. The ticks come from a run with the dummy at 0.5 m.

| Style | Slot | Hyper | Kind | Frames | Hits | Damage | Ticks |
|---|---|---|---|---|---|---|---|
| gunslinger | 1 | Powder reel | martial | 8 / 40 / 34 | 6 | 300 | 207 |
| gunslinger | 2 | Brass hail | beatdown | 8 / 24 / 32 | 7 | 300 | 126 |
| gunslinger | 3 | Full broadside | beam | 10 / 48 / 34 | 16 | 448 | 136 |

- Powder reel also fires two shots to the back. A target behind takes 80 damage.
- A guard stops Brass hail at once. The run goes 3.08 m at most.

### The beatdowns

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this section (task 0725).

A beatdown is a run with one hit. The hit starts a hold, and the flurry comes in the hold. The last tick of the hold throws the target.

| Hyper | Frames | The run | The hit | The flurry | Ticks on a near target | Ticks at most |
|---|---|---|---|---|---|---|
| Bramble frenzy | 8 / 24 / 32 | 3.08 m | 50 | 7 hits of 35 in a hold of 40 ticks | 127 | 150 |
| Longest night | 6 / 20 / 30 | 2.80 m | 40 | 10 hits of 26 in a hold of 44 ticks | 127 | 146 |
| Lean season | 8 / 22 / 30 | 2.42 m | 30 | 8 hits of 30 in a hold of 48 ticks | 133 | 154 |

Wildfire chase is also a beatdown (task 0726). The section "Hyper 2 and hyper 3 of the brawler, the feral and the ooze" has its values.

- The ticks count the freeze, the hit stop and the recovery.
- A guard stops the run at once (`endsOnGuard`). No hold comes. The recovery starts 17 ticks after the guard.
- On guard, Longest night and Lean season are at -8, and Bramble frenzy is at -10.
- A miss gives the full run and the full recovery, with no flurry.
- The hit also takes a target in the air.

### The contact of a hyper

**Proposal, not confirmed by Bruno.** PROPOSED: each rule and each value of this section (task 0721). The beatdowns use the first rule (task 0725). The damage scale works for each hyper of now.

**A run that a guard stops.** A strike or a rush can have `endsOnGuard`. This is the rule of a beatdown.

- When a target guards a hit of the move, the run ends on that tick. The fighter stops, and the recovery follows the hit stop.
- A hit on the same tick wins. When one target guards and one more target takes the hit, the move plays on.
- A hit that armor takes is a hit, so the move plays on.
- In the air, the fighter keeps its fall.
- A cancel on guard works in the frames that the data gives.
- With no target, the run ends with its active frames.

**A grab that runs.** A move of the type `grab` can have more than one active frame. It looks for a target on each of them, until it connects.

- With a self motion in these frames, the fighter runs and takes the first target in its reach. The guard does not stop it.
- With `attackerWaits`, the run ends at the connection.
- A miss comes one time, on the last active frame.
- Two fighters that take each other on one tick both get nothing on that tick. Each one tries again on its next active frame.

**The damage scale of a hyper.** All hits of one hyper use one scale: the scale of the combo at its first hit. That scale is never less than 50% (`hit.hyperScaleMinPermille`).

- This counts for a strike, a beam, a shot, the connection of a grab and a hit in a hold.
- A hyper alone does its full damage. After a combo of 4 hits it does 70%, and after a long combo 50%.
- The hits of a hyper count in the combo. The next normal or special has the scale of the hit count.
- When a shot of an earlier special hits in the middle of a hyper, the later hits of the hyper use the new scale.
- Chip damage does not read the scale.

**A beam and armor.** When armor takes a hit on the owner of a beam, the beam waits for the hit stop. Then it goes on and does all its hits. A hit with no armor ends the beam.

### The series and the volley

**Proposal, not confirmed by Bruno.** PROPOSED: each rule of this section (task 0722). Fang ladder and Thornball tumble are a series (task 0726). Summit collapse is a series too (task 0727), and so is Raster sweep (task 0728). Owl-light volley uses the volley (task 0728).

**The series.** A martial hyper can be a list of parts. Each part is a move of its own, with its own frames, hits, leap, beam, armor and safe frames. The first part is the head. A part names the next one in `link`.

- When a part ends by itself, the next part starts at once. That is the end of its recovery, or the end of its recovery after a landing.
- The player gives only the input of the head. The head pays the meter and has the freeze. No input and no cancel starts a later part.
- No input ends a later part. It has no cancel, and no move replaces it.
- A link can need a result of the part before it: a hit, a guard or a miss. With no such rule, the series plays in full.
- A hit or a grab that interrupts the fighter ends the series.
- The fighter keeps its facing. A part starts only when its stance fits: a ground part needs a fighter on the ground.
- All parts of a hyper use one damage scale while the combo of the target continues.
- The training display shows no frame advantage for a part with a link, because the next part can follow.

A series is for a strike after a landing, for a beam and then a strike, or for two beams. A series of strikes on the ground needs no link: one move can have some hit windows.

**The volley.** A move of the type `projectile` can fire some objects in place of one.

- The first object leaves on the first active frame. Then one object leaves after each gap, for the count of the data.
- Each object is a hit of its own. It gives no hit stop to its fighter, so the rhythm stays.
- A hit on the fighter ends the volley. The objects in the room fly on.
- The limit of the objects in the room still counts. An object that cannot leave does not come later.

### The circle motion

**Proposal, not confirmed by Bruno.** PROPOSED: each rule of this section. The source is rule 2 of `docs/styles/CORE-RULES.md`. One special of the grappler uses it (section 22).

A move can need one full turn of the stick before its button. Its motion is `full`.

- The turn passes the four main directions in order: right, down, left, up. It can start at each of them, and it can go each way.
- The diagonals between them do not count, and they do not break the turn.
- Each main direction must come within 12 ticks of the one before it (`circleStepTicks`). The player can hold the first one for any time, as in each motion (see "Motion window" above). The button must come within 10 ticks of the fourth one.
- The turn does not read the facing. With no GRD, the stick turns the fighter, so the move goes toward the last side of the turn. With GRD held, the facing stays.
- With GRD held, the fighter guards in the turn. A throw still beats that guard.
- The input counts in a hit stop and in a freeze, as each motion does. It also works in the air.
- A turn through the diagonals also holds a QCF and a QCB. The style lists the move with the turn first, so the turn wins.

### Meter

- The hyper meter holds 3 bars. One bar is 1,000 points.
- A hit gives meter to the attacker: light 30, medium 50, heavy 70, special 80 for each hit. A guarded hit gives half.
- Hyper 1 and hyper 2 cost one bar. Hyper 3 costs two bars (PROPOSED, see "The input of a hyper").
- The training room has a setting: normal meter, or a meter that fills again when a combo ends.

### The mass

**Proposal, not confirmed by Bruno.** PROPOSED: each rule and each value of this section (task 0740). The idea is of Bruno: a slime eats to get mass. More mass gives a larger body and more moves, and it costs speed (section 14).

**What works now:** each rule of this section. In the training room, the key `-` takes one point from the player, and the key `=` adds one. The three slimes have mass data (section 18), and no other fighter has it. Two specials of the ooze style need a step, and one of them costs a point (section 18, "The specials that need mass").

A fighter can have mass data. The mass is a number of points from 0 to a maximum. The data sorts the points into steps.

| Field of the fighter | Meaning |
|---|---|
| `mass.start` | The points at the start of a room |
| `mass.max` | The most points |
| `mass.steps` | The steps. Each one has its least points (`from`), a box scale (`scalePermille`) and a speed part (`speedPermille`). |
| `mass.loss.knockdown` (optional) | The points that each knockdown takes. Default: 0. |

- **The step:** the step of a fighter is the last step whose `from` is not above its points. Steps count from 1.
- **The scale:** the scale of a fighter is the scale of its body type times the scale of its step.
- **The speed:** the speed part scales the walk, the dash, the run and the back dash.
- **The feed:** a grab can have `feed`. When its hold comes to its end, the attacker gets these points. A hold that breaks gives nothing.
- **The cost:** a move can have `mass.cost`. The start of the move takes these points. With fewer points, the move does not start.
- **The gate:** a move can have `mass.minStep`. Under that step, the move does not start.
- **The loss:** a knockdown takes the points of `mass.loss.knockdown` from the fighter that falls.

The details:

- A fighter with no mass data has 0 points, the scale 1000 and the speed part 1000.
- A change of the step works on the tick of the change. The fighter stays at its place.
- The scale of the step also scales the range, the near edge and the height of a grab. It does not change the planes that a box reaches.
- The scale of the step does not change a shot, a self motion, a jump, an air dash or a flight.
- The gate and the cost count only at the start of a move. A move that a second button replaces gives no points back.
- A later part of a series has no gate and no cost.
- The points stop at 0 and at the maximum.
- A reset of the training room and a change of the fighter give the start points.
- A lent move has no mass data, so a fighter that borrows it needs none.

## 8. The brawler: move list

Style idea: a fast fox that fights with fists, feet, tail and fox fire. All names are new. Bruno accepted this list and the fox fire in round 3.

### Normals

| Move | Input | Startup | Active | Recovery | Damage | Note |
|---|---|---|---|---|---|---|
| Jab | LP | 4 | 3 | 7 | 30 | |
| Shin kick | LK | 5 | 3 | 9 | 35 | |
| Cross | MP | 6 | 4 | 12 | 55 | |
| Side kick | MK | 7 | 4 | 14 | 60 | Long reach |
| Hook | HP | 9 | 5 | 18 | 85 | |
| Roundhouse | HK | 11 | 5 | 20 | 95 | Long reach |
| Air jab, air knee | LP, LK in the air | 4, 5 | 6 | until landing | 30, 35 | |
| Air elbow, air kick | MP, MK in the air | 6, 7 | 6 | until landing | 50, 55 | |
| Hammer fist, drop kick | HP, HK in the air | 8, 9 | 6 | until landing | 75, 80 | The air finishers. Each one spikes a target in the air, and the target bounces one time (section 7). It knocks down a target on the ground. |

### Command normals

| Move | Input | Startup | Active | Recovery | Damage | Note |
|---|---|---|---|---|---|---|
| Sky upper | forward + HP | 8 | 5 | 22 | 80 | The launcher. On hit, JMP follows the target. |
| Tail sweep | forward + HK | 10 | 5 | 24 | 80 | Knockdown. Hits a wide depth band. |

### Specials

| Move | Input | Type | Startup (L / M / H) | Damage | Note |
|---|---|---|---|---|---|
| Fox fire | QCF + punch | projectile | 12 / 14 / 16 | 70 | One ball of fire. Slow, medium or fast. One on the screen at a time. |
| Rising fang | forward, down, down-forward + punch | strike with motion | 4 / 5 / 6 | 90 / 110 / 130 | Rises with the hit. No hit touches the heavy one for its first 6 ticks. Long recovery. |
| Dash kicks | QCF + kick | rush | 10 / 12 / 14 | 2, 3 or 4 hits of 35 | Moves forward. The last hit knocks down. |
| Crescent tail | QCB + kick (hold GRD) | strike | 9 / 11 / 13 | 80 / 95 / 110 | A spin with the tail. Hits in front and behind, in a wide depth band. Shows that back motions work with the lock. |

### Throw

| Move | Input | Type | Startup | Note |
|---|---|---|---|---|
| Scruff toss | LP + LK, near the target | grab | 5 | Beats the guard. 100 damage, knockdown. PROPOSED: the target lands about 2.2 m away. A miss has 24 ticks of recovery. |

### Hyper

| Move | Input | Type | Startup | Note |
|---|---|---|---|---|
| Nine-tail flare | QCF + LP and MP | beam | 8 after a freeze of 30 ticks | One bar. A beam 6 m long for 50 ticks, 17 hits of 17 (measured in the core). Its depth band is wide. |
| Fang ladder | QCF + LK and MK | series of 3 strikes | 6 after a freeze of 30 ticks | PROPOSED: one bar. Three leaps with both fists up, and each one is higher. They hit for 80, 80 and 130. No strike touches the fox on the frames 1 to 8. The last leap knocks down. |
| Wildfire chase | QCF + HP and HK | rush, grab on hit | 8 after a freeze of 45 ticks | PROPOSED: two bars. The fox runs 2.86 m and hits for 50. Then 12 kicks and tail strikes of 35 come in a hold, and the last kick throws the target. A guard stops the run at once. |

A playtest must tune every number in this section.

## 9. The training dummy

- The dummy is a fighter with the normal body and no inputs. It has 1,000 health.
- Its health resets 60 ticks after a combo ends. The dummy stays where it is: only the reset button moves a fighter.
- Settings: stand, jump again and again, guard all, or guard after the first hit.
- A reset button puts both fighters at the start points. A second setting puts the dummy near a wall.
- Each fighter of the roster (section 16) can be the player or the dummy. One key changes the player to the next fighter, and one key changes the dummy. Each change starts the room again.

## 10. Training displays

| Display | Content |
|---|---|
| Fighters | The name of the player and the name of the dummy, with their states |
| Input history | The last 20 stick and button inputs, with the ticks that each one was held |
| Frame data | For the last move: startup, active, recovery, and the advantage on hit or on guard |
| Boxes | Hit boxes, hurt boxes and push boxes, drawn on the fighters. The depth band shows on the floor. |
| Combo | Hits, damage, and the damage scale of the next hit |
| Meter | The hyper meter of the fighter |
| Input mode | EASY or MANUAL, in the panel of the player |
| Clock | The tick, and the game speed with its ticks in one second |
| Motion | The name of the motion or the move that the parser accepted. For an easy input, the two buttons of its chord: `easy MP+HP`, `easy MP+MK` or `easy MK+HK` |
| Move list | Each move of the fighter of the player, with its input, its meter cost and its kind |
| Mass | Proposal, not confirmed by Bruno: the points and the size of a fighter that can grow (see "The mass on the screen" below) |

### The mass on the screen

**Proposal, not confirmed by Bruno.** PROPOSED: each item of this section (task 0748). Only a fighter with mass data shows it.

- **Training page:** the panel of the player has the row `mass 3 / 6   size 2 of 3`. Under it is one pip for each point of the maximum. A line stands before the first pip of step 2 and of step 3.
- **Dummy:** its panel shows only the points and the maximum, for example `mass 0 / 6`.
- **Arcade game:** the same places are small boxes under the name of the player, with one full box for each point. The word beside them is `SIZE 1`, `SIZE 2` or `SIZE 3`. The mass of the enemy does not show.
- **A new step:** the two pages show `SIZE UP` or `SIZE DOWN` for 60 ticks, in the place of the size.

### The move list

**Proposal, not confirmed by Bruno.** Bruno did not find the devour of the slime, the grabs of the grappler and the hypers (2026-12-28). This panel is the answer. Each rule of this section is PROPOSED.

- The panel is in the right column, under the panel of the motion. It shows at the start of the page.
- The key 9 changes the panel: the moves, then the moves with the normals, then no panel.
- One row is one family: the light, the medium and the heavy move with one name.
- The rows have the order of the input priority: hyper, special, throw, command, normal. The moves in the air have their own section.
- A normal from a run is in the section COMMAND, because the core gives it that priority.
- The panel shows the fighter of the player. It changes with the fighter, the facing, the key layout and the input mode.
- In the easy mode, the moves have one more column: EASY has the easy input, and MANUAL has the motion. In the manual mode, the column EASY is not there.
- An easy input shows its direction and its two keys: `S+D`, `→ S+D`, `↑ S+D` or `↓ S+D`. The sign `→` also means the other side: the move goes to the side of the stick.
- The third chord shows in the same column, also with its direction: `S+X`, `→ S+X`, `↑ S+X` or `↓ S+X`. On a controller, its two buttons are `Y+B`. No style has a move for it yet.
- The normals have no easy input, so their list has no such column.
- The key line names the key 9, also while the panel is hidden.
- While a controller is connected, the panel shows the controller names. With the URL option `bot=1`, it shows the keys of the bot.

The signs of an input:

| Sign | Meaning |
|---|---|
| `→` | Hold forward. When the fighter looks to the left, each arrow is its mirror. |
| `↓↘→` | The steps of a motion |
| `(←)→` | Hold back first, then press forward |
| `360` | One full turn of the stick |
| `RUN` | The move starts only from a run |
| `A/S/D` | One of the three keys. Each key gives one strength. |
| `A+Z` | The keys together |

The kind comes from the data of the moves. One strength with a tag is enough. The panel shows the first two kinds that fit, in the order of this table.

| Data | Word |
|---|---|
| a grab that hides its target | DEVOUR |
| the group throw | THROW |
| a grab that takes only a target in the air | AIR GRAB |
| each other move of the type grab, or a hit that starts a grab | GRAB |
| the type beam | BEAM |
| the type projectile | SHOT |
| a warp | WARP |
| a buff | FLIGHT, BORROW or BUFF |
| a drain | DRAIN |
| the armor of the move | ARMOR |
| the type rush | RUSH |
| a launch with a jump cancel | LAUNCHER |
| none of these | STRIKE |

The first word of a hyper comes from its type: rush gives BEATDOWN, grab gives GRAB, beam gives BEAM, and each other type gives MARTIAL.

## 11. Look and sound of the slice

- The fighter is the fox model of the lab, with the toon shader and the outline. The dummy is the same model in one flat color.
- The room is greybox: a floor grid with depth lines, and a back wall.
- The camera is at the side, a little above the floor. It follows the midpoint of the two fighters along the stage, and their height in an air combo. It moves in a smooth way: at most 0.2 m in one tick. It shakes on a hit by the strength of the hit, and it moves in a little for a launcher, a spike and a hyper (round 6).
- Each move needs key poses for the sampler of the lab: about 30 moves, from 4 to 8 key poses each.
- Hit effects are plain shapes. The fox fire and the beam are plain glowing shapes.
- The slice has placeholder synth sounds (round 6). The code makes them from basic waves and noise.
- These have a sound: hits, guards, whiffs, jumps, landings, dashes, knockdowns, floor bounces, throws, the fox fire, the beam and the freeze of the hyper.
- A stronger hit is lower and longer. The place on the stage sets the stereo position.
- Later: Bruno's own samples from Furnace replace the synth sounds. The game never uses samples from arcade ROMs.

## 12. What the slice must show

The list is in `docs/PROJECT.md`, "Done for the first slice".

## 13. After the slice, in this order (proposal)

1. One stage fight: 2 enemy types with simple AI, waves, a clear screen.
2. The character creator: body types cub, normal and large, and a second species (head and tail).
3. A second style, with a hyper of a type that the first style already has.
4. More stages, a boss, sound.

## 14. Later ideas from Bruno (not planned yet)

- Styles: brawler, taekwondo, sword, shield, gunkata.
- A protogen science hero with beam attacks and a beam hyper.
- Body plans with their own movesets: slimes devour opponents, quadrupeds use a feral moveset, tentacle creatures grab opponents.
- Slimes start at cub size. They eat to get mass. More mass gives a larger body and more moves, and it costs speed. The game has this idea now (task 0745): sections 7 and 18 have the rule and the data. PROPOSED: the start is the size of before, and not the cub size. A larger body gives Curd spit and Rolling boil (section 18).
- A manual mode and an easy mode for combos.
- Game speeds: normal, turbo and turbo 2. The training room has them now (section 4). The cabinet does not have them yet.

## 15. Open for Bruno

1. **The title.** The game has no name yet (round 3).
2. **Health and failure.** The training room has no life bar for the player. The stage fight needs one. Bruno skipped this for now (round 3).
3. **Key layout.** Bruno chose the arrow keys with A S D and Z X C (2026-12-28). The keys for jump and guard are open: section 4 proposes Space and Left Shift.

## 16. The roster

This section has the first fighter of each body plan, the two fighters with the large body type, and Gloam, Diode and Tithe, which have their own health and movement. Mesquite has its values in section 26. Section 20 has all 18 fighters. A fighter that is not in the tables here has the values of the first fighter of its body plan. The names and the numbers are first proposals.

### The bodies

Sizes are in metres. The width is along the stage. The depth is the full depth in the belt.

| Fighter | Id | Body plan | Style | Standing body (width x height x depth) | Body in the air | Push box (width x depth) |
|---|---|---|---|---|---|---|
| Fox | `fox` | biped | brawler | 0.50 x 1.70 x 0.50 | 0.50 x 1.20 x 0.50 | 0.45 x 0.50 |
| Bracken | `quad` | quad | feral | 1.20 x 1.05 x 0.40 | 1.20 x 0.80 x 0.40 | 0.90 x 0.40 |
| Dollop | `slime` | slime | ooze | 0.88 x 0.78 x 0.88 | 0.75 x 0.78 x 0.76 | 0.80 x 0.80 |
| Sargasso | `tentacle` | tentacle | tendril | 0.60 x 1.16 x 0.60 | 0.60 x 1.00 x 0.60 | 0.55 x 0.60 |
| Scoria | `dragon` | biped | bruiser | 0.62 x 2.12 x 0.62 | 0.62 x 1.50 x 0.62 | 0.56 x 0.62 |
| Burl | `bear` | biped | grappler | 0.62 x 2.12 x 0.62 | 0.62 x 1.50 x 0.62 | 0.56 x 0.62 |
| Gloam | `sergal` | biped | shadow | 0.50 x 1.70 x 0.50 | 0.50 x 1.20 x 0.50 | 0.45 x 0.50 |
| Diode | `protogen` | biped | beamtech | 0.50 x 1.70 x 0.50 | 0.50 x 1.20 x 0.50 | 0.45 x 0.50 |
| Tithe | `wolf` | biped | leech | 0.50 x 1.70 x 0.50 | 0.50 x 1.20 x 0.50 | 0.45 x 0.50 |

- The sizes come from the lab models of the body plans. The box of the quad has no tail and no ears, as with the fox. The box of the tentacle creature holds its core and not its tentacles.
- Scoria and Burl have the boxes of the fox at 125%, the scale of the large body type (section 7). The table shows the scaled sizes. They have the armor of section 7.
- Scoria has 1,100 health, Burl has 1,200, Gloam has 850, and Diode has 900. Each other fighter has 1,000 health.

### The movement

Speeds are in tenths of a millimetre for each tick. A fighter replaces only the values that differ from `movement` of `content/rules.json`. All fighters share the gravity, the double jump and the follow jump.

| Fighter | Walk (stage, depth) | Dash | Back dash | Jump (up, along the stage) |
|---|---|---|---|---|
| Fox | 400, 267 | 917 for 18 ticks | 800 for 14 ticks | 1,188, 400 |
| Bracken | 500, 320 | a run of 1,150 (section 7). A jump from it has 900 along the stage. | 950 for 14 ticks | 1,100, 560 |
| Dollop | 260, 180 | 650 for 20 ticks | 560 for 16 ticks | 1,000, 280 |
| Sargasso | 400, 267 | 917 for 18 ticks | 800 for 14 ticks | 1,188, 400 |
| Scoria | 300, 200 | 780 for 18 ticks | 650 for 14 ticks, with 4 safe ticks and not 6 | 1,100, 340 |
| Burl | 280, 190 | 760 for 18 ticks | 600 for 14 ticks, with 4 safe ticks and not 6 | 1,120, 360 |
| Gloam | 460, 300 | 1,050 for 16 ticks | 900 for 12 ticks | 1,240, 460 |
| Diode | 360, 240 | 850 for 16 ticks | 850 for 14 ticks | 1,150, 360 |
| Tithe | 420, 280 | 917 for 18 ticks | 800 for 14 ticks | 1,188, 400 |

Two fighters have an air dash (section 7), 2 for each time in the air:

- Gloam: 1,100 forward or 950 back for 9 ticks.
- Diode: 950 forward or 850 back for 10 ticks. It works in its flight too.

### The rules

- Bracken has the move list of section 17, Dollop has the move list of section 18, Sargasso has the move list of section 19, Scoria has the move list of section 21, Burl has the move list of section 22, Gloam has the move list of section 23, Diode has the move list of section 24, Tithe has the move list of section 25, and Mesquite has the move list of section 26.
- The game has no high guard and no low guard. So each ground strike, projectile and beam of the brawler touches each standing body. A high move has a reach down for this, and its spark stays at the fist or the foot.
- The scale of the large body lifts the low edge of its strikes. With the brawler style on a large body, five normals and the dash kicks go over the slimes. No fighter has this pair now. The strikes of Scoria and Burl reach down farther, so each of their ground strikes touches each body.
- An air normal has no reach down. The player must be low enough to hit a low body with it.
- A body plan with no model shows as a plain body with its name above it.

### The proof of the move lists

A bot plays each new fighter with real keys and human limits. It holds each key for 2 ticks or more. The second button of a throw comes up to 2 ticks late.

- The scenarios are `training-keys-quad`, `training-keys-slime` and `training-keys-tentacle`. In the page, `bot=1` plays the script of the fighter of `p1`.
- The bot reads the style data. It does each move, a ground chain into a special into the hyper, and the air combo of section 7 with the spike and the bounce.
- It also does each hold: the pin with its bites, the devour with the spit, and the three ends of the undertow line from far away.
- The style data permits all of this on 20 seeds. A scenario can list a thing that its style cannot do, with the cause. The lists of the quadruped and of the tentacle fighter are empty.
- The list of the slime is empty too. "The proof of the growth" below has the six records that need mass.
- A bot picks a move only when its fighter has the step and the points for the move at that moment. This is also true in the page with `bot=1` and in the cabinet.
- After a spike, the bot uses a light or a medium ground normal with a box top of 0.6 m or more. The body passes a lower box in less than 4 ticks, so a late press misses it. The lower ones are the paw swat (0.45 m), the toe lash (0.35 m) and the keel prod (0.5 m).
- It proves the three hypers of each fighter with the list of "The proof of the hypers" below. Bramble frenzy shows the stop at a guard and the miss. Undergrowth maul and Sinkhole feast show the run and the miss. Mooring knot has no run, so it takes the guarding dummy only from its reach.

### The proof of the growth

**Proposal, not confirmed by Bruno.** PROPOSED: each item of this section (task 0750).

The last part of the script of `training-keys-slime` shows the growth of section 18. The bot uses only the keys of the fight, and no key sets the mass.

1. The bot goes to the other side of the dummy, so each move of this part faces left.
2. It eats four times, with a gulp lunge or with Swallow whole. The slime comes to step 2 and then to step 3.
3. It hits with each of the three Rolling boils. The opponent hits one more roll in its armor frames, and that roll goes on and hits.
4. It hits with each of the three Curd spits. The mass goes from 4 points to 1.

- The moves that need the most mass come first. So no spit takes the slime under step 3 before the three rolls hit.
- The check asks for a meal to each step, and for the hit of each roll before the first spit. It reads the data of the fighter and of the moves, and it names no move.
- The seeds 1 to 20 show all of this. The part takes about 1,800 ticks, and the whole script takes about 9,700.
- In the armor part, the bot does not walk nearer than the push boxes permit. An opponent that faces away turns to the player first.
- A fighter that starts with the mass for each of its moves does not have this part.

### The proof of the hypers

**Proposal, not confirmed by Bruno.** PROPOSED: each item of this section (task 0734).

Each `training-keys` scenario proves the three hypers of its fighter, also `training-keys` with the fox. The nine scenarios prove all 27 hypers. The questions come from the data of each hyper:

- **Start by input:** each hyper starts by its motion and its two buttons. `motion_read` and `freeze_started` come on the tick of the start.
- **Guard:** a guard stops each beatdown before its hold. No guard stops a grab hyper: it takes a dummy that guards.
- **Miss:** each beatdown and each grab with a run misses one time from far away. The miss shows all the active frames.
- **Run:** each grab with a run takes a target after its first active frame, so the run brought it there.
- **Series:** each series shows all its parts in order.
- **Empty meter:** with 0 points, the input of hyper 1 gives one `meter_short`. The run has no other `meter_short`.

### The proof of the five biped styles

**Proposal, not confirmed by Bruno.** PROPOSED: the opponent and the two parts of the ground combo.

The same bot plays Scoria, Burl, Gloam, Diode and Tithe, with the same human limits. The scenarios are `training-keys-dragon`, `training-keys-bear`, `training-keys-sergal`, `training-keys-protogen` and `training-keys-wolf`.

- Each move does its work: a strike hits, a grab holds, and a move with no hit gives its warp or its buff.
- Each signature must come. The armor takes a hit and then hits. The warp goes through a shot. The drain gives health, and the borrowed special hits. A shot from the flight hits, and one flight has the three volt drops. The dash in the air goes into an air normal.
- Some signatures need an opponent that attacks. The bot then gives the inputs of the training dummy too. In the page, this comes only with `bot=1`.
- The three hypers of each fighter pass the list of "The proof of the hypers" above. Longest night and Lean season show the stop at a guard and the miss. Cordwood stack and Moonless hour show the run and the miss. Heartwood crush and Midwinter marrow have no run.
- The chain, the special and the hyper are one status `move`. The judge calls a status of more than 240 ticks stuck. When the full combo is longer, the bot plays it in two parts.

The task 0734 measured the ticks of the runs again, on the seeds 1 to 3. Each number of a run is the length of the status `move`.

| Fighter | The full combo | Part 1: three normals and a special | Part 2: the hyper |
|---|---|---|---|
| Scoria | 190 ticks on each seed, with Caldera vent | not needed | not needed |
| Burl | 245 ticks for the shortest one: too long by 5. The chain 43, light long haul 22 and its hold 34, Sawmill spin 146 (from the data, task 0727) | 144, 136 and 142 ticks | three normals and Sawmill spin: 188, 188 and 189 ticks |
| Gloam | 185, 183 and 190 ticks, with Longest night | not needed | not needed |
| Diode | 201, 206 and 198 ticks, with Prism flood (task 0772) | not needed | not needed |
| Tithe | 191, 191 and 190 ticks, with Lean season | not needed | not needed |

The combos of the sections 21 to 25 stay possible. The cap is a rule of the test, and not a rule of the game.

No special of the grappler cancels into a hyper (task 0727). Long haul is the only special that a chain can start, and with that cancel the status is over the cap.

#### The proof of the tech specials

**Proposal, not confirmed by Bruno.** PROPOSED: each item of this section (task 0772).

The bot shows Dynamo crown and Volt drop in `training-keys-protogen`. The `cannot` list of that scenario is empty.

- **Six hits:** each of the three crowns and each of the three drops hits the dummy in its own part of the script. The drops of these parts come from a jump.
- **One shot from a flight:** the seed picks one of the six air shots. It must hit from the flight. The light drop reaches 1.6 m at most, so the bot walks nearer before it lifts off.
- **Three drops in one flight:** the bot uses the longest lift and flies up to the ceiling. It fires the light, the medium and the heavy drop, in an order that the seed picks.
- The check asks for one flight with each of the three drops, and one of them must hit. A hit launches the dummy, so the drops after it can pass over it and end on the floor.
- The check reads the data: it asks for this when a style has a flight and two or more air shots with a `max` above 1. It names no move.
- **The place of a solo air shot:** a late press starts the shot lower, and then a drop has a shorter reach. So the bot plans its place for the latest press.
- The seeds 1 to 200 show all of this. The script ends at tick 8382 or before it, and the run has 9600 ticks.

## 17. The feral style: move list

**Proposal, not confirmed by Bruno.** All names are new, and every number is a first proposal.

Style idea: an animal on four legs. Bracken (`quad`) fights fast, low and direct, with bites, claws, body checks and its tail. The run replaces the dash, and three moves work only from the run. The signature is the pounce: it pins the target on the floor and bites it there.

The style uses the rules of section 7. It needs no rule of its own.

### Strong points and weak points

| Strong points | Weak points |
|---|---|
| The run is faster than the dash of the fox, and it has no fixed end. Three attacks come from it. | The reach is short. The nose is already 0.6 m in front of the centre, and the normals reach only 0.2 to 0.5 m past it. |
| Each ground normal steps forward, so the chain stays close to the target. | It has no projectile, and no beam leaves its body. It must go to the target. |
| The boxes are low. Each ground move touches each standing body, and none needs a reach down. | The boxes of the normals end near its own height. Only the launcher and the treetop snap hit high. |
| The pounce does damage and leaves the target on the floor. | The guard stops each pounce and Bramble frenzy. After a guard, Bracken cannot act for a long time. |
| The body is low, so some attacks from the air miss it. | The body is long, so it is easy to hit from the front and from behind. No move has safe frames. |

### Normals

The chain order is LP, LK, MP, MK, HP, HK. The cancels are the cancels of the brawler (section 7).

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Nip | LP | 4 | 3 | 7 | 30 | The neck stretches, and the front teeth snap one time. |
| Paw swat | LK | 5 | 3 | 8 | 35 | One front paw swings low across the floor. |
| Raking claw | MP | 6 | 4 | 12 | 50 | A front paw goes up and pulls its claws down through the target. |
| Shoulder bump | MK | 7 | 4 | 13 | 60 | The head turns away, and the shoulder pushes into the target. |
| Deep bite | HP | 9 | 4 | 19 | 90 | The body jumps forward half a step, and the full jaw closes. |
| Buck kick | HK | 11 | 5 | 20 | 90 | The body turns around on its front paws, and both rear legs kick. The longest reach. |
| Air nip | LP in the air | 4 | 6 | until landing | 30 | The teeth snap in front of the nose. |
| Paw tap | LK in the air | 5 | 6 | until landing | 35 | Both front paws tap down and forward. |
| Air rake | MP in the air | 6 | 6 | until landing | 50 | Both front paws pull their claws down. |
| Brush flick | MK in the air | 7 | 6 | until landing | 55 | The body rolls, and the tail whips forward. |
| Jaw slam | HP in the air | 8 | 6 | until landing | 75 | The jaw takes the target from above and throws it down. An air finisher with a spike. |
| Four-paw stomp | HK in the air | 9 | 6 | until landing | 80 | All four paws push down together. An air finisher with a spike. |

The full chain does 355 damage before the damage scale. The brawler does 360.

### Command normals

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Snout heave | forward + HP | 8 | 5 | 22 | 80 | The head goes under the target, and the front legs push it up. The launcher. On hit, JMP follows the target. |
| Ankle snap | forward + HK | 10 | 4 | 24 | 80 | The chest slides low, and the jaw bites at the feet. Knockdown. |

### Moves from the run

These moves start only from the run. In the run they win over the standing moves on the same buttons. The other buttons give their usual moves.

| Move | Input | Type | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|---|
| Passing bite | MP in the run | rush | 6 | 6 | 13 | 55 | The jaw snaps to the side at full speed. A special or the hyper can cancel it. |
| Belly slide | MK in the run | rush | 7 | 12 | 20 | 65 | The body drops flat and slides into the feet of the target. Knockdown. |
| Full-tilt pounce | HK in the run | rush, grab on hit | 8 | 10 | 22 | 45, then 3 bites of 25 | A low jump at full speed. It pins the target. |

### Specials

| Move | Input | Type | Startup (L / M / H) | Damage | What the body does |
|---|---|---|---|---|---|
| Thicket ram | QCF + punch | rush | 9 / 11 / 13 | 75 / 95 / 115 | The head goes down, and the body runs into the target. A heavier ram goes farther. |
| Pinning pounce | QCF + kick | rush, grab on hit | 10 / 12 / 14 | 40, then 2, 3 or 4 bites of 25 | A low jump. The front paws push the target to the floor, and the jaw bites it there. |
| Treetop snap | forward, down, down-forward + punch | strike with motion | 5 / 6 / 7 | 85 / 105 / 125 | A steep jump with a snap of the jaw. It launches, and it has a long recovery. |
| Brush whirl | QCB + kick (hold GRD) | strike | 10 / 12 / 14 | 75 / 90 / 105 | The body turns in a full circle with the tail out. It hits in front and behind, in a wide depth band. |

The rules of the pounces:

- The pounce is a strike first. The guard stops it. The pinning pounce can come from a chain.
- On a hit, the target is under Bracken for the hold. The bites come every 8 ticks. Then the target lies on the floor.
- A target in the air takes only the strike. There is no hold.
- The hyper can cancel a pinning pounce only on guard. After a hit, the target lies on the floor, and the hyper would miss it.

### Throw

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Jaw fling | LP + LK, near the target | grab | 5 | The jaw takes the target, shakes it two times and throws it. It does 60 damage, then 2 hits of 20. The target lands 2 m away. It beats the guard. A miss has 24 ticks of recovery. |

### Hyper

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Bramble frenzy | QCF + LP and MP | rush, grab on hit | 8 after a freeze of 30 ticks | One bar. The body charges 3 m and hits for 50. PROPOSED: then it holds the target for 7 hits of 35 with claws and teeth, and throws it. It also takes a target in the air. A guard stops the run at once, and Bracken skids to a stop. |
| Undergrowth maul | QCF + LK and MK | grab with a run | 6 after a freeze of 30 ticks | PROPOSED: one bar. A flat leap of 1.54 m at the legs. The grab does 50, then 8 bites of 32 come, and the jaw throws the target. It beats the guard. It does not take a target in the air. |
| Thornball tumble | QCF + HP and HK | beam round the body, then a strike | 8 after a freeze of 45 ticks | PROPOSED: two bars. The body folds up and rolls 2.8 m as a ball, with 10 hits of 28. Then the ball opens, and a leap with all four paws hits for 160. Knockdown. |

A playtest must tune every number in this section.

## 18. The ooze style: move list

**Proposal, not confirmed by Bruno.** All names are new, and every number is a first proposal.

Style idea: a soft body with no bones. Dollop (`slime`) fights slow and heavy. It pushes out pseudopods that reach far, and it drops its whole weight on the target. The signature is the devour: the target goes inside the body, takes hits there, and flies out again.

The style uses the rules of section 7. It needs no rule of its own. The growth of the slimes uses the rule "The mass" of section 7, with the data of "The growth" below.

### The growth

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this section (task 0745).

Dollop, Gumdrop and Tarn have the same mass data. The mass goes from 0 to 6 points, and it starts at 0. Sizes are in metres. Speeds are in tenths of a millimetre for each tick.

| Step | Mass | Scale | Speed part | Standing body (width x height) | Push box | Walk | Dash | Back dash |
|---|---|---|---|---|---|---|---|---|
| 1 | 0 to 1 | 1000 | 1000 | 0.88 x 0.78 | 0.80 | 260 | 650 | 560 |
| 2 | 2 to 3 | 1300 | 850 | 1.14 x 1.01 | 1.04 | 221 | 552 | 476 |
| 3 | 4 to 6 | 1600 | 700 | 1.41 x 1.25 | 1.28 | 182 | 455 | 392 |

- **The gain:** each gulp lunge and each swallow whole gives 1 point, when the target flies out. A guarded lunge and a broken hold give nothing.
- **The hyper:** Sinkhole feast gives no point.
- **The loss:** each knockdown takes 1 point.
- Four devours give the top size. The two points above 4 are a reserve: two knockdowns keep the top size.
- Step 1 has each number of the slime of before. So the numbers of this section are the numbers of step 1.
- A larger body has a longer reach. The tidal slump reaches 1.7 m at step 1, 2.21 m at step 2 and 2.72 m at step 3.
- The damage, the frames, the jump and the self motion of a move do not change with the size.
- Step 2 opens Curd spit, which costs 1 point. Step 3 opens Rolling boil, which costs nothing (see "The specials that need mass" below).
- The drawn slime has the size of its body box at each step. Section 10 has what the screen shows.

### Strong points and weak points

| Strong points | Weak points |
|---|---|
| The longest reach on the ground. The tidal slump reaches 1.7 m from the centre, and the roundhouse of the brawler reaches 1.35 m. | Each ground normal starts 1 to 2 ticks later than the one of the brawler, and it ends later. |
| The heaviest chain: 400 damage, and the brawler does 360. | The slowest fighter: the walk, the dash and the jump are all short. A target can walk away from it. |
| The devour hides the target, so nothing else can hit it. After a gulp lunge, the hyper continues the combo. | The guard stops the gulp lunge, and Dollop is then late by 8 to 23 ticks. |
| The lowest body. Some attacks from the air miss it. The heavy puddle ring also goes under strikes for 8 ticks. | The body is wide and deep, so an attack from the side of the belt finds it easily. |
| The wide depth bands of the slick spill, the puddle ring and the high tide. | It has no projectile at step 1, and each Curd spit costs a point of mass. The normals stay under its own height, and only the launcher and the cellar spout hit high. |

### Normals

The chain order is LP, LK, MP, MK, HP, HK. The cancels are the cancels of the brawler (section 7).

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Goo prod | LP | 5 | 3 | 8 | 35 | A short blunt pseudopod pushes straight forward. |
| Puddle lap | LK | 6 | 3 | 10 | 40 | The edge of the base runs forward across the floor and back. |
| Taffy reach | MP | 7 | 4 | 14 | 60 | A thin pseudopod stretches far and pulls back. |
| Belly bulge | MK | 8 | 4 | 16 | 65 | The front of the body swells and pushes the target away. |
| Syrup lash | HP | 11 | 5 | 20 | 95 | A thick pseudopod swings level from the side. |
| Tidal slump | HK | 13 | 6 | 22 | 105 | The whole body rises and falls forward along the floor. The longest reach. |
| Side blot | LP in the air | 5 | 6 | until landing | 30 | A round lump comes out of the front. |
| Low drip | LK in the air | 6 | 6 | until landing | 35 | The base stretches down and forward in a thick drop. |
| Sky ladle | MP in the air | 7 | 6 | until landing | 55 | A pseudopod with a wide end swings up from below. |
| Skirt flare | MK in the air | 8 | 6 | until landing | 55 | The base opens into a flat ring. It hits in front and behind. |
| Gob hammer | HP in the air | 9 | 6 | until landing | 80 | The top of the body becomes one heavy lump and comes down. An air finisher with a spike. |
| Splat drop | HK in the air | 10 | 6 | until landing | 85 | The body goes wide and flat and pushes the target down. An air finisher with a spike. |

The full chain does 400 damage before the damage scale. The brawler does 360.

After a spike, a light or a medium ground normal hits the target in the bounce. The boxes are low, so the player waits for the body to come down before a light one.

### Command normals

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Geyser hoist | forward + HP | 10 | 5 | 24 | 85 | A column comes up from the front of the base and pushes the target into the air. The launcher. On hit, JMP follows the target. |
| Slick spill | forward + HK | 12 | 6 | 26 | 85 | A wide thin sheet runs over the floor, and the target slips on it. Knockdown. Hits a wide depth band. |

### Specials

| Move | Input | Type | Startup (L / M / H) | Damage | What the body does |
|---|---|---|---|---|---|
| Gulp lunge | QCF + punch | rush, grab on hit | 11 / 13 / 15 | 40, then 3, 4 or 5 hits of 20 | The front opens, and the body slides over the target. The devour. A heavier lunge goes farther. |
| Slab drop | QCF + kick | rush | 15 / 18 / 21 | 90 / 110 / 130 | A hop, and then the whole weight lands on the target. Knockdown. A heavier drop goes higher and farther. |
| Cellar spout | forward, down, down-forward + punch | strike with motion | 6 / 7 / 8 | 85 / 105 / 125 | The body shoots up as a thin column. It launches, and it has a long recovery. |
| Puddle ring | QCB + kick (hold GRD) | strike | 11 / 13 / 15 | 75 / 90 / 105 | The body falls flat, and a ring runs out along the floor. It hits in front and behind, in a wide depth band. No strike touches the heavy one on the frames 5 to 12. A throw does. |

The rules of the devour:

- The gulp lunge is a strike first. The guard stops it, and it can come from a chain. The throw beats the guard.
- The target is inside the body for the whole hold. It has no body box, and the shell does not show it.
- The hits in the hold come every 9 ticks. Then the target flies out in front, and it lies when it lands.
- A target in the air takes only the strike of the gulp lunge. There is no hold.
- The hyper can cancel a gulp lunge when the target flies out, and it hits the target.

### The specials that need mass

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this section (task 0746).

| Move | Input | Needs | Costs | Type | Startup (L / M / H) | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|---|---|---|
| Curd spit | QCB + punch (hold GRD) | step 2 | 1 point | projectile | 14 / 16 / 18 | 1 | 26 / 28 / 30 | 80 | The front swells and throws a thick lump of slime. One lump at a time. |
| Rolling boil | forward, down, down-forward + kick | step 3 | nothing | rush | 14 / 16 / 18 | 16 / 24 / 32 | 26 / 28 / 30 | 2 hits of 45 / 3 of 42 / 4 of 40 | The body closes to a ball and rolls over the target. The last hit launches and knocks down. |

- The lump flies 2.7 / 3.6 / 4.5 m in one second, for 80 ticks at most. It starts 0.5 m in front of the slime, at a height of 0.45 m.
- The roll goes 0.67 / 1.15 / 1.73 m. It has one hit window each 8 ticks.
- The roll has armor from frame 10 to its last active frame. The armor takes one light or medium hit.
- The hyper can cancel the spit on a hit or a guard. It can cancel the roll from its last hit window, and only on a hit.
- The size of the body does not change the lump or the way of the roll. It scales the hit box of the roll.

The tests with real inputs gave these numbers (`tests/content-ooze.test.ts`):

| Test | Result |
|---|---|
| Light spit from 3 m with 2 points | The mass goes from 2 to 1, so the slime falls to step 1. One lump, and one hit of 80. |
| The same input again with 1 point | No spit starts, and the mass stays at 1. |
| Light roll from 1.5 m with 4 points | 2 hits: 45 and 45. |
| Medium roll from 1.5 m with 4 points | 3 hits: 42, 42 and 37. |
| Heavy roll from 1.5 m with 4 points | 4 hits: 40, 40, 36 and 32. The sum is 148, and it is 160 before the damage scale. |
| A light normal of the fox in the armor frames of the heavy roll | The slime takes one hit, and the roll goes on to its end. |
| Spit with 0 or 1 point, and roll with 0 or 3 points | The move does not start, and the mass does not change. |

### Throw

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Swallow whole | LP + LK, near the target | grab | 6 | The devour with no strike. The body closes over the target, presses it three times and spits it out. It does 40 damage, then 3 hits of 20. The target lands 2 m away. It beats the guard. A miss has 26 ticks of recovery. |

### Hyper

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| High tide | QCF + LP and MP | beam | 10 after a freeze of 30 ticks | One bar. The body melts into a wave that runs 4.9 m along the floor for 52 ticks, with 13 hits of 23. Its depth band is wide. A target high in the air is over it. |
| Five wells | QCF + LK and MK | strike with 5 boxes | 12 after a freeze of 30 ticks | PROPOSED: one bar. An arm goes into the floor and comes up five times, 0.7 m farther each time. Each column does 60. It pushes the target into the next column, and the last one knocks down. |
| Sinkhole feast | QCF + HP and HK | grab with a run | 10 after a freeze of 45 ticks | PROPOSED: two bars. The body runs 0.72 m along the floor and closes over the target. The devour does 60, then 10 hits of 40, and spits the target out. It beats the guard, and it also takes a target in the air. |

A playtest must tune every number in this section.

## 19. The tendril style: move list

**Proposal, not confirmed by Bruno.** All names are new, and every number is a first proposal.

Style idea: one core and six limbs. Sargasso (`tentacle`) stands on four limbs, and it fights with the two free ones and with each leg that it can lift. It keeps the target at the end of its reach, and it decides where the target goes. The signature is the grab at range: a limb takes the target from far and pulls it in.

The style uses the rules of section 7. It needs no rule of its own. A limb is 1.15 m long at rest. The normals use that length and a lean of the core. In a special and in the hyper, the limbs stretch.

### Strong points and weak points

| Strong points | Weak points |
|---|---|
| Each ground normal reaches 0.15 to 0.4 m farther than the one of the brawler. | Each ground normal starts 1 tick later than the one of the brawler, and it ends later. |
| The undertow line takes a target 2.4 to 3.2 m away. It beats the guard. | A miss of the line has 30 to 36 ticks of recovery. Its depth band is narrow, so a step in the depth avoids it. |
| Control of the place: the line pulls the target in, the shove and the heavy line send it away, and the medium line takes it out of the air. | The lightest hits: the full chain does 335 damage, and the brawler does 360. |
| Wide sweeps in the depth of the belt, and two specials that also hit behind. | It has no projectile, so a target past 3.2 m is safe from all moves but the hypers. |
| Low sweeps and high whips touch each body. | No move has safe frames. A target that comes near is faster. |

### Normals

The chain order is LP, LK, MP, MK, HP, HK. The cancels are the cancels of the brawler (section 7).

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Feeler flick | LP | 5 | 3 | 8 | 30 | The tip of one free limb flicks forward at the height of the core. |
| Toe lash | LK | 6 | 3 | 10 | 30 | The tip of a front leg snaps forward along the floor. |
| Long spar | MP | 7 | 4 | 13 | 50 | One free limb goes straight and stiff, and it pokes with its tip. |
| Keel prod | MK | 8 | 4 | 16 | 55 | A front leg goes straight and pushes low into the target. |
| Cross lash | HP | 10 | 5 | 20 | 80 | The core leans in, and the two free limbs whip across each other. |
| Fathom sweep | HK | 12 | 5 | 22 | 90 | The core leans in, and a rear leg swings around and sweeps the floor. The longest reach of the normals. |
| Drift jab | LP in the air | 4 | 6 | until landing | 30 | One free limb pokes level in front of the core. |
| Hanging coil | LK in the air | 5 | 6 | until landing | 30 | A front leg hangs down and curls forward. |
| Swell slap | MP in the air | 6 | 6 | until landing | 50 | The two free limbs slap forward together. |
| Trailing lash | MK in the air | 7 | 6 | until landing | 50 | The core tilts back, and two legs whip forward from behind. |
| Anchor drop | HP in the air | 9 | 6 | until landing | 70 | The two free limbs join over the core and come down as one weight. An air finisher with a spike. |
| Six-heel stamp | HK in the air | 10 | 6 | until landing | 75 | All six limbs close under the core and push down. An air finisher with a spike. |

The full chain does 335 damage before the damage scale. The brawler does 360.

### Command normals

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Buoy toss | forward + HP | 9 | 5 | 24 | 75 | The core drops, and two front limbs scoop the target up. The launcher. On hit, JMP follows the target. |
| Seabed scythe | forward + HK | 11 | 5 | 26 | 75 | The core turns low, and two limbs cut across the floor. Knockdown. Hits a wide depth band. |

### Specials

| Move | Input | Type | Startup (L / M / H) | Damage | What the body does |
|---|---|---|---|---|---|
| Undertow line | QCF + punch | grab at range | 14 / 17 / 20 | 40 / 70 / 110 | One limb shoots out along the belt, closes around the target and pulls it in. The grab at range. The three strengths end in a different way. |
| Bulkhead shove | QCF + kick | strike | 13 / 15 / 17 | 75 / 90 / 105 | Two limbs lie flat together, stretch out and push the target far away. A heavier shove reaches farther and pushes more. |
| Kelp helix | forward, down, down-forward + punch | strike with motion | 5 / 6 / 7 | 80 / 100 / 120 | The limbs twist around the core, and the body screws up into the air. It launches, it hits on both sides, and it has a long recovery. |
| Eddy wheel | QCB + kick (hold GRD) | strike | 10 / 12 / 14 | 70 / 85 / 100 | The core spins with all limbs out. It hits in front and behind, in a wide depth band. |

The three ends of the undertow line:

| Strength | Reach | Target | End |
|---|---|---|---|
| Light | 2.4 m | on the ground | A pull to close range. The target stands in hit stun, and Sargasso acts 8 ticks before it. So the full chain can follow. |
| Medium | 2.8 m | on the ground or in the air | The limb lifts the target and slams it on the floor. The target bounces one time, and a ground normal can hit it when it comes down. |
| Heavy | 3.2 m | on the ground | The limb swings the target and throws it more than 4 m away. The target lies when it lands. |

The rules of the undertow line:

- It is a grab. It beats the guard, and it does not come from a chain. A target in hit stun or block stun on the ground is safe.
- Sargasso waits for the whole hold. A hit on it breaks the hold, and the target is then free.
- The hyper can cancel each line after its hold. It hits after the light one and after the medium one. After the heavy one, the target can be too far away.

### Throw

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Coil heave | LP + LK, near the target | grab | 6 | Two limbs close around the target, press it two times and heave it away. It does 60 damage, then 2 hits of 20. The target lands 2 m away. It beats the guard. A miss has 26 ticks of recovery. |

### Hyper

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Six-line squall | QCF + LP and MP | beam | 9 after a freeze of 30 ticks | One bar. The core braces, and all six limbs whip forward one after the other. The storm of limbs fills 4 m in front of the core for 48 ticks, with 12 hits of 25. |
| Mooring knot | QCF + LK and MK | grab at range | 10 after a freeze of 30 ticks | PROPOSED: one bar. Two limbs shoot out up to 3.4 m, close around the target and pull it in. The grab does 40, then six squeezes of 45, and then a slam on the floor. It beats the guard, and it also takes a target in the air. |
| Riptide reel | QCF + HP and HK | strike | 10 after a freeze of 45 ticks | PROPOSED: two bars. The limbs lash one after the other while the body moves forward. It does 85, 85 and 100. Then the limbs strike together for 180. The last hit knocks down. |

A playtest must tune every number in this section.

## 20. The first roster

**Proposal, not confirmed by Bruno.** Bruno asked for the most popular furry species (2026-12-28). The names and the choice of the species are proposals.

The content has 18 fighters, in this order:

| Name | Id | Species | Body plan | Body type | Style now | State |
|---|---|---|---|---|---|---|
| Fox | `fox` | fox | biped | normal | `brawler` | PROPOSED |
| Training dummy | `dummy` | fox | biped | normal | `brawler` | PROPOSED |
| Bracken | `quad` | fox | quad | normal | `feral` | PROPOSED |
| Dollop | `slime` | slime | slime | normal | `ooze` | PROPOSED |
| Sargasso | `tentacle` | tentacle | tentacle | normal | `tendril` | PROPOSED |
| Diode | `protogen` | protogen | biped | normal | `beamtech` | PROPOSED |
| Tithe | `wolf` | wolf | biped | normal | `leech` | PROPOSED |
| Scoria | `dragon` | dragon | biped | large | `bruiser` | PROPOSED |
| Gloam | `sergal` | sergal | biped | normal | `shadow` | PROPOSED |
| Burl | `bear` | bear | biped | large | `grappler` | PROPOSED |
| Saffron | `tiger` | tiger | biped | normal | `brawler` | PROPOSED |
| Clover | `rabbit` | rabbit | biped | normal | `brawler` | PROPOSED |
| Tundra | `quad-wolf` | wolf | quad | normal | `feral` | PROPOSED |
| Soot | `quad-panther` | panther | quad | normal | `feral` | PROPOSED |
| Gumdrop | `slime-cat` | cat | slime | normal | `ooze` | PROPOSED |
| Tarn | `slime-dragon` | dragon | slime | normal | `ooze` | PROPOSED |
| Brine | `tent-kraken` | kraken | tentacle | normal | `tendril` | PROPOSED |
| Mesquite | `hare` | rabbit now, hare later | biped | normal | `gunslinger` | PROPOSED (task 0762) |

- Each new fighter has the health, the boxes and the movement of the first fighter of its body plan (section 16). Diode, Tithe, Scoria, Burl, Gloam and Mesquite have only the boxes: their health and their movement are their own.
- Scoria and Burl have the large body type, so they have its scale and its armor (section 7).
- Scoria has the bruiser style (section 21), Burl has the grappler style (section 22), Gloam has the shadow style (section 23), Diode has the beamtech style (section 24), Tithe has the leech style (section 25), and Mesquite has the gunslinger style (section 26).
- A fighter of a new species shows the model of its body plan until it has its own model.
- The keys 5 and 6 of the training room go through all 18 fighters.
- The scenario `roster` plays each kind of player against each kind of dummy one time. Two fighters with the same style, body and movement are one kind of player.
- The scenario `species` plays each fighter two times. As the player, it hits the training dummy. As the dummy, it takes a hit of the fox.

## 21. The bruiser style: move list

**Proposal, not confirmed by Bruno.** All names are new, and every number is a first proposal.

Style idea: a heavy body that does not stop. Scoria (`dragon`) walks through weak hits and lands one heavy blow. It strikes with fists and feet like stones, it sends quakes along the floor, and it lands on the target with its whole weight. The signature is the move armor: Scoria takes a heavy hit and still finishes its own move.

The style uses the rules of section 7. `docs/styles/bruiser.md` has the full data: the boxes, the stun, the cancels and the combos.

### Strong points and weak points

| Strong points | Weak points |
|---|---|
| The heaviest chain: 435 damage, and the brawler does 360. | Each ground normal starts 2 to 3 ticks later than the one of the brawler. |
| The body armor takes light and medium hits. The move armor takes heavy hits and specials too. | A throw beats all armor. A heavy hit interrupts each move that has no move armor. |
| The heavy kick reaches 1.50 m after the scale of the body. The roundhouse of the brawler reaches 1.35 m. | The heavy normals are at -8 and -9 on guard. The rubble run and the standing stone are at -15 to -19. |
| Two quakes in a wide depth band, and a leap over low attacks. | A jump goes over each quake. The heavy leap goes over a target that is near. |
| A guard with back held charges the rubble run, so the guard becomes an attack. | The slowest biped: a slow walk, a short dash and a low jump. The large body is easy to hit. |

### Normals

The chain order is LP, LK, MP, MK, HP, HK. The cancels are the cancels of the brawler (section 7).

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Stone knuckle | LP | 6 | 3 | 9 | 40 | The lead fist pushes out a short way, with the shoulder behind it. |
| Pebble kick | LK | 7 | 3 | 10 | 45 | The front foot kicks low, as at a small stone. |
| Shale palm | MP | 8 | 4 | 14 | 65 | The open paw comes down flat on the chest of the target. |
| Ridge kick | MK | 9 | 4 | 16 | 75 | The knee rises, and the shin pushes into the body of the target. |
| Boulder swing | HP | 12 | 5 | 21 | 100 | Both arms swing level, like one heavy stone on a rope. |
| Landslip kick | HK | 14 | 5 | 23 | 110 | The body leans back, and the rear leg sweeps forward low and wide. The longest reach of the normals. |
| Air knuckle | LP in the air | 5 | 6 | until landing | 35 | One fist pushes straight forward. |
| Scree knee | LK in the air | 6 | 6 | until landing | 40 | One knee pushes forward under the body. |
| Shale chop | MP in the air | 7 | 6 | until landing | 60 | The edge of the paw cuts down and forward. |
| Ridge stamp | MK in the air | 8 | 6 | until landing | 65 | One foot stamps forward and down. |
| Boulder drop | HP in the air | 9 | 6 | until landing | 90 | Both fists lock and come down as one. An air finisher with a spike. |
| Crater stomp | HK in the air | 10 | 6 | until landing | 95 | Both feet pull up and then stamp straight down. An air finisher with a spike. |

The full chain does 435 damage before the damage scale. That is 20.8 percent more than the brawler, on purpose.

### Command normals

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Crust lifter | forward + HP | 11 | 5 | 26 | 95 | The fist comes up from the floor to the sky. The launcher. On hit, JMP follows the target. |
| Tremor stomp | forward + HK | 13 | 5 | 28 | 90 | One foot stamps the floor, and a short shock runs out along it. Knockdown. Hits a wide depth band. |

### Specials

| Move | Input | Type | Startup (L / M / H) | Damage | What the body does |
|---|---|---|---|---|---|
| Rubble run | hold GRD and back for 40 ticks, then forward + punch | rush | 12 / 14 / 16 | 2 hits of 60, 2 hits of 70, or 3 hits of 60 | The head goes down, and the whole body runs through the target. Move armor. The last hit knocks down. A heavier run goes farther. |
| Standing stone | QCF + punch | strike | 18 / 22 / 26 | 120 / 135 / 150 | Both fists rise slowly over the head, and then they come down like a pillar. Move armor. It launches, and the target then lies. |
| Creeping fault | QCF + kick | projectile | 16 / 18 / 20 | 70 / 80 / 90 | One foot stamps, and a crack runs 1.8, 2.7 or 3.8 m along the floor. Knockdown. A jump goes over it. |
| Tumbling crag | forward, down, down-forward + kick | rush | 25 / 27 / 29 | 120 / 140 / 160 | A short crouch, a high leap of 1.2, 2.1 or 3.1 m, and then the whole body lands on the target. Knockdown. |

The move armor takes light, medium and heavy hits and specials:

| Move | Hits that the armor takes (L / M / H) | Frames with armor |
|---|---|---|
| Rubble run | 1 / 1 / 2 | From frame 5 to the last active frame |
| Standing stone | 1 / 2 / 3 | From frame 4 to the last active frame |
| Bedrock breaker | 3 | From frame 1 to the last active frame |
| Summit collapse, the second part (PROPOSED) | 3 | From frame 1 to the last active frame |

After a full charge, a quick QCF + punch gives the rubble run and not the standing stone.

### Throw

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Quarry toss | LP + LK, near the target | grab | 7 | One paw lifts the target, and both paws throw it down the stage. It does 120 damage. PROPOSED: the target lands about 1.8 m away. It beats the guard. A miss has 28 ticks of recovery. |

### Hyper

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Bedrock breaker | QCF + LP and MP | strike | 12 after a freeze of 30 ticks | One bar. Both fists hit the floor four times, and rock flies up around the body. It does 3 hits of 75, then 105. It reaches 3.25 m after the scale of the body. Move armor. |
| Caldera vent | QCF + LK and MK | beam | 14 after a freeze of 30 ticks | PROPOSED: one bar. The body leans back and breathes in. Then a hot blast comes from the mouth for 44 ticks, with 11 hits of 27. It reaches 5.6 m after the scale of the body. |
| Summit collapse | QCF + HP and HK | strike, a series of two parts | 10 after a freeze of 45 ticks | PROPOSED: two bars. A leap straight up takes the target along and does 70. Both fists come down with the body for 240. Then a ring of 160 runs 5 m along the floor to each side and knocks down. No strike touches the body in the leap. |

### The combos

The tests play each combo on the training dummy with real inputs, from 0.7 m.

| Combo | Hits | Damage |
|---|---|---|
| The full ground chain, light standing stone | 7 | 399 |
| MK, HP, HK, light standing stone, hyper | 8 | 599 |
| The full ground chain with back and GRD held, light rubble run | 8 | 393 |
| Launcher, follow jump, LP, MP, MK, double jump, MK, HP with the spike, LP in the bounce | 7 | 355 |

The air route has less time than the one of the brawler. It connects when each press comes 0 to 2 ticks after the first possible tick, and the one of the brawler permits 3.

A playtest must tune every number in this section.

## 22. The grappler style: move list

**Proposal, not confirmed by Bruno.** All names are new, and every number is a first proposal.

Style idea: a heavy body that must get close one time. Burl (`bear`) walks slowly through weak hits. When it is close, each guess of the opponent costs a grab, because the guard does not stop a grab. The signature is the number of its grabs: near, far, running, upward, in the air and two hypers.

The style uses the rules of section 7. `docs/styles/grappler.md` has the full data: the boxes, the stun, the cancels and the combos.

### Strong points and weak points

| Strong points | Weak points |
|---|---|
| Seven grabs. The guard stops none of them. One grab does 110 to 200 damage with no scale. | A missed grab from the floor has 26 to 44 ticks of recovery. |
| The highest health of the roster: 1,200. | The slowest walk of the bipeds, a short dash and a short back dash. The large body is easy to hit. |
| The body armor takes light and medium hits, also in the running grab. | A heavy hit or a special interrupts each move. Only the hypers have move armor. |
| The launcher sends the target almost straight up. A catch, an air grab or Heartwood crush can follow. | No cancel goes into a grab. So a chain can only end in the long haul or in Sawmill spin. No special cancels into a hyper. |
| Heartwood crush and Cordwood stack take a target on the floor and a target in the air. | It has no projectile and no beam. A jump gets away from the ground grabs. |

### Normals

The chain order is LP, LK, MP, MK, HP, HK. The cancels are the cancels of the brawler (section 7). PROPOSED: a ground normal cancels into Sawmill spin (task 0727). The other two hypers are grabs, and no cancel goes into a grab.

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Cuff | LP | 5 | 3 | 8 | 35 | The open paw gives a short slap at head height. |
| Root kick | LK | 6 | 3 | 10 | 40 | The front foot kicks low at the ankle. |
| Heavy mitt | MP | 8 | 4 | 13 | 60 | The whole paw pushes into the chest of the target. |
| Trunk knee | MK | 9 | 4 | 15 | 65 | Both paws reach forward, and the knee comes up between them. |
| Log swing | HP | 11 | 5 | 20 | 85 | The arms lock straight and swing level, like a log on a chain. |
| Felling kick | HK | 13 | 5 | 22 | 95 | The body turns, and the flat of the foot hits the legs of the target. The longest reach of the normals. |
| Air cuff | LP in the air | 5 | 6 | until landing | 35 | One paw slaps forward. |
| Knot knee | LK in the air | 6 | 6 | until landing | 40 | One knee pushes forward under the belly. |
| Branch swat | MP in the air | 7 | 6 | until landing | 55 | The arm swings down and forward. |
| Belly press | MK in the air | 8 | 6 | until landing | 60 | The arms and legs open wide, and the belly comes down flat. |
| Double mitt | HP in the air | 9 | 6 | until landing | 80 | Both paws lock over the head and swing down. An air finisher with a spike. |
| Den drop | HK in the air | 10 | 6 | until landing | 85 | The legs pull up, and the body sits down hard on the target. An air finisher with a spike. |

The full chain does 380 damage before the damage scale. That is 5.6 percent more than the brawler. Each ground normal starts 1 to 2 ticks later than the one of the brawler. The heavy normals are at -8 and -9 on guard.

### Command normals

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Shoulder hoist | forward + HP | 10 | 5 | 25 | 85 | The shoulder goes under the target and lifts it straight up. The launcher. On hit, JMP follows the target. |
| Rolling log | forward + HK | 12 | 6 | 27 | 80 | The body drops and rolls forward along the floor. Knockdown. |

### Specials

| Move | Input | Type | Startup (L / M / H) | Damage | What the body does |
|---|---|---|---|---|---|
| Deadfall drop | circle + punch | grab | 5 / 6 / 7 | 160 / 180 / 200 | The arms close around the target, lift it and drop it flat on its back. The light grab reaches the farthest: 1.1, 1.0 or 0.9 m. |
| Long haul | QCF + punch | rush, grab on hit | 12 / 14 / 16 | 40, then 3 hits of 25 | A lunge of 1.0, 1.4 or 1.8 m hooks the target and pulls it in. Three squeezes, and then a toss. The guard stops it. A chain can cancel into it. |
| Salmon scoop | QCF + kick | grab | 14 / 20 / 26 | 120 / 130 / 140 | A low run of 1.1, 1.6 or 2.2 m. At its end, both paws scoop the target off the floor. |
| Canopy catch | forward, down, down-forward + punch | grab | 7 / 8 / 9 | 110 / 120 / 130 | Both paws take the target out of the air and bring it down on the floor. The light catch is near and low, and the heavy catch is far and high. It takes no target on the floor. |
| Bough breaker | QCF + punch in the air | grab | 6 / 7 / 8 | 120 / 135 / 150 | The arms take a target in the air, and the two bodies go down together. It takes no target on the floor. |

- PROPOSED: Deadfall drop uses the circle motion, one full turn of the stick (section 7). With GRD held, the facing stays. With no GRD, the grab goes toward the last side of the turn.
- PROPOSED: Each special grab gives 80 meter, and the throw gives 50. The meter comes with the damage, on the first tick of the hold.

### Throw

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Windthrow | LP + LK, near the target | grab | 6 | The paws take the target by the shoulders and turn it over one hip. It does 110 damage. PROPOSED: the target lands about 2.1 m away. It beats the guard. A miss has 26 ticks of recovery. |

### Hyper

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Heartwood crush | QCF + LP and MP | grab | 3 after a freeze of 30 ticks | One bar. The arms close and squeeze six times, and then the body falls forward on the target, like a cut tree. It does 120 damage, then 6 hits of 40. It reaches 1.3 m, on the floor and in the air. |
| Sawmill spin | QCF + LK and MK | strike | 8 after a freeze of 30 ticks | PROPOSED: one bar. The arms go out level, and the body turns and walks forward 0.77 m. Two turns do 75 each, and the last one does 150 and knocks down. It hits in front and behind. Move armor for 3 hits on the frames 1 to 36. |
| Cordwood stack | QCF + HP and HK | grab with a run | 8 after a freeze of 45 ticks | PROPOSED: two bars. The body runs up to 1.44 m and takes the first target in 1.2 m. The grab does 120. Four slams do 95 each, and the last throw goes into the floor. It beats the guard, on the floor and in the air. Move armor for 2 hits on the frames 1 to 24. |

- PROPOSED: Heartwood crush has move armor for 2 hits on the frames 1 to 3. The armor takes light, medium and heavy hits and specials.
- PROPOSED: The armor ends before the hold. Burl stands on frame 4 for the hold of 60 ticks, so armor on frame 4 also covers the hold. Now a heavy hit of a second opponent breaks the hold.

### The combos

The tests play each combo on the training dummy with real inputs, from 0.7 m.

| Combo | Hits | Damage |
|---|---|---|
| The full ground chain, light long haul | 10 | 341 |
| Launcher, the end of its recovery, medium canopy catch | 2 | 205 |
| Launcher, the end of its recovery, hyper | 8 | 445 |
| Launcher, follow jump, LP, MP, MK, double jump, MK, HP with the spike, LP in the bounce | 7 | 324 |
| Launcher, follow jump, heavy bough breaker | 2 | 235 |

The two air routes connect when each press comes 0 to 2 ticks after the first possible tick. The other combos permit 3.

A playtest must tune every number in this section.

## 23. The shadow style: move list

**Proposal, not confirmed by Bruno.** All names are new, and every number is a first proposal.

Style idea: a fast body that is not where the hit is. Gloam (`sergal`) stays in the face of the opponent. It hits with many small strikes, throws an opponent that guards, and steps behind one that attacks. The signature is the teleport: the body sinks into its own shadow and comes out at another place.

The style uses the rules of section 7. `docs/styles/shadow.md` has the full data: the boxes, the stun, the cancels and the combos.

### Strong points and weak points

| Strong points | Weak points |
|---|---|
| The fastest walk and dash of the bipeds. No normal of the game starts sooner than its light normals. | The lowest health of the roster: 850. |
| A teleport with safe frames, over or behind the opponent. | The teleport has no hit. Gloam is open for its first 4 frames and its last 8 frames. |
| Two air dashes, and air moves that end in the air. So one jump holds more than one attack. | The lightest chain: 310 damage, and the brawler does 360. The damage scale takes most of a long combo. |
| The needle covers the way in. A second needle comes from the air. | The needle does half of the damage of the fox fire, and it flies 3.6 to 5.2 m. |
| Longest night starts in 6 ticks and has safe frames, so it punishes a mistake at close range. | The armor of a large body takes each hit of the murmuration. The skyward gyre is at -35 to -45 on guard. |

### Normals

The chain order is LP, LK, MP, MK, HP, HK. The cancels are the cancels of the brawler (section 7).

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Dusk flick | LP | 4 | 3 | 6 | 25 | The lead paw flicks out and back. |
| Shade stamp | LK | 4 | 3 | 8 | 30 | The front foot stamps on the foot of the target. |
| Sliver claw | MP | 5 | 4 | 11 | 45 | The claws cut across in one thin line. |
| Veil kick | MK | 6 | 4 | 13 | 50 | The body turns side-on, and the leg snaps out at the ribs. |
| Eclipse palm | HP | 8 | 5 | 17 | 75 | One step in, and the palm drives up under the chin. |
| Midnight heel | HK | 10 | 5 | 19 | 85 | One full turn, and the heel comes around high. The longest reach of the normals. |
| Air flick | LP in the air | 4 | 6 | 6 in the air | 25 | One paw flicks forward. |
| Shade knee | LK in the air | 4 | 6 | 6 in the air | 30 | One knee pushes forward under the body. |
| Air sliver | MP in the air | 5 | 6 | 8 in the air | 45 | The claws cut down and forward. |
| Veil spin | MK in the air | 6 | 6 | 8 in the air | 50 | The body spins one time with one leg out. |
| Eclipse drop | HP in the air | 7 | 6 | 12 in the air | 65 | Both paws come down from over the head. An air finisher with a spike. |
| Midnight axe | HK in the air | 8 | 6 | 12 in the air | 70 | The leg goes straight up and cuts straight down. An air finisher with a spike. |

- The full chain does 310 damage before the damage scale. That is 13.9 percent less than the brawler, on purpose.
- The light normals are at 0 and -1 on guard. The heavy normals are at -6 and -7, as with the brawler.
- After its recovery in the air, Gloam is free in the same jump. A landing before that ends the move with a landing recovery of 4 to 6 ticks.

### Command normals

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Moonrise claw | forward + HP | 7 | 5 | 21 | 65 | The body drops low, and the claws rise in a long arc. The launcher. On hit, JMP follows the target. |
| Dusk slide | forward + HK | 9 | 6 | 22 | 60 | The body slides 0.66 m along the floor, feet first. Knockdown. |

### Specials

| Move | Input | Type | Startup (L / M / H) | Damage | What the body does |
|---|---|---|---|---|---|
| Night needle | QCF + punch | projectile | 9 / 10 / 11 | 35 | The paw throws one thin dart of shadow. A heavier dart is faster, and it flies 3.6, 4.4 or 5.2 m. |
| Murmuration | QCF + kick | rush | 8 / 9 / 10 | 4, 5 or 6 hits of 20 | The body goes forward in a blur of small kicks, like a flock of birds. The last hit launches. A heavier rush goes farther: 1.1, 1.5 or 2.0 m. |
| Skyward gyre | forward, down, down-forward + punch | strike with motion | 4 / 5 / 6 | 75 / 105 / 130 in 2, 3 or 4 hits | The body spins up off the floor with the claws out. No hit touches the heavy one for its first 6 ticks. Long recovery. |
| Eventide step | forward, down, down-forward + kick | self | 8 | none | The body sinks into its own shadow and comes out at another place. The teleport. |
| Falling needle | QCF + punch in the air | projectile | 8 | 30 | The paw throws one dart down and forward. The light dart goes down steeply, and the heavy dart goes far. The floor ends it. |

The three places of the eventide step:

| Strength | Place | Facing after it |
|---|---|---|
| Light | 2.2 m forward, on the floor | It turns. From 1.0 m, Gloam is 1.2 m behind the target and faces it. |
| Medium | 1.1 m forward and 1.7 m up | It stays. |
| Heavy | 2.2 m forward and 1.7 m up | It turns. |

- The step comes on frame 9. No hit and no grab touches Gloam on the frames 5 to 11. The move has 19 frames.
- It looks for no target. The walls stop it.
- After the medium and the heavy step, Gloam is free in the air. An air dash, an air normal or a falling needle can follow.
- A ground normal can cancel into the step, on hit and on guard.
- Each hit of the murmuration has the hit stop and the meter of a light hit. So the armor of a large body takes it.

### Throw

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Nightfall toss | LP + LK, near the target | grab | 5 | The paws take the collar of the target. The body drops back and throws it over one foot. It does 90 damage. PROPOSED: the target lands about 2.2 m away. It beats the guard. A miss has 24 ticks of recovery. |

### Hyper

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Longest night | QCF + LP and MP | rush, grab on hit | 6 after a freeze of 30 ticks | One bar. The body dashes low along the floor. PROPOSED: the first cut does 40 and holds the target. Then 10 cuts of 26 come from all sides, and a cut with the two paws throws the target. No hit touches Gloam on its first 8 frames. A guard stops the run at once. |
| Owl-light volley (PROPOSED, task 0728) | QCF + LK and MK | projectile, a volley | 8 after a freeze of 30 ticks | One bar. The feet set wide, and the two paws throw 10 thin darts in turn. Each one does 28. |
| Moonless hour (PROPOSED, task 0728) | QCF + HP and HK | grab | 8 after a freeze of 45 ticks | Two bars. A low run of 2.1 m takes the target down. The grab does 40, then 14 cuts of 32 come from both sides while the target lies. It beats the guard. |

PROPOSED: with its freeze and its hit stop, Longest night takes 127 ticks on a near target. It takes 146 ticks at most, or about 2.4 s. Owl-light volley takes 106 ticks, and Moonless hour takes 156 ticks on a near target.

### The combos

The tests play each combo on the training dummy with real inputs, from 0.6 m.

| Combo | Hits | Damage |
|---|---|---|
| The full ground chain, heavy murmuration | 12 | 280 |
| MP, MK, HP, heavy night needle, hyper (PROPOSED) | 15 | 398 |
| MP, MK, light murmuration, launcher after the recovery | 7 | 187 |
| Launcher, follow jump, LP, LK, MP, MK, double jump, LK, MK, HP with the spike, LP in the bounce | 9 | 264 |

Each combo connects when each press comes 0 to 3 ticks after the first possible tick.

A playtest must tune every number in this section.

## 24. The beamtech style: move list

**Proposal, not confirmed by Bruno.** All names are new, and every number is a first proposal.

The name of the style on the screen is `TECH` (PROPOSED, task 0770). The id stays `beamtech`.

Style idea: a body that fights with light from far away. Diode (`protogen`) fills the room with bolts and beams, and each mistake of the opponent costs a beam. The signature is the flight: the feet fire down, and Diode moves freely in the air for 2 to 4 seconds.

The style uses the rules of section 7. `docs/styles/beamtech.md` has the full data: the boxes, the stun, the cancels and the combos. The part "Dynamo crown and Volt drop" below has the data of the two newest specials.

### Strong points and weak points

| Strong points | Weak points |
|---|---|
| The longest beams of the roster: a special of 3 to 6 m, and a hyper of 8 m. | Each beam holds Diode in its place for 54 ticks or more. A jump over the beam gives the opponent a full combo. |
| Three bolts can be in the room at the same time, one for each punch. | The bolt does 50 damage, and the fox fire does 70. |
| A flight of 2, 3 or 4 seconds, with air normals, bolts and two air dashes. | No guard in flight. A hit ends the flight, and a jump with an air normal reaches its ceiling. |
| A column of light at one of three distances. It takes a target in the air too. | The column has no safe frames. It is at -13 to -17 on guard. |
| Each guarded shot and beam does chip damage. | The slowest normals of the bipeds with a normal body, and a chain of 315 damage. The health is 900. No move has safe frames. |

### Normals

The chain order is LP, LK, MP, MK, HP, HK. The cancels are the cancels of the brawler (section 7).

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Spark jab | LP | 5 | 3 | 8 | 25 | The lead paw pokes straight out, and a spark jumps from it. |
| Heel tap | LK | 6 | 3 | 9 | 30 | The rear foot taps low at the ankle of the target. |
| Arc palm | MP | 7 | 4 | 13 | 45 | The open paw swings across the chest and leaves an arc of light. |
| Coil kick | MK | 8 | 4 | 15 | 55 | The knee comes up, then the leg snaps out to the side. |
| Halo swing | HP | 10 | 5 | 19 | 75 | Both paws swing in a wide circle that leaves a ring of light. |
| Comet heel | HK | 12 | 5 | 21 | 85 | The leg goes high, and the heel comes down on the target. The longest reach of the normals. |
| Air spark | LP in the air | 4 | 6 | 8 in the air | 25 | One paw pokes forward with a spark. |
| Glide knee | LK in the air | 5 | 6 | 8 in the air | 30 | One knee pushes forward under the body. |
| Air arc | MP in the air | 6 | 6 | 10 in the air | 45 | The open paw cuts down and forward. |
| Glide kick | MK in the air | 7 | 6 | 10 in the air | 50 | The body leans back, and one leg pushes out. |
| Zenith smash | HP in the air | 8 | 6 | 14 in the air | 70 | Both paws go over the head and swing down together. An air finisher with a spike. |
| Nadir kick | HK in the air | 9 | 6 | 14 in the air | 75 | Both feet stamp straight down. An air finisher with a spike. |

- The full chain does 315 damage before the damage scale. That is 12.5 percent less than the brawler, on purpose.
- Each ground normal starts 1 tick later than the one of the brawler. The air normals start at the same time.
- The light normals are at -1 and -2 on guard, as with the brawler. The heavy normals are at -7 and -8.
- After its recovery in the air, Diode is free in the same jump or in its flight. A landing before that ends the move with a landing recovery of 4 to 6 ticks.

### Command normals

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Uplink palm | forward + HP | 9 | 5 | 23 | 70 | The paw rises from the hip to the sky with a column of light. The launcher. On hit, JMP follows the target. |
| Ground loop | forward + HK | 11 | 5 | 25 | 70 | The body drops low and spins one time with a leg out. Knockdown. Hits a wide depth band. |

### Specials

| Move | Input | Type | Startup (L / M / H) | Damage | What the body does |
|---|---|---|---|---|---|
| Glint bolt | QCF + punch | projectile | 10 / 12 / 14 | 50 | One paw points forward and fires a small bolt of light. A heavier bolt is faster. |
| Lumen lance | QCF + kick | beam | 14 / 16 / 18 | 3, 4 or 5 hits of 22 | Both paws lock together and hold a straight beam. It ends 3.4, 4.9 or 6.4 m from the body. |
| Beacon pillar | forward, down, down-forward + punch | strike | 12 / 14 / 16 | 80 / 85 / 90 | One paw slaps the floor, and a column of light rises ahead. The hit launches, and the target lies after it. |
| Burner lift | forward, down, down-forward + kick | self | 8 / 10 / 12 | none | The knees bend, the feet fire down, and the body rises from the floor. The flight starts. |
| Slant bolt | QCF + punch in the air | projectile | 10 / 11 / 12 | 45 | The paw points down and forward and fires one bolt. The light bolt goes down steeply, and the heavy bolt goes far. |

- The center of the column is 0.9, 2.1 or 3.3 m from the body. A standing fox must be less than 0.65 m from that center.
- The flight lasts 120, 180 or 240 ticks. The stick moves Diode at 420 along the stage and at 320 up and down, up to 2.2 m.
- The time, a hit, the floor or a press of JMP ends the flight. Then Diode falls.
- A ground normal can cancel into the lift, on hit and on guard.
- After a slant bolt, Diode is free in the air 14 ticks later, and the flight goes on.

### Dynamo crown and Volt drop

**Proposal, not confirmed by Bruno.** PROPOSED: each name and each value of this part (task 0770). With these 6 records the style has 41.

| Move | Input | Type | Frames (L / M / H) | Damage (L / M / H) | What the body does |
|---|---|---|---|---|---|
| Dynamo crown | QCB + kick, with GRD held | strike | 9 / 8 / 24, 11 / 13 / 26, 13 / 18 / 28 | 1, 2 or 3 hits of 24, then 50 / 55 / 60 | A ring of light opens around the body and pulls the target in. Then it bursts. |
| Volt drop | QCF + kick in the air | projectile | 9 / 1 / 8, 10 / 1 / 8, 11 / 1 / 8 | 55 | The feet let go one slow spark. It sinks forward to the floor. |

- **The crown** hits in front of Diode, behind Diode and over the head. The ring goes 0.90 m to each side, and the blast goes 1.10 m.
- The ring pulls a target from the two sides. The blast sends it more than 1.5 m away, and the target lies.
- In a cancel, the QCB needs no GRD. The crown cancels into a hyper, on hit and on guard.
- On guard, the light crown is at -10 and does 7 chip damage.
- **The drop** goes 120, 320 or 520 forward and 330 down for each tick. The hit launches, and the target lies after it.
- From the ceiling of the flight, the motion takes Diode a little down first. The heavy drop then lands about 3.8 m ahead.
- Two drops of one record can be in the room. A third press starts no drop.
- After a drop, Diode is free in the air 16 ticks later, and the flight goes on.

### Throw

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Static hurl | LP + LK, near the target | grab | 6 | The paws take the target, shock it two times and push it far away. It does 40 damage, then 2 hits of 20. PROPOSED: the target lands about 3.0 m away. It beats the guard. A miss has 26 ticks of recovery. |

### Hyper

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Prism flood | QCF + LP and MP | beam | 10 after a freeze of 30 ticks | One bar. The feet set wide, and a wide beam of all colors leaves both paws. The beam is 8 m long and lasts 60 ticks: 20 hits of 15. |
| Raster sweep (PROPOSED, task 0728) | QCF + LK and MK | beam, a series | 8 after a freeze of 30 ticks | One bar. One paw draws three beams of 6 m: along the floor, level, and high. Each beam does 5 hits of 20. |
| Flashover ring (PROPOSED, task 0728) | QCF + HP and HK | beam | 12 after a freeze of 45 ticks | Two bars. The body curls up, and a ring of light opens 3 m to both sides: 10 hits of 44. |

With the freeze, Prism flood takes 136 ticks, Raster sweep takes 121 and Flashover ring takes 137.

### The combos

The tests play each combo on the training dummy with real inputs. Combo 3 starts 2.1 m from the dummy, and the others start 0.6 m from it.

| Combo | Hits | Damage |
|---|---|---|
| The full ground chain, light lumen lance | 9 | 267 |
| MP, MK, HP, heavy glint bolt, hyper | 24 | 407 |
| Medium beacon pillar, hyper | 21 | 385 |
| Combo A (PROPOSED, task 0770): MP, MK, heavy dynamo crown | 6 | 192 |
| Combo B (PROPOSED, task 0770): light dynamo crown, hyper | 22 | 334 |
| Launcher, follow jump, LP, LK, MP, MK, double jump, LK, MK, HP with the spike, LP in the bounce | 9 | 271 |

Each combo connects when each press comes 0 to 3 ticks after the first possible tick.

A playtest must tune every number in this section.

## 25. The leech style: move list

**Proposal, not confirmed by Bruno.** All names are new, and every number is a first proposal.

Style idea: a hungry fighter that gets paid for each trade. Tithe (`wolf`) stays close. Its hits take health and meter from the opponent, and one bite takes a special move. The signature is the borrow: for 8 to 12 seconds, Tithe uses one special of the opponent.

The style uses the rules of section 7. `docs/styles/leech.md` has the full data: the boxes, the stun, the cancels and the combos.

### Strong points and weak points

| Strong points | Weak points |
|---|---|
| Seven moves drain. Two give back health, three take meter from the opponent, and hyper 2 and hyper 3 do both. | Each drain is small. A heavy hunger lunge alone gives back 34 health. A guarded hit drains nothing. |
| A buff of 6 to 8 seconds: 10 to 20 percent more damage, and a faster walk and dash. | The buff needs a hit of the whetted fang, and that move has no safe frames. |
| One special of the opponent for 8, 10 or 12 seconds. | It has no shot of its own. The tendril style lends nothing now. |
| The frames and the advantage of the normals of the brawler, and a faster walk. | The shortest ground normals of the bipeds. The chain does 345 damage, and the health is 950. |
| The sheepskin works in a combo: a chain can cancel into it. | The guard stops the sheepskin, and then Tithe is at -15 to -19. |

### Normals

The chain order is LP, LK, MP, MK, HP, HK. The cancels are the cancels of the brawler (section 7).

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Lean jab | LP | 4 | 3 | 7 | 30 | The lead paw snaps out a short way. |
| Heel nick | LK | 5 | 3 | 9 | 35 | The front foot cuts low at the heel of the target. |
| Hungry paw | MP | 6 | 4 | 12 | 50 | The open paw reaches for the chest and pulls back. |
| Gaunt kick | MK | 7 | 4 | 14 | 55 | A thin, straight kick to the belly. |
| Famine claw | HP | 9 | 5 | 18 | 80 | The claws come down from the shoulder to the hip of the target. |
| Winter heel | HK | 11 | 5 | 20 | 95 | The body turns, and the heel swings around at head height. The longest reach of the normals: 1.25 m. |
| Sky nick | LP in the air | 4 | 6 | until landing | 30 | One paw snaps forward. |
| Lean knee | LK in the air | 5 | 6 | until landing | 35 | One knee pushes forward under the body. |
| Hungry swipe | MP in the air | 6 | 6 | until landing | 50 | The claws swipe down and forward. |
| Gaunt spin | MK in the air | 7 | 6 | until landing | 55 | The body spins one time with one leg out. |
| Famine drop | HP in the air | 8 | 6 | until landing | 75 | Both paws come down from over the head. An air finisher with a spike. |
| Winter stamp | HK in the air | 9 | 6 | until landing | 80 | Both feet stamp straight down. An air finisher with a spike. |

- The full chain does 345 damage before the damage scale. That is 4.2 percent less than the brawler, on purpose.
- The six ground normals have the frames of the brawler. Four of them are 5 to 10 cm shorter.
- The light normals are at -1 and -2 on guard, and the heavy normals are at -6 and -7, as with the brawler.
- The air normals have the frames and the damage of the brawler.

### Command normals

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Hackle raise | forward + HP | 8 | 5 | 22 | 80 | The back rises, and one paw rips up from the knee to the sky. The launcher. On hit, JMP follows the target. |
| Hock cut | forward + HK | 10 | 5 | 24 | 75 | The body drops low, and the claws cut across the back of the legs. Knockdown. Hits a wide depth band. |

### Specials

| Move | Input | Type | Startup (L / M / H) | Damage | What the body does |
|---|---|---|---|---|---|
| Hunger lunge | QCF + punch | rush | 9 / 10 / 11 | 2 hits of 40 / 2 hits of 50 / 3 hits of 40 | A low jump forward with the jaws open. The last hit is a knockdown. Tithe gets 30 percent of the damage as health. |
| Bone picker | QCF + kick | strike | 10 / 12 / 14 | 60 / 70 / 80 | A low turn with the leg out. It moves 100, 150 or 200 meter points from the target to Tithe. |
| Whetted fang | forward, down, down-forward + punch | strike | 5 / 6 / 7 | 70 / 85 / 100 | A jump straight up with one claw high. The hit launches, and the target lies after it. On a hit, the buff starts. |
| Sheepskin | forward, down, down-forward + kick | rush, grab on hit | 10 / 12 / 14 | 30, then 2 hits of 20 | A short lunge and a bite that holds. It takes 120 meter points, and the borrow starts with the hold. |

- The buff of the whetted fang lasts 360, 420 or 480 ticks. The damage is 110, 115 or 120 percent. The walk and the dash are at 110 percent.
- The borrow lasts 480, 600 or 720 ticks. While it runs, the input of the sheepskin gives the special that the style of the opponent lends. LK gives its light record, MK the medium one and HK the heavy one.
- A fighter has one buff at a time, so a borrow ends the buff of the whetted fang.
- A target in the air takes only the first hit of the sheepskin. No hold and no borrow start.
- The leech style lends the bone picker, for the mirror match.

### Throw

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Rag shake | LP + LK, near the target | grab | 5 | The jaws take the target by the collar, shake it three times and drop it. It does 40 damage, then 3 hits of 20: 94 with the damage scale. It takes 120 meter points. It beats the guard. A miss has 24 ticks of recovery. |

### Hyper

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Lean season | QCF + LP and MP | rush, grab on hit | 8 after a freeze of 30 ticks | One bar. Tithe runs low at the target. PROPOSED: the first bite does 30 and holds the target. Then 8 bites of 30 come, and the jaws throw the target. Tithe gets 25 percent of the damage as health. A guard stops the run at once. |
| Midwinter marrow (PROPOSED, task 0728) | QCF + LK and MK | grab | 8 after a freeze of 30 ticks | One bar. The two paws take the target, and the jaws close on it. The grab does 40, then 10 slow bites of 28 come. They give back 126 health and take 220 meter points. It beats the guard. |
| Hollowbelly howl (PROPOSED, task 0728) | QCF + HP and HK | beam | 14 after a freeze of 45 ticks | Two bars. The body leans back, and a long, cold howl comes from the open jaws. The beam is 5 m long: 12 hits of 36. They give back 84 health and take 300 meter points. |

PROPOSED: with its freeze and its hit stop, Lean season takes 133 ticks on a near target, and 154 ticks at most. Midwinter marrow takes 137 ticks, and Hollowbelly howl takes 143.

### The combos

The tests play each combo on the training dummy with real inputs, from 0.6 m.

| Combo | Hits | Damage |
|---|---|---|
| The full ground chain, heavy bone picker. It takes 200 meter points. | 7 | 307 |
| The same combo in the time of the heavy buff | 7 | 367 |
| MP, MK, HP, light sheepskin. The borrow starts. | 6 | 227 |
| The full ground chain, light hunger lunge, hyper (PROPOSED). It gives back 33 health. | 16 | 422 |
| Launcher, follow jump, LP, LK, MP, MK, double jump, LK, MK, HP with the spike, LP in the bounce | 9 | 306 |

Each combo connects when each press comes 0 to 3 ticks after the first possible tick.

A playtest must tune every number in this section.

## 26. The gunslinger style: move list

**Proposal, not confirmed by Bruno.** All names are new, and every number is a first proposal (task 0762).

Style idea: a pistol dancer for close and middle range. Mesquite (`hare`) shoots with two pistols, and no object flies: a shot is a strike with a long, thin box. A heavy normal and the Promenade leave the fighter in a form. In a form, one button starts a follow move, also after a guard or a miss.

The style uses the rules of section 7, with the shot and the forms. `docs/styles/gunslinger.md` has the full data: the boxes, the stun, the cancels and the combos.

Mesquite has the boxes of the fox and 950 health. Its walk is 420. Its dash is 950 for 16 ticks, and its back dash is 850 for 13 ticks. Its jump goes 1,188 up and 420 along the stage. It shows with the model of the rabbit until it has its own one.

### Strong points and weak points

| Strong points | Weak points |
|---|---|
| Normals with a long reach: 0.90, 1.25 and 1.60 m for the three punches. | A shot has 2 active frames on the ground and a thin box. The chain does 306 damage, 15 percent less than the brawler. |
| Ten follow moves on single buttons. A string goes on after a guard or a miss. | No guard, no walk and no jump in a form. Each form comes one time in a flow. |
| Shots to the front, to the back, up and down. | Two specials only. Powder reel is the only move with safe frames. |

### Normals

The chain order is LP, LK, MP, MK, HP, HK. The cancels are the cancels of the brawler (section 7).

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| Snap shot | LP | 5 | 2 | 9 | 25 | The lead pistol fires one short shot. |
| Dust scuff | LK | 6 | 3 | 9 | 30 | The lead foot goes low along the floor. |
| Hip shot | MP | 7 | 2 | 14 | 42 | The rear pistol fires from the hip. |
| Jig kick | MK | 8 | 4 | 14 | 52 | A quick hop, then a kick at the height of the waist. |
| Both barrels | HP | 10 | 2 | 18 | 72 | The two pistols fire together. To Fold. |
| Deep curtsy | HK | 12 | 4 | 18 | 85 | The body turns low, and the rear leg sweeps round. To Bow. |
| Air snap | LP in the air | 4 | 6 | until landing | 25 | One pistol fires forward. |
| Hop knee | LK in the air | 5 | 6 | until landing | 30 | One knee pushes forward. |
| Skeet shot | MP in the air | 6 | 6 | until landing | 42 | One pistol fires a longer shot. |
| High step | MK in the air | 7 | 6 | until landing | 50 | One leg pushes out and down. |
| Plumb shot | HP in the air | 8 | 6 | until landing | 65 | One pistol fires straight down. An air finisher with a spike. |
| Hoedown | HK in the air | 9 | 6 | until landing | 75 | The two heels stamp down. An air finisher with a spike. |

### Command normals

| Move | Input | Startup | Active | Recovery | Damage | What the body does |
|---|---|---|---|---|---|---|
| High salute | forward + HP | 9 | 3 | 25 | 70 | The pistol rises and fires up. The launcher. On hit, JMP follows the target. |
| Sawdust sweep | forward + HK | 11 | 5 | 25 | 70 | One low spin with a leg out. Knockdown. It also hits the next plane. |

### The forms and the follow moves

A form lasts 30 ticks. LP is the shot of the form, LK is the kick, and HP is the finisher. Each finisher gives no form.

| Form | Move | Input | Startup | Damage | What the body does |
|---|---|---|---|---|---|
| Bow | Skim shot | LP | 9 | 40 | A shot along the floor, 2.4 m long. To Fold. |
| Bow | Upbeat | LK | 6 | 38 | A rising kick with a step. To Span. |
| Bow | Rafter shot | HP | 10 | 75 | A slide, then two pistols fire up. A launcher. |
| Fold | Unfold | LP | 8 | 22, then 26 | Two shots, one from each arm. To Span. |
| Fold | Wind-down | LK | 7 | 40 | A spin kick that ends low. To Bow. |
| Fold | Closed hold | MK | 8 | 30, then 2 hits of 35 | A grab. It beats the guard. |
| Fold | Swing doors | HP | 11 | 85 | One shot to the front and one to the back. Knockdown. |
| Span | Sight line | LP | 10 | 45 | A shot 3 m long. To Bow. |
| Span | Sashay | LK | 8 | 40 | A side kick with a step. To Fold. |
| Span | Closing time | HP | 12 | 28, 28, then 50 | Three shots. The last one is a knockdown. |

### Specials

| Move | Input | Type | Startup (L / M / H) | Damage | What the body does |
|---|---|---|---|---|---|
| Long report | QCF + punch | strike | 11 / 13 / 15 | 55 / 60 / 65 | One shot, 2.4, 2.9 or 3.4 m long. The style lends it. |
| Promenade | QCF + kick | rush | 9 / 10 / 12 | 40 / 45 / 50 | A step with a strike. LK gives Bow, MK gives Fold and HK gives Span. |

### Throw

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Twirl out | LP + LK, near the target | grab | 5 | The target spins one time, and one shot sends it away. It does 30, then 60. It beats the guard. |

### Hyper

| Move | Input | Type | Startup | What the body does |
|---|---|---|---|---|
| Powder reel | QCF + LP and MP | strike | 8 after a freeze of 30 ticks | One bar. The body goes through the three forms and fires to the front and to the back. |
| Brass hail | QCF + LK and MK | rush, grab on hit | 8 after a freeze of 30 ticks | One bar. A run at the target, then shots and kicks at no distance. |
| Full broadside | QCF + HP and HK | beam | 10 after a freeze of 45 ticks | Two bars. The two pistols fire one giant flash, 7 m long. |

### The combos

The tests play each combo on the training dummy with real inputs, from 0.6 m.

| Combo | Hits | Damage |
|---|---|---|
| LP, LK, MP, MK, HP, then LP in Fold, LP in Span, HP in Bow | 9 | 249 |
| MP, MK, HK, then LK in Bow, LK in Span, HP in Fold | 6 | 279 |
| MP, MK, HP, LP in Fold, Powder reel | 11 | 373 |
| MP, MK, HP, heavy Long report, Full broadside. It needs two bars. | 20 | 514 |
| MP, MK, HP, Brass hail | 10 | 398 |
| Launcher, follow jump, LP, LK, MP, MK, double jump, LK, MK, HK with the spike, LP in the bounce | 9 | 270 |

Each combo connects when each press comes 0 to 3 ticks after the first possible tick.

A playtest must tune every number in this section.
