# Style `gunslinger`: design

**Proposal, not confirmed by Bruno.** PROPOSED: each name and each number in this file. A playtest must tune the numbers.

- The style id is `gunslinger`. It is the word of Bruno for the archetype.
- Bruno gave three things on 2026-12-28. The pistols make no projectile. A large muzzle flash shows the range. The moves flow, as the moves of a kung fu fighter with stances do.
- The design room chose each other thing.
- This text names no other game and no film.
- This file is a copy of the design. Task 0762 put the style into the content. The section "What the build changed" has each number that is not the number of the design.
- The shot rule (section 5.1) and the form rule (section 5.2) are in the core. Task 0760 and task 0761 built them. `docs/GDD.md`, section 7, has the rules of now.
- A style must fit each species. So no move name uses a part that only one species has.
- Each move name is new. No name, pose or effect comes from another game.

Archetype: a pistol dancer for close and middle range.

Words of this text:

| Word | Meaning |
|---|---|
| shot | A hit of a strike with a long, thin box. No object flies. |
| flash | The effect of a shot. Its length is the length of the box. |
| form | A named pose that a move leaves its fighter in, for a short time. |
| follow move | A move that starts only in one form. |
| flow | The moves from the first move of a free fighter until the fighter is free again. |
| plain end | The last frame of a move by its frame data: startup, active and recovery. |

## What the build changed

**Proposal, not confirmed by Bruno.** Task 0762 made these changes. Each other number of section 4 is the number of the design.

| Item | Design | Now | Reason |
|---|---|---|---|
| Reach down of `promenade-m` | `0` | `0.25` | The low edge of its box is at 0.90 m. The box went over a crouch and over the slimes. A test asks that each ground box reaches under each crouch. |
| Depth of the boxes, walk in depth, step in depth | values in metres | none | The room has three planes now. A box has a `reach` in planes: `0`, `1` for `sawdust-sweep` and `2` for each hyper. |
| Inputs of the hypers | two quarter circles and one button | one quarter circle and two buttons | The hyper design (`docs/GDD.md`, section 7). |
| `powder-reel` | 7 shots of 50, the last one 100 | 7 shots of 40, the last one 100 | The hyper design asks for about 300 damage in front. |
| `brass-hail` | `40`, then 6 hits of `55` | `30`, then 6 hits of `45` | The hyper design asks for about 300 damage. |
| `full-broadside` | 1 bar, freeze 30, 16 hits of `24` | 2 bars, freeze 45, 16 hits of `28` | It is hyper 3. The hyper design asks for about 450 damage. |
| Combos 3, 4 and 5 | `328`, `345` and `342` damage | `373`, `514` and `398` damage | All hits of a hyper have one scale now, and it is 50 percent or more. |
| Bars of combo 4 | `1` | `2` | The beam costs two bars. |

These values are not in the design. The build chose them:

- The first hit of `brass-hail` has a hit stun of 30. The hold starts on that hit, so the stun counts only when no hold can start.
- `brass-hail` stops at a guard (`endsOnGuard`), as each beatdown of the roster.
- The last shot of `powder-reel` launches, and it has no knockdown mark.
- `twirl-out` has one hit in its hold, so its `gapTicks` is `1` and it has no effect.
- The two grabs have the strength `medium`. The follow moves have the group `command`.

What the tests show:

- The combos 1 and 2 and the air route have the hits and the damage of the design. No number of the pattern changed for them.
- Each combo connects with each press 0, 1, 2 or 3 ticks after the first possible tick, to the two sides.
- `closed-hold` does 30 with the grab, then 35 and 31.
- In the easy mode, repeated presses of LP play `snap-shot`, `dust-scuff`, `hip-shot`, `jig-kick` and `both-barrels`. Then each press starts the shot of the form: `unfold`, `sight-line` and `skim-shot`. The combo has 9 hits and 239 damage.
- With one press each 16 ticks, this combo ends after 7 hits. With one press each 18 ticks, it ends after 8 hits. One press then comes more than 5 ticks after the start of its form.

## 1. Identity

- **How it wins:** A string ends in a form. Each form gives a choice: a fast kick, a long shot, a grab or a finisher. The opponent must guess again at each form.
- **Strong points:** Normals with a long reach. Strings that go on after a guard or a miss. Ten follow moves on single buttons. Shots to the front, to the back, up and down.
- **Weak points:** No guard, no walk and no jump in a form. A shot is thin in depth and lasts 2 ticks. A flow ends after three forms, and its end is open. The chain does little damage.

## 2. The fighter

| Item | Value |
|---|---|
| Name | Mesquite (PROPOSED) |
| Fighter id | `hare` (PROPOSED) |
| Species | `hare` (PROPOSED). The record starts with the species `rabbit` (task `shell-skin-hare`). |
| Body type | `normal` |
| Body plan | `biped` |
| Style | `gunslinger` |
| Health | `950` (PROPOSED). The fox has `1000`. |
| Boxes | The boxes of the fox. All bipeds use one skeleton. |

The health is a little low. The normals reach far, so Mesquite starts more exchanges than it takes.

### Movement, relative to the fox

| Value | Fox | Mesquite (PROPOSED) | Reason |
|---|---|---|---|
| Walk along the stage | `400` | `420` | A light step. The style lives at the edge of its reach. |
| Dash | `917` for `18` ticks | `950` for `16` ticks | A short, fast dash: 1.52 m. The fox goes 1.65 m. |
| Back dash | `800` for `14` ticks | `850` for `13` ticks | Almost the same distance, one tick faster. |
| Jump, up | `1188` | `1188` | The same jump. |
| Jump, along the stage | `400` | `420` | The same part of the walk. |
| Air dash | none | none | |
| Flight | none | none | |

Speeds are in tenths of a millimetre for each tick.

### The skin: first choice, cost 0

The first choice is the model of the rabbit with new colors.

- The room looked at the sheet of the rabbit. It has sand fur, a blue top and blue shorts, white paws and long ears. It is lean, with long legs.
- A hare has the same shape. So the same mesh and the same 23 bones fit.
- PROPOSED colors: the fur becomes a dark red-brown, and the clothes become a dark slate grey. The white parts stay.
- A new script changes the two color ranges in the base color picture. It uses no paid service.
- The result is the file `art/species/hare/hare.glb` and one row in `SKINS` for the species `hare`.
- Two fighters then share one mesh. Their colors, their styles and their pistols differ.

One test wants a row for each fighter, and a fighter for each row. So the order is:

1. The content task adds the fighter `hare` with the species `rabbit`. It shows with the model of the rabbit at once.
2. The task `shell-skin-hare` adds the file and the row. It changes the species of the fighter to `hare` in the same commit.

Two more ways with cost 0 are in the questions for Bruno. The rabbit of the roster can take the style, with no new fighter. Or the model of the wolf gets new colors and becomes a coyote.

### The skin: second choice, a new model

- The species is a raccoon. Its dark mask and the rings of its tail are easy to see at a small size. The roster has no raccoon.
- The lead gave the cost: about 77,000 RFab tokens. The balance was 191,463 tokens.
- This choice needs the word of Bruno. No task of this file starts it.
- With a raccoon, the fighter id and the species are `raccoon`. Each other value of this file stays.

### The pistols

The fighter holds two pistols. The shell shows them in two parts.

1. **A prop on each hand:** three boxes for a barrel, a grip and a bright brass part.
2. **The flash.** It is an effect. It starts from the event `shot_fired` (section 5.1). It does not need the prop.

The prop with the rig that exists:

