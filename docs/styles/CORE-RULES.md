# New core rules for the five biped styles

**Proposal, not confirmed by Bruno.** PROPOSED: each rule, each field name and each number in this file.

The styles `beamtech`, `bruiser`, `grappler`, `shadow` and `leech` need 11 rules that the core does not have. This file gives each rule with its data, its events, its edge cases and its tests. The five style files in this folder name the rules by their number.

## 1. How to read this file

- Each rule is general. It reads data, and it names no move, no style and no fighter (CLAUDE.md, rule 8).
- The data blocks use the words of `src/content/schema.ts`: `pos` is an integer above 0, `nat` is an integer from 0, `int` is an integer.
- Lengths are tenths of a millimetre. Speeds are tenths of a millimetre for each tick. Time is ticks at 60 Hz. Parts are permille.
- Each new field of a move is optional. So each move record of the content stays valid.
- A move frame counts from 1, the first tick of the move, as the frames of `safe` do.
- An event goes into `docs/CONTRACT.md`, section 3, before code emits it. Section 14 of this file has the rows.
- Each rule has the same six edge cases. They are the guard, a grab, armor, the hit stop, the freeze and the air.

## 2. The list

| No. | Rule | New data | Styles | Users in the five styles |
|---|---|---|---|---|
| 1 | Move armor | `MoveSchema.armor` | bruiser, grappler | 2 specials and the hyper of the bruiser, the hyper of the grappler |
| 2 | Circle motion | the value `full` of `MOTIONS`, `rules.input.circleStepTicks` | grappler | 1 special |
| 3 | Move with no hit | the value `self` of `MOVE_TYPES` | beamtech, shadow | 2 specials |
| 4 | Warp | `MoveSchema.warp` | shadow | 1 special |
| 5 | Air recovery | `MoveSchema.airRecovery` | beamtech, shadow | 12 air normals and 2 air specials |
| 6 | Air dash | `airDash` in the movement data of a fighter | beamtech, shadow | the movement data of 2 fighters |
| 7 | Shot at an angle | `projectile.speedY` | beamtech, shadow | 2 air specials |
| 8 | Timed buff | `MoveSchema.buff`, `FighterState.buff` | beamtech, leech | 3 specials |
| 9 | Flight | `buff.flight` | beamtech | 1 special |
| 10 | Drain | `MoveSchema.drain` | leech | 3 specials, the throw and the hyper |
| 11 | Borrow | `buff.borrow`, `StyleSchema.lends` | leech | 1 special, and each style lends one |

### Rules with one user

Four rules have one special of one style as their only user. Each one must earn its place:

- Rule 4, the warp: the archetype of the shadow style is a teleport. A self motion cannot do it, because a body on the floor does not go through a push box.
- Rule 9, the flight: the archetype of the beamtech style is a flight mode with a time limit. It is one small part of rule 8.
- Rule 11, the borrow: the archetype of the leech style is the copy of one special. It is one small part of rule 8, and one field of a style.
- Rule 2, the circle motion: it is the weakest case. The grappler also works with no circle: the input is then QCB + punch with GRD held.

PROPOSED: build rule 2 last, or drop it. The other ten rules stay. Task 0617 built it as the last one.

### The build order

| Step | Rules | Then this style can ship |
|---|---|---|
| 1 | 1, and task 0413 (body armor) | bruiser. The grappler too, with the QCB input. |
| 2 | 3, 4, 5, 6, 7 | shadow |
| 3 | 8, 9 | beamtech |
| 4 | 10, 11 | leech |
| 5 | 2 | the circle input of the grappler |

## 3. Rule 1: move armor

Task 0603 built this rule in the core. The tests are in `tests/core-rules-a.test.ts`. Bruno did not confirm it.

### The rule

A move can have armor frames. In these frames, a hit of a listed strength does its damage, and the move goes on. The armor takes a set number of hits in one move. The next hit interrupts as usual.

An armored hit has the result that task 0413 gives to the body armor:

- The target takes the damage, and the combo counts the hit.
- The two fighters get the hit stop.
- The target keeps its status, its move and its frame. It gets no hit stun, no launch, no knockdown and no push.
- The attacker gets the push.

The body armor comes first. When the body armor takes a hit, the move armor does not count that hit.

### Data

```ts
// MoveSchema
armor: z.strictObject({
  fromFrame: pos,                                // first move frame with armor
  toFrame: pos,                                  // last move frame with armor
  hits: pos,                                     // hits that the armor takes in one play of the move
  strengths: z.array(z.enum(STRENGTHS)).min(1),  // strengths of the attacking move that the armor takes
}).optional(),

// ActiveMove (core state)
armorLeft: number,                               // starts at `armor.hits`, or 0
```

