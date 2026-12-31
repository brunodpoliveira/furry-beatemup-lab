# Style `beamtech`: design

**Proposal, not confirmed by Bruno.** PROPOSED: each name and each number in this file. A playtest must tune the numbers.

- The style id is `beamtech`. PROPOSED: keep the id of the task.
- `CORE-RULES.md` in this folder has the new core rules. This file names them by their number.
- A style must fit each species. So no move name uses a part that only one species has.
- Each move name is new. No name, pose or effect comes from another game.

Archetype: zoner with beams and flight.

## 1. Identity

- **How it wins:** It keeps the opponent far away with bolts and beams. Each guarded shot does chip damage, and each mistake of the opponent costs a beam.
- **Strong points:** The longest reach of the roster. Flight for 2 to 4 seconds. Two air dashes. Shots from the air at three angles.
- **Weak points:** Slow and weak normals. A long recovery on each special. No move with safe frames. Low health. No guard in flight.

## 2. The fighter

| Item | Value |
|---|---|
| Name | Diode (PROPOSED) |
| Fighter id | `protogen` |
| Species | `protogen` |
| Body type | `normal` |
| Body plan | `biped` |
| Style | `beamtech` |
| Health | `900`. The fox has `1000`. |
| Boxes | The boxes of the fox. All bipeds use one skeleton. |

The health is low because a zoner takes few hits. Each hit that reaches it must count.

### Movement, relative to the fox

| Value | Fox | Diode | Reason |
|---|---|---|---|
| Walk along the stage | `400` | `360` | It cannot walk away from a rush for free. |
| Walk in depth | `267` | `240` | The same part of the walk. |
| Dash | `917` for `18` ticks | `850` for `16` ticks | A short dash. The distance comes from the air. |
| Back dash | `800` for `14` ticks | `850` for `14` ticks | Its one fast escape on the ground. |
| Jump, up | `1188` | `1150` | A lower jump. Flight gives the height. |
| Jump, along the stage | `400` | `360` | A shorter jump. |
| Air dash | none | `950` for `10` ticks, back `850`, `2` for each time in the air | New rule 6. |
| Flight | none | `420` along the stage, `320` up and down, ceiling `2.2 m` | New rules 8 and 9. Burner lift starts it. |

Speeds are in tenths of a millimetre for each tick. A jump with an air normal reaches the ceiling of the flight, so no height is fully safe.

## 3. Move list

The list has 41 records: the 30 of the brawler shape, three more specials with 3 records each, and 2 more parts of Raster sweep.

- The first extra special is Slant bolt, a shot from the air. Without it, flight has no attack that reaches the floor.
- PROPOSED (task 0770): the other two are Dynamo crown and Volt drop. "The two new specials" below has their inputs.
- The style lists a QCF special before a rise special, as the brawler does. Then a QCF after a walk forward stays a QCF.

### Normals

The chain order is LP, LK, MP, MK, HP, HK, on the ground and in the air.

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Spark jab | `spark-jab` | LP | strike | The lead paw pokes straight out, and a spark jumps from it. |
| Heel tap | `heel-tap` | LK | strike | The rear foot taps low at the ankle of the target. |
| Arc palm | `arc-palm` | MP | strike | The open paw swings across the chest and leaves an arc of light. |
| Coil kick | `coil-kick` | MK | strike | The knee comes up, then the leg snaps out to the side. |
| Halo swing | `halo-swing` | HP | strike | Both paws swing in a wide circle that leaves a ring of light. |
| Comet heel | `comet-heel` | HK | strike | The leg goes high, and the heel comes down on the target. |
| Air spark | `air-spark` | LP in the air | strike | One paw pokes forward with a spark. |
| Glide knee | `glide-knee` | LK in the air | strike | One knee pushes forward under the body. |
| Air arc | `air-arc` | MP in the air | strike | The open paw cuts down and forward. |
| Glide kick | `glide-kick` | MK in the air | strike | The body leans back, and one leg pushes out. |
| Zenith smash | `zenith-smash` | HP in the air | strike | Both paws go over the head and swing down together. A spike. |
| Nadir kick | `nadir-kick` | HK in the air | strike | Both feet stamp straight down. A spike. |