- The biped rig has the bones `LeftHand`, `RightHand`, `LeftForeArm` and `RightForeArm`. The hands are mittens: no bone moves a finger.
- First way: the shell makes each pistol a child of its hand bone. Then the pistol follows the hand, the facing and the body scale with no code for each frame.
- Second way: the shell puts each pistol at its hand bone on each frame. The flames under the feet work in this way today (`placeFire` in `src/shell/view.ts`).
- The barrel points along the line from the forearm bone to the hand bone.
- PROPOSED size: the barrel is 0.28 m long. That is larger than a real pistol, so the player sees it at the size of the game.
- A table of the shell gives the prop of a style: `gunslinger` has `pistols`. The core does not know the prop.
- A body with no hand bones gets no prop. The flash still shows. So each body plan can use a lent shot.
- A fighter with no loaded model is a plain box. It gets no prop, and the flash still shows.

The bright brass part has a purpose. It shows where the hands are in a fast string.

## 3. Move list

PROPOSED: each move, each name and each input of this section.

The list has 34 records and 30 names. Two names have three records each: the two specials. Each hyper has one record.

- The 14 normals and command normals have the shape of the brawler.
- The 10 follow moves are new. They take the place of two specials: this style has two specials, and the brawler has four.
- The style has three hypers, as the hyper design of Bruno asks.

### Normals

The chain order is LP, LK, MP, MK, HP, HK, on the ground and in the air. The punches are shots. The kicks are kicks.

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Snap shot | `snap-shot` | LP | strike | The lead pistol snaps up to the chest and fires one short shot. |
| Dust scuff | `dust-scuff` | LK | strike | The lead foot scuffs low along the floor at the ankle of the target. |
| Hip shot | `hip-shot` | MP | strike | The body turns side-on, and the rear pistol fires from the hip. |
| Jig kick | `jig-kick` | MK | strike | A quick hop, then the rear leg snaps out at the height of the waist. |
| Both barrels | `both-barrels` | HP | strike | The two pistols come together at the chest and fire as one. It ends in Fold. |
| Deep curtsy | `deep-curtsy` | HK | strike | The body drops and turns, and the rear leg sweeps round low. It ends in Bow. |
| Air snap | `air-snap` | LP in the air | strike | One pistol points forward and fires one short shot. |
| Hop knee | `hop-knee` | LK in the air | strike | One knee pushes forward under the body. |
| Skeet shot | `skeet-shot` | MP in the air | strike | The pistol follows a target ahead and fires a longer shot. |
| High step | `high-step` | MK in the air | strike | One leg pushes out and down, as on a high stair. |
| Plumb shot | `plumb-shot` | HP in the air | strike | One pistol points straight down and fires at the floor. A spike. |
| Hoedown | `hoedown` | HK in the air | strike | The two heels stamp down together. A spike. |

### Command normals

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| High salute | `high-salute` | forward + HP | strike | The pistol rises from the hip past the chin of the target and fires up. The launcher. |
| Sawdust sweep | `sawdust-sweep` | forward + HK | strike | The body drops to one paw and spins one time with a leg out. Knockdown. |

### The three forms

PROPOSED: the number of forms, their names and their poses.

| Form | Id | The pose |
|---|---|---|
| Bow | `bow` | Low. One knee is near the floor. The lead pistol points forward at the height of the hip. |
| Fold | `fold` | Closed. The two arms cross in front of the chest, and each pistol points to one side. |
| Span | `span` | Wide. The body stands side-on with the arms straight out: one pistol forward, one back. |

The three poses have three outlines: low, closed and wide. So the player and the opponent read the form at once.

### Follow moves

A follow move starts only in its form. Its input is one button with no motion. The buttons mean the same in each form:

- **LP** is the shot of the form. It goes to the next form: Bow, then Fold, then Span, then Bow.
- **LK** is the kick of the form. It goes round the other way: Bow, then Span, then Fold, then Bow.
- **HP** is the finisher of the form. No form comes after it.
- **MK** is a grab. Only Fold has it.

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Skim shot | `skim-shot` | LP in Bow | strike | The lead pistol fires along the floor. The body rises, and the arms cross. To Fold. |
| Upbeat | `upbeat` | LK in Bow | strike | The body springs up with a rising kick, and the arms open wide. To Span. |
| Rafter shot | `rafter-shot` | HP in Bow | strike | A low slide forward, then the two pistols fire straight up. The launcher of the flow. |
| Unfold | `unfold` | LP in Fold | strike | The crossed arms open one after the other, and each pistol fires forward. To Span. |
| Wind-down | `wind-down` | LK in Fold | strike | A spin kick at the height of the waist that ends low on one knee. To Bow. |
| Closed hold | `closed-hold` | MK in Fold | grab | The crossed arms catch the target, and the two pistols fire at no distance. |
| Swing doors | `swing-doors` | HP in Fold | strike | The arms fly open. One pistol fires to the front and one to the back. Knockdown. |
| Sight line | `sight-line` | LP in Span | strike | The front arm fires the longest shot of the flow, and the body sinks. To Bow. |
| Sashay | `sashay` | LK in Span | rush | A side step that glides forward with a side kick, and the arms cross. To Fold. |
| Closing time | `closing-time` | HP in Span | strike | The front pistol fires two times. Then the two pistols fire together. Knockdown. |

### Specials

| Move | Ids | Input | Type | What the body does |
|---|---|---|---|---|
| Long report | `long-report-l`, `long-report-m`, `long-report-h` | QCF + punch | strike | The body stands side-on with one arm straight, and the pistol fires one long shot. |
| Promenade | `promenade-l`, `promenade-m`, `promenade-h` | QCF + kick | rush | A dance step forward with a strike. It ends in a form. |

- Punch means LP, MP or HP. Kick means LK, MK or HK. The button gives the strength.
- The button of Promenade gives the form. LK is a low kick into Bow. MK is a push with crossed arms into Fold. HK is a long side kick into Span.
- The style lends the three records of Long report (`lends`).

### Throw

| Move | Id | Input | Type | What the body does |
|---|---|---|---|---|
| Twirl out | `twirl-out` | LP + LK | grab | The paws take the target and spin it one time. One shot at no distance sends it away. |

The throw needs a near target. It beats the guard.

### Hypers

| Move | Id | Kind | Input | Type | What the body does |
|---|---|---|---|---|---|
| Powder reel | `powder-reel` | martial | QCF + LP and MP | strike | The body dances through Bow, Fold and Span by itself. It fires to the front and to the back. |
| Full broadside | `full-broadside` | large beam | QCF + HP and HK | beam | The two pistols lock side by side, and one giant flash fills the lane. |
| Brass hail | `brass-hail` | beatdown | QCF + LK and MK | rush | A run at the target. On a hit: shots and kicks at no distance, then one last shot. |

The first two hypers cost one bar, and Full broadside costs two.

## 4. Data sketch

PROPOSED: each frame, each box, each damage value, each stun and each speed of this section. Bruno gave none of them.

Read the tables in this way:

- Frames are `startup / active / recovery` in ticks at 60 Hz. The first active frame is `startup + 1`.
- For a move in the air, the third number is the recovery after the landing.
- A box is in metres from the place of the fighter.
- The value `x` goes toward the facing, from the near edge to the far edge. A box with negative values is behind the fighter.
- The value `y` goes up from the feet, from the low edge to the high edge.
- The value `down` is the reach down under the box (`reachDown`).
- The value `depth` is the half width of the design in the belt. It is not in the data. A box has a `reach` in planes in its place.

The stun, the speeds and the meter:

- The columns `On hit` and `On guard` show the stun in ticks.
- The number in brackets is the frame advantage of a hit on the first active frame. It counts the plain end of the move.
- For a move with more than one hit window, the number is for the last window.
- A second number has the word `form`. It is the advantage when a follow move starts on the first possible tick.
- A launch shows the speed along the stage, then the speed up. The unit is tenths of a millimetre for each tick.
- A spike shows the speed along the stage, the speed down, then the speed of the bounce.
- Meter is the gain of the attacker for each hit. It comes from the strength class in `rules.meter.gain`.
- A guarded hit gives half of the meter. No move has a meter value of its own.
- A ground normal has the push of the brawler normal on the same button: 240, 240, 360, 360, 540 and 600.
- An air normal has a push of 400. The command normals have a push of 300.
- A follow move and Promenade have a push of 240, where a table does not say other.
- An air finisher has a hit stun of 20. A hit with a launch or a knockdown on the ground has a hit stun of 0.
- Chip damage is 10 percent of the damage, for a move of the strength `special` or `hyper` only. This is the rule of today.