A move has at most one armor window. The content check makes sure that the window is inside the move.

### Events

- `hit`: the detail `armor` says that armor took the hit. It is `true` for the body armor and `'move'` for the move armor.
- PROPOSED: with `armor: 'move'`, the detail `armorLeft` gives the hits that the move armor has left. So the shell can show a crack.

### Edge cases

- **Guard:** A fighter in a move does not guard, so the two rules do not meet.
- **Grab:** A grab is not a hit. It connects in an armor frame, and the hold starts.
- **Grab on hit:** A strike with the grab flag that armor takes starts no hold. The armor took the strike.
- **Armor:** The body armor of a large fighter and the move armor add. A light hit uses the body armor and not the count.
- **Hit stop:** The two fighters stop for the hit stop of the attacking move, as for each hit.
- **Freeze:** A freeze does not move the frame of a move. So it does not use armor frames.
- **The air:** The armor works in the air, as the body armor does.
- **Beam:** Each hit of a beam is one hit. A beam uses the count fast, and then it interrupts.
- **Own hold:** An attacker that waits for its hold stands on its last active frame. When that frame has armor, the armor works for the whole hold.

### Tests

1. A move with armor for 1 hit takes a heavy hit in its window. The damage counts, the move goes on, and its own hit lands.
2. A second hit in the same window interrupts the move.
3. A hit of a strength that is not in the list interrupts the move.
4. A hit one frame before the window interrupts the move. A hit one frame after it does too.
5. A throw connects in the window.
6. A large fighter takes a light hit in the window, and the count of the move armor does not change.

## 4. Rule 2: the circle motion

Task 0617 built this rule in the core. The tests are in `tests/core-rules-e.test.ts`. Bruno did not confirm it.

### The rule

A move can need one full turn of the stick before its button. The parser looks for the four main directions of the stick in turn order: right, down, left, up. The turn can start at each of them, and it can go each way.

- The parser reads the stick as the player holds it, not relative to the facing. The input history has these values now (`x` and `z` of a sample).
- A sample between two main directions does not break the turn. So a turn through the diagonals fits, and a turn with no diagonals fits too.
- Each main direction comes at most `circleStepTicks` after the one before it.
- The player can hold the first main direction for any time (task 0623, PROPOSED). The time to the second one counts from the last tick of that hold.
- The button comes at most `motionButtonTicks` after the fourth direction. The ticks of a hit stop of the fighter and of a freeze do not count for that time (task 0624, PROPOSED). They count for the time between two directions.

### Data

```ts
// src/content/schema.ts
export const MOTIONS = ['none', 'forward', 'qcf', 'qcb', 'rise', 'qcf-qcf', 'charge', 'full'] as const;

// rules.json, `input`
circleStepTicks: pos.default(12),   // ticks from one main direction of the turn to the next. PROPOSED: 12
```

`content/rules.json` does not have the value yet, because task 0617 did not own that file. The schema gives 12 until then.

### Events

- `motion_read` with the motion `full`. The event exists.

### Edge cases

- **Facing:** On the floor, the stick turns the fighter when it passes back. So the move goes toward the last side of the turn. With GRD held, the facing stays.
- **Guard:** With GRD held, the fighter guards for the time of the turn. This is legal. A throw still beats the guard.
- **Grab:** A throw takes a fighter that guards in its turn. In the hold, the turn starts no move. This is the rule of each motion.
- **Armor:** A hit that armor takes does not stop the turn, because the input history stays.
- **Double tap:** With GRD held, two steps back in `dashTapTicks` start a back dash. A turn that starts at a back diagonal and ends at back in 12 ticks or less does that. So its button gives no move. A turn with 3 ticks for each of the eight directions is safe.
- **Walk:** The fighter walks a little in the turn. The longest turn from a tap of the first direction lasts 36 ticks. A hold of the first direction adds its own time.
- **Other motions:** A turn through the diagonals also holds a QCF and a QCB. The style lists the move with the turn first, so the turn wins.
- **Hit stop and freeze:** The input counts in a hit stop and in a freeze, as for each motion. So a player can turn the stick in that time.
- **The air:** The motion works in the air. No move of the five styles uses it there.
- **Drivers:** The two drivers have a plan for the motion, with GRD held. The structural driver uses the four main directions, and the key driver also passes the diagonals.

### Tests

1. Right, down, left, up, then the button in 10 ticks: one `motion_read` with `full`.
2. The other way (right, up, left, down): one `motion_read`.
3. A start at down (down, left, up, right): one `motion_read`.
4. Three main directions and the button: no `motion_read`.
5. One step that comes later than `circleStepTicks`: no `motion_read`. For the first direction, the stick goes to rest before the delay.
6. A turn through the eight directions, with GRD and with no GRD: one `motion_read` each time.

