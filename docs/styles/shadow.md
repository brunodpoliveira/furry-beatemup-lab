# Style `shadow`: design

**Proposal, not confirmed by Bruno.** PROPOSED: each name and each number in this file. A playtest must tune the numbers.

- The style id is `shadow`. PROPOSED: keep the id of the task.
- `CORE-RULES.md` in this folder has the new core rules. This file names them by their number.
- A style must fit each species. So no move name uses a part that only one species has.
- Each move name is new. No name, pose or effect comes from another game.

Archetype: very fast rushdown with a teleport, multi-hit rushes, a small shot and air movement.

## 1. Identity

- **How it wins:** It is in the face of the opponent all the time. Many small hits, a throw when the opponent guards, and a step behind when it attacks.
- **Strong points:** The fastest walk and dash of the bipeds. No normal of the game starts sooner than its light normals. A teleport with safe frames. Two air dashes. A needle shot that covers the way in.
- **Weak points:** The lowest health. The lowest damage for each hit, so the damage scale takes most of a long combo. Light rush hits do not stop a large body.

## 2. The fighter

| Item | Value |
|---|---|
| Name | Gloam (PROPOSED) |
| Fighter id | `sergal` |
| Species | `sergal` |
| Body type | `normal` |
| Body plan | `biped` |
| Style | `shadow` |
| Health | `850`. The fox has `1000`. |
| Boxes | The boxes of the fox. All bipeds use one skeleton. |

The health is the lowest of the roster. The speed is the defense: Gloam must not be where the hit is.

### Movement, relative to the fox

| Value | Fox | Gloam | Reason |
|---|---|---|---|
| Walk along the stage | `400` | `460` | The fastest walk of the bipeds. It decides the distance. |
| Walk in depth | `267` | `300` | The same part of the walk. |
| Dash | `917` for `18` ticks | `1050` for `16` ticks | A dash of 1.7 m in less time. |
| Back dash | `800` for `14` ticks, safe `6` | `900` for `12` ticks, safe `6` | In and out in a moment. |
| Jump, up | `1188` | `1240` | A jump of 1.4 m. The value must stay below 1250, the limit of the content check. |
| Jump, along the stage | `400` | `460` | A longer jump. |
| Air dash | none | `1100` for `9` ticks, back `950`, `2` for each time in the air | New rule 6. |

Speeds are in tenths of a millimetre for each tick.

## 3. Move list

The list has 33 records: the 30 of the brawler shape, and one more special with 3 records.

- The extra special, Falling needle, is the shot from the air. It gives the air dashes an attack with range.
- One special is a teleport. It has no hit.
- The style lists a QCF special before a rise special, as the brawler does. Then a QCF after a walk forward stays a QCF.

### Normals

The chain order is LP, LK, MP, MK, HP, HK, on the ground and in the air.

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Dusk flick | `dusk-flick` | LP | strike | The lead paw flicks out and back. |
| Shade stamp | `shade-stamp` | LK | strike | The front foot stamps on the foot of the target. |
| Sliver claw | `sliver-claw` | MP | strike | The claws cut across in one thin line. |
| Veil kick | `veil-kick` | MK | strike | The body turns side-on, and the leg snaps out at the ribs. |
| Eclipse palm | `eclipse-palm` | HP | strike | One step in, and the palm drives up under the chin. |
| Midnight heel | `midnight-heel` | HK | strike | One full turn, and the heel comes around high. |
| Air flick | `air-flick` | LP in the air | strike | One paw flicks forward. |
| Shade knee | `shade-knee` | LK in the air | strike | One knee pushes forward under the body. |
| Air sliver | `air-sliver` | MP in the air | strike | The claws cut down and forward. |
| Veil spin | `veil-spin` | MK in the air | strike | The body spins one time with one leg out. |
| Eclipse drop | `eclipse-drop` | HP in the air | strike | Both paws come down from over the head. A spike. |
| Midnight axe | `midnight-axe` | HK in the air | strike | The leg goes straight up and cuts straight down. A spike. |

