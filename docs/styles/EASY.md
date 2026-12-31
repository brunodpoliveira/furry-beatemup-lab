# The easy inputs of the styles

**Proposal, not confirmed by Bruno.** PROPOSED: each rule, each field name and each value in this file.

The easy mode lets a player start a special or a hyper with two buttons and no motion. This file has the data of that mode and the rules of the content check. Task 0705 built the schema and the check. Task 0707 gave each style its table (section 4). Task 0708 built the chords in the core (section 5). Task 0710 built the auto step (section 6). Task 0736 added the chord `special2` to the data and to the check. Task 0737 built this chord in the core (section 5).

## 1. The words

**Proposal, not confirmed by Bruno.**

| Word | Meaning |
|---|---|
| chord | Two attack buttons that go down together. |
| slot | The stick direction that goes with a chord: `neutral`, `side`, `up` or `down`. |
| family | The moves of a style with the same name, group, stance, motion and `onlyFrom`. They are the strengths of one move. |
| auto list | The moves that repeated presses give, in their order. |

## 2. The data

**Proposal, not confirmed by Bruno.**

The block `easy` of `content/rules.json` holds the three chords. Each style uses the same chords.

```json
"easy": { "special": ["mp", "hp"], "special2": ["mp", "mk"], "hyper": ["mk", "hk"] }
```

The block `easy` of a style in `content/styles.json` holds the table of that style. This is the table of the brawler:

```json
"easy": {
  "ground": {
    "special": { "neutral": "fox-fire-m", "side": "dash-kicks-m", "up": "rising-fang-m", "down": "crescent-tail-m" },
    "hyper": { "neutral": "nine-tail-flare", "side": "fang-ladder", "down": "wildfire-chase" },
    "auto": ["jab", "shin-kick", "cross", "side-kick", "sky-upper", "jump"]
  },
  "air": {
    "special": {},
    "hyper": {},
    "auto": ["air-jab", "air-knee", "air-elbow", "air-kick", "hammer-fist", "drop-kick"]
  }
}
```

- `special`, `special2` and `hyper` map a slot to a move id. `auto` is the auto list.
- The block needs the two parts `ground` and `air`. Each part needs `special`, `hyper` and `auto`. Each of the three can be empty.
- A part can also have the map `special2`. A part with no such map counts as a part with an empty map.
- A slot with no entry uses the entry of `neutral`.
- `side` is left or right, also with up or down.
- The word `jump` in an auto list is the jump of a `jump` cancel. It is not a move id.
- A style can have no block. Such a style has no easy input.

### The second map of specials

**Proposal, not confirmed by Bruno.** Only the pair MP + MK is canon (`docs/RULINGS.md`, round 25).

- The chord `special2` reads the map `special2`. This map is for the special families that have no slot in `special`.
- The two maps have four slots each. So a style has eight ground special families at most.
- Only the ooze and the beamtech have entries in `special2` now (section 4).

## 3. The rules of the content check

**Proposal, not confirmed by Bruno.**

`pnpm fb content-check` proves these rules. Each problem starts with the number of its rule, for example `easy rule 4`.

1. Each id is a move of the style, and its stance is the stance of its part. An entry is not a part of a series.
2. An id under `special` or `special2` has the group `special`. An id under `hyper` has the group `hyper`.
3. Each special family of the style has an entry in `special` or in `special2`. Each hyper family has an entry in `hyper`. The entry is in the part of its stance. A part of a series is no family of its own.
4. A map with an entry has the slot `neutral`.
5. An entry of `auto` is a normal, a command move or a special, or the word `jump`. Only the last entry can be `jump`.
6. No id is in an `auto` list two times. No hyper is in an `auto` list, because a combo spends no meter by itself.
7. Each entry of `auto` after the first one has its cancel in the data of the entry before it.
8. Each chord has two different attack buttons. `special` and `hyper` share no button. `special2` shares one button at most with each of them.
9. No move has the two buttons of a chord in its own input. This rule covers the three chords.
10. No special family has an entry in the two maps `special` and `special2`.

### The cancel of rule 7