## 5. Rule 3: a move with no hit

Task 0608 built the rules 3 to 7 in the core. The tests are in `tests/core-rules-b.test.ts`. Bruno did not confirm them.

Task 0611 built the part of this rule for a buff. The second half of test 1 is in `tests/core-rules-c.test.ts`.

### The rule

A move of the type `self` has no hit and no object. It acts only on its own fighter. It moves the fighter, it warps the fighter, or it gives the fighter a buff.

### Data

```ts
// src/content/schema.ts
export const MOVE_TYPES = ['strike', 'rush', 'projectile', 'beam', 'grab', 'self'] as const;
```

The content check for the type `self`:

- The move has no hit window, no projectile, no beam and no grab data.
- The move has one or more of these: a self motion, a warp (rule 4), a buff (rule 8).
- The move has one active frame or more, as each move does.

### Events

- The four move events, as for each move: `move_started`, `move_active`, `move_recovery`, `move_ended`.

### Edge cases

- **Guard and grab:** The move has no hit, so it has no result against a guard. A grab takes the fighter in its move, as usual.
- **Cancels:** A normal can cancel into a `self` special. The content check wants a move of the group that is not a grab. A `self` move fits.
- **Result:** The result of the move stays `whiff`. A cancel out of it needs the cause `whiff`.
- **Armor, hit stop, freeze, the air:** No own rule. The move is a move.
- **Meter:** The move gives no meter, because it has no hit.

### Tests

1. The content check accepts a `self` move with a warp, and one with a buff.
2. The content check refuses a `self` move with a hit window, and one with no effect.
3. A ground normal cancels into a `self` special on hit and on guard.
4. A hit in the startup of a `self` move interrupts it, and the effect does not come.

## 6. Rule 4: the warp

### The rule

A move can have a warp. On one frame of the move, the fighter goes to a new place at once. The place is relative to the fighter: a distance toward its facing, and a height over its place. The warp can turn the fighter around.

- The warp does not look for a target. So it is the same against one opponent and against a crowd.
- The warp does not make the fighter safe. The safe frames of the move do that (`MoveSchema.safe`).
- After the warp, the push rule moves two bodies apart, as on each tick.

### Data

```ts
// MoveSchema
warp: z.strictObject({
  frame: pos,        // the move frame of the warp
  x: int,            // toward the facing, before the turn
  y: nat,            // up from the place of the fighter
  turn: z.boolean(), // true: the facing changes after the warp
}).optional(),
```

The content check: the frame is inside the move. A move with a warp has no beam and no grab data. No self motion with a speed up or down starts on the frame of the warp, because the warp would take that speed away.

### Events

- New: `warped` with the fighter, the move id, the place before and the place after.
- `facing_changed`, when the warp turns the fighter. The event exists.

### Edge cases

- **Guard:** A fighter in a move does not guard.
- **Grab:** A grab that is active on the frame of the warp looks at the place after the warp. Safe frames against a throw stop it.
- **Armor:** No own rule.
- **Hit stop and freeze:** The frame of the move does not go on, so the warp waits.
- **The air:** With a height above 0, the fighter is in the air after the warp, with no speed. It falls from there.
- **A ground move that ends in the air:** The move ends with the status `air`. A ground move with a jump in it does this now.
- **Walls:** The room limit stops the warp. The fighter comes out at the wall.
- **Belt:** The warp does not change the depth.
- **Speed:** The warp sets the speed of the fighter to 0. The slide after an armored hit and the hang after an air hit end too.
- **A landing before the warp:** A landing ends the active part of a move that ends on landing. PROPOSED: the warp does not come after it.

### Tests

1. A warp of 2.2 m with a turn: on its frame, the fighter is 2.2 m ahead. It faces the other way, and both events come.
2. A warp 1 m from the wall: the fighter comes out at the wall.
3. A warp with a height of 1.7 m: the fighter is in the air. The move ends with the status `air`, and one `landed` comes later.
4. A strike is active across the warp frame. With safe frames, it misses. With no safe frames, it hits at the new place if it reaches it.
5. A hit stop on the frame before the warp: the warp comes after the hit stop.
6. The same seed gives the same final hash two times.

## 7. Rule 5: the air recovery

### The rule

An air move with an air recovery ends in the air. Today each air move ends at the landing, so a fighter gets one move for each jump, or one chain.

- The move ends `airRecovery` ticks after its last active frame, if the fighter is still in the air.
- The fighter is then free in the air, with the speed that it has.
- A landing before that time ends the move as now, with the landing recovery.

### Data

