# Style `bruiser`: design

**Proposal, not confirmed by Bruno.** PROPOSED: each name and each number in this file. A playtest must tune the numbers.

- The style id is `bruiser`. PROPOSED: keep the id of the task.
- `CORE-RULES.md` in this folder has the new core rules. This file names them by their number.
- A style must fit each species. So no move name uses a part that only one species has.
- Each move name is new. No name, pose or effect comes from another game.

Archetype: armored heavy hitter with ground quakes and a leap.

## 1. Identity

- **How it wins:** It walks through weak hits and lands one heavy blow. Three heavy hits take a third of a health bar.
- **Strong points:** The highest damage for each hit. Armor on the body and on three moves. A quake along the floor. A leap over low attacks.
- **Weak points:** The slowest normals of the bipeds. A slow walk and a low jump. A large body that each attack finds. Throws and heavy hits stop it.

## 2. The fighter

| Item | Value |
|---|---|
| Name | Scoria (PROPOSED) |
| Fighter id | `dragon` |
| Species | `dragon` |
| Body type | `large` |
| Body plan | `biped` |
| Style | `bruiser` |
| Health | `1100`. The fox has `1000`. |
| Boxes | The boxes of the fox. The large body scale makes them 1.25 times larger. |

The body is 2.13 m tall and 0.63 m wide after the scale. The health is only 10 percent higher, because the armor already keeps Scoria in its moves.

### Movement, relative to the fox

| Value | Fox | Scoria | Reason |
|---|---|---|---|
| Walk along the stage | `400` | `300` | A heavy body. The opponent decides the distance. |
| Walk in depth | `267` | `200` | The same part of the walk. |
| Dash | `917` for `18` ticks | `780` for `18` ticks | A dash of 1.4 m. The fox dashes 1.65 m. |
| Back dash | `800` for `14` ticks, safe `6` | `650` for `14` ticks, safe `4` | It does not escape. It guards or it takes the hit. |
| Jump, up | `1188` | `1100` | A jump of 1.1 m. The leap special is the way over a shot. |
| Jump, along the stage | `400` | `340` | A shorter jump. |
| Air dash | none | none | No air movement. |
| Body armor | none | light and medium hits | The large body: `hit.armor` of `rules.json`. |

Speeds are in tenths of a millimetre for each tick.

## 3. Move list

The list has 31 records. It has the shape of the brawler list.

- One special uses the charge motion. One special is a shot along the floor.
- The charge needs GRD, because back without GRD turns the fighter (GDD, section 7).

### Normals

The chain order is LP, LK, MP, MK, HP, HK, on the ground and in the air.

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Stone knuckle | `stone-knuckle` | LP | strike | The lead fist pushes out a short way, with the shoulder behind it. |
| Pebble kick | `pebble-kick` | LK | strike | The front foot kicks low, as at a small stone. |
| Shale palm | `shale-palm` | MP | strike | The open paw comes down flat on the chest of the target. |
| Ridge kick | `ridge-kick` | MK | strike | The knee rises, and the shin pushes into the body of the target. |
| Boulder swing | `boulder-swing` | HP | strike | Both arms swing level, like one heavy stone on a rope. |
| Landslip kick | `landslip-kick` | HK | strike | The body leans back, and the rear leg sweeps forward low and wide. |
| Air knuckle | `air-knuckle` | LP in the air | strike | One fist pushes straight forward. |
| Scree knee | `scree-knee` | LK in the air | strike | One knee pushes forward under the body. |
| Shale chop | `shale-chop` | MP in the air | strike | The edge of the paw cuts down and forward. |
| Ridge stamp | `ridge-stamp` | MK in the air | strike | One foot stamps forward and down. |
| Boulder drop | `boulder-drop` | HP in the air | strike | Both fists lock and come down as one. A spike. |
| Crater stomp | `crater-stomp` | HK in the air | strike | Both feet pull up and then stamp straight down. A spike. |

### Command normals

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Crust lifter | `crust-lifter` | forward + HP | strike | The fist comes up from the floor to the sky. The launcher. |
| Tremor stomp | `tremor-stomp` | forward + HK | strike | One foot stamps the floor, and a short shock runs out along it. Knockdown. |

### Specials

