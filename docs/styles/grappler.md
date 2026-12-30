# Style `grappler`: design

**Proposal, not confirmed by Bruno.** PROPOSED: each name and each number in this file. A playtest must tune the numbers.

- The style id is `grappler`. PROPOSED: keep the id of the task.
- `CORE-RULES.md` in this folder has the new core rules. This file names them by their number.
- The data is in `content/` since task 0606. Section 7 has each change of that task.
- A style must fit each species. So no move name uses a part that only one species has.
- Each move name is new. No name, pose or effect comes from another game.

Archetype: grappler with command grabs, an air grab and a running grab.

## 1. Identity

- **How it wins:** It gets close one time, and then each guess of the opponent costs a grab. The guard does not stop a grab.
- **Strong points:** Seven grabs: near, far, running, upward, in the air and two hypers. The highest health. The body armor of the large body.
- **Weak points:** The slowest walk of the bipeds. No shot. A long recovery after each missed grab. A jump gets away from the ground grabs.

## 2. The fighter

| Item | Value |
|---|---|
| Name | Burl (PROPOSED) |
| Fighter id | `bear` |
| Species | `bear` |
| Body type | `large` |
| Body plan | `biped` |
| Style | `grappler` |
| Health | `1200`. The fox has `1000`. |
| Boxes | The boxes of the fox. The large body scale makes them 1.25 times larger. |

The health is the highest of the roster, because Burl must walk through shots to start its game.

### Movement, relative to the fox

| Value | Fox | Burl | Reason |
|---|---|---|---|
| Walk along the stage | `400` | `280` | The slowest biped. Each step toward the target costs time. |
| Walk in depth | `267` | `190` | The same part of the walk. |
| Dash | `917` for `18` ticks | `760` for `18` ticks | A dash of 1.4 m. The running grab is the real approach. |
| Back dash | `800` for `14` ticks, safe `6` | `600` for `14` ticks, safe `4` | It does not go back. It goes forward. |
| Jump, up | `1188` | `1120` | A jump of 1.2 m, enough for the air grab. |
| Jump, along the stage | `400` | `360` | A shorter jump. |
| Air dash | none | none | No air movement. |
| Body armor | none | light and medium hits | The large body: `hit.armor` of `rules.json`. |

Speeds are in tenths of a millimetre for each tick.

## 3. Move list

The list has 33 records. The shape changes, because the archetype needs it:

- It has five specials, and four of them are grabs. It has no projectile and no beam.
- The fifth special is a rush that grabs on hit. It is the only special that a chain can cancel into.
- Two of the three hypers are grabs too. A ground normal cancels only into the third one, Sawmill spin.
- The style lists Deadfall drop first, then the QCF specials, then the rise special.
- Then the circle (rule 2) wins when a circle and a QCF both fit.

### Normals

The chain order is LP, LK, MP, MK, HP, HK, on the ground and in the air.

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Cuff | `cuff` | LP | strike | The open paw gives a short slap at head height. |
| Root kick | `root-kick` | LK | strike | The front foot kicks low at the ankle. |
| Heavy mitt | `heavy-mitt` | MP | strike | The whole paw pushes into the chest of the target. |
| Trunk knee | `trunk-knee` | MK | strike | Both paws reach forward, and the knee comes up between them. |
| Log swing | `log-swing` | HP | strike | The arms lock straight and swing level, like a log on a chain. |
| Felling kick | `felling-kick` | HK | strike | The body turns, and the flat of the foot hits the legs of the target. |
| Air cuff | `air-cuff` | LP in the air | strike | One paw slaps forward. |
| Knot knee | `knot-knee` | LK in the air | strike | One knee pushes forward under the belly. |
| Branch swat | `branch-swat` | MP in the air | strike | The arm swings down and forward. |
| Belly press | `belly-press` | MK in the air | strike | The arms and legs open wide, and the belly comes down flat. |
| Double mitt | `double-mitt` | HP in the air | strike | Both paws lock over the head and swing down. A spike. |
| Den drop | `den-drop` | HK in the air | strike | The legs pull up, and the body sits down hard on the target. A spike. |