### Command normals

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Moonrise claw | `moonrise-claw` | forward + HP | strike | The body drops low, and the claws rise in a long arc. The launcher. |
| Dusk slide | `dusk-slide` | forward + HK | strike | The body slides along the floor, feet first. Knockdown. |

### Specials

| Move | Ids | Input | Type | What the body does |
|---|---|---|---|---|
| Night needle | `night-needle-l`, `night-needle-m`, `night-needle-h` | QCF + punch | projectile | The paw snaps forward and throws one thin dart of shadow. |
| Murmuration | `murmuration-l`, `murmuration-m`, `murmuration-h` | QCF + kick | rush | The body goes forward in a blur of small kicks. It turns like a flock of birds. |
| Skyward gyre | `skyward-gyre-l`, `skyward-gyre-m`, `skyward-gyre-h` | rise + punch | strike | The body spins up off the floor with the claws out. |
| Eventide step | `eventide-step-l`, `eventide-step-m`, `eventide-step-h` | rise + kick | self | The body sinks into its own shadow. It comes out of the floor at another place. |
| Falling needle | `falling-needle-l`, `falling-needle-m`, `falling-needle-h` | QCF + punch in the air | projectile | The paw throws one dart down and forward. |

- Punch means LP, MP or HP. Kick means LK, MK or HK. The button gives the strength.
- Rise is the motion forward, down, down-forward.

### Throw

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Nightfall toss | `nightfall-toss` | LP + LK | grab | The paws take the collar of the target. The body drops back and throws it over one foot. |

The throw needs a near target. It beats the guard.

### Hyper

| Move | Ids | Input | Type | What the body does |
|---|---|---|---|---|
| Longest night | `longest-night` | QCF + LP and MP | rush, grab on hit | The body dashes low along the floor. A hit holds the target. Then cuts come from all sides, and a cut with the two paws throws the target. |
| Owl-light volley | `owl-light-volley` | QCF + LK and MK | projectile, a volley | The feet set wide. The two paws throw ten thin darts in turn. |
| Moonless hour | `moonless-hour` | QCF + HP and HK | grab | A low run takes the target down. Then cuts come from both sides while it lies. |

- Longest night is hyper 1 of the style, and it costs one bar.
- PROPOSED (task 0728): Owl-light volley is hyper 2 and costs one bar. Moonless hour is hyper 3 and costs two bars.

## 4. Data sketch

Read the tables in this way:

- Frames are `startup / active / recovery` in ticks at 60 Hz. The first active frame is `startup + 1`.
- For a move in the air, the third number is the recovery after the landing.
- A box is in metres from the place of the fighter.
- The value `x` goes toward the facing, from the near edge to the far edge.
- The value `y` goes up from the feet, from the low edge to the high edge.
- The value `down` is the reach down under the box (`reachDown`).
- The value `depth` is the half width in the belt.
- The depth is 0.30 where a row does not say it.

The stun, the speeds and the meter:

- The columns `On hit` and `On guard` show the stun in ticks.
- The number in brackets is the frame advantage of a hit on the first active frame.
- A launch shows the speed along the stage, then the speed up. The unit is tenths of a millimetre for each tick.
- A spike shows the speed along the stage, the speed down, then the speed of the bounce.
- Meter is the gain of the attacker for each hit. It comes from the strength class in `rules.meter.gain`.
- A guarded hit gives half of the meter. No move has a meter value of its own.
- A ground normal has the push of the brawler normal on the same button: 240, 240, 360, 360, 540 and 600.
- An air normal has a push of 400, as each air normal of the brawler has.
- PROPOSED: the other values come from the like moves of the brawler (task 0609):
  - Each command normal and each hit of Skyward gyre has a push of 300.
  - Each hit of Murmuration has a push of 240, and the last hit has 360. The hit of Longest night has a push of 0, because it starts a hold.
  - The two air finishers have a hit stun of 20 on a target on the ground. The knockdown takes its place.
  - Each record of Falling needle has 1 shot in the room.

Gloam has the normal body, so no scale changes the boxes.

The cancels are the cancels of the brawler (GDD, section 7), where a table does not say other:

- A ground normal cancels into the chain, a command normal, a special or the hyper.
- It does this on hit or on guard, from the first active frame to the last frame.
- An air normal cancels into the air chain on hit or on guard, and into a jump on hit.
- The window of an air normal is from the first active frame to frame 44.
- The launcher cancels into a jump on hit, in its recovery frames.
- A special cancels into the hyper on hit or on guard.
- The window of a special is from the first active frame to recovery frame 8.
- Eventide step, Falling needle, the throw, the knockdown command normal and the hyper have no cancel.

### Ground normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Meter |
|---|---|---|---|---|---|---|
| `dusk-flick` | `4 / 3 / 6` | `25` | `x 0.10 to 0.80, y 1.10 to 1.35, down 0.45` | `stun 13 (+5)` | `stun 8 (0)` | `30` |
| `shade-stamp` | `4 / 3 / 8` | `30` | `x 0.10 to 0.90, y 0.15 to 0.55` | `stun 13 (+3)` | `stun 9 (-1)` | `30` |
| `sliver-claw` | `5 / 4 / 11` | `45` | `x 0.10 to 1.00, y 1.05 to 1.40, down 0.45` | `stun 16 (+2)` | `stun 12 (-2)` | `50` |
| `veil-kick` | `6 / 4 / 13` | `50` | `x 0.10 to 1.10, y 0.70 to 1.10, down 0.10` | `stun 18 (+2)` | `stun 13 (-3)` | `50` |
| `eclipse-palm` | `8 / 5 / 17` | `75` | `x 0.10 to 1.15, y 1.00 to 1.55, down 0.40, depth 0.35` | `stun 21 (0)` | `stun 15 (-6)` | `70` |
| `midnight-heel` | `10 / 5 / 19` | `85` | `x 0.10 to 1.30, y 0.95 to 1.60, down 0.35, depth 0.35` | `stun 23 (0)` | `stun 16 (-7)` | `70` |

### Air normals

| Id | Frames | Air recovery | Damage | Box (m) | On hit | On guard | Meter |
|---|---|---|---|---|---|---|---|
| `air-flick` | `4 / 6 / 4` | `6` | `25` | `x 0.00 to 0.75, y 0.60 to 1.00` | `stun 14` | `stun 10` | `30` |
| `shade-knee` | `4 / 6 / 4` | `6` | `30` | `x 0.00 to 0.80, y 0.30 to 0.80` | `stun 14` | `stun 10` | `30` |
| `air-sliver` | `5 / 6 / 5` | `8` | `45` | `x 0.00 to 0.90, y 0.50 to 1.00` | `stun 18` | `stun 13` | `50` |
| `veil-spin` | `6 / 6 / 5` | `8` | `50` | `x 0.00 to 1.00, y 0.25 to 0.75` | `stun 18` | `stun 13` | `50` |
| `eclipse-drop` | `7 / 6 / 6` | `12` | `65` | `x 0.00 to 0.90, y 0.30 to 1.10, depth 0.35` | `spike 40 / 1500 / 1500, knockdown` | `stun 16` | `70` |
| `midnight-axe` | `8 / 6 / 6` | `12` | `70` | `x 0.00 to 1.10, y -0.10 to 0.70, depth 0.35` | `spike 40 / 1500 / 1500, knockdown` | `stun 16` | `70` |

Each air normal has an air recovery (rule 5). So Gloam is free again in the same jump.
The frames are the frames of the brawler, or 1 tick faster. Then the air combo of the brawler works here too.

### Command normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Cancels | Meter |
|---|---|---|---|---|---|---|---|
| `moonrise-claw` | `7 / 5 / 21` | `65` | `x 0.05 to 0.85, y 0.60 to 1.90, depth 0.35` | `launch 300 / 1300` | `stun 15 (-10)` | `jump, on hit, frames 13 to 33` | `70` |
| `dusk-slide` | `9 / 6 / 22` | `60` | `x 0.05 to 1.20, y 0.00 to 0.35, depth 0.45` | `knockdown` | `stun 15 (-12)` | `none` | `70` |

The dusk slide has a self motion: forward 600 in the frames 5 to 15.

### Night needle