| Move | Ids | Input | Type | What the body does |
|---|---|---|---|---|
| Rubble run | `rubble-run-l`, `rubble-run-m`, `rubble-run-h` | charge + punch | rush | The head goes down, and the whole body runs through the target. |
| Standing stone | `standing-stone-l`, `standing-stone-m`, `standing-stone-h` | QCF + punch | strike | Both fists rise slowly over the head, and then they come down like a pillar. |
| Creeping fault | `creeping-fault-l`, `creeping-fault-m`, `creeping-fault-h` | QCF + kick | projectile | One foot stamps, and a crack runs forward along the floor. |
| Tumbling crag | `tumbling-crag-l`, `tumbling-crag-m`, `tumbling-crag-h` | rise + kick | rush | A short crouch, a high leap, and then the whole body lands on the target. |

- Punch means LP, MP or HP. Kick means LK, MK or HK. The button gives the strength.
- Rise is the motion forward, down, down-forward.
- Charge is the motion back, then forward. The player holds back for 40 ticks, with GRD held.

### Throw

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Quarry toss | `quarry-toss` | LP + LK | grab | One paw lifts the target, and both paws throw it down the stage. |

The throw needs a near target. It beats the guard.

### Hyper

| Move | Ids | Input | Type | What the body does |
|---|---|---|---|---|
| Bedrock breaker | `bedrock-breaker` | QCF + LP and MP | strike | Both fists hit the floor four times, and rock flies up around the body. |
| Caldera vent | `caldera-vent` | QCF + LK and MK | beam | The body leans back and breathes in. Then a hot blast comes from the mouth. |
| Summit collapse | `summit-collapse`, `summit-collapse-2` | QCF + HP and HK | strike, a series | A leap straight up takes the target along. Both fists come down with the body, and a ring runs out along the floor. |

- Bedrock breaker is hyper 1 of the style, and it costs one bar.
- PROPOSED (task 0727): Caldera vent is hyper 2 and costs one bar. Summit collapse is hyper 3 and costs two bars.
- The list has Caldera vent first. The bots take the first hyper of the list, and only this one fits in the full ground combo.
- The second part of Summit collapse has no input of its own. The first part goes into it.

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
- PROPOSED (task 0604): the push of the other moves. The task took the values of moves that are like them:
  - `300`: the two command normals and Standing stone.
  - `240`: a hit of Rubble run. Its last hit has `360`.
  - `360`: Creeping fault and Tumbling crag.
  - `60`: each hit of the hyper.
- The push of a hit with a launch counts only on a guard and against armor.

Scoria has the large body. The core multiplies each box of a strike, a rush and a beam by 1.25.
The tables show the data before the scale. The box of a shot and the range of a grab have no scale.

The cancels are the cancels of the brawler (GDD, section 7), where a table does not say other:

- A ground normal cancels into the chain, a command normal, a special or the hyper.
- It does this on hit or on guard, from the first active frame to the last frame.
- An air normal cancels into the air chain on hit or on guard, and into a jump on hit.
- The window of an air normal is from the first active frame to frame 44.
- The launcher cancels into a jump on hit, in its recovery frames.
- A special cancels into the hyper on hit or on guard.
- The window of a special is from the first active frame to recovery frame 8.
- The throw, the knockdown command normal and the hyper have no cancel.

### Ground normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Meter |
|---|---|---|---|---|---|---|
| `stone-knuckle` | `6 / 3 / 9` | `40` | `x 0.10 to 0.75, y 1.00 to 1.30, down 0.50` | `stun 16 (+5)` | `stun 10 (-1)` | `30` |
| `pebble-kick` | `7 / 3 / 10` | `45` | `x 0.10 to 0.85, y 0.10 to 0.50` | `stun 17 (+5)` | `stun 10 (-2)` | `30` |
| `shale-palm` | `8 / 4 / 14` | `65` | `x 0.10 to 0.95, y 0.95 to 1.35, down 0.45` | `stun 20 (+3)` | `stun 13 (-4)` | `50` |
| `ridge-kick` | `9 / 4 / 16` | `75` | `x 0.10 to 1.05, y 0.60 to 1.05, down 0.10` | `stun 22 (+3)` | `stun 14 (-5)` | `50` |
| `boulder-swing` | `12 / 5 / 21` | `100` | `x 0.10 to 1.10, y 0.90 to 1.50, down 0.40, depth 0.40` | `stun 25 (0)` | `stun 17 (-8)` | `70` |
| `landslip-kick` | `14 / 5 / 23` | `110` | `x 0.10 to 1.20, y 0.20 to 1.00, depth 0.40` | `stun 27 (0)` | `stun 18 (-9)` | `70` |