| The entry | The cancel that the entry before it needs |
|---|---|
| a normal | `chain`, and the entry has a higher `chainStep` |
| a command move | `command` |
| a special | `special` |
| `jump` | `jump` |

- The core starts no move of the type `grab` and no move from a run with a cancel. So such a move can only be the first entry.
- The check does not read the cause and the frames of the cancel. It does not prove that the entry hits.

### One fault gives one problem

- Rule 3 does not run for a map with an entry that breaks rule 1 or rule 2. The wrong entry can be the family that rule 3 does not find. For this, `special` and `special2` count as one map.
- For a special family, the problem of rule 3 names the map `special`. The entry can also go into `special2`.
- Rule 7 does not read an entry that breaks another rule.
- Rule 9 does not run for a chord that has not two different attack buttons.
- So a second problem can show after the repair of the first one. Run the check again after each repair.

The tests are in `tests/content-easy.test.ts`.

## 4. The tables of the ten styles

**Proposal, not confirmed by Bruno.**

`content/styles.json` holds these tables. Each special is the medium move of its family. For the hypers, the slot `neutral` has hyper 1, `side` has hyper 2 and `down` has hyper 3. The brawler, the feral and the ooze have hyper 2 and hyper 3 (task 0726). The tendril, the bruiser and the grappler have them too (task 0727). The shadow, the beamtech and the leech have them since task 0728. Task 0762 added the gunslinger with its three hypers.

### The specials

| Style | `neutral` | `side` | `up` | `down` | air `neutral` |
|---|---|---|---|---|---|
| brawler | `fox-fire-m` | `dash-kicks-m` | `rising-fang-m` | `crescent-tail-m` | |
| feral | `thicket-ram-m` | `pinning-pounce-m` | `treetop-snap-m` | `brush-whirl-m` | |
| ooze | `gulp-lunge-m` | `slab-drop-m` | `cellar-spout-m` | `puddle-ring-m` | |
| tendril | `undertow-line-m` | `bulkhead-shove-m` | `kelp-helix-m` | `eddy-wheel-m` | |
| bruiser | `creeping-fault-m` | `rubble-run-m` | `tumbling-crag-m` | `standing-stone-m` | |
| grappler | `deadfall-drop-m` | `long-haul-m` | `canopy-catch-m` | `salmon-scoop-m` | `bough-breaker-m` |
| shadow | `night-needle-m` | `murmuration-m` | `skyward-gyre-m` | `eventide-step-m` | `falling-needle-m` |
| beamtech | `glint-bolt-m` | `lumen-lance-m` | `burner-lift-m` | `beacon-pillar-m` | `slant-bolt-m` |
| leech | `hunger-lunge-m` | `sheepskin-m` | `whetted-fang-m` | `bone-picker-m` | |
| gunslinger | `long-report-m` | `promenade-m` | | | |

- `neutral` is the main move, `side` goes forward and `up` goes up.
- The gunslinger has two special families. So its slots `up` and `down` give the move of `neutral`.
- The beamtech also has the slot `down` in the air: `volt-drop-m` (task 0770). No other style has a second air special.

### The specials of the third chord

**Proposal, not confirmed by Bruno.** Task 0746 added the entries of the ooze. Task 0770 added the entry of the beamtech.

| Style | `neutral` | `side` | `up` | `down` | air `neutral` |
|---|---|---|---|---|---|
| ooze | `curd-spit-m` | `rolling-boil-m` | | | |
| beamtech | `dynamo-crown-m` | | | | |

- The empty slots give the move of `neutral`.
- The two moves of the ooze need mass (`docs/GDD.md`, section 18). With too little mass, the chord gives a normal, as a chord with no entry does.
- The bot of `easy-keys` sets the mass that the move needs before it presses the chord. It reads the step and the cost from the data.

### The hypers and the auto lists