A row with the word `shot` has the shot mark of section 5.1. Its direction is `forward` where the row does not say it.

Mesquite has the normal body, so no scale changes the boxes.

The cancels are the cancels of the brawler (GDD, section 7), where a table does not say other:

- A ground normal cancels into the chain, a command normal, a special or a hyper.
- It does this on hit or on guard, from the first active frame to the last frame.
- An air normal cancels into the air chain on hit or on guard, and into a jump on hit.
- The window of an air normal is from the first active frame to frame 44.
- The launcher cancels into a jump on hit, in its recovery frames.
- A special and a follow move cancel into a hyper on hit or on guard.
- That window is from the first active frame to recovery frame 8.
- The throw, the grab, the knockdown command normal and the hypers have no cancel.
- A follow move does not start by a cancel. It starts by the form rule (section 5.2).

### Ground normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Meter |
|---|---|---|---|---|---|---|
| `snap-shot` | `5 / 2 / 9` | `25` | shot: `x 0.15 to 0.90, y 1.10 to 1.30, down 0.45, depth 0.20` | `stun 14 (+4)` | `stun 9 (-1)` | `30` |
| `dust-scuff` | `6 / 3 / 9` | `30` | `x 0.10 to 0.95, y 0.10 to 0.50` | `stun 15 (+4)` | `stun 9 (-2)` | `30` |
| `hip-shot` | `7 / 2 / 14` | `42` | shot: `x 0.15 to 1.25, y 0.90 to 1.15, down 0.30, depth 0.20` | `stun 18 (+3)` | `stun 12 (-3)` | `50` |
| `jig-kick` | `8 / 4 / 14` | `52` | `x 0.10 to 1.15, y 0.70 to 1.10, down 0.10` | `stun 20 (+3)` | `stun 13 (-4)` | `50` |
| `both-barrels` | `10 / 2 / 18` | `72` | shot: `x 0.20 to 1.60, y 1.00 to 1.45, down 0.40` | `stun 23 (+4, form +16)` | `stun 11 (-8, form +4)` | `70` |
| `deep-curtsy` | `12 / 4 / 18` | `85` | `x 0.10 to 1.35, y 0.30 to 0.95, down 0.20, depth 0.35` | `stun 25 (+4, form +16)` | `stun 13 (-8, form +4)` | `70` |

- `both-barrels` gives the form `fold` from frame 18. `deep-curtsy` gives the form `bow` from frame 22.
- A shot of one pistol has a depth of 0.20 m. A shot of two pistols has the depth of the roster, 0.30 m.
- The shots reach 0.90, 1.25 and 1.60 m. The heavy punch of the brawler reaches 1.10 m.
- The price of the reach: 2 active frames, a thin box and less damage.

### Air normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Meter |
|---|---|---|---|---|---|---|
| `air-snap` | `4 / 6 / 4` | `25` | shot: `x 0.00 to 0.95, y 0.60 to 1.00, depth 0.20` | `stun 14` | `stun 10` | `30` |
| `hop-knee` | `5 / 6 / 4` | `30` | `x 0.00 to 0.80, y 0.30 to 0.80` | `stun 14` | `stun 10` | `30` |
| `skeet-shot` | `6 / 6 / 5` | `42` | shot: `x 0.00 to 1.35, y 0.50 to 1.00, depth 0.20` | `stun 18` | `stun 13` | `50` |
| `high-step` | `7 / 6 / 5` | `50` | `x 0.00 to 1.05, y 0.25 to 0.75` | `stun 18` | `stun 13` | `50` |
| `plumb-shot` | `8 / 6 / 6` | `65` | shot `down`: `x 0.15 to 0.75, y -0.90 to 1.00, depth 0.20` | `spike 40 / 1500 / 1500, knockdown` | `stun 16` | `70` |
| `hoedown` | `9 / 6 / 6` | `75` | `x 0.00 to 1.15, y -0.10 to 0.70, depth 0.35` | `spike 40 / 1500 / 1500, knockdown` | `stun 16` | `70` |

- The frames are the frames of the brawler. So the air route of the brawler works here too.
- The hit window of an air shot is the first 3 active frames. The move keeps its 6 active frames for the cancels.
- `plumb-shot` reaches 0.90 m below the feet. It is the tool against a target on the floor.
- `hoedown` is the spike of the air route. Its box is the box of the heavy air kick of the roster.

### Command normals

| Id | Frames | Damage | Box (m) | On hit | On guard | Cancels | Meter |
|---|---|---|---|---|---|---|---|
| `high-salute` | `9 / 3 / 25` | `70` | shot `up`: `x 0.10 to 0.80, y 0.60 to 2.20` | `launch 300 / 1300` | `stun 16 (-11)` | `jump, on hit, frames 13 to 37` | `70` |
| `sawdust-sweep` | `11 / 5 / 25` | `70` | `x 0.05 to 1.30, y 0.00 to 0.35, depth 0.70` | `knockdown` | `stun 16 (-13)` | `none` | `70` |

### The forms

| Field | `bow` | `fold` | `span` |
|---|---|---|---|
| Name | `Bow` | `Fold` | `Span` |
| Form time | `30 ticks` | same | same |
| Moves that give it | `deep-curtsy`, `promenade-l`, `wind-down`, `sight-line` | `both-barrels`, `promenade-m`, `skim-shot`, `sashay` | `promenade-h`, `upbeat`, `unfold` |
| Follow moves | `skim-shot`, `upbeat`, `rafter-shot` | `unfold`, `wind-down`, `closed-hold`, `swing-doors` | `sight-line`, `sashay`, `closing-time` |

Each move that gives a form has the same pattern. PROPOSED: each number of the pattern.

- The form frame is `startup + active + 6`. So the form starts on recovery frame 6.
- The recovery is 18. So the plain end comes 12 ticks after the form frame.
- The form time is 30 ticks. So the fighter stays in the form for 18 ticks after the plain end, when no follow move starts.
- The hit stun is `21 + active`. So a follow move with a startup of 15 or less connects after a hit.
- The block stun is `active + 9`. So the fighter is 8 ticks behind at the plain end, and 4 ticks ahead with a follow move.

### The choice at a form, after a guard

The opponent guarded the move that gave the form. The fastest normal of the brawler starts in 4.

| The fighter in the form | It beats | It loses to |
|---|---|---|
| does the kick: startup 6 to 8 | a normal of the opponent | nothing at once. A guard stops it, and the next form starts. |
| does the shot: startup 8 to 10 | a guard that stays, by chip damage | a fast normal, and a step in depth |
| does the grab of Fold: startup 8 | a guard | a normal, a jump and a back dash |
| does the finisher: startup 10 to 12 | a slow move of the opponent | a guard: the fighter is 10 ticks behind |
| holds GRD and leaves the form | nothing | a fast normal: the fighter is 8 ticks behind |

- The kick keeps the turn, and the limit ends it: the third form is the last one.
- The kick of Span starts in 8. It hits on the same tick as that fastest normal.
- After the last follow move, the fighter is 8 or 10 ticks behind. So a patient opponent always gets its turn.
- On each tick of a form, a hit of the opponent connects. The fighter has no guard there.

### Follow moves of Bow

