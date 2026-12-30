# Style `leech`: design

**Proposal, not confirmed by Bruno.** PROPOSED: each name and each number in this file. A playtest must tune the numbers.

- The style id is `leech`. PROPOSED: keep the id of the task. The id `siphon` is the second choice, because a leech is also an animal.
- `CORE-RULES.md` in this folder has the new core rules. This file names them by their number.
- A style must fit each species. So no move name uses a part that only one species has.
- Each move name is new. No name, pose or effect comes from another game.

Archetype: close-range fighter that drains health and meter, gets short buffs, and copies one special of the opponent.

## 1. Identity

- **How it wins:** It trades at close range, and each trade pays. Its hits give it health, meter and a buff, and they take meter from the opponent.
- **Strong points:** Drains on seven moves, and three of them are the hypers. A damage buff. One special of the opponent for 8 to 12 seconds. The first full bar of the two fighters.
- **Weak points:** The shortest ground normals of the bipeds. No shot of its own. No move with safe frames. Each drain is small, so a short fight gives it nothing.

## 2. The fighter

| Item | Value |
|---|---|
| Name | Tithe (PROPOSED) |
| Fighter id | `wolf` |
| Species | `wolf` |
| Body type | `normal` |
| Body plan | `biped` |
| Style | `leech` |
| Health | `950`. The fox has `1000`. |
| Boxes | The boxes of the fox. All bipeds use one skeleton. |

The health is a little lower, because the drains give health back. A full Hunger lunge gives back 36 health at most.

### Movement, relative to the fox

| Value | Fox | Tithe | Reason |
|---|---|---|---|
| Walk along the stage | `400` | `420` | It must stay close, and its reach is short. |
| Walk in depth | `267` | `280` | The same part of the walk. |
| Dash | `917` for `18` ticks | `917` for `18` ticks | The dash of the fox. |
| Back dash | `800` for `14` ticks, safe `6` | `800` for `14` ticks, safe `6` | The back dash of the fox. |
| Jump, up | `1188` | `1188` | The jump of the fox. |
| Jump, along the stage | `400` | `400` | The jump of the fox. |
| Air dash | none | none | It has no air dash. A borrowed move can give air movement. |

Speeds are in tenths of a millimetre for each tick. The movement is plain on purpose: the new rules of this style are in its moves.

## 3. Move list

The list has 30 records. It has the shape of the brawler list.

- No special is a projectile or a beam. Tithe gets a shot only when it borrows one. Hyper 3 is its one beam (task 0728).
- One special is a rush that grabs on hit. Its hold starts the borrow.
- The style lists a QCF special before a rise special, as the brawler does. Then a QCF after a walk forward stays a QCF.

### Normals

The chain order is LP, LK, MP, MK, HP, HK, on the ground and in the air.

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Lean jab | `lean-jab` | LP | strike | The lead paw snaps out a short way. |
| Heel nick | `heel-nick` | LK | strike | The front foot cuts low at the heel of the target. |
| Hungry paw | `hungry-paw` | MP | strike | The open paw reaches for the chest and pulls back. |
| Gaunt kick | `gaunt-kick` | MK | strike | A thin, straight kick to the belly. |
| Famine claw | `famine-claw` | HP | strike | The claws come down from the shoulder to the hip of the target. |
| Winter heel | `winter-heel` | HK | strike | The body turns, and the heel swings around at head height. |
| Sky nick | `sky-nick` | LP in the air | strike | One paw snaps forward. |
| Lean knee | `lean-knee` | LK in the air | strike | One knee pushes forward under the body. |
| Hungry swipe | `hungry-swipe` | MP in the air | strike | The claws swipe down and forward. |
| Gaunt spin | `gaunt-spin` | MK in the air | strike | The body spins one time with one leg out. |
| Famine drop | `famine-drop` | HP in the air | strike | Both paws come down from over the head. A spike. |
| Winter stamp | `winter-stamp` | HK in the air | strike | Both feet stamp straight down. A spike. |