### Air normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Meter |
|---|---|---|---|---|---|---|
| `air-knuckle` | `5 / 6 / 5` | `35` | `x 0.00 to 0.70, y 0.60 to 1.00` | `stun 14` | `stun 10` | `30` |
| `scree-knee` | `6 / 6 / 5` | `40` | `x 0.00 to 0.75, y 0.30 to 0.80` | `stun 14` | `stun 10` | `30` |
| `shale-chop` | `7 / 6 / 6` | `60` | `x 0.00 to 0.85, y 0.50 to 1.00` | `stun 18` | `stun 13` | `50` |
| `ridge-stamp` | `8 / 6 / 6` | `65` | `x 0.00 to 0.95, y 0.20 to 0.70` | `stun 18` | `stun 13` | `50` |
| `boulder-drop` | `9 / 6 / 7` | `90` | `x 0.00 to 0.90, y 0.30 to 1.10, depth 0.35` | `spike 40 / 1500 / 1500, knockdown` | `stun 16` | `70` |
| `crater-stomp` | `10 / 6 / 7` | `95` | `x -0.10 to 1.00, y -0.20 to 0.60, depth 0.40` | `spike 40 / 1500 / 1500, knockdown` | `stun 16` | `70` |

Each air normal starts 1 tick later than the one of the brawler. So the air route is shorter (section 6).

### Command normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Cancels | Meter |
|---|---|---|---|---|---|---|---|
| `crust-lifter` | `11 / 5 / 26` | `95` | `x 0.05 to 0.90, y 0.50 to 1.90, depth 0.35` | `launch 300 / 1300` | `stun 17 (-13)` | `jump, on hit, frames 17 to 42` | `70` |
| `tremor-stomp` | `13 / 5 / 28` | `90` | `x 0.05 to 1.60, y 0.00 to 0.30, depth 0.80` | `knockdown` | `stun 17 (-15)` | `none` | `70` |

The tremor stomp is a ground quake with a strike box: low, long and wide in the belt. A target in the air is over it.

### Rubble run

| Field | L | M | H |
|---|---|---|---|
| Frames | `12 / 14 / 26` | `14 / 18 / 28` | `16 / 22 / 30` |
| Self motion | `forward 700, frames 5 to 26` | `forward 800, frames 5 to 32` | `forward 900, frames 5 to 38` |
| Distance | `1.5 m` | `2.2 m` | `3.1 m` |
| Damage | `2 hits of 60` | `2 hits of 70` | `3 hits of 60` |
| Hit frames | `13 to 16, 21 to 24` | `15 to 18, 25 to 28` | `17 to 20, 26 to 29, 35 to 38` |
| Box | `x 0.20 to 1.00, y 0.30 to 1.50, depth 0.35` | same | same |
| On hit | `stun 20. The last hit: knockdown` | same | same |
| On guard | `stun 16 (-15 after the last hit)` | `stun 16 (-19)` | `stun 16 (-17)` |
| Armor | `1 hit, frames 5 to 26` | `1 hit, frames 5 to 32` | `2 hits, frames 5 to 38` |
| Armor strengths | `light, medium, heavy, special` | same | same |
| Cancels | `hyper, frames 13 to 34` | `hyper, frames 15 to 40` | `hyper, frames 17 to 46` |
| Meter | `80 for each hit` | same | same |

The move armor (rule 1) takes a heavy hit or a special, and the run goes on. A throw stops the run.
Scoria guards for the time of the charge. So the move is a counter: guard first, then run through.

### Standing stone

| Field | L | M | H |
|---|---|---|---|
| Frames | `18 / 6 / 30` | `22 / 6 / 32` | `26 / 6 / 34` |
| Damage | `120` | `135` | `150` |
| Box | `x 0.10 to 1.30, y 0.40 to 1.70, depth 0.45` | same | same |
| On hit | `launch 700 / 700, then the target lies` | same | same |
| On guard | `stun 20 (-15)` | `stun 20 (-17)` | `stun 20 (-19)` |
| Armor | `1 hit, frames 4 to 24` | `2 hits, frames 4 to 28` | `3 hits, frames 4 to 32` |
| Armor strengths | `light, medium, heavy, special` | same | same |
| Cancels | `hyper, frames 19 to 32` | `hyper, frames 23 to 36` | `hyper, frames 27 to 40` |
| Meter | `80` | same | same |