| Field | `skim-shot` | `upbeat` | `rafter-shot` |
|---|---|---|---|
| Input | `LP` | `LK` | `HP` |
| Strength | `special` | `medium` | `special` |
| Frames | `9 / 2 / 18` | `6 / 3 / 18` | `10 / 3 / 24` |
| Self motion | none | `frames 1 to 6: 300` | `frames 2 to 9: 700` |
| Damage | `40` | `38` | `75` |
| Box (m) | shot: `x 0.30 to 2.40, y 0.15 to 0.45, depth 0.20` | `x 0.10 to 1.00, y 0.40 to 1.50` | shot `up`: `x 0.10 to 0.90, y 0.30 to 2.40` |
| On hit | `stun 23 (+4, form +16)` | `stun 24 (+4, form +16)` | `launch 250 / 1350` |
| On guard | `stun 11 (-8, form +4), chip 4` | `stun 12 (-8, form +4)` | `stun 16 (-10), chip 7` |
| Gives | `fold` from frame 17 | `span` from frame 15 | no form |
| Cancels | `hyper, frames 10 to 19` | `hyper, frames 7 to 17` | `jump, on hit, frames 14 to 37. hyper, frames 11 to 21` |
| Meter | `80` | `50` | `80` |

- `upbeat` goes 0.18 m forward, and `rafter-shot` goes 0.56 m. The chain pushes the target away, and the step closes that distance.
- `rafter-shot` is the way from the flow into the air route.
- After the full chain of six normals, the target is 1.57 m away. Then `upbeat` does not reach, and `skim-shot` does.

### Follow moves of Fold

| Field | `unfold` | `wind-down` | `swing-doors` |
|---|---|---|---|
| Input | `LP` | `LK` | `HP` |
| Strength | `special` | `medium` | `special` |
| Frames | `8 / 6 / 18` | `7 / 4 / 18` | `11 / 3 / 24` |
| Hit windows | `frames 9 to 10, frames 13 to 14` | `frames 8 to 11` | `frames 12 to 14` |
| Damage | `22, then 26` | `40` | `85` |
| Box (m) | 2 shots: `x 0.25 to 2.00, y 1.00 to 1.30, down 0.45, depth 0.20` | `x 0.10 to 1.15, y 0.20 to 1.00, depth 0.45` | 2 shots, see below |
| On hit | `stun 14, push 120. Then stun 23 (+4, form +16)` | `stun 25 (+4, form +16)` | `knockdown, push 700` |
| On guard | `stun 10, then stun 11 (-8, form +4), chip 2 and 2` | `stun 13 (-8, form +4)` | `stun 16 (-10), chip 8` |
| Gives | `span` from frame 20 | `bow` from frame 17 | no form |
| Cancels | `hyper, frames 9 to 22` | `hyper, frames 8 to 19` | `hyper, frames 12 to 22` |
| Meter | `80 for each hit` | `50` | `80` |

- `swing-doors` has two hit windows on the same frames. The front box is `x 0.25 to 2.20`. The back box is `x -2.20 to -0.25` with the shot direction `back`.
- The two boxes have `y 1.00 to 1.35, down 0.45` and the depth of the roster.
- One target takes one of the two boxes. The move is for a fight with enemies on two sides.

`closed-hold` is the grab of Fold:

| Field | Value |
|---|---|
| Input | `MK` |
| Frames | `8 / 1 / 26` |
| Range | `0.95, depth 0.30` |
| Damage | `30, then 2 hold hits of 35` |
| Hold | `24 ticks, hits on the hold ticks 8 and 16. Pull in 4 ticks to x 0.60` |
| End | `throw 600 / 900` |
| Meter | `50 for each hit` |

- It beats the guard. It does not take a target in hit stun or in block stun, as each grab.
- So it is not a combo move. It is the answer to an opponent that keeps its guard up against the forms.
- It does 100 damage before the scale, and 96 with it.

### Follow moves of Span

| Field | `sight-line` | `sashay` | `closing-time` |
|---|---|---|---|
| Input | `LP` | `LK` | `HP` |
| Strength | `special` | `medium` | `special` |
| Frames | `10 / 2 / 18` | `8 / 4 / 18` | `12 / 10 / 25` |
| Self motion | none | `frames 1 to 8: 700` | none |
| Hit windows | `frames 11 to 12` | `frames 9 to 12` | `frames 13 to 14, 17 to 18, 21 to 22` |
| Damage | `45` | `40` | `28, 28, then 50` |
| Box (m) | shot: `x 0.40 to 3.00, y 1.10 to 1.35, down 0.45, depth 0.20` | `x 0.10 to 1.20, y 0.60 to 1.10, down 0.10` | 3 shots: the box of `sight-line` |
| On hit | `stun 23 (+4, form +16)` | `stun 25 (+4, form +16)` | `stun 14, push 120, two times. Then knockdown, push 700` |
| On guard | `stun 11 (-8, form +4), chip 4` | `stun 13 (-8, form +4)` | `stun 12, 12, then 16 (-10), chip 2, 2 and 5` |
| Gives | `bow` from frame 18 | `fold` from frame 18 | no form |
| Cancels | `hyper, frames 11 to 20` | `hyper, frames 9 to 20` | `hyper, frames 13 to 30` |
| Meter | `80` | `50` | `80 for each hit` |

- `sashay` goes 0.56 m forward.
- The last shot of `closing-time` has the depth of the roster: the two pistols fire together.
- A knockdown on the ground ends a combo: a target that lies is safe. So a hyper does not connect after `swing-doors` or after the last shot of `closing-time`.

### Long report

| Field | L | M | H |
|---|---|---|---|
| Frames | `11 / 2 / 20` | `13 / 2 / 22` | `15 / 2 / 24` |
| Damage | `55` | `60` | `65` |
| Box | shot: `x 0.40 to 2.40` | shot: `x 0.40 to 2.90` | shot: `x 0.40 to 3.40` |
| Box height | `y 1.10 to 1.35, down 0.45, depth 0.20` | same | same |
| On hit | `stun 20 (-1), push 400` | `stun 20 (-3), push 400` | `stun 20 (-5), push 400` |
| On guard | `stun 14 (-7), chip 5` | `stun 14 (-9), chip 6` | `stun 14 (-11), chip 6` |
| Cancels | `hyper, frames 12 to 21` | `hyper, frames 14 to 23` | `hyper, frames 16 to 25` |
| Meter | `80` | same | same |

The flash shows the reach: 2.4, 2.9 or 3.4 m. No object stays in the room, so the opponent cannot guard it late.
A change of the plane avoids it. The move gives no combo alone: it is 1 to 5 ticks behind on hit.

### Promenade

| Field | L | M | H |
|---|---|---|---|
| Frames | `9 / 3 / 18` | `10 / 3 / 18` | `12 / 3 / 18` |
| Self motion | `frames 3 to 9: 800` | `frames 3 to 10: 900` | `frames 3 to 12: 950` |
| Damage | `40` | `45` | `50` |
| Box (m) | `x 0.10 to 1.05, y 0.10 to 0.55` | `x 0.10 to 0.95, y 0.90 to 1.40, down 0.25` | `x 0.10 to 1.30, y 0.70 to 1.15, down 0.10` |
| On hit | `stun 24 (+4, form +16)` | same | same |
| On guard | `stun 12 (-8, form +4), chip 4` | `stun 12 (-8, form +4), chip 4` | `stun 12 (-8, form +4), chip 5` |
| Gives | `bow` from frame 18 | `fold` from frame 19 | `span` from frame 21 |
| Cancels | `hyper, frames 10 to 20` | `hyper, frames 11 to 21` | `hyper, frames 13 to 23` |
| Meter | `80` | same | same |

The step goes 0.56, 0.72 or 0.95 m. Promenade is the way into a form from a distance.
It has no safe frames. A miss leaves the fighter in a form with no guard.

### Twirl out (throw)

| Field | Value |
|---|---|
| Frames | `5 / 1 / 24` |
| Range | `0.75, depth 0.30` |
| Damage | `30, then 1 hold hit of 60` |
| Hold | `20 ticks, the hit on the hold tick 12. Pull in 4 ticks to x 0.60` |
| End | `throw 650 / 850` |
| Meter | `50 for each hit` |

It beats the guard. It does 90 damage. The throw of the fox does 100.
The hold hit is the shot at no distance. The shell shows a small flash at the target for it.