### Command normals

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Hackle raise | `hackle-raise` | forward + HP | strike | The back rises, and one paw rips up from the knee to the sky. The launcher. |
| Hock cut | `hock-cut` | forward + HK | strike | The body drops low, and the claws cut across the back of the legs. Knockdown. |

### Specials

| Move | Ids | Input | Type | What the body does |
|---|---|---|---|---|
| Hunger lunge | `hunger-lunge-l`, `hunger-lunge-m`, `hunger-lunge-h` | QCF + punch | rush | A low jump forward with the jaws open. Each bite gives Tithe some health. |
| Bone picker | `bone-picker-l`, `bone-picker-m`, `bone-picker-h` | QCF + kick | strike | A low turn with the leg out. The kick knocks meter out of the target, and Tithe takes it. |
| Whetted fang | `whetted-fang-l`, `whetted-fang-m`, `whetted-fang-h` | rise + punch | strike | A jump straight up with one claw high. On a hit, the fur stands up, and Tithe hits harder for a time. |
| Sheepskin | `sheepskin-l`, `sheepskin-m`, `sheepskin-h` | rise + kick | rush, grab on hit | A short lunge and a bite that holds. Tithe takes some meter and one special of the target. |

- Punch means LP, MP or HP. Kick means LK, MK or HK. The button gives the strength.
- Rise is the motion forward, down, down-forward.

### Throw

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Rag shake | `rag-shake` | LP + LK | grab | The jaws take the target by the collar, shake it three times and drop it. |

The throw needs a near target. It beats the guard.

### Hyper

| Move | Ids | Input | Type | What the body does |
|---|---|---|---|---|
| Lean season | `lean-season` | QCF + LP and MP | rush, grab on hit | Tithe runs low at the target. A hit holds the target. Then bite after bite comes, and the jaws throw the target. Each bite gives Tithe some health. |
| Midwinter marrow | `midwinter-marrow` | QCF + LK and MK | grab | The two paws take the target, and the jaws close on it. Ten slow bites take health and meter. |
| Hollowbelly howl | `hollow-belly-howl` | QCF + HP and HK | beam | The body leans back and breathes in. Then a long, cold howl comes from the open jaws. |

- Lean season is hyper 1 of the style, and it costs one bar.
- PROPOSED (task 0728): Midwinter marrow is hyper 2 and costs one bar. Hollowbelly howl is hyper 3 and costs two bars.
- The name Hollowbelly howl has 16 letters, because the move lists show 16 letters. The design wrote Hollow-belly howl.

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

Tithe has the normal body, so no scale changes the boxes.

The cancels are the cancels of the brawler (GDD, section 7), where a table does not say other:

- A ground normal cancels into the chain, a command normal, a special or the hyper.
- It does this on hit or on guard, from the first active frame to the last frame.
- An air normal cancels into the air chain on hit or on guard, and into a jump on hit.
- The window of an air normal is from the first active frame to frame 44.
- The launcher cancels into a jump on hit, in its recovery frames.
- A special cancels into the hyper on hit or on guard.
- The window of a special is from the first active frame to recovery frame 8.
- Sheepskin, the throw, the knockdown command normal and the hyper have no cancel.

### Ground normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Meter |
|---|---|---|---|---|---|---|
| `lean-jab` | `4 / 3 / 7` | `30` | `x 0.10 to 0.75, y 1.10 to 1.35, down 0.45` | `stun 13 (+4)` | `stun 8 (-1)` | `30` |
| `heel-nick` | `5 / 3 / 9` | `35` | `x 0.10 to 0.85, y 0.15 to 0.55` | `stun 14 (+3)` | `stun 9 (-2)` | `30` |
| `hungry-paw` | `6 / 4 / 12` | `50` | `x 0.10 to 0.95, y 1.05 to 1.40, down 0.45` | `stun 17 (+2)` | `stun 12 (-3)` | `50` |
| `gaunt-kick` | `7 / 4 / 14` | `55` | `x 0.10 to 1.05, y 0.70 to 1.10, down 0.10` | `stun 19 (+2)` | `stun 13 (-4)` | `50` |
| `famine-claw` | `9 / 5 / 18` | `80` | `x 0.10 to 1.10, y 1.00 to 1.55, down 0.40, depth 0.35` | `stun 22 (0)` | `stun 16 (-6)` | `70` |
| `winter-heel` | `11 / 5 / 20` | `95` | `x 0.10 to 1.25, y 0.95 to 1.60, down 0.35, depth 0.35` | `stun 24 (0)` | `stun 17 (-7)` | `70` |