### Command normals

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Shoulder hoist | `shoulder-hoist` | forward + HP | strike | The shoulder goes under the target and lifts it straight up. The launcher. |
| Rolling log | `rolling-log` | forward + HK | strike | The body drops and rolls forward along the floor. Knockdown. |

### Specials

| Move | Ids | Input | Type | What the body does |
|---|---|---|---|---|
| Deadfall drop | `deadfall-drop-l`, `deadfall-drop-m`, `deadfall-drop-h` | circle + punch | grab | The arms close around the target, lift it and drop it flat on its back. |
| Long haul | `long-haul-l`, `long-haul-m`, `long-haul-h` | QCF + punch | rush, grab on hit | A lunge with one paw hooks the target and pulls it in. Three squeezes, and then a toss. |
| Salmon scoop | `salmon-scoop-l`, `salmon-scoop-m`, `salmon-scoop-h` | QCF + kick | grab | A low run on all fours. Then both paws scoop the target off the floor. |
| Canopy catch | `canopy-catch-l`, `canopy-catch-m`, `canopy-catch-h` | rise + punch | grab | Both paws reach up and take the target out of the air. Then they bring it down on the floor. |
| Bough breaker | `bough-breaker-l`, `bough-breaker-m`, `bough-breaker-h` | QCF + punch in the air | grab | The arms take the target in the air. The two bodies turn over and go down together. |

- Punch means LP, MP or HP. Kick means LK, MK or HK. The button gives the strength.
- Rise is the motion forward, down, down-forward.
- Circle is the motion `full`: one full turn of the stick (rule 2). It can start at each main direction and go each way.
- On the floor, the fighter turns when the stick passes back. With GRD held, the facing stays. With no GRD, the grab goes toward the last side of the circle.

### Throw

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Windthrow | `windthrow` | LP + LK | grab | The paws take the target by the shoulders and turn it over one hip. |

The throw needs a near target. It beats the guard.

### Hyper

| Move | Ids | Input | Type | What the body does |
|---|---|---|---|---|
| Heartwood crush | `heartwood-crush` | QCF + LP and MP | grab | The arms close and squeeze six times. Then the body falls forward on the target, like a cut tree. |
| Sawmill spin | `sawmill-spin` | QCF + LK and MK | strike | The arms go out level, and the body turns and walks forward. The last turn sends the target away. |
| Cordwood stack | `cordwood-stack` | QCF + HP and HK | grab | A short run takes the target. The body lifts it and slams it again and again, and then throws it into the floor. |

- Heartwood crush is hyper 1 of the style, and it costs one bar.
- PROPOSED (task 0727): Sawmill spin is hyper 2 and costs one bar. Cordwood stack is hyper 3 and costs two bars.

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
- The core gives no meter when a grab connects. It gives the meter for each hit of the hold.
- So the damage of each special grab and of the throw is one hit on hold tick 1. The attacker gets its meter with that hit.
- A ground normal has the push of the brawler normal on the same button: 240, 240, 360, 360, 540 and 600.
- An air normal has a push of 400, as each air normal of the brawler has.

Burl has the large body. The core multiplies each box of a strike, a rush and a beam by 1.25.
The tables show the data before the scale. The range and the height band of a grab have no scale.
The place of a pull has the scale: a pull to `x 0.50` holds the target 0.63 m in front of Burl.
A grab measures its range from the place of the attacker to the place of the target.

The cancels are the cancels of the brawler (GDD, section 7), where a table does not say other:

- A ground normal cancels into the chain, a command normal, a special or the hyper (PROPOSED, task 0727).
- It does this on hit or on guard, from the first active frame to the last frame.
- An air normal cancels into the air chain on hit or on guard, and into a jump on hit.
- The window of an air normal is from the first active frame to frame 44.
- The launcher cancels into a jump on hit, in its recovery frames.
- A cancel into the hyper gives Sawmill spin only. The other two hypers are grabs, and no cancel goes into a grab.
- No special of this style cancels into a hyper. With that cancel, the chain, Long haul and Sawmill spin last 245 ticks or more. The test calls a status of more than 240 ticks stuck.
- A cancel into a special gives Long haul only. The other specials are grabs.