### Powder reel (hyper, martial)

| Field | Value |
|---|---|
| Frames | `8 / 40 / 34, after a freeze of 30 ticks` |
| Cost | `1 bar` |
| Safe frames | `frames 1 to 8, against strikes and grabs` |
| Hit windows | `7 shots, see below` |
| On hit | `stun 16, push 60. The last shot: launch 500 / 1100` |
| On guard | `stun 14, chip 4 for each shot. The last shot: stun 18 (-20), chip 10` |
| Cancels | `none` |
| Meter | `0` |

| Shot | Frames | Direction | Box (m) | Damage |
|---|---|---|---|---|
| 1, in Bow | `9 to 10` | forward | `x 0.30 to 3.00, y 0.15 to 0.60` | `40` |
| 2, in Bow | `14 to 15` | forward | `x 0.30 to 3.00, y 0.90 to 1.40, down 0.30` | `40` |
| 3, in Fold | `20 to 21` | forward and back | `x 0.25 to 2.60` and `x -2.60 to -0.25`, `y 1.00 to 1.35, down 0.45` | `40` |
| 4, in Span | `26 to 27` | forward | `x 0.30 to 3.00, y 1.10 to 1.35, down 0.45` | `40` |
| 5, in Span | `31 to 32` | back | `x -3.00 to -0.30, y 1.10 to 1.35, down 0.45` | `40` |
| 6, in Span | `36 to 37` | forward | the box of shot 4 | `40` |
| 7, two pistols | `44 to 48` | forward | `x 0.30 to 3.40, y 0.60 to 1.60, depth 0.40` | `100` |

- It is one move of the type `strike` with eight hit windows. The core has this now.
- The fighter does the series by itself. The forms of the series are poses only: they start no form of section 5.2.
- A target in front takes 6 shots: 300 damage.
- A target behind takes 2 shots: 80 damage.
- The longest pause between two shots on one target is 10 ticks. The hit stun is 16.

### Full broadside (hyper, large beam)

| Field | Value |
|---|---|
| Frames | `10 / 48 / 34, after a freeze of 45 ticks` |
| Cost | `2 bars` |
| Damage | `16 hits of 28` |
| Hit rhythm | `one hit every 3 ticks` |
| Box | `x 0.40 to 7.00, y 0.50 to 1.80, down 0.20, depth 0.80` |
| On hit | `stun 14, push 60` |
| On guard | `stun 12, chip 2 for each hit` |
| Cancels | `none` |
| Meter | `0` |

It is the move type `beam` of the core, with other numbers. The shell draws it as one giant flash that stays.
It does 448 damage alone. It is the one move of the style that reaches 7 m.

### Brass hail (hyper, beatdown)

| Field | Value |
|---|---|
| Frames | `8 / 24 / 32, after a freeze of 30 ticks` |
| Cost | `1 bar` |
| Self motion | `frames 5 to 32: 1100` |
| First hit | `frames 9 to 32, with the mark grabs. Damage 30` |
| Box (m) | `x 0.20 to 0.95, y 0.10 to 1.00, depth 0.40` |
| On guard | `stun 22. No hold starts` |
| Hold | `40 ticks. The attacker waits. Pull in 4 ticks to x 0.55` |
| Hold hits | `6 hits of 45, on the hold ticks 6, 12, 18, 24, 30 and 36` |
| End | `throw 500 / 900` |
| Cancels | `none` |
| Meter | `0` |

- The run goes 3.08 m at most. It stops when the first hit connects.
- It is a rush with a hit that starts a hold, and hits in the hold. A guard stops the run at once.
- It does 300 damage alone.
- The hold hits are shots and kicks at no distance. The shell shows a small flash for each shot.

### Balance against the brawler

- The full ground chain does `306` damage before the damage scale. The brawler does `360`. The difference is `-15` percent.
- The fastest ground normal has a startup of `5`, so its first active frame is `6`.
- Each ground normal starts 1 tick later than the one of the brawler.
- The light normals are -1 and -2 on guard, as the ones of the brawler. The heavy normals are -8 at the plain end.
- No normal gives a link. The best advantage on hit at the plain end is +4, and the fastest move starts in 5.
- A flow with no bar does 239 to 279 damage with the scale (section 6).
- A combo with one bar does 373 or 398 damage with the scale. A combo with two bars does 514.
- The style has two specials, and none has safe frames. Only Powder reel has safe frames.
- A medium kick does not stop a large body with armor. A follow shot has the strength `special`, so it does.

## 5. Signature mechanics

Each mechanic is a general rule with data. No rule names a move, a style or a fighter (CLAUDE.md, rule 8).
A rule with the word NEW is not in the core. Sections 5.1 and 5.2 have the fields, the events and the tests of the two new rules.

### 5.1 The shot (NEW)

#### The rule

A shot is a hit window of a strike with a shot mark. The mark changes no result of the core. It tells the shell to draw a flash on the box.

- The pistol makes no object. The list `state.projectiles` stays empty.
- The hit comes on the active frames of the window, in the whole box at the same time. So the far end of the flash hits on the same tick as the near end.
- The core emits `shot_fired` on the first frame of a marked window. It does this on a hit, on a guard and on a miss.
- The event has the box in the room. The shell draws the flash on that box. So the flash never shows a wrong range.
- The mark has a direction: `forward`, `back`, `up` or `down`. It is the way that the pistol points.

The answers to the questions of the task:

| Question | Answer |
|---|---|
| How does the data mark a shot? | The field `shot` on a hit window of `hits[]`. Its value is the direction. |
| Which event does the shell need? | `shot_fired`, new. The events `hit` and `guarded` of today give the spark at the target. |
| How does a guard work? | As for each strike. A guard stops a shot from each side. |
| Does a guarded shot do chip damage? | Only when its move has the strength `special` or `hyper`. This is the rule of today. |
| How does the depth of the plane work? | The box has a `reach` in planes, as each box. It is `0` for each shot but those of a hyper. |
| How does the opponent avoid it? | A guard, a jump over a low shot, or a change of the plane. |
| Does the damage fall with the range? | PROPOSED: no. One box has one damage value. It is question 4 for Bruno. |
| How long is a shot active? | PROPOSED: 2 ticks on the ground, and 3 ticks in the air. |

Why the damage does not fall with the range:

- The flash then shows one thing: the range. A second damage band needs a second look inside the flash.
- A move can have two hit windows with two boxes today. So a move can be stronger at a short distance with no new rule.
- The core gets one rule less.

#### Data

```ts
// HitSchema, one hit window of `hits[]`. Optional. Absent: the window is not a shot.
shot: z.enum(['forward', 'back', 'up', 'down']),
```

The rule adds no state field. The state version and the golden hashes stay.

The content check:

- `shot` is only on a hit window of a move of the type `strike` or `rush`.
- With `forward`, the near edge of the box is not behind the fighter, and the box is longer than high.
- With `back`, the whole box is behind the fighter, and the box is longer than high.
- With `up` or `down`, the box is higher than long.

#### Events

- New: `shot_fired` with the fighter, the move id, the index of the hit window, the direction and the box.
- The box is in the room, after the facing and the body scale: `x0`, `x1`, `y0`, `y1`, `z0` and `z1`. It does not have the reach down.
- The event comes in the move tick. So it is before the `hit` or the `guarded` event of the same tick.
- Each marked window gives one event. Two windows on the same frame give two events.

#### Edge cases

- **Guard:** A guarded shot gives `shot_fired` and then `guarded`. The flash has its full length.
- **Grab:** The rule adds nothing to a grab. A hit of a hold has no mark. The shell shows a small flash for a hold hit from its own table.
- **Armor:** Armor takes a shot as each hit of its strength. The event comes in each case.
- **Hit stop and freeze:** The frame of a move stands in a hit stop and in a freeze. So each window gives its event one time.
- **The air:** A move in the air can have a shot. After a landing that ends the active part, no event comes, as for `move_active`.
- **Early end:** A window that the move does not reach gives no event.
- **Body scale:** The scale changes the box, and the event has that box. So a small fighter has a shorter flash.
- **Facing:** A fighter that looks to the left has its `forward` box to the left.
- **Push:** The push of a hit goes away from the attacker. So a target behind the fighter goes farther behind.
- **Lend:** A lent move keeps its marks. So each body plan can fire a lent shot.