### Air normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Meter |
|---|---|---|---|---|---|---|
| `sky-nick` | `4 / 6 / 4` | `30` | `x 0.00 to 0.75, y 0.60 to 1.00` | `stun 14` | `stun 10` | `30` |
| `lean-knee` | `5 / 6 / 4` | `35` | `x 0.00 to 0.80, y 0.30 to 0.80` | `stun 14` | `stun 10` | `30` |
| `hungry-swipe` | `6 / 6 / 5` | `50` | `x 0.00 to 0.85, y 0.50 to 1.00` | `stun 18` | `stun 13` | `50` |
| `gaunt-spin` | `7 / 6 / 5` | `55` | `x 0.00 to 0.95, y 0.25 to 0.75` | `stun 18` | `stun 13` | `50` |
| `famine-drop` | `8 / 6 / 6` | `75` | `x 0.00 to 0.90, y 0.30 to 1.10, depth 0.35` | `spike 40 / 1500 / 1500, knockdown` | `stun 16` | `70` |
| `winter-stamp` | `9 / 6 / 6` | `80` | `x 0.00 to 1.10, y -0.10 to 0.70, depth 0.35` | `spike 40 / 1500 / 1500, knockdown` | `stun 16` | `70` |

The frames and the damage are the ones of the air normals of the brawler. Then the air combo of the brawler works here too.

### Command normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Cancels | Meter |
|---|---|---|---|---|---|---|---|
| `hackle-raise` | `8 / 5 / 22` | `80` | `x 0.05 to 0.85, y 0.60 to 1.90, depth 0.35` | `launch 300 / 1300` | `stun 16 (-10)` | `jump, on hit, frames 14 to 35` | `70` |
| `hock-cut` | `10 / 5 / 24` | `75` | `x 0.05 to 1.25, y 0.00 to 0.35, depth 0.60` | `knockdown` | `stun 16 (-12)` | `none` | `70` |

### Hunger lunge

| Field | L | M | H |
|---|---|---|---|
| Frames | `9 / 10 / 20` | `10 / 13 / 22` | `11 / 16 / 24` |
| Self motion | `forward 600, frames 5 to 19` | `forward 650, frames 5 to 23` | `forward 700, frames 5 to 27` |
| Distance | `0.9 m` | `1.2 m` | `1.6 m` |
| Damage | `2 hits of 40` | `2 hits of 50` | `3 hits of 40` |
| Hit frames | `10 to 12, 16 to 19` | `11 to 13, 19 to 23` | `12 to 14, 18 to 20, 24 to 27` |
| Box | `x 0.10 to 1.00, y 0.60 to 1.40, down 0.10` | same | same |
| On hit | `stun 20. The last hit: knockdown` | same | same |
| On guard | `stun 14 (-9 after the last hit)` | `stun 14 (-12)` | `stun 14 (-13)` |
| Drain | `health: 300 permille of the damage of each hit` | same | same |
| Cancels | `hyper, frames 10 to 27` | `hyper, frames 11 to 31` | `hyper, frames 12 to 35` |
| Meter | `80 for each hit` | same | same |

The drain counts the damage after the damage scale. A guarded hit gives nothing.
A heavy lunge with no scale gives 36 health: 12 for each hit. Alone, it gives 34, because the scale takes a part of the third hit.

### Bone picker