```ts
// MoveSchema, only for a move with the stance `air`
airRecovery: nat.optional(),   // ticks after the last active frame. Absent: the move ends at the landing only.
```

The content check:

- Only a move with the stance `air` has an air recovery.
- An air recovery of 0 is only for a projectile and for the type `self`. The core ends a move before the hits of that tick, so a strike would lose its last active frame.
- A grab with `attackerWaits` needs 2 ticks or more, as with its usual recovery.

### Events

- `move_recovery` on the first frame of the air recovery. A landing after that gives a second one, for the landing recovery.
- `move_ended` with the reason `done`. A landing gives the reason `land`, as now.

### Edge cases

- **Chain:** PROPOSED: the air chain starts new when a move ends by its air recovery. The ground chain does this when a move ends.
- **Cancels:** The cancel windows do not change. A cancel comes before the end, as now.
- **Guard and grab:** No own rule. The game has no guard in the air.
- **Armor:** No own rule.
- **Hit stop and freeze:** The ticks of the air recovery do not count in these two.
- **The air:** The fighter falls for the whole move. The air recovery does not stop gravity.
- **Flight:** A fighter in flight does not land. So each air move of a style with a flight buff needs an air recovery. The content check makes sure of it. Test 5 is in `tests/core-rules-c.test.ts`.

### Tests

1. An air normal with an air recovery of 8 misses at the top of a jump. It ends with the reason `done`, and a second air normal starts in the same jump.
2. An air normal with no air recovery ends at the landing. The golden hashes of the brawler do not change.
3. A landing in the air recovery gives the reason `land` and the landing recovery.
4. A press in the cancel window still cancels into the next chain step.
5. In flight, an air normal ends, and the flight goes on.

## 8. Rule 6: the air dash

### The rule

A fighter with air dash data can dash in the air. Two taps forward start it, with the rule of the ground dash for the taps and for the facing. Two taps back with GRD held start the back dash.

- For the ticks of the dash, the fighter has the dash speed along the stage, and it does not fall.
- After the dash, gravity comes back. The fighter keeps its speed along the stage, as in a jump.
- The data sets the number of air dashes for each time in the air. The landing sets the count to 0.
- The fighter is free in the dash. A move or an air jump ends the dash at once.

### Data

```ts
// The extension of FighterMovementSchema, next to `run`
airDash: z.strictObject({
  speed: pos,      // forward
  backSpeed: pos,  // back. The facing stays.
  ticks: pos,
  max: pos,        // air dashes for each time in the air
}),                // optional, as each value of this schema. Absent: no air dash.

// FighterState (core state)
airDashesUsed: number,
airDashTicks: number,   // ticks left of the dash, or 0
```

### Events

- `dash_started` with the new detail `air` (true, only for an air dash). The detail `back` exists.
- New: `air_dash_ended` with the fighter and the reason: `time`, `move`, `jump`, `hit` or `land`.

### Edge cases

- **Guard:** The game has no guard in the air. GRD only locks the facing for the back dash.
- **Grab:** A grab in the air can take a fighter in its dash.
- **Armor:** The body armor of task 0413 works in the dash. An armored hit does not end the dash.
- **Hit:** Each other hit ends the dash, and the fighter flies as after each air hit.
- **Hit stop and freeze:** The ticks of the dash do not count in a hit stop or in a freeze.
- **Status:** The status stays `air`. So the rules for a free fighter do not change.
- **Facing:** The core has no turn in the air. So two taps back with no GRD do nothing. OPEN for Bruno: must they turn the fighter, as the stick does on the floor?
- **Second dash:** A dash does not start in another dash.
- **Landing:** The dash keeps its height, so it cannot reach the floor now. The core has the reason `land` for a later rule, such as the flight.
- **Flight:** A fighter in flight can dash. The flight goes on after the dash.

### Tests

1. Two taps forward in a jump: the fighter moves at the dash speed for the ticks, and its height stays. Then it falls.
2. With `max` 2, a third dash in the same jump does not start. After the landing, a dash starts again.
3. An air normal in the dash ends the dash. The speed along the stage stays.
4. A fighter with no air dash data does not dash. The golden hashes of the brawler do not change.
5. A hit in the dash launches the fighter, and one `air_dash_ended` comes with the reason `hit`.
6. Two taps back with GRD held: the fighter goes back, and its facing stays.

## 9. Rule 7: a shot at an angle

### The rule

A projectile can have a speed up or down. Today a projectile moves only along the stage. A projectile that reaches the floor ends.

### Data

```ts
// MoveSchema.projectile
speedY: int.optional(),   // for each tick. Below 0: down. Absent: 0, as now.
```

The reason list of `projectile_ended` gets the value `floor`.

### Events