| Style | Hyper `neutral` | Hyper `side` | Hyper `down` | Auto list of the ground |
|---|---|---|---|---|
| brawler | `nine-tail-flare` | `fang-ladder` | `wildfire-chase` | `jab`, `shin-kick`, `cross`, `side-kick`, `sky-upper`, `jump` |
| feral | `bramble-frenzy` | `undergrowth-maul` | `thornball-tumble` | `nip`, `paw-swat`, `raking-claw`, `shoulder-bump`, `deep-bite`, `buck-kick`, `snout-heave`, `jump` |
| ooze | `high-tide` | `five-wells` | `sinkhole-feast` | `goo-prod`, `puddle-lap`, `taffy-reach`, `belly-bulge`, `geyser-hoist`, `jump` |
| tendril | `six-line-squall` | `mooring-knot` | `riptide-reel` | `feeler-flick`, `toe-lash`, `long-spar`, `keel-prod`, `buoy-toss`, `jump` |
| bruiser | `bedrock-breaker` | `caldera-vent` | `summit-collapse` | `stone-knuckle`, `pebble-kick`, `shale-palm`, `ridge-kick`, `crust-lifter`, `jump` |
| grappler | `heartwood-crush` | `sawmill-spin` | `cordwood-stack` | `cuff`, `root-kick`, `heavy-mitt`, `trunk-knee`, `shoulder-hoist`, `jump` |
| shadow | `longest-night` | `owl-light-volley` | `moonless-hour` | `dusk-flick`, `shade-stamp`, `sliver-claw`, `veil-kick`, `moonrise-claw`, `jump` |
| beamtech | `prism-flood` | `raster-sweep` | `flashover-ring` | `spark-jab`, `heel-tap`, `arc-palm`, `coil-kick`, `uplink-palm`, `jump` |
| leech | `lean-season` | `midwinter-marrow` | `hollow-belly-howl` | `lean-jab`, `heel-nick`, `hungry-paw`, `gaunt-kick`, `hackle-raise`, `jump` |
| gunslinger | `powder-reel` | `brass-hail` | `full-broadside` | `snap-shot`, `dust-scuff`, `hip-shot`, `jig-kick`, `both-barrels` |

- The auto list of the air has the six air normals of the style in the chain order.
- Each slot has its own line in `content/styles.json`. Put the line of a new hyper above the line `neutral`. Then the new hyper needs one new line and no other change.

### The list of a style with forms

**Proposal, not confirmed by Bruno.** Task 0762 made this list.

- A follow move starts by the form rule and not by a cancel. So rule 7 permits no follow move in a list.
- The ground list of the gunslinger ends with `both-barrels`. This move gives the form Fold.
- After that, each press of `lp` starts the shot of the form that is on: `unfold`, `sight-line` and `skim-shot`. These starts have no key `easy`.
- The skim shot gives Fold again. The flow used that form, so the flow ends there. The combo has 9 hits and 239 damage.
- The list has no jump. So the air list plays only after the player starts the launcher and jumps.
- The list with `deep-curtsy` as its sixth normal starts from 0% to 72% of the range. The list of now starts from 0% to 98%. The table of the next section explains the percent.

### Why eight lists have no heavy normal

The design gives each ground list the six normals, the launcher and `jump`. Each hit pushes the dummy away. After the six normals, most launchers do not reach it.

The table shows how far from the dummy a list can start. 0% is the contact of the two bodies, and 100% is the farthest place where the first normal hits. From each place up to the number, each move of the list hits and the jump starts.

| Style | 6 normals | 5 normals | 4 normals | In the data |
|---|---|---|---|---|
| brawler | no place | 1% | 46% | 4 |
| feral | 92% | 92% | 92% | 6 |
| ooze | no place | 16% | 59% | 4 |
| tendril | 6% | 32% | 53% | 4 |
| bruiser | no place | 33% | 73% | 4 |
| grappler | no place | 26% | 70% | 4 |
| shadow | no place | 2% | 46% | 4 |
| beamtech | no place | 9% | 54% | 4 |
| leech | no place | 1% | 50% | 4 |

- The lists of the table are the first 4, 5 or 6 normals of the chain, then the launcher and `jump`. Task 0707 measured them in steps of 5 mm.
- The player pressed each input on the tick after the hit before it. A late press can give another result.
- The tendril could keep the six normals, but only at the contact of the bodies. So its list is short too.
- From a place that is farther away, the first normals hit and a later move of the list misses.
- From the contact of the bodies, each fighter also goes through its whole air list. The test of section 6 shows it for one press time.