| Field | L | M | H |
|---|---|---|---|
| Frames | `10 / 5 / 20` | `12 / 5 / 22` | `14 / 5 / 24` |
| Damage | `60` | `70` | `80` |
| Box | `x 0.10 to 1.40, y 0.20 to 0.90, depth 0.45` | same | same |
| On hit | `stun 22 (-2)` | `stun 24 (-2)` | `stun 26 (-2)` |
| On guard | `stun 15 (-9)` | `stun 15 (-11)` | `stun 15 (-13)` |
| Drain | `meter: 100 points` | `meter: 150 points` | `meter: 200 points` |
| Cancels | `hyper, frames 11 to 23` | `hyper, frames 13 to 25` | `hyper, frames 15 to 27` |
| Meter | `80, and the points of the drain` | same | same |

The target loses the points, and Tithe gets them. A target with less meter gives what it has.
One bar is 1000 points. So the heavy kick moves a fifth of a bar.
The box ended at 1.20 m at first. The full chain pushes the target to 1.57 m, so the kick missed it in combo 1.

### Whetted fang

| Field | L | M | H |
|---|---|---|---|
| Frames | `5 / 12 / 24` | `6 / 13 / 25` | `7 / 14 / 26` |
| Self motion | `first active frame: forward 150, up 810` | `forward 150, up 945` | `forward 150, up 1080` |
| Ends on landing | `yes` | same | same |
| Damage | `70` | `85` | `100` |
| Box | `x 0.00 to 0.75, y 0.60 to 1.80` | same | same |
| On hit | `launch 200 / 1296, then the target lies` | same | same |
| On guard | `stun 14` | same | same |
| Buff, on hit | `damage 1100 permille, 360 ticks` | `damage 1150 permille, 420 ticks` | `damage 1200 permille, 480 ticks` |
| Buff, speed | `walk and dash 1100 permille` | same | same |
| Cancels | `hyper, from the first active frame to 8 frames after the landing` | same | same |
| Meter | `80` | same | same |

The speeds are the ones of the rising fang of the brawler. The move starts 1 tick later, and the damage is 20 to 30 lower.
It has no safe frames. So it is an answer to a jump, and not a way out of pressure.
The hyper is a ground move. So the cancel works after the landing only.

### Sheepskin

| Field | L | M | H |
|---|---|---|---|
| Frames | `10 / 6 / 24` | `12 / 6 / 26` | `14 / 6 / 28` |
| Self motion | `forward 500, frames 5 to 16` | `forward 600, frames 5 to 18` | `forward 700, frames 5 to 20` |
| Distance | `0.6 m` | `0.8 m` | `1.1 m` |
| Strike | `damage 30, stun 20, with the grab flag` | same | same |
| Box | `x 0.20 to 0.95, y 0.30 to 1.40` | same | same |
| Hold | `30 ticks. The attacker waits` | same | same |
| Hold hits | `2 hits of 20, on the hold ticks 10 and 20` | same | same |
| End | `throw 300 / 700` | same | same |
| Drain | `meter: 40 points for each hit` | same | same |
| Buff, when the hold starts | `borrow, slot 0, 480 ticks` | `borrow, slot 1, 600 ticks` | `borrow, slot 2, 720 ticks` |
| On guard | `stun 14 (-15)` | `stun 14 (-17)` | `stun 14 (-19)` |
| Cancels | `none` | same | same |
| Meter | `80 for each hit` | same | same |

It does 70 damage before the scale, and 68 with it. It takes 120 meter points. The target lands about 1.4 m away and lies.
While the buff runs, the input `rise + kick` does not give this move. It gives the special that the style of the target lends.
LK gives the light record of that special, MK the medium record and HK the heavy record.
A target in the air takes only the strike. Then no hold starts, and no borrow starts.

### Rag shake (throw)

| Field | Value |
|---|---|
| Frames | `5 / 1 / 24` |
| Range | `0.75, depth 0.30` |
| Damage | `40, then 3 hold hits of 20` |
| Hold | `30 ticks, hits on the hold ticks 8, 16 and 24` |
| End | `throw 450 / 750` |
| Drain | `meter: 30 points for each hit` |
| Meter | `50 for each hold hit` |

It does 100 damage before the scale, and 94 with it. The throw of the fox does 100 in one hit.
It takes 120 meter points. The hold is longer than the recovery, so the attacker waits for it.