- `projectile_ended` with the new reason `floor`. It comes when the low edge of the hit box of the shot is at the floor. Only a shot with a speed down gives it, so a flat shot along the floor flies on.
- The box is `hit.box`. The `reachDown` of the hit does not count, because it is not a part of the shot that a player sees.

### Edge cases

- **Guard:** As now. A guarded shot ends with the reason `guard`.
- **Grab:** No own rule.
- **Armor:** A shot is one hit for armor.
- **Hit stop:** As now.
- **Freeze:** The shot does not move in a freeze, as now.
- **The air:** The start of the shot is relative to the feet of its fighter. So a shot from the air starts at the height of the fighter.
- **A speed up:** The room has no ceiling. A shot that goes up ends at a wall or at the end of its life.

### Tests

1. A shot with a speed down of 600 starts 1.6 m over the floor. It ends with the reason `floor` on the tick that the numbers give.
2. The same shot hits a target that stands in its way, and it ends with the reason `hit`.
3. A shot with no `speedY` moves as now. The golden hashes do not change.
4. A guard gives the reason `guard`, and a wall gives the reason `wall`.

## 10. Rule 8: the timed buff

Task 0611 built the rules 8 and 9 in the core. The tests are in `tests/core-rules-c.test.ts`. Bruno did not confirm them.

### The rule

A move can give its fighter a buff. A buff lasts a set number of ticks, and it changes the fighter for that time. A fighter has one buff at a time: a new buff takes the place of the old one.

The data says when the buff starts:

- `active`: on the first active frame of the move.
- `hit`: on the first hit of the move that the target does not guard.
- `hold`: when a hold of the move starts.

The plain effects of a buff:

- `damagePermille` scales the damage of each hit of the fighter. The core applies it before the damage scale of the combo.
- `speedPermille` scales the walk, the dash and the back dash. It does not change a jump or the self motion of a move.

PROPOSED, where the first text of this rule was silent:

- A buff of n ticks works for the n ticks after the tick that starts it, as a stun does.
- The hit that starts a buff does not have it. Two targets of one hit take the same damage.
- The damage of a grab and of the hits in its hold is damage of a hit, so the buff scales it.
- A run is a dash, so the buff scales it. The speed changes on the tick when the buff starts or ends.
- The buff does not scale the air dash or the flight.

Rules 9 and 11 add two more effects.

### Data

```ts
// MoveSchema
buff: z.strictObject({
  on: z.enum(['active', 'hit', 'hold']),
  ticks: pos,
  damagePermille: pos.optional(),   // absent: 1000
  speedPermille: pos.optional(),    // absent: 1000
  flight: FlightSchema.optional(),  // rule 9
  borrow: BorrowSchema.optional(),  // rule 11
}).optional(),

// FighterState (core state). All values are integers.
buff: { move: number, ticksLeft: number, style: number } | null,
// move: the index of the move that gave the buff, as `heldMove`. style: rule 11, or -1.
```

The effects come from the data of the move with the index `move`. So the state holds no copy of them.

The content check:

- A buff has one effect or more.
- `on: hit` is for a strike, a rush, a projectile and a beam. A grab uses `on: hold`.
- `on: hold` is only for a move with grab data.

### Events

- New: `buff_started` with the fighter, the move id, the ticks, and the style id for a borrow (or null).
- New: `buff_ended` with the fighter, the move id and the reason: `time`, `replaced`, `hit`, `landing` or `input`.

### Edge cases

- **Guard:** A guarded hit does not start a buff with `on: hit`. A guard does not end a buff.
- **Grab:** A fighter in a hold keeps its buff, and the time counts.
- **Armor:** An armored hit is a hit. It starts a buff with `on: hit`.
- **Hit stop and freeze:** The time of the buff does not count in a hit stop or in a freeze.
- **The air:** No own rule.
- **Knockdown:** A hit or a knockdown does not end a plain buff. Only the time or a new buff ends it.
- **Shots:** A shot uses the buff that its fighter has at the tick of the hit.
- **Chip:** The chip comes from the damage, so the buff scales it too.
- **Training:** A reset of the training room clears the buff.

### Tests

1. A move with `on: hit` hits: one `buff_started` comes. The same move against a guard gives none.
2. With `damagePermille` 1200, a hit of 50 does 60 as the first hit of a combo. As the fourth hit, it does 48.
3. The buff ends after its ticks with one `buff_ended` and the reason `time`.
4. A second buff ends the first one with the reason `replaced`.
5. A freeze of 30 ticks does not change the ticks that the buff has left.
6. With `speedPermille` 1100, the fighter walks 10 percent farther in 60 ticks.

## 11. Rule 9: flight

### The rule

A buff can have flight data. While the buff runs, the fighter does not fall, and the stick moves it in the air.