| Field | L | M | H |
|---|---|---|---|
| Frames | `9 / 1 / 18` | `10 / 1 / 19` | `11 / 1 / 20` |
| Damage | `35` | same | same |
| Shot speed | `900` | `1100` | `1300` |
| Shot life | `40 ticks` | same | same |
| Distance | `3.6 m` | `4.4 m` | `5.2 m` |
| Shot start | `x 0.50, y 1.10` | same | same |
| Shots in the room | `1 for each record` | same | same |
| Box of the shot | `0.20 long, 0.12 high, down 0.45` | same | same |
| On hit | `stun 16, push 200` | same | same |
| On guard | `stun 11, chip 3` | same | same |
| Cancels | `hyper, frames 10 to 18` | `hyper, frames 11 to 19` | `hyper, frames 12 to 20` |
| Meter | `80` | same | same |

It is the smallest shot of the roster. It does half of the damage of the fox fire, and it does not cross the room.
Its work is cover. Gloam dashes in behind it.

### Murmuration

| Field | L | M | H |
|---|---|---|---|
| Frames | `8 / 16 / 20` | `9 / 20 / 22` | `10 / 24 / 24` |
| Self motion | `forward 550, frames 5 to 24` | `forward 600, frames 5 to 29` | `forward 650, frames 5 to 34` |
| Distance | `1.1 m` | `1.5 m` | `2.0 m` |
| Damage | `4 hits of 20` | `5 hits of 20` | `6 hits of 20` |
| Hit rhythm | `one hit every 4 ticks, from the first active frame` | same | same |
| Box | `x 0.10 to 1.00, y 0.60 to 1.40, down 0.10` | same | same |
| Strength | `light` | same | same |
| On hit | `stun 14. The last hit: launch 200 / 1000, then the target lies` | same | same |
| On guard | `stun 11 (-12 after the last hit)` | `stun 11 (-14)` | `stun 11 (-16)` |
| Cancels | `hyper, frames 9 to 32` | `hyper, frames 10 to 37` | `hyper, frames 11 to 42` |
| Meter | `30 for each hit` | same | same |

The hits have the strength `light`. So the hit stop is short, and the meter gain is 30 for each hit.
For the same reason, the body armor of a large fighter takes each hit of this move.
The last hit sends the target up. A fast normal or the launcher can hit it before it lands.

### Skyward gyre

| Field | L | M | H |
|---|---|---|---|
| Frames | `4 / 12 / 24` | `5 / 14 / 26` | `6 / 16 / 28` |
| Self motion | `first active frame: forward 150, up 800` | `forward 150, up 950` | `forward 150, up 1100` |
| Ends on landing | `yes` | same | same |
| Damage | `30, then 45` | `30, 30, then 45` | `30, 30, 30, then 40` |
| Hit frames | `5 to 8, 9 to 16` | `6 to 8, 9 to 11, 12 to 19` | `7 to 9, 10 to 12, 13 to 15, 16 to 22` |
| Box | `x 0.00 to 0.75, y 0.60 to 1.80` | same | same |
| On hit | `launch 100 / 700. The last hit: launch 200 / 1296, then the target lies` | same | same |
| On guard | `stun 14` | same | same |
| Safe frames | `none` | `none` | `1 to 6, against all` |
| Cancels | `hyper, from the first active frame to 8 frames after the landing` | same | same |
| Meter | `80 for each hit` | same | same |

It does 75, 105 or 130 damage in 2, 3 or 4 hits. The rising fang of the brawler does 90, 110 or 130 in one hit.
After the last guarded hit, Gloam lands 26, 30 or 32 ticks later, and then it is open for the recovery.
The frame advantage on guard is -35, -41 or -45. This is the big risk of the style.
The hyper is a ground move, so the cancel works after the landing only.

### Eventide step

| Field | L | M | H |
|---|---|---|---|
| Frames | `8 / 1 / 10` | same | same |
| Warp, on frame 9 | `forward 2.2 m, then turn` | `forward 1.1 m, up 1.7 m` | `forward 2.2 m, up 1.7 m, then turn` |
| Safe frames | `5 to 11, against all` | same | same |
| Cancels | `none` | same | same |
| Meter | `none` | same | same |