#### Tests

1. A move with one marked window, and no target in the room: one `shot_fired` on the first frame of the window.
2. `state.projectiles` is empty on each tick of that run.
3. The box of the event is the box that `placeBox` gives for that window. For a fighter that looks to the left, it is the mirror.
4. A target at the far end of the box takes the hit on the first frame of the window. A target 0.01 m after the far edge takes no hit.
5. A target on another plane takes no hit.
6. A guard: `shot_fired`, then `guarded` on the same tick. A normal does no chip damage, and a special does.
7. A move with a window in front and a window behind on the same frames gives two events. A target behind takes the hit, and the push goes away from the attacker.
8. A hit breaks a move before its second window: one event.
9. A move with no mark gives no event. Each golden hash stays.
10. The content check refuses a mark on the hit of a projectile. It refuses `forward` with a box behind the fighter, and `up` with a flat box.

- Moves: the three ground punches, the three air punches, High salute, six follow moves, Long report and Powder reel.

### 5.2 The form (NEW)

#### The rule

A style can have forms. A form is a named pose with a time. A move can give a form, and a move can need a form.

1. A move that gives a form has a form frame in its recovery.
2. When the move reaches the form frame, the form starts. It does not start when this flow used that form before.
3. While a form is on, the fighter stays in its move. So it does not walk, jump, dash or guard.
4. The move does not end at its plain end. It waits for the end of the form.
5. While a form is on, a move that needs this form can start on each tick. The result of the move before does not matter: a hit, a guard or a miss.
6. A move that needs a form starts only in that form. No free fighter starts it, and no cancel rule starts it in another state.
7. Until the plain end, the cancel rules of the move work as today. After the plain end, only follow moves start.
8. A follow move of the form that is on comes first in its group, in the input priority.
9. Each form comes one time in a flow. The set of used forms becomes empty when a free fighter starts a move.

The form ends in one of four ways:

| Reason | When |
|---|---|
| `time` | The form time ends. The time counts from the form frame. |
| `move` | A move starts: a follow move, or a move by a cancel rule. |
| `hit` | A hit or a grab takes the fighter. |
| `guard` | GRD is down at the plain end or on a later tick. PROPOSED: the task did not ask for it. It is question 3 for Bruno. |

When the form ends by `time` or by `guard`, the move ends at its plain end. After the plain end, it ends on the same tick. The fighter is free on the next tick.

What the rule gives:

- The longest flow has three forms, because the style has three and each comes one time.
- A player that wants no form holds GRD. Then the move ends at its plain end, as a move of today.
- The fighter stays in the status `move`. So the rule adds no status, and each rule for a fighter in a move stays.
- After the plain end, the frames of each cancel window are over. So the core needs no new check to close them.

The timing:

- The form starts in the move tick of the form frame. The first follow move can start on the next tick.
- The input buffer of today works. A press at most 6 ticks before the first possible tick starts the follow move on that tick.
- A form time of 30 ticks gives 30 ticks on which a follow move can start.

#### Data

```ts
// StyleSchema. Optional. Absent: the style has no form.
forms: z.array(z.strictObject({
  id: Id,          // unique in the style
  name: z.string(),
  ticks: pos,      // the form time
})).max(8),

// MoveSchema. Optional. Absent: the move gives no form and needs none.
form: z.strictObject({
  needs: Id,       // optional. The move starts only in this form.
  gives: Id,       // optional. The move gives this form on `fromFrame`.
  fromFrame: pos,  // with `gives` only: the form frame
}),

// FighterState (core state): three plain integers
form: number,       // the index of the form in the list of the style, or -1
formTicks: number,  // the ticks left of the form time
formsUsed: number,  // bit i is 1 when this flow used form i
```

The content check:

- The form ids of a style are unique. `needs` and `gives` name forms of each style that lists the move.
- `gives` comes with `fromFrame`. The form frame is after the last active frame, and it is not after the plain end.
- Form data is only on a ground move. `gives` is only on a move of the type `strike` or `rush`.
- `needs` and `gives` of one move name two different forms.
- A move with `needs` has no `chainStep` and no `onlyFrom`.
- A move in `lends` has no form data.
- Each form has a move that gives it and a move that needs it.
- The conflict key of two moves gets the value of `needs`. So a follow move and a normal can have the same button.

#### Events

- New: `form_started` with the fighter, the id of the move that gave the form, the form id and the ticks.
- New: `form_ended` with the fighter, the form id and the reason: `time`, `move`, `hit` or `guard`.
- `move_started` of a follow move has `cancelOf`, as after a cancel. The move before it ends with the reason `cancel`.
- `move_ended` of a move that waited in a form has more `frames` than its data. The reason is `done`.

#### Edge cases

- **Guard:** The fighter has no guard in a form. A move that the opponent guards gives its form, as a move that hits.
- **Grab:** A grab takes a fighter in a form, and the form ends with `hit`.
- **A follow grab:** A follow move of the type `grab` starts by the form rule. That start is not a cancel, so the rule "no cancel into a grab" stays.
- **Armor:** An armored hit does not break the move. So it does not end the form.
- **Hit stop and freeze:** The form frame and the form time count with the move frame. They stand in a hit stop and in a freeze.
- **The air:** Forms are for ground moves. A move in the air gives no form and needs none.
- **Miss:** A move that misses gives its form.
- **Early end:** A move that ends before its form frame gives no form. A cancel or a hit on the fighter can end it.
- **Cancel in a form:** Before the plain end, a cancel rule can start another move. The form ends with `move`, and its bit stays in the set.
- **Used form:** A move that gives a used form ends at its plain end. No event comes.
- **Turn:** The fighter does not turn in a form, because it is in a move.
- **Advantage:** The detail `advantage` of a `hit` event counts the plain end of the move, as today.
- **Training:** A reset of the room puts the three fields at their start values.
- **Lend:** A lent move has no form data. So a borrow gives no form.
- **Bots:** A flow is one status `move`. The stuck check of the drivers has a cap of 240 ticks for one status.

#### Tests

Each test reads `form_started`, `form_ended`, `move_started` and `move_ended` events. A test style in the test bundle has two forms.

1. A move that gives a form misses. One `form_started` comes on the form frame, with the ticks of the data.
2. With no input, `form_ended` with `time` comes that number of ticks later. The move ends on the same tick, and not before.
3. A press of the follow button in the form: `form_ended` with `move`, then `move_started` of the follow move with `cancelOf`.
4. The same press starts no follow move from a free fighter. It starts none in the other form, and none after the end of the form.
5. A normal has the same button as the follow move. In the form, the follow move starts. After the plain end, the normal does not start.
6. The opponent hits the fighter in the form. The hit connects with GRD held or not, and `form_ended` has the reason `hit`.
7. GRD held from the start of the move: `form_ended` with `guard` comes on the tick of the plain end. The fighter guards a hit on the next tick.
8. In one flow, the third follow move gives the first form again. No `form_started` comes, and the move ends at its plain end.
9. After the fighter is free, the same form starts again in a new flow.
10. A hit stop and a freeze come in the form. The form lasts its ticks, and the ticks of the stop do not count.
11. Before the plain end, a cancel rule of the move starts a special. `form_ended` has the reason `move`.
12. A follow move of the type `grab` starts in the form and takes a target that guards.
13. An armored hit on the fighter in the form: the form stays.
14. A reset of the training room in a form: the three fields have their start values.
15. `snapshot` copies the three fields. Two runs with the same inputs give the same hash.
16. The content check refuses each wrong record of the list above.
17. A style with no forms gives no form event. Its event log is the log of before, and only the hash changes with the state version.