- Left and right move the fighter along the stage, with the usual rule for the facing.
- Up and down on the stick move the fighter up and down. The fighter does not move in the belt.
- The data sets the two speeds and the highest place of the feet.
- In a move, the fighter stays at its place, if the move has no self motion.

The flight ends when the time of the buff ends. Three more things end it, each with one `buff_ended`:

- A hit that interrupts, or a grab: the reason `hit`.
- The floor: the reason `landing`. The fighter lands as after a jump.
- A new press of JMP: the reason `input`. The fighter falls, and this press gives no air jump.

PROPOSED, where the first text of this rule was silent:

- A press of JMP from before the start of the flight is not a new press. It does nothing.
- A press of JMP in a move ends the flight, and the move goes on. It gives no jump cancel.
- The self motion of a move gives both of its speeds on each of its frames, because no gravity changes them.
- An attacker that waits for its hold stays at its place.
- An air hit gives no hang (`rules.hit.hang`) to an attacker in flight.
- A fighter that is over `maxYTmm` keeps its height until the stick brings it down.
- At the end, the speed along the stage stays, and a speed up goes to 0.

### Data

```ts
// FlightSchema, the value of `buff.flight`
z.strictObject({
  speedX: pos,    // along the stage
  speedY: pos,    // up and down
  maxYTmm: pos,   // the highest place of the feet
})
```

The content check for a move with flight data:

- The buff starts with `on: active`.
- The move has a self motion with a speed up before its first active frame. So the fighter is off the floor when the flight starts. For a ground move, the check plays the jump arc and refuses a landing before that frame.
- A ground move with a flight does not end on landing. In flight it would not end.
- Each air move of a style with such a move has an air recovery (rule 5).

### Events

- `buff_started` and `buff_ended` of rule 8. No event of its own.

### Edge cases

- **Guard:** A fighter in flight does not guard, because the game has no guard in the air.
- **Grab:** A grab in the air takes a fighter in flight, and the flight ends.
- **Armor:** An armored hit does not interrupt. So it does not end the flight.
- **Hit stop and freeze:** The fighter does not move, and the time of the buff does not count.
- **The air:** The status is `air`. The air normals, the air specials and the air dash of the fighter work.
- **Air jump:** The flight does not change the count of the air jumps.
- **Push:** Bodies in the air do not push. A fighter in flight can go over the opponent.
- **Walls:** The room limit stops the fighter, as on the floor.

### Tests

1. A move with flight data: after its first active frame, the fighter is in the air with one `buff_started`. With no stick, its height stays for 60 ticks.
2. Stick up: the fighter goes up to `maxYTmm` and stops there.
3. Stick down to the floor: one `landed` and one `buff_ended` with the reason `landing`.
4. The time ends: one `buff_ended` with the reason `time`, and the fighter falls.
5. A heavy hit in flight: one `buff_ended` with the reason `hit`, and the fighter flies as after each air hit.
6. A press of JMP: one `buff_ended` with the reason `input`, and no `jumped` event.

## 12. Rule 10: the drain

Task 0614 built the rules 10 and 11 in the core. The tests are in `tests/core-rules-d.test.ts`. Bruno did not confirm them.

### The rule

A move can have drain data. Each hit of the move that the target does not guard does the drain.

- A health drain gives the attacker a part of the damage of that hit. The damage is the damage after the damage scale. The health stops at the full health.
- A meter drain takes points from the target and gives them to the attacker. A target with fewer points gives what it has. The meter of the attacker stops at its limit.
- Each kind of hit counts: a strike, a rush, a shot and a beam. The damage of a grab and a hit in a hold count too.

PROPOSED, where the first text of this rule was silent:

- The core does the drains after all hits of the same step part. All targets lose their points before an attacker gets some. So when two fighters drain each other on one tick, the place of a fighter gives no advantage.
- The target loses its points also when the meter of the attacker is full. The points above the limit are lost.
- A hit with a damage of 0 still drains meter, because it is a hit.
- The damage part of a buff changes the damage, so it changes the health drain too.
- OPEN: a fighter with 0 health can get health. The training room has no end of a fight. The rules of a fight must say if this is right.

### Data

```ts
// MoveSchema
drain: z.strictObject({
  healPermille: pos.optional(),   // part of the damage of the hit, after the scale
  meter: pos.optional(),          // meter points for each hit
}).optional(),                    // the content check needs one of the two
```

The content check also refuses a drain on a move that never hits. These are the type `self`, and a grab with no damage and no hold hits.

### Events

- New: `drained` with the attacker, the target, the move id, the health and the meter. It comes only when one of the two is above 0. The health is what the attacker got back, and the meter is what the target lost.
- `meter_changed` with the new cause `drain`, one for each fighter whose meter changed.