It is the heaviest single hit of the roster. The startup is the cost: 18 to 26 ticks.
The armor takes the attack of the opponent, and the fists end the exchange. A throw or a jump back beats it.

### Creeping fault

| Field | L | M | H |
|---|---|---|---|
| Frames | `16 / 1 / 26` | `18 / 1 / 28` | `20 / 1 / 30` |
| Damage | `70` | `80` | `90` |
| Shot speed | `600` | `750` | `900` |
| Shot life | `30 ticks` | `36 ticks` | `42 ticks` |
| Distance | `1.8 m` | `2.7 m` | `3.8 m` |
| Shot start | `x 0.60, y 0.00` | same | same |
| Shots in the room | `1 for each record` | same | same |
| Box of the shot | `0.50 long, 0.40 high, depth 0.50` | same | same |
| On hit | `knockdown` | same | same |
| On guard | `stun 14, chip 7` | `stun 14, chip 8` | `stun 14, chip 9` |
| Cancels | `hyper, frames 17 to 25` | `hyper, frames 19 to 27` | `hyper, frames 21 to 29` |
| Meter | `80` | same | same |

The quake is a projectile with a low box. It hits a target on the floor, and a jump goes over it.
It gives the slow body a reason for the opponent to jump. The launcher and the leap wait for that jump.

### Tumbling crag

| Field | L | M | H |
|---|---|---|---|
| Frames | `25 / 17 / 24` | `27 / 19 / 26` | `29 / 21 / 28` |
| Self motion | `frame 9: forward 350, up 900` | `frame 9: forward 550, up 1000` | `frame 9: forward 750, up 1100` |
| Distance | `1.2 m` | `2.1 m` | `3.1 m` |
| Ends on landing | `yes` | same | same |
| Damage | `120` | `140` | `160` |
| Box | `x -0.40 to 0.80, y -0.30 to 0.60, depth 0.45` | same | same |
| On hit | `knockdown` | same | same |
| On guard | `stun 18 (-6 at best)` | `stun 18 (-8 at best)` | `stun 18 (-10 at best)` |
| Cancels | `hyper, from the first active frame to 8 frames after the landing` | same | same |
| Meter | `80` | same | same |

The body leaves the floor on frame 9. The active frames are the fall. The recovery starts at the landing.
The core has this shape now: the slab drop of the ooze style is a rush that ends on landing.
In the air, the body armor still takes light and medium hits. A heavy hit from below stops the leap.
The hyper is a ground move, so the cancel works after the landing only. On guard, it covers the recovery.
The heavy leap goes over a target that is near. It is the leap for a target about 2 m away.

### Quarry toss (throw)

| Field | Value |
|---|---|
| Frames | `7 / 1 / 28` |
| Range | `0.85, depth 0.30` |
| Damage | `120` |
| Hold (PROPOSED) | `24 ticks. Pull in 4 ticks to x 0.60` |
| End | `throw 400 / 700` |
| Meter | `50` |

PROPOSED: the target stands 0.75 m in front of Scoria in the hold, because the body scale multiplies the place. It lands about 1.8 m away and lies. The throw of the fox does 100 damage.
The body scale does not change the range of a grab. The range is the true distance between the two fighters.

### Bedrock breaker (hyper)

| Field | Value |
|---|---|
| Frames | `12 / 28 / 40, after a freeze of 30 ticks` |
| Cost | `1 bar` |
| Damage | `3 hits of 75, then 105` |
| Hit frames | `13 to 15, 21 to 23, 29 to 31, 37 to 40` |
| Box | `x 0.00 to 2.60, y 0.00 to 2.40, depth 0.90` |
| On hit | `launch 0 / 900. The last hit: launch 500 / 1100, then the target lies` |
| On guard | `stun 18, chip 7 for each hit, 10 for the last hit` |
| Armor | `3 hits, frames 1 to 40` |
| Armor strengths | `light, medium, heavy, special` |
| Cancels | `none` |
| Meter | `0` |

It does 330 damage alone. The hyper of the brawler does 289 (measured in the core).
The box is 3.25 m long after the body scale. It does not reach across the room, as a beam does.

### Caldera vent (hyper 2)

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this table (task 0727).