### Command normals

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Uplink palm | `uplink-palm` | forward + HP | strike | The paw rises from the hip to the sky with a column of light. The launcher. |
| Ground loop | `ground-loop` | forward + HK | strike | The body drops low and spins one time with a leg out. Knockdown. |

### Specials

| Move | Ids | Input | Type | What the body does |
|---|---|---|---|---|
| Glint bolt | `glint-bolt-l`, `glint-bolt-m`, `glint-bolt-h` | QCF + punch | projectile | One paw points forward and fires a small bolt of light. |
| Lumen lance | `lumen-lance-l`, `lumen-lance-m`, `lumen-lance-h` | QCF + kick | beam | Both paws lock together and hold a straight beam. |
| Beacon pillar | `beacon-pillar-l`, `beacon-pillar-m`, `beacon-pillar-h` | rise + punch | strike | One paw slaps the floor, and a column of light rises ahead. |
| Burner lift | `burner-lift-l`, `burner-lift-m`, `burner-lift-h` | rise + kick | self | The knees bend, the feet fire down, and the body rises from the floor. |
| Slant bolt | `slant-bolt-l`, `slant-bolt-m`, `slant-bolt-h` | QCF + punch in the air | projectile | The paw points down and forward and fires one bolt. |

- Punch means LP, MP or HP. Kick means LK, MK or HK. The button gives the strength.
- Rise is the motion forward, down, down-forward.

### The two new specials

**Proposal, not confirmed by Bruno.** PROPOSED: each name and each value (task 0770).

| Move | Ids | Input | Type | What the body does |
|---|---|---|---|---|
| Dynamo crown | `dynamo-crown-l`, `dynamo-crown-m`, `dynamo-crown-h` | QCB + kick, with GRD held | strike | A ring of small lamps opens around the body and spins. It pulls the target in. Then it bursts. |
| Volt drop | `volt-drop-l`, `volt-drop-m`, `volt-drop-h` | QCF + kick in the air | projectile | The feet let go one slow spark. It sinks forward to the floor. |

- QCB is the motion down, down-back, back. In a cancel, it needs no GRD, because the move before it holds the facing.
- Volt drop is the second air special. Slant bolt keeps QCF + punch in the air.
- The bot of `training-keys-protogen` plays the two specials with these inputs (GDD, section 16).

### Throw

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Static hurl | `static-hurl` | LP + LK | grab | The paws take the target, shock it two times and push it far away. |

The throw needs a near target. It beats the guard.

### Hyper

| Move | Ids | Input | Type | What the body does |
|---|---|---|---|---|
| Prism flood | `prism-flood` | QCF + LP and MP | beam | The feet set wide, and a wide beam of all colors leaves both paws. |
| Raster sweep | `raster-sweep`, `raster-sweep-2`, `raster-sweep-3` | QCF + LK and MK | beam, a series | One paw draws three beams: along the floor, level, and high. |
| Flashover ring | `flashover-ring` | QCF + HP and HK | beam | The body curls up, and a ring of light opens to both sides. |

- Prism flood is hyper 1 of the style, and it costs one bar.
- PROPOSED (task 0728): Raster sweep is hyper 2 and costs one bar. Flashover ring is hyper 3 and costs two bars.
- The second and the third part of Raster sweep have no input of their own. The part before each one goes into it.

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
- The command normals and Beacon pillar have a push of 300, as the launcher of the brawler has.
- An air finisher has a hit stun of 20. A hit with a launch or a knockdown on the ground has a hit stun of 0.
- Each shot has a depth of 0.30 m. Each record of Slant bolt has at most one shot in the room.

Diode has the normal body, so no scale changes the boxes.

The cancels are the cancels of the brawler (GDD, section 7), where a table does not say other:

- A ground normal cancels into the chain, a command normal, a special or the hyper.
- It does this on hit or on guard, from the first active frame to the last frame.
- An air normal cancels into the air chain on hit or on guard, and into a jump on hit.
- The window of an air normal is from the first active frame to frame 44.
- The launcher cancels into a jump on hit, in its recovery frames.
- A special cancels into the hyper on hit or on guard.
- The window of a special is from the first active frame to recovery frame 8.
- Burner lift, Slant bolt, Volt drop, the throw, the knockdown command normal and the hyper have no cancel.