### Lean season (hyper)

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this section (task 0725). The hyper is a beatdown.

| Field | Value |
|---|---|
| Frames | `8 / 22 / 30, after a freeze of 30 ticks` |
| Cost | `1 bar` |
| Self motion | `forward 1100, frames 9 to 30` |
| Distance | `2.42 m` |
| Strike | `damage 30, stun 30, push 0, with the grab flag, frames 9 to 30` |
| Box | `x 0.10 to 1.20, y 0.40 to 1.60, down 0.20, reach 2 planes` |
| Hold | `48 ticks. The attacker waits. Pull in 4 ticks to x 0.60` |
| Hold hits | `8 hits of 30, one hit every 5 ticks from the hold tick 6` |
| End | `throw 400 / 900` |
| On guard | `the run ends, stun 22 (-8), chip 3` |
| Drain | `health: 250 permille of the damage of each hit` |
| Cancels | `none` |
| Meter | `0` |

It does 270 damage alone, and the drain gives back 63 health. The hyper of the brawler does 289 (measured in the core).
In a combo, all its hits use the scale of its first hit.
A guard stops the run at once, and no hold comes. The recovery starts 17 ticks after the guard.
A miss gives the full run and the full recovery, with no bite and no health.
The whole move takes 133 ticks on a near target, and 154 ticks at most. Before task 0725 it took 226 ticks. With its longest run, it is the longest move of the style.
So the full ground combo is one status of less than 240 ticks. The bot plays it in 191 ticks.

### Midwinter marrow (hyper 2)

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this table (task 0728).

| Field | Value |
|---|---|
| Frames | `8 / 1 / 34, after a freeze of 30 ticks` |
| Cost | `1 bar` |
| Range | `1.10, each plane` |
| Targets | `on the ground` |
| Damage | `40, then 10 hold hits of 28` |
| Hold | `64 ticks. The attacker waits. Pull in 4 ticks to x 0.60` |
| Hold hits | `one hit every 6 ticks from the hold tick 6` |
| End | `throw 300 / 700` |
| Drain | `health: 400 permille of the damage of each hit. Meter: 20 points for each hit` |
| Cancels | `none` |
| Meter | `0, and the points of the drain` |

It does 320 damage alone. The drain gives back 126 health and takes 220 meter points.
The whole move takes 137 ticks on a near target.
The guard does not stop it. A miss has 34 ticks of recovery, and it drains nothing.

### Hollowbelly howl (hyper 3)

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this table (task 0728).

| Field | Value |
|---|---|
| Frames | `14 / 48 / 36, after a freeze of 45 ticks` |
| Cost | `2 bars` |
| Damage | `12 hits of 36` |
| Hit rhythm | `one hit every 4 ticks` |
| Box | `x 0.20 to 5.20, y 0.20 to 1.60, each plane` |
| On hit | `stun 18, push 60` |
| On guard | `stun 14, with chip damage for each hit and no drain` |
| Drain | `health: 200 permille of the damage of each hit. Meter: 25 points for each hit` |
| Cancels | `none` |
| Meter | `0, and the points of the drain` |

It does 432 damage alone. The drain gives back 84 health and takes 300 meter points.
The whole move takes 143 ticks.

### Values from like moves

The first design did not give these values. The data has the value of a like move:

| Value | Data | Like move |
|---|---|---|
| Push of the two command normals and Whetted fang | `300` | Sky upper, Tail sweep and Rising fang |
| Push of Hunger lunge | `240`, and `360` for the last hit | Dash kicks |
| Push of Bone picker | `540` | Crescent tail |
| Push of Sheepskin | `0` | Long haul |
| Push of Lean season | `0` | Bramble frenzy |
| Hit stun of the two air finishers | `20` | Hammer fist and Drop kick |
| Hit stun of a hit with a launch or a knockdown on the ground | `0` | The moves of the brawler |
| Pull of the holds of Sheepskin, Rag shake and Lean season | `4 ticks, to 0.60 m` | Long haul |

### Balance against the brawler