### Ground normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Meter |
|---|---|---|---|---|---|---|
| `cuff` | `5 / 3 / 8` | `35` | `x 0.10 to 0.70, y 1.00 to 1.30, down 0.50` | `stun 15 (+5)` | `stun 9 (-1)` | `30` |
| `root-kick` | `6 / 3 / 10` | `40` | `x 0.10 to 0.80, y 0.10 to 0.50` | `stun 16 (+4)` | `stun 10 (-2)` | `30` |
| `heavy-mitt` | `8 / 4 / 13` | `60` | `x 0.10 to 0.90, y 0.95 to 1.35, down 0.45` | `stun 19 (+3)` | `stun 12 (-4)` | `50` |
| `trunk-knee` | `9 / 4 / 15` | `65` | `x 0.10 to 0.95, y 0.50 to 1.00` | `stun 21 (+3)` | `stun 13 (-5)` | `50` |
| `log-swing` | `11 / 5 / 20` | `85` | `x 0.10 to 1.05, y 0.90 to 1.50, down 0.40, depth 0.40` | `stun 24 (0)` | `stun 16 (-8)` | `70` |
| `felling-kick` | `13 / 5 / 22` | `95` | `x 0.10 to 1.15, y 0.20 to 1.00, depth 0.40` | `stun 26 (0)` | `stun 17 (-9)` | `70` |

### Air normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Meter |
|---|---|---|---|---|---|---|
| `air-cuff` | `5 / 6 / 5` | `35` | `x 0.00 to 0.70, y 0.60 to 1.00` | `stun 14` | `stun 10` | `30` |
| `knot-knee` | `6 / 6 / 5` | `40` | `x 0.00 to 0.75, y 0.30 to 0.80` | `stun 14` | `stun 10` | `30` |
| `branch-swat` | `7 / 6 / 6` | `55` | `x 0.00 to 0.85, y 0.50 to 1.00` | `stun 18` | `stun 13` | `50` |
| `belly-press` | `8 / 6 / 6` | `60` | `x -0.20 to 0.90, y -0.10 to 0.50, depth 0.40` | `stun 18` | `stun 13` | `50` |
| `double-mitt` | `9 / 6 / 7` | `80` | `x 0.00 to 0.90, y 0.30 to 1.10, depth 0.35` | `spike 40 / 1500 / 1500, knockdown` | `stun 16` | `70` |
| `den-drop` | `10 / 6 / 7` | `85` | `x -0.30 to 0.80, y -0.30 to 0.50, depth 0.40` | `spike 40 / 1500 / 1500, knockdown` | `stun 16` | `70` |

Each air normal starts 1 tick later than the one of the brawler. So the air route is shorter (section 6).

### Command normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Cancels | Meter |
|---|---|---|---|---|---|---|---|
| `shoulder-hoist` | `10 / 5 / 25` | `85` | `x 0.05 to 0.85, y 0.50 to 1.90, depth 0.35` | `launch 100 / 1300` | `stun 17 (-12)` | `jump, on hit, frames 16 to 40` | `70` |
| `rolling-log` | `12 / 6 / 27` | `80` | `x 0.05 to 1.30, y 0.00 to 0.45, depth 0.60` | `knockdown` | `stun 17 (-15)` | `none` | `70` |

The launcher has a speed of only 100 along the stage. The target stays near, in the range of the upward grabs.
The rolling log has a self motion: forward 400 in the frames 5 to 18.

### Deadfall drop