### Ground normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Meter |
|---|---|---|---|---|---|---|
| `spark-jab` | `5 / 3 / 8` | `25` | `x 0.10 to 0.80, y 1.10 to 1.35, down 0.45` | `stun 14 (+4)` | `stun 9 (-1)` | `30` |
| `heel-tap` | `6 / 3 / 9` | `30` | `x 0.10 to 0.90, y 0.15 to 0.55` | `stun 15 (+4)` | `stun 9 (-2)` | `30` |
| `arc-palm` | `7 / 4 / 13` | `45` | `x 0.10 to 1.05, y 1.05 to 1.40, down 0.45` | `stun 18 (+2)` | `stun 12 (-4)` | `50` |
| `coil-kick` | `8 / 4 / 15` | `55` | `x 0.10 to 1.20, y 0.70 to 1.10, down 0.10` | `stun 20 (+2)` | `stun 13 (-5)` | `50` |
| `halo-swing` | `10 / 5 / 19` | `75` | `x 0.10 to 1.25, y 1.00 to 1.55, down 0.40, depth 0.40` | `stun 23 (0)` | `stun 16 (-7)` | `70` |
| `comet-heel` | `12 / 5 / 21` | `85` | `x 0.10 to 1.40, y 0.95 to 1.60, down 0.35, depth 0.35` | `stun 25 (0)` | `stun 17 (-8)` | `70` |

### Air normals

| Id | Frames | Air recovery | Damage | Box (m) | On hit | On guard | Meter |
|---|---|---|---|---|---|---|---|
| `air-spark` | `4 / 6 / 4` | `8` | `25` | `x 0.00 to 0.75, y 0.60 to 1.00` | `stun 14` | `stun 10` | `30` |
| `glide-knee` | `5 / 6 / 4` | `8` | `30` | `x 0.00 to 0.80, y 0.30 to 0.80` | `stun 14` | `stun 10` | `30` |
| `air-arc` | `6 / 6 / 5` | `10` | `45` | `x 0.00 to 0.95, y 0.50 to 1.00` | `stun 18` | `stun 13` | `50` |
| `glide-kick` | `7 / 6 / 5` | `10` | `50` | `x 0.00 to 1.05, y 0.25 to 0.75` | `stun 18` | `stun 13` | `50` |
| `zenith-smash` | `8 / 6 / 6` | `14` | `70` | `x 0.00 to 0.95, y 0.30 to 1.10, depth 0.35` | `spike 40 / 1500 / 1500, knockdown` | `stun 16` | `70` |
| `nadir-kick` | `9 / 6 / 6` | `14` | `75` | `x 0.00 to 1.15, y -0.10 to 0.70, depth 0.35` | `spike 40 / 1500 / 1500, knockdown` | `stun 16` | `70` |

Each air normal has an air recovery (rule 5). So Diode is free again in the same jump, and in flight.
The frames of the air normals are the frames of the brawler. Then the air combo of the brawler works here too.

### Command normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Cancels | Meter |
|---|---|---|---|---|---|---|---|
| `uplink-palm` | `9 / 5 / 23` | `70` | `x 0.05 to 0.90, y 0.60 to 1.90, depth 0.35` | `launch 300 / 1300` | `stun 16 (-11)` | `jump, on hit, frames 15 to 37` | `70` |
| `ground-loop` | `11 / 5 / 25` | `70` | `x 0.05 to 1.30, y 0.00 to 0.35, depth 0.70` | `knockdown` | `stun 16 (-13)` | `none` | `70` |

### Glint bolt