### Edge cases

- **Guard:** A guarded hit does not drain. The chip does not drain.
- **Grab:** A grab with a damage of 0 is not a hit, so it does not drain. Each hit in the hold drains.
- **Armor:** An armored hit does its damage. So it drains.
- **Hit stop and freeze:** No own rule. The drain comes on the tick of the hit.
- **The air:** No own rule.
- **Round:** The core rounds each part toward zero, as `mulPermille` does.
- **Meter gain:** The meter that a hit gives to the attacker does not change. The drain adds to it.
- **Training:** The refill meter fills only the meter of the player, after a combo. The dummy starts with no meter, and nothing fills it. So a test of the meter drain must give points to the dummy first.

### Tests

1. A hit of 40 with `healPermille` 300 heals 12 as the first hit of a combo. As the fifth hit, it does 28 and heals 8.
2. An attacker with full health gets no health, and the event shows 0 health.
3. A meter drain of 200 against a target with 120 points moves 120 points.
4. A guarded hit gives no `drained` event.
5. A grab has three hits in its hold and a meter drain of 30. Its 4 hits move 120 points.
6. Each fighter gets one `meter_changed` with the cause `drain`.

## 13. Rule 11: the borrow

### The rule

A style can name three of its moves that it lends. They are the light, the medium and the heavy record of one special. A buff can have borrow data. When such a buff starts, the core stores the style of the target of the move.

While the buff runs, the core changes one thing in the move select:

- The player gives the input of a move with borrow data.
- The core does not start that move. It starts the lent move of the stored style, with the slot of the borrow data.
- The lent move plays as a move of the fighter. Its boxes use the body scale of the fighter, and its shot belongs to the fighter.

When the style of the target lends nothing, the buff does not start. The move then does only its damage.

PROPOSED, where the first text of this rule was silent:

- A borrow that does not start leaves the old buff of the fighter as it is.
- When one hit touches two targets, the borrow takes the style of the first one in the order of the fighters.
- Each move with borrow data gives the lent move of its own slot. So the light input gives the light record, also when the heavy move started the borrow.
- The place in the input priority stays the place of the move with the borrow data.
- The meter cost, the limit of the objects and the cancel group are those of the lent move.

### Data

```ts
// StyleSchema
lends: z.tuple([id, id, id]).optional(),   // move ids of this style: light, medium, heavy

// BorrowSchema, the value of `buff.borrow`
z.strictObject({
  slot: z.union([z.literal(0), z.literal(1), z.literal(2)]),   // the place in `lends`
})

// FighterState.buff.style: the index of the stored style, or -1
```

The content check:

- Each id of `lends` is a move of that style, with the group `special` and the stance `ground`.
- A lent move has no buff of its own. So a lent move does not end the borrow.
- PROPOSED: a lent move has no `onlyFrom`, because the fighter that borrows it can have no run.
- A move with borrow data starts its buff with `on: hold` or `on: hit`, because the borrow needs a target.

### Events

- `buff_started` with the style id of the stored style.
- `move_started` and `motion_read` show the id of the lent move. So the shell chooses the pose by that id. The motion in `motion_read` is the motion that the player gave.

### Edge cases

- **Guard:** A guarded strike starts no hold. So it starts no borrow.
- **Grab:** A lent move can be a grab. It follows the grab rules.
- **Armor:** A lent move brings its own armor frames (rule 1).
- **Hit stop and freeze:** The time of the buff does not count (rule 8).
- **The air:** A lent move is a ground move. In the air, the input gives no lent move. The button can still give an air normal, as with each ground special.
- **Motion:** The motion of the lent move does not count. The input is the input of the move with the borrow data.
- **Cancels:** A cancel out of the lent move looks in the style of the fighter. So a lent shot cancels into the hyper of the fighter.
- **Mirror:** A style lends to itself too.
- **Body plan:** The core plays the data on each body. The shell has no pose for a quad move on a biped. It needs a plain pose for that case.

### Tests

1. The hold of a move with borrow data starts: one `buff_started` with the style of the target.
2. In the buff time, the input of that move starts the lent move with the same slot. One `move_started` shows its id.
3. A lent projectile has the fighter as its owner, and it hits the opponent.
4. After the buff time, the same input starts the first move again.
5. A target whose style has no `lends`: no `buff_started`, and the damage counts.
6. The content check refuses a lent move with a buff, a lent air move and an id of another style.

## 14. The event rows for the contract