Task 0711 measured the two lists from farther places on 2026-12-28, with one press of `lp` each 4 to 15 ticks:

| Place | Result |
|---|---|
| 0% to 40% | Each list plays to its end with one press each 12 ticks or faster. |
| 0% to 40%, one press each 15 ticks | The air list stops after its first move for the feral at each place, for the ooze and the tendril from 20%, and for the beamtech at 40%. |
| 60% | Only the feral, the bruiser and the grappler go through the two lists. The other six do not get the follow jump. |
| 80% | Only the feral goes through the two lists. |

- This measurement is older than the rule of task 0690: the fighter stays beside its target in the follow jump. Task 0690 measured only the contact of the bodies again.
- From the contact of the bodies, the table of section 6 is newer. There, each list also plays to its end with one press each 15 ticks.

`tests/content-easy-tables.test.ts` plays each ground list with each fighter, from 0%, 20% and 40%, to the two sides.

## 5. The chords in the core

**Proposal, not confirmed by Bruno.**

These rules apply only to a fighter with the input mode `easy` and a style with a table. The code is in `src/core/easy.ts` and `src/core/moves.ts`. A manual fighter keeps each result of before.

### The start

- A chord with a stick direction starts the move that the table names for the stance and the slot. No motion is necessary.
- The manual input of each move also works. If the two inputs fit one move, the manual input counts.
- The other conditions are those of the manual input: the stance, the meter cost, the object limit, the lent move and the cancel rules.
- The core goes through the moves in the usual priority order. If the move of the chord cannot start, the two buttons can start a normal, as in manual mode.
- A chord does not start a grab special from a cancel. This is the rule of each grab.

### The order of the chords

**Proposal, not confirmed by Bruno.** Only the pair MP + MK is canon (`docs/RULINGS.md`, round 25).

`special2` shares `mp` with `special` and `mk` with `hyper`. So three buttons can fit two chords.

- The order is `hyper`, `special`, `special2`. The first chord whose move can start gives the move.
- A hyper with too little meter cannot start. The core still emits `meter_short` for it.
- A chord with no entry in the stance of now starts nothing. So `mp` with `mk` gives a normal in a style with no entry in `special2`.
- The order of the moves in the style does not decide between two chords.

| The buttons | The move |
|---|---|
| `mp`, `hp` and `mk` on one tick | the move of `special` |
| `mp`, `hp` and `mk` on one tick, and `special` has a grab that cannot start from a cancel | the move of `special2` |
| `mp`, `mk` and `hk` on one tick | the hyper |
| `mp`, `mk` and `hk` on one tick with too little meter | the move of `special2` |
| `mp`, then `hp` and `mk` together 1 to 3 ticks later | the move of `special` |
| the two buttons of a chord, then a third button | the move of the first two buttons only |

- A chord replaces a normal or a command move only. So a third button never changes a special or a hyper that a chord started.
- The manual input of a hyper keeps its own window for the second button (`docs/GDD.md`, section 7).

### The slot

- The slot comes from the stick at the tick of the newest press of the chord. It does not read the facing.
- A press can wait in a hit stop. A later move of the stick does not change its slot.
- A free fighter on the ground turns to the side of the stick, and then its move starts on the same tick. So the move goes to the side that the player holds.
- A run and a dash keep the old side. The held guard button also keeps it.

### The second button can come late

- The second button can come up to `multiPressTicks` ticks after the first one. The value is 3 now.
- The special or the hyper then replaces the normal or the command move of the first button. `move_ended` has the reason `replace`.
- The first move must come from a free status, and it must be in its startup with no result.

### One chord button waits in a cancel