| Field | L | M | H |
|---|---|---|---|
| Frames | `10 / 1 / 22` | `12 / 1 / 24` | `14 / 1 / 26` |
| Damage | `50` | same | same |
| Shot speed | `700` | `950` | `1200` |
| Shot life | `90 ticks` | same | same |
| Shot start | `x 0.55, y 1.05` | same | same |
| Shots in the room | `1 for each record` | same | same |
| Box of the shot | `0.24 long, 0.24 high, down 0.30` | same | same |
| On hit | `stun 20, push 300` | same | same |
| On guard | `stun 14, chip 5` | same | same |
| Cancels | `hyper, frames 11 to 19` | `hyper, frames 13 to 21` | `hyper, frames 15 to 23` |
| Meter | `80` | same | same |

The three records can all be in the room at the same time. This is the wall of shots of the style.
The recovery is 4 ticks shorter than the recovery of the fox fire, and the damage is 20 lower.

### Lumen lance

| Field | L | M | H |
|---|---|---|---|
| Frames | `14 / 12 / 28` | `16 / 16 / 30` | `18 / 20 / 32` |
| Damage | `3 hits of 22` | `4 hits of 22` | `5 hits of 22` |
| Hit rhythm | `one hit every 4 ticks` | same | same |
| Box | `x 0.40 to 3.40` | `x 0.40 to 4.90` | `x 0.40 to 6.40` |
| Box height | `y 0.90 to 1.30, down 0.40` | same | same |
| On hit | `stun 14, push 80` | same | same |
| On guard | `stun 12, chip 2 for each hit` | same | same |
| Cancels | `hyper, frames 15 to 34` | `hyper, frames 17 to 40` | `hyper, frames 19 to 46` |
| Meter | `80 for each hit` | same | same |

The beam stays with the fighter. It ends when the fighter leaves the move.
The whole move lasts 54 to 70 ticks. A jump over the beam gives the opponent a full combo.

### Beacon pillar

| Field | L | M | H |
|---|---|---|---|
| Frames | `12 / 6 / 24` | `14 / 6 / 26` | `16 / 6 / 28` |
| Damage | `80` | `85` | `90` |
| Box | `x 0.50 to 1.30` | `x 1.70 to 2.50` | `x 2.90 to 3.70` |
| Box height | `y 0.00 to 2.60, depth 0.35` | same | same |
| On hit | `launch 100 / 1150, then the target lies` | same | same |
| On guard | `stun 16 (-13)` | `stun 16 (-15)` | `stun 16 (-17)` |
| Cancels | `hyper, frames 13 to 26` | `hyper, frames 15 to 28` | `hyper, frames 17 to 30` |
| Meter | `80` | same | same |

The column stands at one of three distances. It is the answer to a jump, and a trap on the floor.
It has no safe frames. An opponent that is already close hits Diode first.

### Burner lift

| Field | L | M | H |
|---|---|---|---|
| Frames | `8 / 1 / 6` | `10 / 1 / 8` | `12 / 1 / 10` |
| Self motion | `frame 3: up 650` | same | same |
| Buff | `flight, from the first active frame` | same | same |
| Buff time | `120 ticks` | `180 ticks` | `240 ticks` |
| Flight speed | `420 along the stage, 320 up and down` | same | same |
| Flight ceiling | `2.2 m` | same | same |
| Cancels | `none` | same | same |
| Meter | `none` | same | same |

The move has no hit. The flight starts 0.29, 0.35 or 0.38 m above the floor.
In flight, Diode has its air normals, Slant bolt, Volt drop and the air dash. It has no guard.

### Slant bolt

| Field | L | M | H |
|---|---|---|---|
| Frames | `10 / 1 / 8` | `11 / 1 / 8` | `12 / 1 / 8` |
| Air recovery | `14` | same | same |
| Damage | `45` | same | same |
| Shot speed forward | `600` | `800` | `1000` |
| Shot speed down | `600` | `400` | `200` |
| Shot life | `60 ticks, or until the floor` | same | same |
| Shot start | `x 0.45, y 0.70` | same | same |
| Box of the shot | `0.24 long, 0.24 high` | same | same |
| On hit | `stun 18, push 240` | same | same |
| On guard | `stun 13, chip 4` | same | same |
| Cancels | `none` | same | same |
| Meter | `80` | same | same |

The light bolt goes down steeply. The heavy bolt goes far.
From the ceiling of the flight, the floor ends the light bolt. The other two end by their life before the floor.
After the air recovery, Diode is free in the air again.