| Event | Change | Detail | Rule |
|---|---|---|---|
| `hit` | changed | The detail `armor` can also be `'move'`. Then `armorLeft` gives the hits that the move armor has left. | 1 |
| `warped` | new | fighter, moveId, from (x, y, z), to (x, y, z) | 4 |
| `dash_started` | changed | air (true, only for an air dash) | 6 |
| `air_dash_ended` | new | fighter, reason (`time`, `move`, `jump`, `hit`, `land`) | 6 |
| `projectile_ended` | changed | The reason list gets `floor`. | 7 |
| `buff_started` | new | fighter, moveId, ticks, style (a style id, or null) | 8, 11 |
| `buff_ended` | new | fighter, moveId, reason (`time`, `replaced`, `hit`, `landing`, `input`) | 8, 9 |
| `drained` | new | attacker, target, moveId, health, meter | 10 |
| `meter_changed` | changed | The cause list gets `drain`. | 10 |

The rules 2, 3 and 5 use events that exist, with no new detail.

## 15. What the core has now

These needs of the five styles are data today. They need no new rule.

| Need | Where the core has it | Style |
|---|---|---|
| The charge motion | the value `charge` of `MOTIONS`, and `rules.input.chargeTicks` | bruiser |
| A leap that ends at the landing | `MoveSchema.selfMotion` with `vy`, and `MoveSchema.endsOnLanding` | bruiser |
| A ground quake | a low `HitSchema.box`, or a low `MoveSchema.projectile` | bruiser |
| A strike far from the body | `BoxSchema.x` | beamtech |
| A beam special and a beam hyper | `MoveSchema.beam` | beamtech |
| A grab as a special or as a hyper | the move type `grab` and `GrabSchema` | grappler |
| A running grab | `MoveSchema.selfMotion` in the startup of a grab | grappler |
| A grab in the air and against the air | `GrabSchema.targets` and `GrabSchema.height` | grappler |
| A grab on hit | `HitSchema.grabs` and `GrabSchema.attackerWaits` | grappler, leech |
| Frames that nothing touches | `MoveSchema.safe` | shadow |
| A special with a light strength | `MoveSchema.strength` is free of `MoveSchema.group` | shadow |
| Health and movement for each fighter | `FighterSchema.health` and `FighterSchema.movement` | all |
| Armor of the large body | `hit.armor` of `rules.json` (task 0413) | bruiser, grappler |

The two drivers have a plan for the charge motion. The key driver can also hold the charge in a chain, so the special comes from a cancel. The structural driver does the charge only outside a combo.

## 16. Rules that this design leaves out

Each of these was a choice. The design works with no rule for them.

| Idea | Why it is out |
|---|---|
| A number of air jumps for each fighter | The air dash gives the air movement. All fighters keep one air jump. |
| A hover while the player holds JMP | The flight of rule 9 does the same work with one buff. |
| A teleport to the place of the target | It needs a target choice in a crowd. The fixed warp does not. |
| A hit on the landing | The active frames of a leap end at the landing. A box under the feet hits before that. |
| A grab check on many frames | The running grab works with one check at the end of its run. |
| A charge by a held button | The charge motion exists. One kind of charge is enough. |
| A meter cost for a special | The content check lets only a hyper cost meter. No style needs more. |
| Half circle motions | The circle is the only new motion. QCB with GRD is its second choice. |

## 17. Other work that the rules bring

- `src/content/check.ts`: the checks that the data parts of this file name.
- `docs/CONTRACT.md`, section 3: the rows of section 14.
- The state: the new fields change the state hash. The version of the game state goes up. The golden hashes change in the same commit (CLAUDE.md, rule 6).
- The drivers: done. The two drivers have a plan for each motion. The key driver also plays the opponent that a signature needs (`src/drivers/signature.ts`).
- The training displays: the time of a buff, and the armor that a move has left.
- The shell: a cue for each new event, and a plain pose for a lent move of another body plan.
- `docs/GDD.md`, section 7: each rule that Bruno accepts.

## 18. What this file could not check

- The fields of the rules 1 to 11 are in `src/content/schema.ts`. Each other name is a proposal for the lead, who owns the schema.
- `tests/core-rules-a.test.ts` proves the data shapes of the grappler in the core: a special grab, a hyper grab, a running grab, a grab for the air and one for both.
- The same file proves a beam in the group `special` and a special with the strength `light`.
- The scenario `training-keys-bear` plays each grab of the grappler with real inputs, on the ground and in the air. It plays the long haul after a chain. The two grabs after the launcher are in the tests of the content only.
- A rising special cancels into the hyper only after its landing. The core starts a ground move only on the floor.
- The rule for the facing in the air comes from the ground dash. The core has no turn in the air (see rule 6, "Facing").
- The key driver plays a ground combo and an air combo of each of the five styles (`docs/GDD.md`, section 16). No search looked for the best combo.