| Field | L | M | H |
|---|---|---|---|
| Frames | `5 / 1 / 36` | `6 / 1 / 38` | `7 / 1 / 40` |
| Range | `1.10, depth 0.35` | `1.00, depth 0.35` | `0.90, depth 0.35` |
| Targets | `ground` | same | same |
| Damage | `160` | `180` | `200` |
| Hold (PROPOSED) | `40 ticks. The attacker waits. Pull in 4 ticks to x 0.60, y 0.20` | same | same |
| End | `throw 150 / 600` | same | same |
| Cancels | `none` | same | same |
| Meter | `80` | same | same |

The light grab reaches the farthest, and the heavy grab does the most damage.
Two bodies that touch are 0.51 m apart. So the light grab reaches 0.59 m past the touch, and the throw of the fox 0.30 m.
The target lands near Burl and lies. A miss has 36 to 40 ticks of recovery.

### Long haul

| Field | L | M | H |
|---|---|---|---|
| Frames | `12 / 8 / 26` | `14 / 10 / 28` | `16 / 12 / 30` |
| Self motion | `forward 650, frames 5 to 20` | `forward 700, frames 5 to 24` | `forward 750, frames 5 to 28` |
| Distance | `1.0 m` | `1.4 m` | `1.8 m` |
| Strike | `damage 40, stun 20, with the grab flag` | same | same |
| Box | `x 0.20 to 1.00, y 0.20 to 1.40, depth 0.35` | same | same |
| Hold | `34 ticks. The attacker waits. Pull in 4 ticks to x 0.60` | same | same |
| Hold hits | `3 hits of 25, on the hold ticks 8, 16 and 24` | same | same |
| End | `throw 350 / 800` | same | same |
| On guard | `stun 14 (-19)` | `stun 14 (-23)` | `stun 14 (-27)` |
| Cancels | `none` | same | same |
| Meter | `80 for each hit` | same | same |

It does 115 damage. It is a strike first, so the guard stops it, and a chain can cancel into it.
A target in the air takes only the strike. This is the rule of the core for a grab on hit.

### Salmon scoop

| Field | L | M | H |
|---|---|---|---|
| Frames | `14 / 1 / 32` | `20 / 1 / 34` | `26 / 1 / 36` |
| Self motion | `forward 900, frames 3 to 14` | `forward 900, frames 3 to 20` | `forward 900, frames 3 to 26` |
| Distance | `1.1 m` | `1.6 m` | `2.2 m` |
| Range | `0.85, depth 0.35` | same | same |
| Targets | `ground` | same | same |
| Damage | `120` | `130` | `140` |
| Hold (PROPOSED) | `30 ticks. The attacker waits. Pull in 4 ticks to x 0.60` | same | same |
| End | `throw 200 / 700` | same | same |
| Cancels | `none` | same | same |
| Meter | `80` | same | same |

The grab looks for its target one time, on the first active frame. That is the end of the run.
The push box of a near target stops the run early. The target is then still in range.
The move has no armor of its own. The body armor takes light and medium hits in the run.

### Canopy catch

| Field | L | M | H |
|---|---|---|---|
| Frames | `7 / 1 / 30` | `8 / 1 / 32` | `9 / 1 / 34` |
| Range | `0.00 to 0.90` | `0.30 to 1.20` | `0.60 to 1.50` |
| Depth | `0.40` | same | same |
| Height band | `y 0.60 to 2.40` | `y 0.90 to 2.80` | `y 1.20 to 3.20` |
| Targets | `air` | same | same |
| Damage | `110` | `120` | `130` |
| Hold | `16 ticks. The attacker waits. Pull in 4 ticks to x 0.50, y 1.40` | same | same |
| End | `slam 100 / 1700 / 1100` | same | same |
| Cancels | `none` | same | same |
| Meter | `80` | same | same |

The light catch is near and low. The heavy catch is far and high.
A launched target is a legal target for a grab in the air. So this grab ends a combo after the launcher.
The slam is the one bounce of the combo (`GrabSchema.slam`).

### Bough breaker