### Dynamo crown

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this table (task 0770).

| Field | L | M | H |
|---|---|---|---|
| Frames | `9 / 8 / 24` | `11 / 13 / 26` | `13 / 18 / 28` |
| Ring hits | `1 hit of 24` | `2 hits of 24` | `3 hits of 24` |
| Ring frames | `10 to 12` | `12 to 14, 17 to 19` | `14 to 16, 19 to 21, 24 to 26` |
| Ring box | `x -0.90 to 0.90, y 0.20 to 2.30, reach 1` | same | same |
| Ring, on hit | `launch -150 / 420` | same | same |
| Ring, on guard | `stun 12, push 0` | same | same |
| Blast damage | `50` | `55` | `60` |
| Blast frames | `15 to 17` | `22 to 24` | `29 to 31` |
| Blast box | `x -1.10 to 1.10, y 0.10 to 2.50, reach 1` | same | same |
| Blast, on hit | `launch 500 / 900, then the target lies` | same | same |
| Blast, on guard | `stun 16, push 500` | same | same |
| Cancels | `hyper, frames 10 to 25` | `hyper, frames 12 to 32` | `hyper, frames 14 to 39` |
| Meter | `80 for each hit` | same | same |

A launch speed under zero moves the target toward Diode. So the ring pulls a target in from the front and from behind.
The move has no safe frames. The light crown is at -10 on guard, with 7 chip damage.

### Volt drop

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this table (task 0770).

| Field | L | M | H |
|---|---|---|---|
| Frames | `9 / 1 / 8` | `10 / 1 / 8` | `11 / 1 / 8` |
| Air recovery | `16` | same | same |
| Damage | `55` | same | same |
| Shot speed forward | `120` | `320` | `520` |
| Shot speed down | `330` | same | same |
| Shot life | `90 ticks, or until the floor` | same | same |
| Shot start | `x 0.30, y 0.35` | same | same |
| Shots in the room | `2 for each record` | same | same |
| Box of the shot | `0.36 long, 0.36 high, reach 0` | same | same |
| On hit | `launch 100 / 650, then the target lies` | same | same |
| On guard | `stun 14, chip 5` | same | same |
| Cancels | `none` | same | same |
| Meter | `80` | same | same |

The drops cover the floor under the flight. The heavy lift has the time for one drop of each strength from the ceiling.
A drop does not hit a target that lies.

### Static hurl (throw)

| Field | Value |
|---|---|
| Frames | `6 / 1 / 26` |
| Range | `0.75, depth 0.30` |
| Damage | `40, then 2 hold hits of 20` |
| Hold (PROPOSED) | `24 ticks, hits on the hold ticks 8 and 16. Pull in 4 ticks to x 0.60` |
| End | `throw 700 / 900` |
| Meter | `50 for each hit` |

It beats the guard. PROPOSED: the target lands about 3.0 m away, at the distance that this style wants.
It does 80 damage before the scale, and 78 with it, because it has three hits. The throw of the fox does 100.
The range is the range of the throw of the fox. With 0.70 m, it missed the long body of a quad 0.05 m after the contact.

### Prism flood (hyper)

| Field | Value |
|---|---|
| Frames | `10 / 60 / 36, after a freeze of 30 ticks` |
| Cost | `1 bar` |
| Damage | `20 hits of 15` |
| Hit rhythm | `one hit every 3 ticks` |
| Box | `x 0.40 to 8.40, y 0.50 to 1.70, down 0.20, depth 0.90` |
| On hit | `stun 14, push 60` |
| On guard | `stun 12, chip 1 for each hit` |
| Cancels | `none` |
| Meter | `0` |

It is the move type of the hyper of the brawler, with other numbers: 8 m long and 1.2 m high.
It does 300 damage alone. The hyper of the brawler does 289: its data gives 17 hits of 17.

### Raster sweep (hyper 2)

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this table (task 0728).