The move has no hit. The warp is relative to Gloam: it does not look for a target.
Against a target at 1.0 m, the light step puts Gloam 1.2 m behind it. Gloam then faces its back.
The medium and the heavy step end in the air. Gloam is free there after the recovery.
Gloam is open in the frames 1 to 4 and 12 to 19. A ground normal can cancel into the step on hit or on guard.

### Falling needle

| Field | L | M | H |
|---|---|---|---|
| Frames | `8 / 1 / 6` | same | same |
| Air recovery | `10` | same | same |
| Damage | `30` | same | same |
| Shot speed forward | `700` | `900` | `1100` |
| Shot speed down | `700` | `450` | `200` |
| Shot life | `40 ticks, or until the floor` | same | same |
| Shot start | `x 0.40, y 0.60` | same | same |
| Box of the shot | `0.20 long, 0.12 high` | same | same |
| On hit | `stun 14, push 160` | same | same |
| On guard | `stun 10, chip 3` | same | same |
| Cancels | `none` | same | same |
| Meter | `80` | same | same |

The light dart goes down steeply, and the heavy dart goes far.
After the air recovery, Gloam is free in the air again: an air dash or an air normal can follow.

### Nightfall toss (throw)

| Field | Value |
|---|---|
| Frames | `5 / 1 / 24` |
| Range | `0.75, depth 0.30` |
| Damage | `90` |
| Hold | `18 ticks. Pull in 4 ticks to x 0.60` (PROPOSED) |
| End | `throw 517 / 810` |
| Meter | `50` |

PROPOSED: the target stands 0.60 m in front of Gloam in the hold, and it lands about 2.2 m away.
The frames and the range are the ones of the throw of the fox. The damage is 10 lower.
The throw is half of the game of this style. The guard stops the hits, and the throw beats the guard.

### Longest night (hyper)

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this section (task 0725). The hyper is a beatdown.

| Field | Value |
|---|---|
| Frames | `6 / 20 / 30, after a freeze of 30 ticks` |
| Cost | `1 bar` |
| Self motion | `forward 1400, frames 7 to 26` |
| Distance | `2.8 m` |
| Strike | `damage 40, stun 30, push 0, with the grab flag, frames 7 to 26` |
| Box | `x 0.10 to 1.20, y 0.40 to 1.60, down 0.20, reach 2 planes` |
| Hold | `44 ticks. The attacker waits. Pull in 4 ticks to x 0.60` |
| Hold hits | `10 hits of 26, one hit every 4 ticks from the hold tick 4` |
| End | `throw 500 / 1100` |
| On guard | `the run ends, stun 22 (-8), chip 4` |
| Safe frames | `1 to 8, against all` |
| Cancels | `none` |
| Meter | `0` |

It does 300 damage alone. The hyper of the brawler does 289 (measured in the core).
Only the hyper grab of the grappler starts sooner, in 3 ticks. So this hyper punishes a mistake at close range.
A guard stops the run at once, and no hold comes. The recovery starts 17 ticks after the guard.
A miss gives the full run and the full recovery, with no cut.
The whole move takes 127 ticks on a near target, and 146 ticks at most. Before task 0725 it took 208 ticks.
So the full ground combo is one status of less than 240 ticks. The bot plays it in 182 ticks.
In the hold, the body turns, and the cuts come in turn from the front and from the sides of the target.

### Owl-light volley (hyper 2)

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this table (task 0728).

| Field | Value |
|---|---|
| Frames | `8 / 40 / 28, after a freeze of 30 ticks` |
| Cost | `1 bar` |
| Shots | `10, one each 4 ticks` |
| Damage | `28 for each shot` |
| Shot speed | `1800` |
| Shot life | `34 ticks` |
| Distance | `6.1 m` |
| Shot start | `x 0.50, y 1.10` |
| Box of the shot | `0.20 long, 0.12 high, down 0.45, each plane` |
| On hit | `stun 18, push 60` |
| On guard | `stun 14, with chip damage for each shot` |
| Cancels | `none` |
| Meter | `0` |

It does 280 damage alone, and the whole move takes 106 ticks.
A hit on Gloam ends the volley. The shots in the room fly on.
It is the longest reach of the style. The shot of Night needle ends at 5.2 m.