| Field | L | M | H |
|---|---|---|---|
| Frames | `6 / 1 / 16` | `7 / 1 / 18` | `8 / 1 / 20` |
| Range | `0.95, depth 0.40` | `1.05, depth 0.40` | `1.15, depth 0.40` |
| Height band | `y -0.60 to 1.60` | same | same |
| Targets | `air` | same | same |
| Damage | `120` | `135` | `150` |
| Hold | `10 ticks. The attacker waits. Pull in 2 ticks to x 0.50` | same | same |
| End | `slam 100 / 1800 / 1000` | same | same |
| Cancels | `none` | same | same |
| Meter | `80` | same | same |

The third number of the frames is the recovery after the landing, for a miss.
In the hold, the two bodies fall straight down at the same height. The slam then starts from there.

### Windthrow (throw)

| Field | Value |
|---|---|
| Frames | `6 / 1 / 26` |
| Range | `0.85, depth 0.30` |
| Damage | `110` |
| Hold (PROPOSED) | `22 ticks. Pull in 4 ticks to x 0.60` |
| End | `throw 450 / 800` |
| Meter | `50` |

PROPOSED: the target stands 0.75 m in front of Burl in the hold. It lands about 2.1 m away and lies. The throw of the fox does 100 damage.

### Heartwood crush (hyper)

| Field | Value |
|---|---|
| Frames | `3 / 1 / 44, after a freeze of 30 ticks` |
| Cost | `1 bar` |
| Range | `1.30, depth 0.45` |
| Height band | `y 0.00 to 2.20` |
| Targets | `both` |
| Damage | `120, then 6 hold hits of 40` |
| Hold | `60 ticks. The attacker waits. Pull in 4 ticks to x 0.55` |
| Hold hits | `on the hold ticks 8, 16, 24, 32, 40 and 48` |
| End | `slam 0 / 1900 / 900` |
| Armor | `2 hits, frames 1 to 3` |
| Armor strengths | `light, medium, heavy, special` |
| Cancels | `none` |
| Meter | `0` |

Burl stands on frame 4 for the whole hold. So the armor ends on frame 3, and a heavy hit of a second opponent breaks the hold.
It does 360 damage alone. The hyper of the brawler does 289 (measured in the core), and the guard stops that one.
The target has 3 ticks after the freeze. A jump in that time is still inside the height band.
A back dash with safe frames gets out. A target in hit stun on the floor is safe, as from each grab.

### Sawmill spin (hyper 2)

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this table (task 0727).

| Field | Value |
|---|---|
| Frames | `8 / 28 / 32, after a freeze of 30 ticks` |
| Cost | `1 bar` |
| Self motion | `forward 350, frames 9 to 30` |
| Damage | `2 hits of 75, then 150` |
| Hit frames | `9 to 11, 19 to 21, 31 to 36` |
| Box | `x -0.90 to 0.90, y 0.60 to 1.40, down 0.10, each plane` |
| On hit | `stun 24. The last hit: launch 300 / 1200, knockdown` |
| On guard | `stun 18` |
| Armor | `3 hits, frames 1 to 36` |
| Armor strengths | `light, medium, heavy, special` |
| Cancels | `none` |
| Meter | `0` |

It does 300 damage alone. It hits in front and behind, and it is the only hyper of the style that the guard stops.
Three quick normals cancel into it: one combo of 6 hits.

### Cordwood stack (hyper 3)

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this table (task 0727).

| Field | Value |
|---|---|
| Frames | `8 / 16 / 44, after a freeze of 45 ticks` |
| Cost | `2 bars` |
| Self motion | `forward 900, frames 9 to 24` |
| Range | `1.20, each plane` |
| Height band | `y 0.00 to 2.00` |
| Targets | `both` |
| Damage | `120, then 4 hold hits of 95` |
| Hold | `84 ticks. The attacker waits. Pull in 4 ticks to x 0.55, y 0.20` |
| Hold hits | `on the hold ticks 18, 36, 54 and 72` |
| End | `slam 0 / 2000 / 900` |
| Armor | `2 hits, frames 1 to 24` |
| Armor strengths | `light, medium, heavy, special` |
| Cancels | `none` |
| Meter | `0` |

