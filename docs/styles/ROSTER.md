# The first roster

**Proposal, not confirmed by Bruno.** PROPOSED: each new fighter, each name and each number in this file.

This file puts the fox, the five new biped fighters and the three creature fighters in one table. Then it says how the archetypes cover each other. The last section has the open questions for Bruno.

## 1. The fighters

| Fighter | Id | Species | Body plan | Body type | Style | Health | State |
|---|---|---|---|---|---|---|---|
| Fox | `fox` | fox | biped | normal | `brawler` | 1000 | In the game. |
| Diode | `protogen` | protogen | biped | normal | `beamtech` | 900 | In the game, with moves and poses. Not confirmed by Bruno. Design: `beamtech.md`. |
| Scoria | `dragon` | dragon | biped | large | `bruiser` | 1100 | In the game, with moves and poses. Not confirmed by Bruno. Design: `bruiser.md`. |
| Burl | `bear` | bear | biped | large | `grappler` | 1200 | In the game, with moves and poses. Not confirmed by Bruno. Design: `grappler.md`. |
| Gloam | `sergal` | sergal | biped | normal | `shadow` | 850 | In the game, with moves and poses. Not confirmed by Bruno. Design: `shadow.md`. |
| Tithe | `wolf` | wolf | biped | normal | `leech` | 950 | In the game, with moves and poses. Not confirmed by Bruno. Design: `leech.md`. |
| Bracken | `quad` | fox | quad | normal | `feral` | 1000 | In the game. |
| Dollop | `slime` | slime | slime | normal | `ooze` | 1000 | In the game. |
| Sargasso | `tentacle` | tentacle | tentacle | normal | `tendril` | 1000 | In the game, with moves and poses. Its moves are in `docs/GDD.md`, section 19. |

- The five new fighters use the skeleton and the boxes of the fox. The large body type scales them by 1.25.
- A new fighter id is the species, as the id of the fox is.
- No fighter has the body type `cub` yet.

## 2. The archetypes

| Fighter | Archetype | The plan in one line |
|---|---|---|
| Fox | All-round fighter | It has one tool for each case, and no best tool. |
| Diode | Zoner | It keeps the opponent far away with shots and beams. |
| Scoria | Armored heavy hitter | It walks through weak hits and lands one heavy blow. |
| Burl | Grappler | It gets close one time, and then each guess costs a grab. |
| Gloam | Rushdown | It is in the face of the opponent all the time. |
| Tithe | Drain fighter | It trades at close range, and each trade pays. |
| Bracken | Feral runner | It runs in on four legs and holds the target on the floor. |
| Dollop | Slow giant reach | It hits from 1.7 m and takes the target into its body. |
| Sargasso | Long limbs | It keeps the target at the end of its reach, and it pulls the target in from far. |

| Fighter | The signature |
|---|---|
| Fox | A shot, a rising strike with safe frames, a beam hyper. |
| Diode | Flight, two air dashes, a beam special. |
| Scoria | Move armor, a quake, a leap, the charge motion. |
| Burl | Six grabs. The guard stops none of them. |
| Gloam | A teleport, two air dashes, a rush of many hits. |
| Tithe | Drains, a damage buff, one borrowed special. |
| Bracken | A run, pounces, a pin. |
| Dollop | The devour, the lowest body. |
| Sargasso | The undertow line: a grab at range, up to 3.2 m. |

## 3. The numbers side by side

The values of the fox, of Bracken and of Dollop come from the content. The other values are proposals.

| Fighter | Walk | Fastest normal | Longest normal | Ground chain | One combo with one bar | Hyper |
|---|---|---|---|---|---|---|
| Fox | 400 | 4 | 1.35 m | 360 | 486 | beam, 289 |
| Diode | 360 | 5 | 1.40 m | 315 | 450 | beam, 300 |
| Scoria | 300 | 6 | 1.50 m | 435 | 600 | strike, 330 |
| Burl | 280 | 5 | 1.44 m | 380 | 445 | grab, 360 |
| Gloam | 460 | 4 | 1.30 m | 310 | 452 | rush, 330 |
| Tithe | 420 | 4 | 1.25 m | 345 | 455 | rush, 290 |
| Bracken | 500, and a run of 1150 | 4 | 1.10 m | 355 | not counted | rush |
| Dollop | 260 | 5 | 1.70 m | 400 | not counted | beam, 299 |

How to read the table:

- The walk is the speed along the stage, in tenths of a millimetre for each tick.
- The fastest normal is its startup in ticks. The first active frame is one more.
- The longest normal is the longest reach of a ground normal. For a large body, the value is after the scale.
- The chain is the damage of the six ground normals before the damage scale.
- The combo is MP, MK, HP, HK, one special and the hyper, with the damage scale.
- The combo of Burl is the launcher and the hyper, because no cancel goes into a grab.
- The key driver plays a shorter combo with the hyper for Scoria and Gloam, and the hyper alone for Tithe, because one status has a cap of 240 ticks (`docs/GDD.md`, section 16). A search can find a better combo for each fighter.

What the numbers say:

- Four of the five new chains are in the limit of 15 percent around the brawler. The chain of Scoria is 21 percent over it, on purpose.
- The combo of Scoria does 23 percent more than the combo of the fox. This is the "huge damage" of its archetype.
- No normal starts in less than 4 ticks. The content check asks for this.
- The health goes from 850 to 1200. The fast fighters have less, and the slow fighters have more.