- The full ground chain does `345` damage before the damage scale. The brawler does `360`. The difference is `-4.2` percent.
- The fastest normal has a startup of `4`, so its first active frame is `5`.
- The chain is 15 damage below the chain of the brawler. The frames of the six normals are the frames of the brawler.
- The light normals are -1 and -2 on guard. The heavy normals are -6 and -7.
- The reach is 5 to 10 cm shorter than the reach of the brawler, on four of the six normals.
- The style has less damage than the brawler and no shot. The drains and the borrow must pay for that.
- A playtest must look at the meter first. The style gets meter from its hits and from the opponent.

## 5. Signature mechanics

Each mechanic is a general rule with data. No rule names a move, a style or a fighter (CLAUDE.md, rule 8).
A rule with the word NEW is not in the core. `CORE-RULES.md` has its fields, its events and its tests.

### 5.1 The drain

- A move can have drain data. Each hit of the move that the target does not guard does the drain.
- A health drain gives the attacker a part of the damage of the hit, up to its full health.
- A meter drain takes points from the target and gives them to the attacker.
- Core: it has this now: rule 10, `MoveSchema.drain` (task 0614).
- Moves: Hunger lunge, Bone picker, Sheepskin, Rag shake, Lean season, Midwinter marrow and Hollowbelly howl.

### 5.2 The timed buff

- A move can give its fighter a buff for a set time. A fighter has one buff at a time.
- The buff starts on the first active frame, on a hit, or when a hold starts. The data says which.
- A buff can scale the damage of the fighter, and it can scale its walk and its dash.
- Core: it has this now: rule 8, `MoveSchema.buff` (task 0611).
- Moves: Whetted fang and Sheepskin.

### 5.3 The borrow

- Each style can name three moves that it lends: a light, a medium and a heavy record of one special.
- A buff can have the borrow flag. It stores the style of the target of the move.
- While the buff runs, the input of the move with the flag gives the lent move of that style.
- Core: it has this now: rule 11, `buff.borrow` and `StyleSchema.lends` (task 0614).
- Moves: Sheepskin.

### 5.4 A grab on hit

- A strike or a rush can start a hold when it hits. The guard stops it, and a chain can cancel into it.
- Core: it has this now: `HitSchema.grabs` and `GrabSchema.attackerWaits`.
- Moves: Sheepskin and Lean season.

### What each style lends

PROPOSED: one special for each style. The lent move plays with the body of the fighter that borrows it.
The data is `lends` in `content/styles.json` (task 0614). The row of `leech` is in the content too.

| Style | Lent moves | What the borrow gives |
|---|---|---|
| `brawler` | `fox-fire-l`, `fox-fire-m`, `fox-fire-h` | A shot. Tithe gets the range that it does not have. |
| `feral` | `thicket-ram-l`, `thicket-ram-m`, `thicket-ram-h` | A long rush. |
| `ooze` | `slab-drop-l`, `slab-drop-m`, `slab-drop-h` | A hop over low attacks. |
| `tendril` | OPEN for Bruno | It lends nothing now, so no borrow starts against it. Its specials are Undertow line, Bulkhead shove, Kelp helix and Eddy wheel. |
| `beamtech` | `lumen-lance-l`, `lumen-lance-m`, `lumen-lance-h` | A beam. |
| `bruiser` | `creeping-fault-l`, `creeping-fault-m`, `creeping-fault-h` | The quake along the floor. |
| `grappler` | `long-haul-l`, `long-haul-m`, `long-haul-h` | A second rush that grabs on hit. |
| `shadow` | `eventide-step-l`, `eventide-step-m`, `eventide-step-h` | The teleport. |
| `leech` | `bone-picker-l`, `bone-picker-m`, `bone-picker-h` | The mirror match: the meter drain. |

## 6. Combos

The test `tests/content-leech.test.ts` plays each combo in the core with real inputs. Each one connects when each press comes 0 to 3 ticks after the first possible tick.