It does 500 damage alone. The grab looks for a target on each frame of the run, and it takes the first one in range.
The guard does not stop it. It also takes a quadruped that stands. A miss has 44 ticks of recovery.

### Balance against the brawler

- The full ground chain does `380` damage before the damage scale. The brawler does `360`. The difference is `+5.6` percent.
- The fastest normal has a startup of `5`, so its first active frame is `6`.
- The chain is in the limit of 15 percent. The damage of this style comes from its grabs.
- Each ground normal starts 1 to 2 ticks later than the one of the brawler.
- The light normals are -1 and -2 on guard. The heavy normals are -8 and -9.
- After the scale, the light punch reaches 0.88 m and the heavy kick 1.44 m.
- One grab does 110 to 200 damage with no scale, and the guard does not stop it. That is the price of the slow walk.

## 5. Signature mechanics

Each mechanic is a general rule with data. No rule names a move, a style or a fighter (CLAUDE.md, rule 8).
A rule with the word NEW is not in the core. `CORE-RULES.md` has its fields, its events and its tests.

### 5.1 The command grab

- A special can have the type `grab`. It looks for a target in its range on its first active frame.
- The guard does not stop it. A target in hit stun or in guard stun on the floor is safe from it.
- Core: it has this now: the move type `grab` and `GrabSchema`.
- Moves: Deadfall drop, Salmon scoop, Canopy catch, Bough breaker, Heartwood crush and Cordwood stack.

### 5.2 The circle motion

- A move can need one full turn of the stick before the button.
- The parser reads the four main directions in turn order. The turn can start at each of them, and it can go each way.
- Core: it has this now: rule 2, the value `full` of `MOTIONS` (task 0617).
- Moves: Deadfall drop.

### 5.3 The running grab

- A grab can move its fighter in its startup. The check comes at the end of the run.
- Core: it has this now: `MoveSchema.selfMotion` works with each move type.
- Moves: Salmon scoop.

### 5.4 A grab in the air

- The data of a grab says which targets fit: on the floor, in the air, or both.
- A height band limits the grab. The body box of the target must touch the band.
- Core: it has this now: `GrabSchema.targets` and `GrabSchema.height`.
- Moves: Canopy catch, Bough breaker, Heartwood crush and Cordwood stack.

### 5.5 A grab on hit

- A strike or a rush can start a hold when it hits. The guard stops it, and a chain can cancel into it.
- Core: it has this now: `HitSchema.grabs` and `GrabSchema.attackerWaits`.
- Moves: Long haul.

### 5.6 Armor

- The large body takes light and medium hits with no interrupt.
- A move can add armor frames that also take heavy hits and specials.
- Core: it has the two now: `hit.armor` of `rules.json` (task 0413), and rule 1, `MoveSchema.armor` (task 0603).
- Moves: Heartwood crush, Sawmill spin and Cordwood stack have move armor. The body armor is a rule of the body type.

## 6. Combos

`tests/content-grappler.test.ts` plays each combo in the core with exact inputs. Each one connects with the hits and the damage of its result line.

- The dummy stands and does not guard.
- The three combos connect when each press comes 0 to 3 ticks after the first possible tick.
- The two air routes connect at 0 to 2 ticks. The air route of the brawler permits 3.
- A test passes when one `combo_ended` event shows the hits and the damage of the result line.
- The damage uses the scale of `rules.hit`: 100, 100, 90, 80 percent and so on, down to 30.
- The move line gives the move ids in the order of the hits.

### Combo 1: the chain into the haul

- Start: 0.7 m from the dummy.
- Inputs: `LP, LK, MP, MK, HP, HK, QCF + LP`
- Moves: `cuff`, `root-kick`, `heavy-mitt`, `trunk-knee`, `log-swing`, `felling-kick`, `long-haul-l` (4 hits)
- Result: `10` hits and `341` damage with the damage scale. The sum before the scale is `495`.
- Each hit: `35, 40, 54, 52, 59, 57, 20, 10, 7, 7`.
- Why it connects: the hit stun of Felling kick is 26, and the light Long haul starts in 12.
- The lunge goes 1.0 m, so the push of the chain does not matter.