| Field | Part 1: low | Part 2: level | Part 3: high |
|---|---|---|---|
| Frames | `8 / 15 / 2, after a freeze of 30 ticks` | `2 / 15 / 2` | `2 / 15 / 30` |
| Cost | `1 bar` | `none` | `none` |
| Damage | `5 hits of 20` | same | same |
| Hit rhythm | `one hit every 3 ticks` | same | same |
| Box, each plane | `x 0.40 to 6.40, y 0.00 to 0.60` | `x 0.40 to 6.40, y 0.30 to 1.20` | `x 0.40 to 6.40, y 0.60 to 2.40` |
| Level | `low` | `mid` | `mid` |
| On hit | `stun 18, push 60` | same | same |
| On guard | `stun 14, with chip damage for each hit` | same | same |
| Cancels | `none` | same | same |
| Meter | `0` | same | same |

It does 300 damage alone in 15 hits. The whole series takes 121 ticks.
The third beam hits a target at the top of its jump. The first two go under it.

### Flashover ring (hyper 3)

**Proposal, not confirmed by Bruno.** PROPOSED: each value of this table (task 0728).

| Field | Value |
|---|---|
| Frames | `12 / 40 / 40, after a freeze of 45 ticks` |
| Cost | `2 bars` |
| Damage | `10 hits of 44` |
| Hit rhythm | `one hit every 4 ticks` |
| Box | `x -3.00 to 3.00, y 0.00 to 2.00, each plane` |
| On hit | `stun 18, push 60, away from Diode` |
| On guard | `stun 14, with chip damage for each hit` |
| Cancels | `none` |
| Meter | `0` |

It does 440 damage alone. The whole move takes 137 ticks.
It takes a target 2.5 m in front and a target 2.5 m behind with the same ring.
It is the only hyper of the style that hits behind. It has no safe frames.

### Balance against the brawler

- The full ground chain does `315` damage before the damage scale. The brawler does `360`. The difference is `-12.5` percent.
- The fastest ground normal has a startup of `5`, so its first active frame is `6`.
- The chain is weak on purpose. The damage of this style comes from its shots.
- The light normals are -1 and -2 on guard, as the ones of the brawler. The heavy normals are -7 and -8.
- Each ground normal starts 1 tick later than the one of the brawler.

## 5. Signature mechanics

Each mechanic is a general rule with data. No rule names a move, a style or a fighter (CLAUDE.md, rule 8).
A rule with the word NEW is not in the core. `CORE-RULES.md` has its fields, its events and its tests.

### 5.1 The beam

- A move of the type `beam` holds a box in front of its fighter for its active frames.
- The box hits each target in it every few ticks. The beam ends when the fighter leaves the move.
- Core: it has this now: `MoveSchema.beam` with `box`, `hitEveryTicks` and `hit`.
- Moves: Lumen lance, Prism flood, Raster sweep and Flashover ring. The hypers share their move type with hyper 1 of the brawler.
- The box of Flashover ring starts behind the fighter, so the beam is a ring.
- Raster sweep is a series: each part names the next one in `link` (task 0722).

### 5.2 A strike at a distance

- The hit box of a strike can be far from the body. The data sets its near edge.
- Core: it has this now: `BoxSchema.x`.
- Moves: Beacon pillar.

### 5.3 A shot at an angle

- A projectile can have a speed up or down. It ends when it reaches the floor.
- Core: it has this now: rule 7, `projectile.speedY` (task 0608).
- Moves: Slant bolt.

### 5.4 A move with no hit

- A move of the type `self` has no hit. It acts only on its own fighter.
- Core: it has this now: rule 3, the move type `self` (task 0608).
- Moves: Burner lift.

### 5.5 Flight

- A move can give its fighter a buff for a set time.
- A buff with flight data stops gravity, and the stick moves the fighter in the air.
- The flight ends when its time ends. A hit, a landing or a press of JMP also ends it.
- Core: it has this now: rules 8 and 9, `MoveSchema.buff` and `buff.flight` (task 0611).
- Moves: Burner lift.

### 5.6 The air dash

- A fighter with air dash data dashes in the air with two taps forward or back.
- It does not fall for the time of the dash.
- Core: it has this now: rule 6, `movement.airDash` of the fighter (task 0608). The back dash needs GRD held.
- Moves: none. It is movement data of Diode.