### Moonless hour (hyper 3)

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this table (task 0728).

| Field | Value |
|---|---|
| Frames | `8 / 14 / 36, after a freeze of 45 ticks` |
| Cost | `2 bars` |
| Self motion | `forward 1500, frames 9 to 22` |
| Distance | `2.1 m` |
| Range | `0.80, each plane` |
| Targets | `on the ground` |
| Damage | `40, then 14 hold hits of 32` |
| Hold | `66 ticks, a pin. The attacker waits. Pull in 2 ticks to x 0.00` |
| Hold hits | `one hit every 4 ticks from the hold tick 6` |
| Cancels | `none` |
| Meter | `0` |

It does 488 damage alone. The whole move takes 156 ticks on a near target.
The grab looks for a target on each frame of the run, and it takes the first one in range.
The guard does not stop it. It also takes a quadruped that stands. A miss has 36 ticks of recovery.

### Balance against the brawler

- The full ground chain does `310` damage before the damage scale. The brawler does `360`. The difference is `-13.9` percent.
- The fastest normal has a startup of `4`, so its first active frame is `5`.
- The chain is weak on purpose. The style wins with many openings, not with one.
- The fastest normal is as fast as the jab of the brawler. No normal in the game starts in less than 4 ticks.
- The light normals are 0 and -1 on guard. The heavy normals are -6 and -7.
- Each normal but the jab starts 1 tick sooner than the one of the brawler.
- The reach of each normal is the reach of the brawler, within 5 cm.

## 5. Signature mechanics

Each mechanic is a general rule with data. No rule names a move, a style or a fighter (CLAUDE.md, rule 8).
A rule with the word NEW is not in the core. `CORE-RULES.md` has its fields, its events and its tests.

### 5.1 The teleport

- A move of the type `self` has no hit. It acts only on its own fighter.
- A move can have a warp. On one frame, the fighter goes to a place relative to itself, and it can turn.
- The warp does not look for a target, so it works the same against one opponent and against a crowd.
- Core: it has this now: rules 3 and 4, the move type `self` and `MoveSchema.warp` (task 0608).
- Moves: Eventide step.

### 5.2 The air dash

- A fighter with air dash data dashes in the air with two taps forward or back.
- It does not fall for the time of the dash.
- Core: it has this now: rule 6, `movement.airDash` of the fighter (task 0608). The back dash needs GRD held.
- Moves: none. It is movement data of Gloam.

### 5.3 A move that ends in the air

- An air move with an air recovery ends in the air. The fighter is then free before it lands.
- Core: it has this now: rule 5, `MoveSchema.airRecovery` (task 0608).
- Moves: the six air normals and Falling needle.

### 5.4 A shot at an angle

- A projectile can have a speed up or down. It ends when it reaches the floor.
- Core: it has this now: rule 7, `projectile.speedY` (task 0608).
- Moves: Falling needle.

### 5.5 The multi-hit rush

- A rush moves its fighter and has more than one hit window.
- Core: it has this now: the move type `rush`, `MoveSchema.hits` and `MoveSchema.selfMotion`.
- Moves: Murmuration. Longest night is a rush with one hit and a hold (task 0725).

### 5.6 Safe frames

- In the safe frames of a move, no hit and no grab touches the fighter.
- Core: it has this now: `MoveSchema.safe`.
- Moves: Eventide step, the heavy Skyward gyre and Longest night.

### 5.7 A special with a light strength

- The strength of a move sets its hit stop and its meter gain. The group of a move does not set its strength.
- Core: it has this now: `MoveSchema.strength` and `MoveSchema.group` are separate fields, and the content check has no rule on them.
- Moves: Murmuration.

### 5.8 The volley

- A projectile move can fire some shots, one after each gap.
- Core: it has this now: `projectile.volley` (task 0722).
- Moves: Owl-light volley.

### 5.9 A grab that runs and pins

- A grab can have some active frames and a self motion. It takes the first target in its range.
- With a pin, the target lies on the floor in the hold.
- Core: it has this now: the move type `grab` with `selfMotion`, `grab.attackerWaits` and `grab.pin`.
- Moves: Moonless hour.