### Combo 2: the launcher into the catch

- Start: 0.7 m from the dummy.
- Inputs: `forward + HP`, wait for the end of the recovery, then `forward, down, down-forward + MP`
- Moves: `shoulder-hoist`, `canopy-catch-m`
- Result: `2` hits and `205` damage with the damage scale. The sum before the scale is `205`.
- Each hit: `85, 120`.
- Why it connects: the launcher ends 29 ticks after its hit. The target is then just past the top of its flight.
- The catch needs 9 more ticks. The target is then about 1.0 m over the floor, inside the height band.
- The launcher sends the target almost straight up, so the target stays in the range of the catch.
- No cancel goes into a grab, so the launcher must end first. Do not press JMP.

### Combo 3: the launcher into the hyper

- Start: 0.7 m from the dummy, with one bar or the refill meter.
- Inputs: `forward + HP`, wait for the end of the recovery, then `QCF + LP and MP`
- Moves: `shoulder-hoist`, `heartwood-crush` (7 hits)
- Result: `8` hits and `445` damage with the damage scale. The sum before the scale is `445`.
- Each hit: `85, 120, 40, 40, 40, 40, 40, 40`.
- Why it connects: the hyper takes targets in the air too, and its height band reaches 2.2 m.
- The freeze stops the target in the air. The check comes 4 ticks after the freeze.
- The target is then about 1.3 m over the floor and 1.0 m away.

### Air route

- Start: 0.7 m from the dummy.
- Inputs: `forward + HP, JMP, LP, MP, MK, JMP, MK, HP`, then `LP` on the ground
- Moves: `shoulder-hoist`, follow jump, `air-cuff`, `branch-swat`, `belly-press`, double jump, `belly-press`, `double-mitt`, `cuff`
- Result: `7` hits and `324` damage with the damage scale. The sum before the scale is `410`.
- Each hit: `85, 35, 49, 48, 42, 48, 17`.
- This is the route of the brawler with two hits less.
- The order: launcher, follow jump, three air normals, double jump, one air normal, spike, bounce.
- A second route ends in the grab: `forward + HP, JMP`, then `QCF + HP` in the air (`bough-breaker-h`).
- That route does 2 hits and 235 damage. The follow jump is free, so the grab can start in it.

### Signature test

Deadfall drop is not in a combo, because no cancel goes into it. Test it alone:

- Start: 0.9 m from a dummy that guards.
- Inputs with GRD held: left, down, right, up, then `LP` in 10 ticks. Each direction comes at most 12 ticks after the one before.
- Result: one `motion_read` with the motion `full`, one `grab_connected` for `deadfall-drop-l`, and 160 damage.
- Then the same from 1.2 m: one `grab_missed`, and Burl is open for 36 ticks.
- Then the same against a dummy that jumps: one `grab_missed`.

## 7. Changes of task 0606

The data of the content differs from the first design in these values. PROPOSED: each new value.

| Value | First design | Now | Cause |
|---|---|---|---|
| Input of Deadfall drop | circle + punch | circle + punch | From task 0606 to task 0617 it was QCB + punch with GRD held, because the core had no rule 2. |
| Armor of Heartwood crush | frames 1 to 4 | frames 1 to 3 | Burl stands on frame 4 for the hold, so the armor also covered 60 ticks of hold. |
| Meter of the special grabs and of Windthrow | at the connection | on hold tick 1 | The core gives meter only for hits. The gain is the same: 80 and 50. |
| Damage of the special grabs and of Windthrow | at the connection | one hit on hold tick 1 | The meter needs a hit of the hold. The damage and the number of hits are the same. |
| Cancels into the hyper | in the list of the cancels | none in task 0606. Since task 0727, each ground normal has one | Heartwood crush is a grab, and no cancel goes into a grab. The cancel now gives Sawmill spin. |

No box, no frame number, no damage and no stun changed. The strike of Long haul has a push of 0, because the first design gave no value.