- Moves: the two heavy ground normals, Promenade and the ten follow moves.

### 5.3 A box behind the fighter

- The hit box of a strike can have negative `x` values. Then it is behind the body.
- Core: it has this now: `BoxSchema.x`. One move of the roster has a box from -1.00 to 1.00.
- No move of today has a box that is only behind. Test 7 of the shot rule proves this case.
- Moves: Swing doors and Powder reel.

### 5.4 A strike with a step

- A move can set the speed of its fighter for a range of frames.
- Core: it has this now: `MoveSchema.selfMotion`. A move of the type `strike` or `rush` can have it.
- Moves: Upbeat, Rafter shot, Sashay, Promenade and Brass hail.

### 5.5 More than one hit window

- A strike can have more than one hit window, each with its own box, damage and stun.
- Core: it has this now: `hits[]`. A hyper of the roster has seven windows.
- Moves: Unfold, Swing doors, Closing time and Powder reel.

### 5.6 A hit that starts a hold

- A hit with the mark `grabs` starts a hold when it connects. The hold has its own hits, and it ends with a throw.
- A guard stops the hit, so no hold starts.
- Core: it has this now: `grabs` on a hit, with `grab.holdHits` and `grab.attackerWaits`.
- Moves: Brass hail. Twirl out and Closed hold use the hold hits of a plain grab.

### 5.7 The beam

- A move of the type `beam` holds a box in front of its fighter for its active frames.
- Core: it has this now: `MoveSchema.beam`.
- Moves: Full broadside.

### 5.8 Rules that this design leaves out

| Rule | Reason |
|---|---|
| A count of bullets, a reload or heat | One more meter and one more rule for each bot. The limit of three forms does this work. |
| Damage that falls with the range | Section 5.1 gives the reasons. Question 4 offers it to Bruno. |
| A property of a form: a parry, a low body | The first version keeps a form small. A follow move can have safe frames or armor by data of today. |
| A form with no time limit | A fighter and a bot must never stay in a state with no end. |
| A form from a button with no move | Then a form costs no frames. An entry by a move can miss, and the opponent can answer it. |
| A held button that changes the end of a move | The core reads presses for moves. A hold is a second input rule, and it is hard on a keyboard. |
| A turn in a form | The shots to the back do this work. A turn needs a new rule for the facing in a move. |
| A form in the air | The air chain is short. The style has no time in the air for a second layer. |

## 6. Combos

PROPOSED: each route of this section.

`tests/content-gunslinger.test.ts` plays each combo with real inputs. Each press comes 0 to 3 ticks after the first possible tick. No bot plays them yet.

- The dummy stands and does not guard.
- A test passes when one `combo_ended` event shows the hits and the damage of the result line.
- The damage uses the scale of `rules.hit`: 100, 100, 90, 80 percent and so on, down to 30. All hits of a hyper have the scale of its first hit, and it is 50 percent or more.
- The move line gives the move ids in the order of the hits.
- Each result line is equal to the event log of the test.

### Combo 1: the chain into the flow

- Start: 0.6 m from the dummy.
- Inputs: `LP, LK, MP, MK, HP, LP, LP, HP`
- Moves: `snap-shot`, `dust-scuff`, `hip-shot`, `jig-kick`, `both-barrels`, `unfold` (2 hits), `sight-line`, `rafter-shot`
- Forms: `fold` after the fifth press, then `span`, then `bow`.
- Result: `9` hits and `249` damage with the damage scale. The sum before the scale is `389`.
- Each hit: `25, 30, 37, 41, 50, 13, 13, 18, 22`.
- Why it connects: each move that gives a form has a form advantage of +16 on hit. The follow moves start in 8, 10 and 10.
- The target is 1.24 m away after Both barrels. The three shots reach 2.0 m or more, and Rafter shot slides 0.56 m.
- The combo has eight single presses and no motion. It is the first combo for a keyboard.
- Rafter shot launches. A jump cancel then gives the air route.

### Combo 2: the kick route

- Start: 0.6 m from the dummy.
- Inputs: `MP, MK, HK, LK, LK, HP`
- Moves: `hip-shot`, `jig-kick`, `deep-curtsy`, `upbeat`, `sashay`, `swing-doors`
- Forms: `bow` after the third press, then `span`, then `fold`.
- Result: `6` hits and `279` damage with the damage scale. The sum before the scale is `342`.
- Each hit: `42, 52, 76, 30, 28, 51`.
- Why it connects: the kicks start in 6 and 8, and Swing doors starts in 11. Each one is inside the form advantage of +16.
- Upbeat and Sashay step forward, so the kicks reach after the push of Deep curtsy.
- Swing doors ends the combo with a knockdown.

### Combo 3: the flow into the martial hyper

- Start: 0.6 m from the dummy, with one bar or the refill meter.
- Inputs: `MP, MK, HP, LP, QCF + LP and MP`
- Moves: `hip-shot`, `jig-kick`, `both-barrels`, `unfold` (2 hits), `powder-reel` (6 hits)
- Result: `11` hits and `373` damage with the damage scale. The sum before the scale is `514`.
- Each hit: `42, 52, 64, 17, 18, 24, 24, 24, 24, 24, 60`.
- Why it connects: the hyper cancels Unfold in the frames 9 to 22. The second shot of Unfold has a hit stun of 23, and the hyper starts in 8.
- The shot to the back does not touch the dummy. So the dummy takes six of the seven shots.

### Combo 4: the long shot into the beam

- Start: 0.6 m from the dummy, with two bars or the refill meter.
- Inputs: `MP, MK, HP, QCF + HP, QCF + HP and HK`
- Moves: `hip-shot`, `jig-kick`, `both-barrels`, `long-report-h`, `full-broadside` (16 hits)
- Result: `20` hits and `514` damage with the damage scale. The sum before the scale is `679`.
- Each hit: `42, 52, 64, 52`, then 16 hits of `19`.
- Why it connects: the hit stun of Both barrels is 23, and the heavy report starts in 15.
- The hyper cancels the report in the frames 16 to 25. The report has a hit stun of 20, and the beam starts in 10.
- The motion of the hyper waits at most 10 ticks for its button. So it must not come too early in the report.

### Combo 5: the beatdown

- Start: 0.6 m from the dummy, with one bar or the refill meter.
- Inputs: `MP, MK, HP, QCF + LK and MK`
- Moves: `hip-shot`, `jig-kick`, `both-barrels`, `brass-hail` (7 hits)
- Result: `10` hits and `398` damage with the damage scale. The sum before the scale is `466`.
- Each hit: `42, 52, 64, 24, 36, 36, 36, 36, 36, 36`.
- Why it connects: the hyper cancels Both barrels. Its first hit comes on frame 9, and the run starts on frame 5.
- A hit with the mark `grabs` starts its hold in a combo. A grab does not.

### Air route

- Start: 0.6 m from the dummy.
- Inputs: `forward + HP, JMP, LP, LK, MP, MK, JMP, LK, MK, HK`, then `LP` on the ground
- Moves: `high-salute`, follow jump, `air-snap`, `hop-knee`, `skeet-shot`, `high-step`, double jump, `hop-knee`, `high-step`, `hoedown`, `snap-shot`
- Result: `9` hits and `270` damage with the damage scale. The sum before the scale is `397`.
- Each hit: `70, 25, 27, 33, 35, 18, 25, 30, 7`.
- This is the route of the brawler: launcher, follow jump, four air normals, double jump, two air normals, spike, bounce.
- The spike is the heavy kick here. The heavy punch of this style points down, and its box is thin.

### Signature test

The forms need a test with no target. Start: 4 m from the dummy.