## 6. Combos

`tests/content-shadow.test.ts` plays each combo with exact inputs. Each one connects when each press comes 0 to 3 ticks late. No bot plays them yet.

- The dummy stands and does not guard.
- A test passes when one `combo_ended` event shows the hits and the damage of the result line.
- The damage uses the scale of `rules.hit`: 100, 100, 90, 80 percent and so on, down to 30.
- The move line gives the move ids in the order of the hits.

### Combo 1: the chain into the rush

- Start: 0.6 m from the dummy.
- Inputs: `LP, LK, MP, MK, HP, HK, QCF + HK`
- Moves: `dusk-flick`, `shade-stamp`, `sliver-claw`, `veil-kick`, `eclipse-palm`, `midnight-heel`, `murmuration-h` (6 hits)
- Result: `12` hits and `280` damage with the damage scale. The sum before the scale is `430`.
- Each hit: `25, 30, 40, 40, 52, 51, 10, 8, 6, 6, 6, 6`.
- Why it connects: the hit stun of Midnight heel is 23, and the heavy Murmuration starts in 10.
- The rush goes 2.0 m, so the push of the chain does not matter.
- The damage scale shows the weak point: the 6 hits of the rush add only 42 damage.

### Combo 2: the needle into the hyper

- Start: 0.6 m from the dummy, with one bar or the refill meter.
- Inputs: `MP, MK, HP, QCF + HP, QCF + LP and MP`
- Moves: `sliver-claw`, `veil-kick`, `eclipse-palm`, `night-needle-h`, `longest-night` (11 hits)
- Result (PROPOSED): `15` hits and `398` damage with the damage scale. The sum before the scale is `505`.
- Each hit: `45, 50, 67, 28, 28`, then 10 hits of `18`.
- Why it connects: the hit stun of Eclipse palm is 21, and the heavy needle starts in 11.
- The hyper cancels the needle in the frames 12 to 20, after the needle hits. It starts in 6.

### Combo 3: the rush into the launcher

- Start: 0.6 m from the dummy.
- Inputs: `MP, MK, QCF + LK`, then `forward + HP` after the recovery
- Moves: `sliver-claw`, `veil-kick`, `murmuration-l` (4 hits), `moonrise-claw`
- Result: `7` hits and `187` damage with the damage scale. The sum before the scale is `240`.
- Each hit: `45, 50, 18, 16, 14, 12, 32`.
- Why it connects: the last hit of the rush sends the target up with a speed of 1000.
- Gloam is free about 23 ticks later. The target is then about 0.9 m over the floor.
- The launcher starts in 7 and hits a target in the air. The air route can follow from here.
- The player holds forward for the last frames of the recovery. The button must come with forward still held.

### Air route

- Start: 0.6 m from the dummy.
- Inputs: `forward + HP, JMP, LP, LK, MP, MK, JMP, LK, MK, HP`, then `LP` on the ground
- Moves: `moonrise-claw`, follow jump, `air-flick`, `shade-knee`, `air-sliver`, `veil-spin`, double jump, `shade-knee`, `veil-spin`, `eclipse-drop`, `dusk-flick`
- Result: `9` hits and `264` damage with the damage scale. The sum before the scale is `385`.
- Each hit: `65, 25, 27, 36, 35, 18, 25, 26, 7`.
- This is the route of the brawler: launcher, follow jump, four air normals, double jump, two air normals, spike, bounce.
- The air recovery does not change it: each press comes inside the cancel window of the move before it.

### Signature test

The teleport and the air movement are not in a combo. Test them alone:

- Start: 1.0 m from the dummy. Input: `forward, down, down-forward + LK`.
- Result: one `warped` event on frame 9. Gloam is 1.2 m behind the dummy, and it faces the dummy.
- A strike of the dummy that is active in the frames 5 to 11 does not touch Gloam.
- Then the same with `MK`: Gloam is 1.7 m over the floor on frame 9. It is free in the air after frame 19.
- Then `QCF + LP` in the air gives `falling-needle-l`, and two taps forward give an air dash.