### 5.7 A move that ends in the air

- An air move with an air recovery ends in the air. The fighter is then free before it lands.
- Core: it has this now: rule 5, `MoveSchema.airRecovery` (task 0608).
- Moves: the six air normals and Slant bolt.

## 6. Combos

`tests/content-beamtech.test.ts` plays each combo with real inputs. Each press comes 0 to 3 ticks after the first possible tick. No bot plays them yet.

- The dummy stands and does not guard.
- A test passes when one `combo_ended` event shows the hits and the damage of the result line.
- The damage uses the scale of `rules.hit`: 100, 100, 90, 80 percent and so on, down to 30.
- The move line gives the move ids in the order of the hits.

### Combo 1: the chain into the lance

- Start: 0.6 m from the dummy.
- Inputs: `LP, LK, MP, MK, HP, HK, QCF + LK`
- Moves: `spark-jab`, `heel-tap`, `arc-palm`, `coil-kick`, `halo-swing`, `comet-heel`, `lumen-lance-l` (3 hits)
- Result: `9` hits and `267` damage with the damage scale. The sum before the scale is `381`.
- Each hit: `25, 30, 40, 44, 52, 51, 11, 8, 6`.
- Why it connects: the hit stun of Comet heel is 25, and the light lance starts in 14.
- The lance reaches 3.4 m, so the push of the chain does not matter.

### Combo 2: the bolt into the hyper

- Start: 0.6 m from the dummy, with one bar or the refill meter.
- Inputs: `MP, MK, HP, QCF + HP, QCF + LP and MP`
- Moves: `arc-palm`, `coil-kick`, `halo-swing`, `glint-bolt-h`, `prism-flood` (20 hits)
- Result: `24` hits and `407` damage with the damage scale. The sum before the scale is `525`.
- Each hit: `45, 55, 67, 40`, then 20 hits of `10`.
- Why it connects: the hit stun of Halo swing is 23, and the heavy bolt starts in 14.
- The hyper cancels the bolt in the frames 15 to 23, after the bolt hits.
- The bolt hits on frame 16 or later. The motion of the hyper waits at most 10 ticks for its button, so it must not come too early in the bolt.

### Combo 3: the pillar into the hyper

- Start: 2.1 m from the dummy, with one bar or the refill meter.
- Inputs: `forward, down, down-forward + MP`, then `QCF + LP and MP`
- Moves: `beacon-pillar-m`, `prism-flood` (20 hits)
- Result: `21` hits and `385` damage with the damage scale. The sum before the scale is `385`.
- Each hit: `85`, then 20 hits of `15`.
- Why it connects: the pillar launches the target, and the hyper cancels the pillar.
- The beam is 1.2 m high, so it holds a target that is low in the air.

### Air route

- Start: 0.6 m from the dummy.
- Inputs: `forward + HP, JMP, LP, LK, MP, MK, JMP, LK, MK, HP`, then `LP` on the ground
- Moves: `uplink-palm`, follow jump, `air-spark`, `glide-knee`, `air-arc`, `glide-kick`, double jump, `glide-knee`, `glide-kick`, `zenith-smash`, `spark-jab`
- Result: `9` hits and `271` damage with the damage scale. The sum before the scale is `395`.
- Each hit: `70, 25, 27, 36, 35, 18, 25, 28, 7`.
- This is the route of the brawler: launcher, follow jump, four air normals, double jump, two air normals, spike, bounce.
- The air recovery does not change it: each press comes inside the cancel window of the move before it.

### Signature test

The flight is not in a combo. Test it alone:

- Start: 3 m from the dummy. Input: `forward, down, down-forward + MK`.
- Result: one `buff_started` with 180 ticks. Diode is in the air after frame 11.
- With no stick, the height of Diode stays for 60 ticks. With the stick up, Diode rises to 2.2 m and stops.
- Then `QCF + LP` gives `slant-bolt-l`. The bolt hits the dummy, or it ends with the reason `floor`.
- Diode is free 14 ticks after the shot, and it is still in flight.
- After 180 ticks, one `buff_ended` comes with the reason `time`, and Diode falls.