| Field | Value |
|---|---|
| Frames | `14 / 44 / 36, after a freeze of 30 ticks` |
| Cost | `1 bar` |
| Damage | `11 hits of 27, one each 4 ticks` |
| Box of the beam | `x 0.30 to 4.50, y 0.40 to 1.30, each plane` |
| On hit | `stun 18` |
| On guard | `stun 14, with chip damage for each hit` |
| Armor | `none. The body armor takes light and medium hits` |
| Cancels | `none` |
| Meter | `0` |

It does 297 damage alone. The beam reaches 5.6 m after the body scale.
A light hit on Scoria does not end the beam, because the body armor takes it. A heavy hit ends the beam.

### Summit collapse (hyper 3)

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this table (task 0727).

| Field | Part 1: the leap | Part 2: the landing |
|---|---|---|
| Frames | `10 / 8 / 1, after a freeze of 45 ticks` | `2 / 16 / 40` |
| Cost | `2 bars` | `none` |
| Self motion | `frame 11: up 1296` | `none` |
| Ends on landing | `yes, and part 2 starts` | `no` |
| Damage | `70` | `240, then the ring: 160` |
| Hit frames | `11 to 18` | `3 to 5, ring 16 to 18` |
| Box | `x -0.80 to 0.80, y 0.00 to 1.60, each plane` | `x -1.60 to 1.60, y 0.00 to 2.40. Ring: x -4.00 to 4.00, y 0.00 to 0.70. Each plane` |
| On hit | `launch 0 / 1600, knockdown` | `spike 0 / 2000 / 800. Ring: launch 400 / 900, knockdown` |
| On guard | `stun 18` | `stun 18` |
| Safe frames | `1 to 40, against strikes` | `none` |
| Armor | `none` | `3 hits, frames 1 to 18: light, medium, heavy, special` |
| Cancels | `none` | `none` |
| Meter | `0` | `0` |

It does 470 damage alone. The three hits connect on a target 0.6 m away.
The ring reaches 5 m to each side after the body scale. It hits a target 3.5 m behind. A target at the top of a jump is over it.

### Balance against the brawler

- The full ground chain does `435` damage before the damage scale. The brawler does `360`. The difference is `+20.8` percent.
- The fastest normal has a startup of `6`, so its first active frame is `7`.
- The chain is over the limit of 15 percent on purpose. The archetype is the heavy hitter.
- The cost is time: each ground normal starts 2 to 3 ticks later than the one of the brawler.
- The light normals are -1 and -2 on guard. The heavy normals are -8 and -9.
- After the scale, the light punch reaches 0.94 m and the heavy kick 1.50 m.
- The body armor of task 0413 changes this balance. A playtest of the two together must come before a tune.

## 5. Signature mechanics

Each mechanic is a general rule with data. No rule names a move, a style or a fighter (CLAUDE.md, rule 8).
A rule with the word NEW is not in the core. `CORE-RULES.md` has its fields, its events and its tests.

### 5.1 Body armor

- A fighter with the large body type takes a light or a medium hit with no interrupt.
- The hit does its damage, and the combo counts it.
- Core: it has this now: `hit.armor` of `rules.json` (task 0413).
- Moves: none. It is a rule of the body type of Scoria.

### 5.2 Move armor

- A move can have armor frames. In these frames, the move takes a set number of hits with no interrupt.
- The data names the strengths that the armor takes. A grab is not a hit, so a throw beats the armor.
- Core: it has this now: rule 1, `MoveSchema.armor` (task 0603).
- Moves: Rubble run, Standing stone, Bedrock breaker and the second part of Summit collapse.

### 5.3 The charge motion

- A move can need the stick back for a set time, and then forward with the button.
- Core: it has this now: the value `charge` of `MOTIONS`, and `rules.input.chargeTicks` (40).
- Moves: Rubble run. The two drivers have a plan for the motion. The key driver got it in task 0604.
- After a full charge, a quick QCF + punch gives Rubble run and not Standing stone. Rubble run comes first in the style list.

### 5.4 The ground quake

- A quake is a hit box that is low, long and wide in the belt.
- It is a strike, or it is a projectile that goes along the floor.
- Core: it has this now: `HitSchema.box` and `MoveSchema.projectile`.
- Moves: Tremor stomp and Creeping fault.

### 5.5 The leap