1. Input `HP`. Both barrels misses. One `shot_fired` comes on frame 11. Its box is 1.4 m long.
2. One `form_started` comes on frame 18 with the form `fold` and 30 ticks.
3. With no more input, `form_ended` comes 30 ticks later with the reason `time`. The fighter is free on the next tick.
4. Again `HP`, then `LP` in the form. `unfold` starts. `form_ended` has the reason `move`.
5. Two more `shot_fired` events come, 4 ticks apart. Then `form_started` comes with the form `span`.
6. Then `LK`. `sashay` starts. It gives `fold`, and the flow used `fold`. So no `form_started` comes, and the move ends at its plain end.
7. Again `HP`, with GRD held from the start. `form_ended` comes with the reason `guard` on frame 30, the plain end.
8. In each step, `state.projectiles` is empty.

## 7. What the shell needs

This section is the text of the design. Later tasks build it. Task 0762 gave `full-broadside` a simple beam look, and the move lists show the name of the form before the button.

The shell reads the events and the state. It writes no core state (CLAUDE.md, rule 4). Each look and each sound here is new. PROPOSED: each value.

### 7.1 The poses

| Group | Clips | Note |
|---|---|---|
| Ground normals | 6 | `both-barrels` ends in the pose of Fold. `deep-curtsy` ends in the pose of Bow. |
| Air normals | 6 | |
| Command normals | 2 | |
| Follow moves | 10 | Each clip starts from the pose of its form. Six clips end in the pose of the next form. |
| Specials | 4 | Long report has one clip for its three records. Promenade has three clips. |
| Throw | 1 | The target spins one time under the arm. |
| Hypers | 3 | Powder reel goes through the three form poses. |
| Form poses | 3 | Bow, Fold and Span. Each one stays, with a small sway that comes from the tick. |

- The sum is 32 clips and 3 form poses.
- A form pose shows while the state field `form` is 0 or more and the move is after its plain end.
- From the form frame to the plain end, the clip of the move goes into the form pose.
- On the first frame of a shot window, the firing hand is at the height of the box. It is in the box, or at most 0.25 m from its near edge.
- The barrel points along the direction of the shot: forward, back, up or down.
- The three form poses must differ in their outline. The table gives numbers that a test can read.

| Form | The pose in numbers |
|---|---|
| Bow | The head is at least 0.35 m lower than in the stand. One knee is at most 0.15 m above the floor. |
| Fold | The two hands are at most 0.30 m apart, in front of the chest. |
| Span | The two hands are at least 1.10 m apart along the stage. The chest turns to the camera. |

### 7.2 The effects

| Event | Effect |
|---|---|
| `shot_fired` | The flash. It has a wide bright root and a tongue that gets thin. The tip of the tongue is at the far edge of the box. |
| `shot_fired` | A thin line of smoke at the root. It rises for 20 ticks. |
| `hit` or `guarded` after a shot | The spark and the guard plate of today, at the target. |
| A hold hit of Twirl out, Closed hold or Brass hail | A small flash at the target, 0.4 m long. A table of the shell names the three moves. |
| `beam_started` of Full broadside | A giant flash that stays for the active frames. It flickers with the tick. |
| `form_started` | A ring of dust at the feet, and a short glint on each pistol. |

The flash in detail:

- Its length shows the range. This is the word of Bruno, so no look can be shorter or longer than the box.
- The flash starts at the pistol when the model has hand bones. It starts at the near edge of the box when it has none.
- The life is 5 ticks: 2 ticks at full size, then 3 ticks of fade.
- The colors are a white-yellow core and an orange edge.
- The direction of the event turns the flash: along the stage, up or down.
- A box with a depth of 0.30 m or more gets two tongues side by side, for two pistols.
- Two events on one tick give two flashes: one to the front and one to the back.

### 7.3 The sounds

Each sound is a recipe of basic waves and filtered noise. No sample.

| Sound | When | Recipe |
|---|---|---|
| `shot` | `shot_fired` of a light or a medium move | Noise for 50 ms through a band filter at 1.8 kHz. A sine falls from 220 Hz to 70 Hz in 70 ms. |
| `shot-heavy` | `shot_fired` of a heavy, special or hyper move | Noise for 160 ms. A sine falls from 160 Hz to 45 Hz in 120 ms. |
| `form` | `form_started` | Two short square clicks, 35 ms apart. The second click is higher. |
| `form-end` | `form_ended` with the reason `time` | One soft, low click. |

- Two `shot_fired` events on one tick give one sound.
- Full broadside uses the beam sound of today, with `shot-heavy` at its start.

### 7.4 The display

- In a fight, a fighter of a style with forms gets one small mark for each form, under its meter.
- A mark is dark for a free form and grey for a used form. It is bright for the form that is on.
- While a form is on, the display shows its name and a bar for the ticks left.
- The panel of the training room gets the form name, the ticks left and the follow moves of that form.

## 8. Other work that the design brings

Work for other rooms and for the lead. The move list and the easy mode have it now.

- **The move list.** The hands design has a list of moves on the screen. A row of a follow move needs the name of its form before its button. A move from a run has the word RUN in the same place.
- **The kind labels.** That design gives each move a kind from its data. PROPOSED: a move with a shot mark gets the kind `gunshot`, and a move that gives a form gets the kind `form`.
- **The easy mode.** The automatic list is the first five presses of combo 1. The form rule starts each later move. The three hypers fill the three hyper slots.
- **The cabinet.** The fighter is not on the select screen until `content/arcade.json` has it.
- **The arcade bot.** A first bot can hold GRD after each move that gives a form. Then it plays the style with no form. A later task teaches it the follow moves.
- **A word with two meanings.** The drivers use the word form for a version of the ground combo (`shortForm`, `fullFormFits`). The driver task must keep the two meanings apart in its names.
- **The docs.** `docs/GDD.md`, section 7, gets the two rules. `docs/CONTRACT.md`, section 3, gets the three events. The lead decides if `docs/styles/CORE-RULES.md` gets them too.

## Questions for Bruno

Five questions. The lead starts the tasks with each recommended option, and the design works with each of them.

### Question 1: which fighter gets the style?

- **A.** A new fighter, the hare Mesquite, on the mesh of the rabbit with new colors. Cost 0.
- **B.** The rabbit of the roster takes the style. No new fighter and no new colors. Cost 0.
- **C.** A new fighter on the mesh of the wolf with new colors: a coyote. Cost 0.
- **D.** A new raccoon model. It costs about 77,000 RFab tokens of the 191,463.

Recommendation: **A**. The roster gets one more fighter at no cost, and the long legs of that mesh fit a dancer. With B, a fighter that Bruno knows changes its style. With D, the new model is a job of the species pipeline.

### Question 2: which moves start a form?

- **A.** The two heavy normals and the special Promenade.
- **B.** Only the special Promenade. Each normal is a plain normal.

Recommendation: **A**. Then a flow needs no motion: combo 1 is eight single presses. Bruno said that the motions are hard on his keyboard. With B, each form starts with a quarter circle.

### Question 3: can the player leave a form early?

- **A.** Yes. With GRD held, the form ends at the plain end of the move.
- **B.** No. A form lasts its 30 ticks, or until a follow move or a hit.

Recommendation: **A**. The task did not ask for this way out, so Bruno must confirm it. Without it, each heavy normal costs 18 more ticks with no guard.

### Question 4: does the damage of a shot fall with the range?

- **A.** No. One shot has one damage value in its whole flash.
- **B.** Yes, in two bands. The near half of the flash does the full damage, and the far half does 70 percent.

Recommendation: **A**. The flash then shows one thing, the range. B needs one more data field, one more rule and a flash with two colors.

### Question 5: which three kinds of hyper does the style get?

- **A.** A martial hyper, a large beam and a beatdown.
- **B.** A martial hyper, a large beam and a grab hyper.
- **C.** A martial hyper, a beatdown and a grab hyper. Then no pistol reaches the whole screen.

Recommendation: **A**. The martial hyper is the dance through the three forms. The beam is the one long reach of the style, and it costs a bar. The beatdown gives a use to the run at close range.