- The dummy stands and does not guard.
- A test passes when one `combo_ended` event shows the hits and the damage of the result line.
- The damage uses the scale of `rules.hit`: 100, 100, 90, 80 percent and so on, down to 30.
- The move line gives the move ids in the order of the hits.

### Combo 1: the chain into the meter drain

- Start: 0.6 m from the dummy.
- Inputs: `LP, LK, MP, MK, HP, HK, QCF + HK`
- Moves: `lean-jab`, `heel-nick`, `hungry-paw`, `gaunt-kick`, `famine-claw`, `winter-heel`, `bone-picker-h`
- Result: `7` hits and `307` damage with the damage scale. The sum before the scale is `425`.
- Each hit: `30, 35, 45, 44, 56, 57, 40`.
- Why it connects: the hit stun of Winter heel is 24, and the heavy Bone picker starts in 14. Its box reaches the target at 1.57 m.
- The last hit takes 200 meter points from the dummy. Give the dummy a full bar first.
- The events: one `drained` event with 200 meter, and one `meter_changed` for each fighter with the cause `drain`.

### Combo 2: the chain into the borrow

- Start: 0.6 m from the dummy. The dummy has the brawler style.
- Inputs: `MP, MK, HP`, then `forward, down, down-forward + LK`
- Moves: `hungry-paw`, `gaunt-kick`, `famine-claw`, `sheepskin-l` (3 hits)
- Result: `6` hits and `227` damage with the damage scale. The sum before the scale is `255`.
- Each hit: `50, 55, 72, 24, 14, 12`.
- Why it connects: the hit stun of Famine claw is 22, and the light move starts in 10.
- The events: one `grab_connected`, then one `buff_started` with 480 ticks.
- Then the same motion with `HK` gives `fox-fire-h`: one `move_started` and one `projectile_spawned` with Tithe as the owner.
- After 480 ticks, one `buff_ended` comes, and the motion gives `sheepskin-h` again.

### Combo 3: the lunge into the hyper

- Start: 0.6 m from the dummy, with one bar or the refill meter.
- Inputs: `LP, LK, MP, MK, HP, HK, QCF + LP, QCF + LP and MP`
- Moves: `lean-jab`, `heel-nick`, `hungry-paw`, `gaunt-kick`, `famine-claw`, `winter-heel`, `hunger-lunge-l`, `lean-season` (9 hits)
- Result (PROPOSED): `16` hits and `422` damage with the damage scale. The sum before the scale is `655`.
- Each hit: `30, 35, 45, 44, 56, 57, 20`, then 9 hits of `15`.
- Why it connects: the first hit of the lunge gives 20 ticks of stun, and the hyper starts in 8.
- Cancel after the first hit of the lunge. The second hit is a knockdown, and nothing hits a target that lies.
- The drain gives back `33` health. It takes 300 permille of the lunge hit and 250 permille of each hyper hit, after the scale.

### Air route

- Start: 0.6 m from the dummy.
- Inputs: `forward + HP, JMP, LP, LK, MP, MK, JMP, LK, MK, HP`, then `LP` on the ground
- Moves: `hackle-raise`, follow jump, `sky-nick`, `lean-knee`, `hungry-swipe`, `gaunt-spin`, double jump, `lean-knee`, `gaunt-spin`, `famine-drop`, `lean-jab`
- Result: `9` hits and `306` damage with the damage scale. The sum before the scale is `445`.
- Each hit: `80, 30, 31, 40, 38, 21, 27, 30, 9`.
- This is the route of the brawler: launcher, follow jump, four air normals, double jump, two air normals, spike, bounce.
- The air normals have the frames and the damage of the brawler. So the proof of the brawler route is the model.

### Signature test

The buff of Whetted fang is not in a combo, because its hit ends with a target that lies. Test it alone:

- Start: 0.5 m from the dummy. Input: `forward, down, down-forward + HP`.
- Result: one hit of 100, and one `buff_started` with 480 ticks.
- Then combo 1 in the buff time: each hit does 1200 permille of its damage before the scale. The combo does `367` damage.
- The same combo with no buff does `307` damage.
- A guarded Whetted fang gives no `buff_started`.