- A ground move can leave the floor with a speed up. Its active frames end at the landing.
- Core: it has this now: `MoveSchema.selfMotion` with `vy`, and `MoveSchema.endsOnLanding`.
- Moves: Tumbling crag and Summit collapse.

## 6. Combos

`tests/content-bruiser.test.ts` plays each combo in the core with exact inputs (task 0604). No bot played them yet.

- The combos 1 to 3 connect when each press comes 0 to 3 ticks after the first possible tick.
- The air route connects at 0 to 2 ticks. At 3 ticks, the target falls under Boulder drop.

- The dummy stands and does not guard.
- A test passes when one `combo_ended` event shows the hits and the damage of the result line.
- The damage uses the scale of `rules.hit`: 100, 100, 90, 80 percent and so on, down to 30.
- The move line gives the move ids in the order of the hits.

### Combo 1: the chain into the pillar

- Start: 0.7 m from the dummy.
- Inputs: `LP, LK, MP, MK, HP, HK, QCF + LP`
- Moves: `stone-knuckle`, `pebble-kick`, `shale-palm`, `ridge-kick`, `boulder-swing`, `landslip-kick`, `standing-stone-l`
- Result: `7` hits and `399` damage with the damage scale. The sum before the scale is `555`.
- Each hit: `40, 45, 58, 60, 70, 66, 60`.
- Why it connects: the hit stun of Landslip kick is 27, and the light Standing stone starts in 18.
- The box of Standing stone reaches 1.6 m after the scale. So the push of the chain does not matter.

### Combo 2: the pillar into the hyper

- Start: 0.7 m from the dummy, with one bar or the refill meter.
- Inputs: `MK, HP, HK, QCF + LP, QCF + LP and MP`
- Moves: `ridge-kick`, `boulder-swing`, `landslip-kick`, `standing-stone-l`, `bedrock-breaker` (4 hits)
- Result: `8` hits and `599` damage with the damage scale. The sum before the scale is `735`.
- Each hit: `75, 100, 99, 96, 52, 52, 52, 73`.
- Why it connects: Standing stone launches the target, and the hyper cancels Standing stone in the frames 19 to 32.
- The box of the hyper is 3 m high after the scale, so it holds a target in the air.

### Combo 3: the charge in the chain

- Start: 0.7 m from the dummy. Hold GRD and back from the first press.
- Inputs: `LP, LK, MP, MK, HP, HK` with back held, then `forward + LP`
- Moves: `stone-knuckle`, `pebble-kick`, `shale-palm`, `ridge-kick`, `boulder-swing`, `landslip-kick`, `rubble-run-l` (2 hits)
- Result: `8` hits and `393` damage with the damage scale. The sum before the scale is `555`.
- Each hit: `40, 45, 58, 60, 70, 66, 30, 24`.
- Why it connects: the chain lasts more than 40 ticks, so the charge is complete at its end.
- The hit stun of Landslip kick is 27, and the light Rubble run starts in 12.
- No bot charges in a chain yet. The drivers charge only before a single move.

### Air route

- Start: 0.7 m from the dummy.
- Inputs: `forward + HP, JMP, LP, MP, MK, JMP, MK, HP`, then `LP` on the ground
- Moves: `crust-lifter`, follow jump, `air-knuckle`, `shale-chop`, `ridge-stamp`, double jump, `ridge-stamp`, `boulder-drop`, `stone-knuckle`
- Result: `7` hits and `355` damage with the damage scale. The sum before the scale is `450`.
- Each hit: `95, 35, 54, 52, 45, 54, 20`.
- This is the route of the brawler with two hits less.
- The order: launcher, follow jump, three air normals, double jump, one air normal, spike, bounce.
- The air normals start later, so fewer of them fit before the target falls.
- A bot must find the longest route that works. This one is the safe start.

### Signature test

The move armor is not in a combo. Test it alone:

- Start: 1.0 m from an opponent with the brawler style.
- The opponent starts its heavy kick. Scoria starts `standing-stone-l` 4 ticks later.
- Result: one `hit` on Scoria with the armor detail. Scoria takes 95 damage, and its move goes on.
- The fists land on frame 19 of the move: one `hit` of 120 on the opponent.
- The same against a throw, from 0.7 m: the throw connects in the armor frames, and the move of Scoria ends.
  The throw of the brawler reaches 0.75 m, so 1.0 m is too far for it.
- The same with the heavy record against two heavy kicks of two opponents: the armor takes the two hits.