## 4. Who beats whom

PROPOSED: these are the matchups that the designs aim for. No playtest and no bot proved them.

### The triangle

Three archetypes make a triangle. Each one beats the next.

1. **Range beats weight.** Diode beats Scoria and Burl. The slow walkers must cross the room under shots. The body armor takes no shot, because a special has no light or medium strength.
2. **Speed beats range.** Gloam beats Diode. The teleport goes through a shot or a beam with its safe frames. Each shot and each beam from the floor has 22 ticks of recovery or more.
3. **Weight beats speed.** Scoria and Burl beat Gloam. The body armor takes each light and medium hit, and each hit of its rush. One grab costs Gloam a fifth of its health.

### The answers inside the triangle

A matchup is an edge, not a wall. Each loser has a tool:

- Scoria against Diode: the quake runs 3.8 m along the floor, and it knocks down. The leap goes over a bolt.
- Burl against Diode: the running grab covers 3 m. It is the worst matchup of the roster, and the bear needs its health for it.
- Diode against Gloam: the pillar stands where the teleport ends, at one of three distances.
- Gloam against the large bodies: the needle is a special, so it interrupts. The heavy normals and the throw do too.

### The three fighters outside the triangle

- **Fox:** It is the middle of the roster. It has a shot against the slow bodies and a safe rising strike against the fast ones. It loses a little to Diode, and it beats Burl a little.
- **Tithe:** It is even against most fighters at the start, and it gets better with time. It loses to Diode until its first borrow, and it loses to Burl at close range.
- **Burl against Scoria:** The grabs do not care for armor, so Burl has the edge at close range. Scoria has the quake and the leap for the middle distance.

### The table

Read a row against a column. The sign `+` means that the row has the edge. The sign `-` means that the column has it. The sign `=` means even.

| | Fox | Diode | Scoria | Burl | Gloam | Tithe |
|---|---|---|---|---|---|---|
| Fox | | `-` | `=` | `+` | `=` | `=` |
| Diode | `+` | | `+` | `+` | `-` | `+` |
| Scoria | `=` | `-` | | `-` | `+` | `=` |
| Burl | `-` | `-` | `+` | | `+` | `+` |
| Gloam | `=` | `+` | `-` | `-` | | `=` |
| Tithe | `=` | `-` | `=` | `-` | `=` | |

Two risks show in the table:

- Diode has four good matchups. The first playtest must look at it. Its checks are its low health, its long recoveries and the flight with no guard.
- Tithe has no good matchup at the start of a fight. If the long fight does not pay, raise the drains.

### The creature fighters

- **Bracken** is a second fast fighter. Its run gets past shots, so it is good against Diode. Its light bites do not stop a large body.
- **Dollop** has the longest reach and the slowest walk. It keeps Tithe and Gloam out, and it cannot reach Diode.
- **Sargasso** has a grab at range. That grab does not care for armor, so it can be the second answer to the large bodies.

## 5. The new rules for each fighter

`CORE-RULES.md` has the 11 rules. This table shows which fighter needs which rule.

| Fighter | Rules | Other needs |
|---|---|---|
| Scoria | 1 | Task 0413 (body armor). |
| Burl | 1, 2 | Task 0413. The circle grab uses rule 2 since task 0617. |
| Gloam | 3, 4, 5, 6, 7 | none |
| Diode | 3, 5, 6, 7, 8, 9 | none |
| Tithe | 8, 10, 11 | The field `lends` in each style. |

Each new fighter also needs poses, a model and sounds. That work is not in this design.

## 6. Open questions for Bruno

Each question has the answer that this design recommends.

1. **The names and the ids.** The fighters are Diode, Scoria, Burl, Gloam and Tithe. The style ids are the ids of the task. Are they right?
   Recommended: yes. The second choice for `leech` is `siphon`, because a leech is also an animal.
2. **Two large bodies.** The dragon and the bear both get the body armor of task 0413. Is that right?
   Recommended: yes, for the first playtest. If the bear is too safe, give it the normal body and keep its health.
3. **The circle motion.** It is a new input rule for one special of the bear. Does the core get it?
   Recommended: yes, as the last rule. Task 0617 built it. If Bruno says no, the grab uses QCB + punch with GRD held again.
4. **The flight.** In flight, the stick moves the fighter up and down. The fighter does not move in the belt. Is that right?
   Recommended: yes. The other choice is a hover at one height, with the usual movement in the belt.
5. **The teleport.** It goes a fixed distance from the fighter, and it does not look for the target. Is that right?
   Recommended: yes. It is then the same against one opponent and against a crowd.
6. **The borrow.** Each style lends one special (the table in `leech.md`). A biped shows a plain pose for a move of another body plan. Is that right?
   Recommended: yes to both, for the first version.
7. **The damage of the bruiser.** Its chain does 435, and its combo with one bar does about 555. The fox does 360 and 432. Is that the right size of "huge"?
   Recommended: keep it for the first playtest. The body armor changes the feel more than these numbers.
8. **The build order.** The order by new rules is bruiser, grappler, shadow, beamtech, leech. Is that right?
   Recommended: yes. The bruiser needs one new rule and task 0413, so it is the first to play.