- While a move plays, a press of a chord button waits until it is `multiPressTicks` ticks old. Before that, it starts no normal, no command move and no auto step.
- This time lets the other button of the chord come. With no such rule, the first button starts the next normal of the chain, and the special does not come.
- `mp` waits when `special` or `special2` can start a move. `mk` waits when `hyper` or `special2` can start one. `hp` and `hk` have one chord each.
- The age counts each tick, also the ticks of a hit stop. So an early press in a hit stop does not wait after it.
- A free fighter does not wait. `lp` and `lk` are in no chord, so they never wait.
- A chord button waits only when its chord can start a move in the stance of now. The core reads the table for this: the map of the chord in that stance has an entry.
- So `mp` and `hp` wait in the air only for a style with an air special. No style has an air hyper or an air entry in `special2` now, so `mk` and `hk` never wait in the air.
- A part with no entry in `special2` makes no button wait for that chord.
- The wait does not read the meter, the slot or the cancel rules. With an empty meter, `mk` and `hk` still wait on the ground.

### The event

- `move_started` has the key `easy` with the name of the chord: `special`, `special2` or `hyper`. An auto step has the value `auto` (section 6). A manual start has no such key.
- An easy start emits no `motion_read`.

The tests are in `tests/core-easy-inputs.test.ts`. The tests of `special2` use a copy of the content, so they do not depend on the entries of a style. The scenario `easy-keys` plays the entries of the ooze and of the beamtech.

## 6. The auto step in the core

**Proposal, not confirmed by Bruno.**

Repeated presses of one attack button play the auto list. This section applies only to a fighter with the input mode `easy` and a style with a table. The code is in `src/core/easy.ts` and `src/core/moves.ts`.

### The step

- The core reads the auto list of the stance of now. The move that plays is one entry, and the next entry is the candidate.
- A new press of an attack button starts the candidate, if a cancel rule of the move that plays permits it now.
- The press counts as the input of the candidate. No other button and no motion is necessary.
- One press gives one step. A held button gives no step.
- When two attack buttons have a new press, the step uses the older press. A chord button that waits (section 5) does not count.
- The word `jump` gives the jump of the `jump` cancel. After a launch, it is the follow jump. In the air, it is an air jump.

### The slowest press speed

Task 0690 measured this on 2026-12-28, with one press of `lp` each N ticks from the contact of the bodies. The dummy stood in the middle of the room.

| Style | Slowest: one press each | Presses in a second | Hits of the combo |
|---|---|---|---|
| brawler | 18 ticks | 3.3 | 11 |
| feral | 18 ticks | 3.3 | 13 |
| ooze | 19 ticks | 3.2 | 11 |
| tendril | 19 ticks | 3.2 | 11 |
| bruiser | 21 ticks | 2.9 | 11 |
| grappler | 20 ticks | 3.0 | 11 |
| shadow | 18 ticks | 3.3 | 11 |
| beamtech | 19 ticks | 3.2 | 11 |
| leech | 18 ticks | 3.3 | 11 |
| gunslinger | 15 ticks, also 17 ticks | 4.0 | 9 |

- Each N from 2 ticks to the number of the table plays the full ground list and the full air list.
- The gunslinger plays its ground list and the three shots of its forms. Task 0762 measured it from 6 to 20 ticks. At 16 ticks the combo has 7 hits, and at 18 ticks it has 8.
- With a slower press, the combo has fewer hits. For most speeds, only the first normal hits.
- In the follow jump, the fighter stays beside its target (`docs/GDD.md`, section 5). So it looks at the dummy after its landing.

`tests/core-follow-jump.test.ts` plays each style with 7 press speeds from 8 to 18 ticks, to the two sides.

### When no step starts

- Each other rule comes first: a manual input, a chord and the jump button.
- After a whiff, no step starts, because no entry of now has a cancel on `whiff`.
- After a guarded hit, a step starts only where the cancel data has `guard`. So a guarded launcher gives no jump.
- The last entry gives no step. A move that is not in the list gives no step.
- A free fighter gets no step. Its press starts a manual move. So the first move of each list is a manual start.
- No step starts a hyper, because rule 6 of section 3 permits no hyper in a list. So no step costs meter.

### The event of a step

- `move_started` has the key `easy` with the value `auto`. A step emits no `motion_read`.
- The entry `jump` starts no move. It emits `jumped`, with no `easy` key.

The tests are in `tests/core-easy-auto.test.ts`.
