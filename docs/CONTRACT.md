# Contract — Furry beat-em-up

The lead owns this file. Agents read it before every task and ask for changes in their reports. M0 created these paths on 2026-12-27.

## 1. Modules and ownership

| Module | Paths | Owner | Notes |
|---|---|---|---|
| core: rules | `src/core/input.ts`, `movement.ts`, `moves.ts`, `easy.ts`, `hits.ts`, `objects.ts`, `buff.ts`, `meter.ts`, `mass.ts`, `planes.ts`, `posture.ts`, `training.ts` | furry-beatemup-game | One module for each M2 task. No DOM, no clock, no `Math.random`. The exported signatures are part of the contract. |
| core: skeleton | `src/core/game.ts`, `context.ts`, `geometry.ts`, `status.ts`, `emit.ts`, `hash.ts`, `rng.ts`, `index.ts` | lead only | The step order, the lookup tables, the box rules, the status change, the hash and the generator |
| core: contracts | `src/core/contracts/` | lead only | State types, event names, command types |
| content: data | `content/*.json` | furry-beatemup-content | `rules.json`, `moves.json`, `styles.json`, `fighters.json` |
| content: schema and check | `src/content/` | lead only | Zod schemas (`schema.ts`) and the content check rules (`check.ts`) |
| shell | `src/shell/` | furry-beatemup-game | Three.js renderer, the skeleton and the sampler from the lab, keyboard and gamepad, training displays |
| drivers | `src/drivers/` | furry-beatemup-game | The scenario table, the sim loop, the drivers. M0 has the `idle` scenario. |
| arcade | `src/arcade/` | furry-beatemup-game | The cabinet with the whole loop around the game (`docs/ARCADE.md`). No DOM, no clock, no storage, no `Math.random`. |
| arcade: page | `src/shell/arcade/`, `arcade.html` | furry-beatemup-game | The screens, the sounds, the keys and the storage of the cabinet page (`docs/ARCADE.md`, section 16) |
| tools | `tools/` | lead only | `verify`, the `fb` CLI, gates, run folders, the runner, locks |
| tests | `tests/` | the task that owns the module | `tests/golden/hashes.json` changes only with a reason in the commit message. `tests/helpers/` is lead-only. |
| design docs | `docs/GDD.md`, `docs/RULINGS.md` | furry-beatemup-designer | |
| project docs | `docs/PROJECT.md`, `docs/CONTRACT.md`, `CLAUDE.md`, `.claude/agents/`, `README.md` | lead only | |
| the lab | `lab/`, `art/`, `out/`, `server.mjs` | lead only | The art method test of 2026-12-26. Reference code and assets. Game code never imports `lab/`. A task ports what it needs into `src/shell/`. |

## 2. Import directions

```
shell   -> core, content, drivers (a bot mode), arcade
arcade  -> core, content, drivers
drivers -> core, content, the pure shell modules
tools   -> everything
core    -> content (types only)
content -> nothing
```

Lint enforces these directions (M0). `tests/lint-boundaries.test.ts` proves it.

The shell, the drivers and the arcade layer import the core only through `src/core/index.ts` (lint). A function of the core that they need gets an export there.

The pure shell modules use no DOM, no clock, no random source and no `three` (lint). They are:

- `input.ts`, `hook.ts`, `loop.ts`, `feel.ts`, `sound-cues.ts` and `move-list.ts` in `src/shell/`.
- Each file of `src/shell/rig/`, `src/shell/anim/` and `src/shell/look/`. A new file there is pure from its start.

The drivers import these modules, so these modules do not import the arcade layer (lint).

`settings-store.ts`, `training-settings.ts` and `speed.ts` in `src/shell/` have the same pure rules, but they import `src/arcade/index.ts`. So the drivers cannot import them (lint). The list is `PURE_WITH_ARCADE` in `eslint.config.js`.

The exceptions are the files that import `three` or use the DOM: `mesh-file.ts`, `model.ts`, `quad-model.ts`, `registry.ts`, `slime-model.ts`, `tentacle-model.ts` and `toon.ts` in `src/shell/rig/`, and `stage.ts` in `src/shell/look/`. The list is `NOT_PURE` in `eslint.config.js`.

The real-input driver (M4) plays through `input.ts`, as a player does. The drivers do not import the exceptions, and they do not import `src/shell/arcade/`. That folder has its own pure modules (`docs/ARCADE.md`, section 16).

## 3. Events

| Event | Detail | Emitted by |
|---|---|---|
| `run_started` | scenario, seed | core |
| `driver_assist` | on / off, reason | drivers |
| `run_finished` | hash, ticks | core |
| `command_rejected` | kind, reason (a short snake_case code) | core |
| `motion_read` | fighter, motion, moveId. For a borrowed move, `motion` is the motion that the player gave, and `moveId` is the lent move. | core: moves |
| `facing_changed` | fighter, facing (1 or -1). A fighter that is free on the ground also turns to the side of the stick before a new move. Then this event comes before `move_started`, on the same tick. | core: movement, moves (before a new move, and a warp with a turn) |
| `status_changed` | fighter, from, to | core: `setStatus` |
| `jumped` | fighter, vx, kind (`ground`, `run`: from a run, `follow`: the jump cancel after a launch, `air`: a jump in the air) | core: movement |
| `landed` | fighter. It also comes when a hold, a release or a pin puts a target from the air on the floor. | core: movement, hits |
| `dash_started` | fighter, back (true or false), run (true, only for a run), air (true, only for a dash in the air). A run ends with `status_changed`. A dash in the air ends with `air_dash_ended`. | core: movement |
| `air_dash_ended` | fighter, reason (`time`, `move`, `jump`, `hit`, `land`). `hit` is also for a grab. | core: movement, moves, hits |
| `move_started` | fighter, moveId, cancelOf (a move id or null), easy (only for a start by an easy input: `special` or `hyper` for a chord, `auto` for a step of the auto list). A manual start has no key `easy`. An easy start emits no `motion_read`. `linkOf` (only for a part of a series): the id of the move that ended on this tick. Then `cancelOf` is null, and no `motion_read` and no `freeze_started` comes. | core: moves |
| `move_active` | fighter, moveId, frame (the first active frame) | core: moves |
| `shot_fired` | fighter, moveId, hit (the index of the hit window in `hits`), direction (`forward`, `back`, `up` or `down`), box (`x0`, `x1`, `y0`, `y1`, `z0`, `z1` in the room). It comes on the first frame of a hit window with a shot mark: on a hit, on a guard and on a miss. See "The shot with no object" below. | core: moves |
| `move_recovery` | fighter, moveId, frame (the first recovery frame). A landing in the air recovery of a move starts the landing recovery. Then this event comes a second time for that move. | core: moves |
| `move_ended` | fighter, moveId, frames (ticks that it played), reason (done, cancel, hit, land, replace, `link`: the move ended by itself, and `move_started` of the next part follows on the same tick) | core: moves |
| `freeze_started` | fighter, moveId, ticks | core: moves |
| `meter_short` | fighter, moveId, meter, cost. The input of this hyper is complete, and only the meter is too low. One input gives one event. A `move_started` of another move can follow on the same tick. | core: moves |
| `warped` | fighter, moveId, from (x, y, z), to (x, y, z). `to` is the place after the walls and before the push of two bodies. With a turn, `facing_changed` follows on the same tick. | core: moves |
| `form_started` | fighter, moveId (the move that gives the form), form (the id of the form in its style), ticks (the form time). It comes on the form frame of the move, on a hit, on a guard and on a miss. A form that this flow used before gives no event. See "The forms of a style" below. | core: moves |
| `form_ended` | fighter, form, reason (`time`, `move`: a follow move, a cancel or a jump cancel starts, `hit`: also for a grab, `guard`: the guard button at the plain end or after it). It comes before the `move_ended` of the move that gave the form. A `training_reset` with the cause `command` takes a form away with no event. | core: moves, hits |
| `buff_started` | fighter, moveId (the move that gives the buff), ticks, style (the id of the style that the borrow stores, or null for each other buff). A borrow from a style that lends nothing does not start, so no event comes. | core: moves, hits, objects |
| `buff_ended` | fighter, moveId, reason (`time`, `replaced`: a new buff takes its place, and `buff_started` follows. Only a buff with flight has the other three: `hit`, also for a grab, `landing`: `landed` follows, `input`: a new press of the jump button). A `training_reset` with the cause `command` takes a buff away with no event. | core: buff, movement, hits |
| `hit` | attacker, target, moveId, damage, scalePermille, comboHits, hitStun, hitStop, advantage (ticks, or null: see "The frame advantage" below), hold (true, only for a hit in the hold of a grab: hitStun and hitStop are 0), armor (only for a hit that armor took: `true` for the armor of the body type, `'move'` for the armor of the move of the target. hitStun is 0, and no `status_changed`, `launched`, `knocked_down` or `move_ended` of the target comes from it), armorLeft (only with `armor: 'move'`: the hits that the armor of this move can still take) | core: hits |
| `guarded` | attacker, target, moveId, chip, blockStun, hitStop, advantage | core: hits |
| `launched` | target, vx, vy (below 0 for a spike) | core: hits |
| `bounced` | fighter, by (the fighter that gave the spike), speed (up). The floor sends a spiked fighter up. No `landed` comes on this tick. | core: movement |
| `knocked_down` | target | core: hits |
| `got_up` | target | core: hits |
| `combo_ended` | target, hits, damage | core: hits |
| `drained` | attacker, target, moveId, health (that the attacker got back), meter (points that the target lost). It comes only when one of the two is above 0. It follows the `hit` events of its tick. | core: meter |
| `meter_changed` | fighter, from, to, cause (hit, guard, cost, refill, drain). `drain` comes after `drained`: one for the target that lost points, and one for the attacker that got points. An attacker with a full meter gets none, and the target still loses its points. | core: meter, moves, training |
| `mass_changed` | fighter, from, to (points of mass), cause (`feed`, `cost`, `knockdown`, `command`), stepFrom, stepTo (steps count from 1), moveId (null for `knockdown` and `command`). A change of 0 points gives no event. A `training_reset` with the cause `command` gives the start points with no event. | core: training (`command`), hits (`feed`, `knockdown`), moves (`cost`). See "The mass" below. |
| `projectile_spawned` | id, owner, moveId. A volley emits it for each object. | core: objects |
| `projectile_ended` | id, reason (hit, guard, wall, floor, life). `floor` is only for a shot with a speed down. | core: objects |
| `beam_started` | id, owner, moveId | core: objects |
| `beam_ended` | id, reason (done, owner_hit: the owner left its move). A hit that armor takes does not end the beam. | core: objects |
| `grab_connected` | attacker, target, moveId, hide (true: the target has no body for the hold), holdTicks. After "on hit, grab", the `hit` comes before it on the same tick. | core: hits |
| `grab_missed` | attacker, moveId. It comes on the last active frame, when the move took no target. For a grab with more than one active frame, it comes one time: in a hit stop on that frame, it waits for the end of the stop. A landing before that frame gives no event. Two fighters that grab each other on their last active frame both emit it. A strike or a rush with grab data does not emit it. | core: hits |
| `grab_ended` | attacker, target, moveId, hide, end (`throw`, `slam`, `release`, `pin`, or `broken`: a hit took the move of the attacker) | core: hits |
| `plane_change_started` | fighter, from, to (plane numbers: 0 back, 1 middle, 2 front). Tick 1 of a plane change. | core: movement. See "The plane change" below. |
| `plane_changed` | fighter, from, to. Tick 7 of a plane change. It also comes on the tick when a shove or the pull of a hold moves a target to another plane. | core: movement. Not yet for a shove and a hold. |
| `plane_change_ended` | fighter, plane (where it is), reason (`done`: tick 17, or a move that starts from tick 12, `hit`, `grab`, `guard`: a press of the guard button in the startup, `move`: the start of a shove in the startup) | core: movement (`done`, `guard`), moves (`done` for a move that starts), hits (`hit`, `grab`). Not yet: `move`. |
| `plane_change_refused` | fighter, side (`back` or `front`). A press toward a plane that is not there. It comes on the first tick on which a change can start. | core: movement |
| `plane_miss` | attacker, target, moveId. The box of a strike crosses the body in x and y, but not in z. It comes on the first active frame of the hit window. It changes no state. | core, not yet |
| `guard_failed` | attacker, target, moveId, level (`low`: it beats the stand guard, `over`: it beats the crouch guard). It comes before the `hit` event of that hit, on the same tick. | core: hits. See "The levels and the two guards" below. |
| `shoved` | attacker, target, moveId, from, to (plane numbers), slide (`moved`, `edge`: the target is on the last plane of that side, `combo`: a second shove in one combo). It comes on the tick of the hit. With `edge` and `combo`, the target gets a knockdown and no slide. With `edge`, `to` is equal to `from`. A guarded hit, a hit that armor takes and a hit on a target in the air give no `shoved`. | core, not yet |
| `training_reset` | cause (command, combo_ended), dummyPlace | core: training |
| `training_setting_changed` | setting (dummy-mode, dummy-plane, dummy-height, meter-mode, input-mode), value, fighter (only for `input-mode`) | core: training |
| `fighter_changed` | fighter (the place), from, to (fighter ids). A `training_reset` with the cause `command` follows on the same tick. | core: training |

Add an event here before code emits it. The M2 contract of 2026-12-27 added the rows from `motion_read` down.

### The frame advantage

The frame advantage in `hit` and `guarded` is the stun of the target minus the frames that the attacker still needs, with the hit stop of both left out. It assumes that the attacker does not cancel.

It is null in these cases:

- After the hit, the target is in the air and not free (the status `launched`).
- The hit is a hit in a hold (`hold: true`).
- The hit is the strike of "on hit, grab", and its hold starts on the same tick. The hold replaces the hit stun. When no hold starts, the number stays.
- The attacker must still land, and its move did not leave the ground yet.
- One of the two fighters plays a move with a `link`. The next part can follow, so the end is not known.

### The order of one step

`src/core/game.ts` owns the order. A task does not change it.

1. Apply the commands of the tick.
2. `inputTick` for each fighter. Inputs count in a freeze and in hit stop too. Those ticks do not use the life of an input (see "The life of an input" below).
3. `trainingTick`: the dummy acts, and the room resets.
4. In a freeze: the freeze counter goes down, and the step ends here.
5. For each fighter that is not in hit stop: `buffTick`. After that, for each fighter that is not in hit stop: `stunTick`, `moveSelect`, `movementTick`, `moveTick`. A fighter in hit stop only counts its hit stop down. A follow jump reads its target as it was before this point, so each place in `state.fighters` gives the same jump.
6. `objectsTick`: projectiles and beams start, move and hit.
7. `pushTick`: fighters on the ground do not overlap, and walls stop them.
8. `hitsTick`: the held targets go with their attackers. Then the strikes, the grabs that their hits start, and the moves of the type `grab`. These moves find all their targets before one of them connects.

A body that a grab hides has no box. Code that looks for a body asks `hasBody` of `src/core/context.ts` first.

### The life of an input

PROPOSED (task 0624): Bruno did not confirm this rule.

- A stop tick of a fighter is a tick in which that fighter is in a hit stop, or the game is in a freeze. `step` does not call `moveSelect` for the fighter in that tick.
- `input.stopTicks` of a fighter counts its stop ticks. `step` adds 1 in the points 4 and 5 above. The count never goes down.
- Each press and each history sample stores that count in its own `stopTicks`, next to `tick`. `tick` is the real tick.
- The age of an input is the real ticks since its `tick`, minus the stop ticks since then.
- `bufferTicks` and `motionButtonTicks` read the age.
- `motionStepTicks`, `circleStepTicks`, `chargeTicks`, `dashTapTicks` and `multiPressTicks` do not read `stopTicks`.
- The state version is 10 since this rule.

### The input mode and the start meter

Proposal, not confirmed by Bruno (task 0706).

- `FighterState.inputMode` is `manual` or `easy`. The easy mode adds inputs, and each manual input still works.
- Three rules read the mode, all in `src/core/easy.ts`. `moveSelect` in `src/core/moves.ts` uses them. `docs/styles/EASY.md`, sections 5 and 6, has their text.
  - The chords (`easyWays`): two attack buttons and a stick direction start a special or a hyper.
  - The wait (`waitingButtons`): while a move plays, a new press of one chord button waits for the other button.
  - The auto step (`autoStep`): repeated presses of an attack button go through the auto list.
- These rules also need the block `easy` of the style. For a style with no such block, the two modes are the same.
- `GameConfig.playerInputMode` sets the mode of the player at the start. The default is `manual`.
- The command `{ kind: 'set-input-mode', fighter, mode }` changes the mode in a game.
- The command emits `training_setting_changed` with the setting `input-mode`, the fighter, and the new mode as `value`.
- A dummy always has `manual`. For a fighter with the control `dummy`, the core rejects the command with the reason `not_a_player`.
- For a place with no fighter, the core rejects the command with the reason `no_such_fighter`.
- `training-reset` and `select-fighter` keep the mode.
- `GameConfig.playerMeter` is the meter of the player at the start, in points. It is an integer, and the default is 0. `createGame` keeps it from 0 to the full meter.
- The start meter emits no `meter_changed`. In the meter mode `normal`, a `training-reset` empties the meter, as before.
- The state version is 11 since this change.

### The way of a follow jump

Proposal, not confirmed by Bruno (task 0690). `docs/GDD.md`, section 5, has the rule.

- `FighterState` has three new integers. `startFollowJump` sets them one time, and `endFollow` sets them to 0. With 0 in each of them, there is no rule.
- `followTicks` is the ticks until the fighter is `followJump.gapTmm` or less from its target. Then the fighter takes the speed `followSpeedX`.
- `followSpeedX` is the x speed of the target at the start of the jump.
- `followStopX` is the x where the fighter stops, because the target stops then: at a wall, or where it lands.
- Code that gives a fighter in the air a new way along the stage calls `endFollow` of `src/core/movement.ts`.
- The state version is 12 since this change.

### The second button of a move

Proposal, not confirmed by Bruno (task 0720). `docs/GDD.md`, section 7, has the rule ("The input of a hyper").

- `ActiveMove` has two new lists. `startMove` sets them, and nothing changes them after that.
- `openGroups` has the groups that could start on the tick when the move started. A start from a free status opens each group. A start by a cancel opens the groups that the move before could cancel into on that tick.
- `openGroups` has `throw` only after a start from a free status. A move that replaces another move keeps the list of that move.
- `buttons` has the buttons of the input that started the move. For a lent move and for an easy input, they are not the buttons in the data of the move.
- `FighterState.meterShortTick` is the tick of the newest press that a `meter_short` event told about. It is -1 at the start and after a `training-reset`.
- The content check refuses an `input.multiPressTicks` that is not less than the startup of each normal, command move and special.
- The content check takes a hyper of 1000 points with a freeze of 30 ticks, or of 2000 points with 45 ticks.
- The state version is 13 since this change.

### The contact of a hyper

Proposal, not confirmed by Bruno (task 0721). `docs/GDD.md`, section 7, has the rules ("The contact of a hyper"). No rule adds state, so the state version stays 13.

- `endsOnGuard` of a move: `hitsTick` puts the attacker on its last active frame on the tick of the guard, and its x speed is 0. `move_recovery` comes `hitStop + 1` ticks after `guarded`.
- Such a guard also adds each hit window of the move to `hitLog`, for each other fighter. So the move hits nobody in its hit stop. These entries are no hits.
- `advantage` of that `guarded` event counts only the recovery of the attacker.
- A leap that did not start before the guard does not come. The landing recovery then starts from the floor.
- A move of the type `grab` looks for a target on each active frame, until it connects. It connects one time.
- A clash of two grabs gives nothing on that tick. Each grab tries again on its next active frame.
- `combo.scalePermille` is the scale that the next hit of a hyper reads, but not less than `hit.hyperScaleMinPermille`. A hit of a hyper does not change it.
- Each other hit takes its scale from `combo.hits`, and then it sets `combo.scalePermille` for the hit after it.
- `beamTick` waits while the frame of the owner is one behind the age of the beam. That is the hit stop of a hit that armor took.
- The content check takes `endsOnGuard` for a strike or a rush only, and it refuses `hyper` in `armor.strengths` of a move.
- The content check compares `hyperKind` with the data. `beam` and `grab` need that type. `beatdown` needs a rush with `endsOnGuard` and a first hit with `grabs`. `martial` has no rule.
- For a grab with no `attackerWaits`, the hold must fit in the recovery, because the grab can connect on its last active frame.

### The series and the volley

Proposal, not confirmed by Bruno (task 0722). `docs/GDD.md`, section 7, has the rules ("The series and the volley"). No rule adds state, so the state version stays 13.

- `link` of a move names the next part. `moveTick` starts it on the tick when the move ends with `done` or `land`. The next tick plays frame 1 of the part.
- The part starts only when `link.on` has the result of the move, or when there is no `on`. The stance of the part must fit the fighter. If not, the move ends as before.
- The status `move` continues, so no `status_changed` comes and `statusTicks` goes on.
- A part has empty lists in `buttons` and `openGroups` of `ActiveMove`. So no move replaces it.
- `onlyFrom: 'link'` marks a part. `canStart` refuses it for each input, each cancel and each step of the auto list.
- `movesByStyle` holds the parts too. Code that lists the moves of a player must skip a move with `onlyFrom: 'link'`.
- The content check wants exactly one link to each part, and no loop. The two moves of a link are in the same style.
- The content check wants the name, the group, the strength and the input of the head in each part. A part has no cost, no freeze, no cancel and no `hyperKind`.
- These checks skip the parts: the input that two moves share, the cost of a hyper, the families of the easy table, the chords, and the startup for `multiPressTicks`.
- A beam with a link needs a recovery of 1 or more, so its beam ends with `done`.
- `projectile.volley` has `count` and `gapTicks`. `firesOn` in `src/core/objects.ts` gives the frames on which an object leaves.
- An object does not leave while the fighter has `projectile.max` objects of the move in the room. The move does not fire that object later.
- The content check wants `(count - 1) * gapTicks + 1` active frames or more, and a `max` of `count` or more.

### The names of the plane change

Proposal, not confirmed by Bruno (task 1101). The seven events from `plane_change_started` to `shoved` are part of this proposal. The rules of "The plane change" below set `plane` and `planeTo`, and they emit the first four events. Later tasks add the rules for the other names.

- `FighterStatus` has three new values: `plane` (a plane change), `jumpstart` (the startup of a jump) and `crouch`. Of these three, only `crouch` is free (`isFree`).
- `FighterState.planeTo` is the number of the plane to which the fighter goes, or -1.
- `FighterState.shoveTicks` is the ticks left of the slide after a shove, or 0.
- `ComboState.shoves` counts the shoves of a combo. It is 0 at the start of a combo.
- A `training-reset` sets the two fields and the count to their start values.
- `rules.movement.jumpStartTicks` is the ticks on the ground before a jump. The schema permits 0 to 10, and the value is 4 (see "The jump startup").
- `src/core/planes.ts` gives the plane of a z value. It reads `rules.planes`.
- In the pose tables of the shell, `crouch` and `plane` have clips of their own for each body plan. A plane change has one clip for each side. `jumpstart` shows the clip of `neutral`.
- The state version is 14 since this change.

### The plane change

Proposal, not confirmed by Bruno (tasks 1106 and 1108). Only two numbers have his word: 17 ticks with no guard, and an attack from tick 12 (`docs/RULINGS.md`, round 24). No rule adds state, so the state version stays 14.

The code is in `src/core/movement.ts`. The start of a move in the recovery is in `src/core/moves.ts`. The times are `rules.planes.change`.

| Tick | Phase | What the fighter does |
|---|---|---|
| 1 to 3 | startup | It stays at its z. |
| 4 to 11 | travel | It goes to the z of the target plane, and it arrives on tick 11. |
| 12 to 17 | recovery | A move can start. |
| 18 | after the change | It is free. |

- A press of `plane-back` starts a change to the plane with the next lower number. `plane-front` goes to the next higher number.
- The change starts from the statuses `neutral`, `guard`, `crouch` and `dash` on the ground. A run is a `dash`. In each other status, the press waits in the buffer.
- The status is `plane` for 17 ticks, and `planeTo` is the target. `ticksLeft` goes down from 17, and it is 0 after tick 17. As with a stun, `movementTick` gives the status `neutral` on the next tick.
- One step of the travel is the distance that is left, divided by the travel ticks that are left. So the fighter arrives exactly from each z.
- In the change, the stick does not move or turn the fighter, and there is no jump and no guard. A new change, a jump and the guard start on tick 18.
- A press toward a plane that is not there starts nothing, and so do the two buttons on one tick. These presses leave the buffer. A dash goes on.
- With presses of the two buttons on two ticks, the older press counts first.
- A new press of the guard button in the startup ends the change. The press must come with the plane press or after it. A press in a freeze or a hit stop counts on the first tick after it.
- A move that starts in the recovery keeps the facing and ends the change.
- A hit or a grab ends the change on its tick. The fighter goes to the nearer plane, and at the exact middle to the plane of `planeTo`. `planeTo` is -1 at once. A hit that armor takes does not end the change. On tick 17, the reason is `done`, because the change ended before the hit.
- `startPoint` in `src/core/training.ts` reads `rules.planes.startPlane`. So a `training-reset` puts each fighter on the start plane.

### The crouch

Proposal, not confirmed by Bruno (task 1117). The code is in `src/core/movement.ts`.

- A free fighter on the ground has the status `crouch` while the stick is at Down, also with left or right. The guard button wins over it.
- A crouching fighter does not walk. The stick x still turns it.
- A normal, a special, a jump, a dash and a plane change start from the crouch on the tick of the press.
- `isLow` of `src/core/posture.ts` says which body is low. No other code decides this.
- On the ground, `hurtBox` of a low body uses the box `boxes.crouch` of the fighter. It has a width and a height, and its z band is the band of each body. The push box does not change.
- The content check refuses a crouch box that is higher than the stand box.
- `rules.crouch.minHeightTmm` is the least height of a crouch box after the body scale. The check uses it for each body that stands higher than that.
- The mode `crouch` of `tools/planes-data.ts` writes the boxes: 62 percent of the stand height, but not under the least height.

### The levels and the two guards

Proposal, not confirmed by Bruno (task 1121). Only two points have his word: the game has a high and a low guard, and an attack from the air beats the crouch guard (`docs/RULINGS.md`, rounds 24 and 26). The code is in `src/core/posture.ts` and `src/core/hits.ts`. No rule adds state, so the state version stays 16.

| Level | Stand, no guard | Stand guard | Crouch, no guard | Crouch guard | In the air |
|---|---|---|---|---|---|
| `high` | hit | guarded | it passes over | it passes over | hit, if the box touches |
| `mid` | hit | guarded | hit | guarded | hit, if the box touches |
| `low` | hit | the guard fails | hit | guarded | hit, if the box touches |
| `over` | hit | guarded | hit | the guard fails | hit, if the box touches |

- The guard is one button, and its status is `guard` for the two forms. With the stick at Down it is the crouch guard. In each other case it is the stand guard.
- The stick decides the form on the tick of each hit, also in a guard stun and in a hit stop. The state stores no form.
- `isLow` is true for the status `crouch`. It is also true for `guard` and `blockstun` while the stick is at Down. So a crouch guard has the crouch box.
- In a guard stun with no guard button, the fighter does not guard. With the stick at Down, its body is still low.
- "It passes over" means that the hit does not touch the body, also when `reachDown` brings its box down to it. No `hit` and no `guarded` comes. The hit window stays open, so the hit can touch a target that stands up in it.
- "The guard fails" means a full hit from the data, with no chip rule. `guard_failed` comes before the `hit`, on the same tick.
- `touchesBody` in `src/core/hits.ts` decides the touch for a strike, a projectile and a beam. A grab reads no level, because no guard stops a grab.
- The guard comes before the armor. When the guard fails, the armor rule applies to the full hit.
- A guard check of a bot sets the dummy height `match`, so the dummy stops each level.

### The jump startup

Proposal, not confirmed by Bruno (tasks 1113 and 1114). The code is in `src/core/movement.ts`. `canMoveFromJumpStart` in `src/core/moves.ts` decides which press wins over the jump.

- J9. A jump from the ground starts with the status `jumpstart` for 4 ticks. The value is `movement.jumpStartTicks`. With 0, there is no startup.
- J10. In those ticks the fighter is on the ground. It keeps its speed along the stage. It does not turn, guard or crouch.
- J11. The fighter leaves the ground on tick 5, and `jumped` comes on that tick. The direction is the stick x of that tick.
- J12. In the startup, a move with a motion can start: a special, a hyper or a grab. An easy chord also starts its move. Then no jump comes.
- J13. A normal waits in the startup. It starts as an air normal after tick 5, if its press is still in the buffer. The first tick for it is tick 6, because the core selects a move before it moves a fighter.
- J14. The follow jump and the air jump have no startup.
- J15. A hit takes a fighter in the startup as a standing body.

The design text left four points open. The code reads them in this way:

- A jump from a run keeps its longer reach only while the stick is forward on tick 5. With another stick, it is a normal jump to the side of the stick. `moveFromRun` is 1 in the startup of a jump from a run.
- No jump cancel has a startup, also when it gives no follow jump.
- A throw (LP + LK) and a command move start nothing in the startup, because J12 asks for a motion.
- A special on tick 5 comes too late, and the fighter leaves the ground.

### The status before this one

Proposal, not confirmed by Bruno (task 1159).

- `FighterState.statusBefore` is the status before the status of now. `FighterState.ticksBefore` is the `statusTicks` that it had at its end.
- `setStatus` writes the two when the status changes. A new game and a `training-reset` by command set them to `neutral` and 0. No other code writes them.
- `setStatus` passes over a status that ended with 0 ticks. With the stick from Down to Up, one step sets `neutral` and then `jumpstart`. Then `statusBefore` is `crouch`.
- No rule of the core reads the two fields. Only the poses do: `lowPart` in `src/shell/anim/animate.ts` starts the way out of the crouch from them.
- The state keeps one status before this one. After a short status between the crouch and the status of now, the pose starts from the stand.
- The state version is 15 since this change.

### The plane and the height of the dummy

Proposal, not confirmed by Bruno (task 1120). The code is in `src/core/training.ts`.

- `TrainingState.dummyPlane` is `back`, `middle`, `front` or `follow`. The start value is `middle`. The command `{ kind: 'set-dummy-plane', plane }` sets it.
- `TrainingState.dummyHeight` is `stand`, `crouch` or `match`. The start value is `stand`. The command `{ kind: 'set-dummy-height', height }` sets it.
- Each command emits `training_setting_changed`, with the setting `dummy-plane` or `dummy-height`. A `training-reset` and a `select-fighter` keep the two settings.
- With a plane name, a `training-reset` puts the dummy on that plane. With `follow`, it puts the dummy on the start plane.
- With a plane name, a free dummy on another plane starts a plane change toward its plane.
- With `follow`, `TrainingState.dummyPlaneTicks` counts the ticks in a row in which the player is on another plane. At `rules.training.followTicks` (45), the dummy starts a plane change toward the player, and the count goes to 0.
- A dummy that is not free at that count starts on the first tick on which it is free. A freeze and a hit stop do not stop the count.
- The dummy gets a press of a plane button, so its plane change has the rules of each fighter. A way of two planes needs two changes.
- It gets no press in a freeze, a hit stop, a stun or a combo, or in the air.
- With `crouch`, the dummy holds Down on each tick, also in a stun. With no guard, its status is `crouch` when it is free.
- With `match`, it holds Down only while an opponent plays a move with a `low` hit, or while an object of an opponent with a `low` hit is in the room.
- The height has no effect in the dummy mode `jump`.
- The two settings work only for a fighter with the control `dummy`.
- The training key `[` (`BracketLeft`) goes through `middle`, `front`, `back` and `follow`. The key `]` (`BracketRight`) goes through `stand`, `crouch` and `match`.
- The state version is 16 since this change.

### The mass

Proposal, not confirmed by Bruno (tasks 0740 to 0744). `docs/GDD.md`, section 7, has the rule ("The mass"). The rules of a fight read the mass, and the three slimes have mass data. Section 7 has what the pages show ("The mass on the screen").

- `FighterState.mass` is the points of mass, an integer from 0 to `mass.max` of the fighter. A fighter with no mass data has 0.
- The state holds no step. The functions of `src/core/mass.ts` give the step, the scale and the speed part from the points and the data.
- With no mass data, the step is 1, the scale is 1000 and the speed part is 1000.
- In a game, code changes the points only through `changeMass`. It keeps them from 0 to the maximum, and it emits `mass_changed`.
- `createGame`, a `training-reset` and a `select-fighter` give each fighter its start points, with no event.
- The reset of the dummy after a combo does not change the points.
- The command `{ kind: 'set-mass', fighter, mass }` sets the points of the player or of the dummy.
- For a place with no fighter, the core rejects the command with the reason `no_such_fighter`. For a fighter with no mass data, the reason is `no_mass_data`.
- `bodyScale` in `src/core/geometry.ts` multiplies the scale of the body type by the scale of the step. It sizes the body boxes, the push box, and the strike and beam boxes. It also moves the hold point of a grab.
- A grab box (the range, the near edge and the height) has the scale of the step only: `massScale`. No scale changes a `reach` or a shot.
- `buffedSpeed` in `src/core/buff.ts` multiplies the walk, the dash, the run and the back dash by the speed part of the step.
- `hitsTick` gives the `feed` of a grab at the end of its hold (cause `feed`). A broken hold gives nothing.
- Each knockdown takes `mass.loss.knockdown` (cause `knockdown`).
- `mass.minStep` and `mass.cost` of a move count at its start. The start takes the cost and emits `mass_changed` with the cause `cost`. With too few points or a low step, the move does not start, and no `meter_short` comes.
- A move that a second button replaces gives no points back.
- A later part of a series has no mass data. The content check refuses it.
- The two training drivers read the scale and the speed part of the step from the core. So their plans follow a body that grows.
- The training key `-` (`Minus`) takes one point from the player, and the key `=` (`Equal`) adds one. For a fighter with no mass data, the core rejects the command.
- The state version is 17 since this change.

### The shot with no object

Proposal, not confirmed by Bruno (task 0760). `docs/GDD.md`, section 7, has the rule ("The shot with no object"). No rule adds state, so the state version stays 17.

- `shot` of a hit window marks it as a shot. The value is the direction of the weapon: `forward`, `back`, `up` or `down`.
- The mark changes no result. `hitsTick` handles a marked window as each other window, and `state.projectiles` stays empty.
- `moveTick` emits `shot_fired` on `fromFrame` of the window. So the event comes before the `hit` or the `guarded` of that tick.
- Each marked window gives one event. Two windows with the same first frame give two events, in the order of `hits`.
- A hit stop and a freeze stop the frame, so they give no second event.
- A window that the move does not reach gives no event. A landing that ends the active frames also ends its windows.
- `box` is the result of `placeBox`: the box of the data after the facing and the scale of the body. It does not have `reachDown`.
- `box` uses the place of the fighter in `moveTick`. The push of two bodies comes after it, so that push does not move the box.
- The content check takes a mark for a strike or a rush only. The schema has no mark on the hit of a projectile or of a beam.
- With `forward` and `back`, the box must be longer than high. A `forward` box has a near edge of 0 or more. A `back` box is fully behind the fighter.
- With `up` and `down`, the box must be higher than long.

### The forms of a style

Proposal, not confirmed by Bruno (task 0761). `docs/GDD.md`, section 7, has the rule ("The forms"). The code is in `src/core/moves.ts`.

- `forms` of a style is a list of at most 8 forms. Each one has an id, a name and its ticks.
- `form` of a move has `gives` with `fromFrame`, or `needs`, or the two. The plain end of a move is its last frame: startup, active and recovery.
- `FighterState.form` is the place of the form in the list of the style, or -1. `formTicks` is the ticks left. Bit i of `formsUsed` is 1 when the flow used form i.
- `moveTick` starts the form on `fromFrame`. That tick does not use the form time, so a form of 30 ticks gives 30 ticks for a follow move.
- While the form is on, the move does not end. Its frame counts past the plain end, so `frames` of `move_ended` can be more than the data.
- When the time ends at the plain end or after it, `form_ended` and `move_ended` come on the same tick. A time that ends before the plain end does not change the move.
- The time ends before the guard counts. When the two come on one tick, the reason is `time`.
- `isInForm` is the only start rule for a move with `needs`. It takes the place of the rules for a free fighter, a cancel and a replace. The input, the meter, the mass and the objects count as before.
- The frames of the cancel windows end at the plain end. So only a follow move starts after it.
- `priorityOf` in `src/core/context.ts` puts the moves with `needs` first in their group.
- `startMove` sets `formsUsed` to 0 when the status before it is not `move`. A cancel, a follow move, a replace and a part of a series keep it.
- A form starts only on the ground. A hit stop and a freeze stop the move frame, so they stop the form time too.
- A link of a series waits for the end of the form. Then the next part starts.
- For the frame advantage, a fighter that waits in a form after the plain end needs 0 ticks.
- A `training-reset` and a `select-fighter` set the three fields to -1, 0 and 0.
- The content check compares the ids with each style that lists the move. Each form needs a move that gives it and a move that needs it.
- The content check takes `gives` for a strike or a rush only, on a recovery frame. It refuses `gives` with `endsOnLanding`, because that move has no fixed plain end.
- The content check refuses `needs` with a `chainStep` or with `onlyFrom`. It refuses form data in the air and in `lends`.
- Two moves of one style can have the same input when their `needs` differ, or when only one of them has `needs`.
- No cancel goes into a move with `needs`. So the content check does not count it as a target of `cancels` or of an `auto` list.
- The state version is 18 since this change.

## 4. Budgets

| Budget | Limit | Checked by |
|---|---|---|
| Core step, 99th percentile of one run | 0.5 ms | `pnpm fb run <scenario>` (`stepMsP99` in `summary.json`). Not judged when the load average is above the core count. |
| Shell frame time, 95th percentile | 16.7 ms | `pnpm fb perf`. Not judged when the load is above the core count. |
| `verify` | 519 CPU s | `pnpm verify` (`cpuS` in `summary.json`). The budget counts CPU seconds, not wall time, and verify judges it at each load. |
| `verify --changed` | 130 CPU s | `pnpm verify --changed`. It is one quarter of the full budget. |
| One step of `verify` | hung, or 15 minutes | `pnpm verify` kills a step that used less than 2 s of CPU in the last 60 s, and a step that runs for 15 minutes (`HANG_RULE` in `tools/lib/step.ts`). No other time limit stops a step. |

Bruno decided the two rules of verify on 2026-12-28 (`docs/RULINGS.md`, round 11). This PC always has other jobs, and they make each step slower. So wall time judges no verify run.
The full budget is the use of `main` on that day plus 50 percent. Three runs used 329.7, 327.6 and 345.8 CPU s at a load of 11 to 18, and the budget is the highest of them times 1.5.
A change that makes verify use more CPU time than the budget needs faster tests, or the word of Bruno for a new budget.

## 5. Machine budget

| Item | Day | Night (23:00-07:00) |
|---|---|---|
| Runner slots | 1 | 2 |
| Expensive resource locks (browser, GPU) | 1 | 1 |
| Free RAM gate for a runner task | 6 GB | 3 GB |
| Free RAM gate for a tool run | 2 GB | 2 GB |
| Free disk gate | 10 GB | 10 GB |

- Each tool run sets `oom_score_adj` to 1000, so a memory shortage kills tool runs first.
- A machine lock is a folder in `~/.cache/furry-beatemup/locks/`. Every worktree shares it.
- Runner worktrees are in `~/worktrees/furry-beatemup/<task id>`.

## 6. Coordinates, units and naming

- Time: one tick is 1/60 s. Frame data counts ticks. `TICK_HZ` in the core and `tickHz` in `content/rules.json` are both 60.
- Axes of the stage: x goes along the stage (right is positive). y is the height (up is positive, the floor is 0). z is the depth of the belt (toward the camera is positive).
- Lengths in core state and in content: integer tenths of a millimetre. 1 m is 10,000. A field name ends with `Tmm` where the unit is not clear.
- Speeds: integer tenths of a millimetre for each tick.
- Parts and chances: integer permille. `mulPermille` in `src/core/geometry.ts` is the one rounding rule: toward zero.
- Never floats in core state. The state hash refuses a float.
- A box of a move: `x` is the near edge from the fighter toward its facing, `y` is the bottom edge from the feet. `placeBox` puts it in the room.
- `reach` of that box is how many planes a hit touches past its own plane: 0, 1 or 2. `placeBox` makes the z band from `reach` and `rules.planes`. The band of a body is `bodyBandTmm` to each side of its z. No body scale changes a band. A grab uses the same rule, and a grab with no `reach` has 0. The core does not read `depth` of a box or `depthTmm` of a grab. Proposal, not confirmed by Bruno (task 1103).
- `reachDown` of a hit moves the bottom edge of its box down. `hitBox` in `src/core/geometry.ts` gives the box that touches a body. The spark stays at the height of `box`.
- `level` of a hit is `high`, `mid`, `low` or `over`. The mode `level` of `tools/planes-data.ts` writes it, and `levelHits` in `src/content/check.ts` gives the edges of each hit. The core reads it: see "The levels and the two guards" in section 3. Proposal, not confirmed by Bruno (tasks 1119 and 1121).
- A fighter can replace some values of `rules.movement`. Core code reads each movement value through `movementOf` in `src/core/context.ts`, and never from the rules.
- A frame of a move counts from 1. Frame 1 is the first tick of the move. The first active frame is `startup + 1`.
- Buttons in a mask: bit 0 to bit 7 are lp, mp, hp, lk, mk, hk, jump, guard. Bit 8 is `plane-back` and bit 9 is `plane-front` (task 1105. The two names are a proposal, not confirmed by Bruno).
- Only the buttons of `ATTACK_BUTTONS` are attack buttons. The jump, the guard and the two plane buttons are not.
- Stick: x is -1 for left and 1 for right. z is -1 for up (away from the camera) and 1 for down (toward the camera).
- Ids: kebab-case, for example `brawler` or `rising-knee`. Task ids: `0101-core-movement`.
- The lab uses other axes for its models: a model from the 3D service faces +x, and the motion data faces +z (`README.md`). The shell converts. The core never knows a model.

## 7. The shell

The page is `index.html` at the root. `pnpm dev` serves it on port 5198. The cabinet has its own page, `arcade.html`, on the same port (`docs/ARCADE.md`, section 16). `pnpm build` builds both pages. The lab keeps its own page and server (`pnpm lab`).

### Modules

| File in `src/shell/` | Owner | Purpose |
|---|---|---|
| `hook.ts` | lead only | The URL options and the test hook. Pure. |
| `loop.ts` | lead only | The fixed 60 Hz clock: `ticksDue`. Pure. |
| `input.ts` | a task | The key layout, and the held input from a set of keys. Pure. |
| `move-list.ts` | a task | The move list of a style: one row for each family of moves, and each input as text. The two pages use it. Pure. |
| `settings-store.ts` | a task | Reads and writes the settings record `fb.settings.v1` in the browser. The two pages use it. Pure: the page gives the store. |
| `training-settings.ts` | a task | What the training room starts with, and what its keys save. Pure. |
| `speed.ts` | a task | The game speeds, and the ticks of a frame at a speed (`frameTicks`). The two pages use it. Pure. |
| `content.ts` | lead only | Imports the JSON files of `content/` and runs the content check. |
| `main.ts` | a task | The frame loop, the key events and the training keys. |
| `feel.ts` | a task | The feel cues: what happened, where, how strong and for how many ticks. It gives the shake, the flash and the camera for each tick. It also has the flash limit of a body (`FLASH_LIMIT`) and the framing of a fight (`VIEW`). Pure: a test checks it. |
| `sound-cues.ts` | a task | The sound cues: the name, the strength and the stereo position. It also holds the recipe of each sound. Pure: a test checks it. |
| `sound.ts` | a task | Plays the cues with WebAudio nodes. It uses no audio file. |
| `effects.ts` | a task | The records of the effects (`effectsOf`), their flat parts at a tick (`effectParts`), and the painter that the view uses too (`createPainter`). The shapes are in `look/fx-shapes.ts`. |
| `view.ts` | a task | The Three.js scene: the stage, the bands of the planes, the fighters with their shadows, the ring of the player, the boxes, the shots, the beams, the fire of a flight, and the pattern of a hyper. It also sets the size of the canvas from the grid of the dots. |
| `hud.ts` | a task | The training displays of GDD section 10. |
| `rig/` | a task | The skeletons and the samplers (pure), the pose data (pure), the table of the models (pure), the model loaders, and the toon material with its outline and its color sets (`toon.ts`). |
| `rig/tones.ts` | a task | The table of the four tones, the pure function and the shader text. Pure. |
| `rig/palette.ts` | a task | The base colors of a texture, at most 8, and the second color set. Pure. |
| `anim/` | a task | The key poses of each status and each move, the map from a move frame to a pose, and the tones of each shot, strike and beam (`shot-looks.ts`). Pure. |
| `anim/pose-clock.ts` | a task | The poses on twos: which state gives the pose of each body. The page notes each tick. Pure. |
| `look/settings.ts` | a task | The settings of the look and the grid of the dots. Pure. |
| `look/fx-shapes.ts` | a task | All effects, shots and flight flames as flat parts at an age, with the tables of their tones and sizes. Pure. |
| `look/beam.ts` | a task | The flat parts of a beam at a tick: bands, start and burst. Pure. |
| `look/hyper-back.ts` | a task | Which flat pattern replaces the stage in a hyper, and its tone at a point and a tick. It also has the main hue of each fighter, and the shader text from the same table. Pure. |
| `look/planes.ts` | a task | The bands of the three planes, the lit band of a state, and their tones. It also has the tone step of a fighter on another plane (`dullStep`) and the width of the ring. Pure. |
| `look/levels.ts` | a task | The mark of a low hit and of an overhead: which move has one, when and where. Pure. |
| `look/stage-table.ts` | a task | The colors and the layout of the city stage, its light and shade for the tones of the fighters, the bands of the floor, and the shadow. Pure. |
| `look/stage.ts` | a task | The flat shapes of the stage (`cityParts`), and the one mesh that draws them (`buildStage`). It imports `three`. |

### Rules

- The shell steps the core only through `step`. A key change makes one `input` command at the next tick.
- One frame steps at most 10 ticks. The shell drops the time above that.
- The view reads the state and the content. It reads positions and boxes with the functions of `src/core/geometry.ts`, so the picture and the rules agree.
- Core lengths are tenths of a millimetre. The view uses metres: 1 m is 10000.
- Effects and displays start from core events. The shell never reads its own hook.
- `feel.note` runs one time for each tick. All feel values come from ticks, so a paused page holds its picture.
- The camera moves at most 0.2 m in one tick. Only a `training_reset` by command moves it at once.
- A sound starts from the feel cues and the core events of the same tick. A skipped tick has no sound.
- The browser blocks sound before the first key press or button press. The page drops the cues before that.
- The V key turns the sound off and on.
- A DIRTY content check shows its problems on the page and in `errors` of the hook. A wrong fighter id in the address does the same, and the game does not start.
- The 5 key changes the fighter of the player to the next one of `content/fighters.json`. The 6 key does the same for the dummy. Each change starts the room again. The keys do nothing with `bot=1`.
- `SKINS` in `src/shell/rig/skins.ts` is the table of the models. It has one row for each pair of a body plan and a species that has a model.
- A fighter with no row in `SKINS` shows as a plain body. The plain body has the size of the body box, its own color and the name of the fighter above it.
- A fighter also shows as a plain body while its model loads, and when its model does not load.
- `Figure.drawsBeam` in `src/shell/rig/registry.ts` is true when the body itself is the beam of its moves. Then the view draws no beam for that fighter.
- The view hides a fighter that has no body (`hasBody` of the core is false), with its shadow, its hurt box and its push box. The body of the attacker shows the hold.

#### The settings and the speed of the training room

Proposal, not confirmed by Bruno.

| Key | What it does | What the page saves in `fb.settings.v1` |
|---|---|---|
| `0` | The next key layout: `arrows`, `classic`, then `custom` if the record has one | `keys.layout` |
| `7` | The other input mode, with the command `set-input-mode` | `play.inputMode` |
| `8` | The next speed: normal, turbo, turbo 2 | `play.speed` |
| `9` | The next view of the move list panel | nothing |
| `[` | The next plane of the dummy, with the command `set-dummy-plane` | nothing |
| `]` | The next height of the dummy, with the command `set-dummy-height` | nothing |
| `-` | One point of mass less for the player, with the command `set-mass` | nothing |
| `=` | One point of mass more for the player, with the command `set-mass` | nothing |

- No layout can have a key of this table, because each one is in `RESERVED_KEYS` of `src/shell/input.ts`. A stored custom layout with a reserved key does not count. Then the page starts with the default layout.
- The page saves no setting of the dummy. After a reload, the dummy stands on the middle plane.
- At its start, the page reads the record one time. A value that the record does not have comes from `content/arcade.json`. The default layout is `DEFAULT_LAYOUT` in `src/shell/input.ts`.
- With no stored choice, the page starts with the layout `arrows`, in the easy mode and at normal speed.
- The page always starts with the meter mode `refill` and a full meter. The M key changes the meter mode, and the page does not save it.
- With `bot=1`, the page reads no choice. It starts with the layout `classic`, the manual mode, normal speed, the meter mode `normal` and an empty meter. Then the keys `0`, `7` and `8` do nothing.
- The speed changes only the frame time. `frameTicks` multiplies the real time of a frame by the ticks in one second of the speed and divides it by 60. Then `ticksDue` gives the ticks to step.
- The ticks in one second are `play.speeds` of `content/arcade.json`: 60, 72 and 84. A stored value replaces the value for turbo or turbo 2.
- The core does not know the speed. One call of `step` is one tick at each speed, and the limit of 10 ticks in one frame stays.
- The cabinet page uses `frameTicks` too. `loopTicks` in `src/shell/arcade/loop-speed.ts` gives its ticks in one second (`docs/ARCADE.md`, section 23).

#### The planes in the training displays

Proposal, not confirmed by Bruno (task 1123). The code is in `src/shell/hud.ts`.

- The panel of each fighter shows its plane as one word: `back`, `middle` or `front`.
- In each of the 17 ticks of a plane change, it shows the two words with an arrow, for example `middle → back`. The first word comes from the event `plane_change_started`.
- The panel of the dummy shows its height setting as one word: `stand`, `crouch` or `match`.
- The key line names the keys `[` and `]` with the values of their settings. The plane setting `follow` shows only there.

#### The mass on the screen

Proposal, not confirmed by Bruno (tasks 0747 and 0748).

The figure and the change of a step:

- The figure of a fighter has the size of its standing body box. `figureScale` in `view.ts` divides the box of now by the box at the build of the figure.
- A `mass_changed` event with a new step starts a growth cue in `feel.ts`: `grow` for a larger step and `shrink` for a smaller step. A change in the same step gives no cue.
- The cue has 12 ticks (`GROWTH`). The picture goes from the old size to the new size, and it goes past the new size one time by 8 percent. The boxes of the core change at once.
- The effect `grown` is a ring of drops around the body. The effect `shed` is one lump that falls off the back. They have the hue of the body, and those of a plain dummy are grey.
- The sound `grow` rises. The sound `shrink` is low and short.

The training page (`hud.ts`):

- The model of the player and of the dummy has `mass`: the points, the maximum, the step and the least points of each step (`from`). It is null for a fighter with no mass data.
- The panel of the player has one row for the mass, for example `mass 3 / 6   size 2 of 3`. Under it is one pip for each point of the maximum. A line stands before the first pip of each step above the first one.
- For 60 ticks after a new step, the row shows `SIZE UP` or `SIZE DOWN`. A `training-reset` by command and a new fighter end that text.
- The panel of the dummy shows only the points and the maximum, on the line of its status.
- The key line names the keys `-` and `=`.

The cabinet page (`arcade/screen-model.ts`):

- Under the name of the player is one full box for each point, on a row of places for the maximum. The lines of the steps are as on the training page.
- The word beside the boxes is `SIZE 1`, `SIZE 2` or `SIZE 3`. For 60 ticks after a new step, it is `SIZE UP` or `SIZE DOWN`.
- The words are `size`, `sizeUp` and `sizeDown` in `words.playing` of `content/arcade.json`. Each one has 10 letters or fewer.
- For a fighter with mass data, the score and the hit counter are 9 dots lower. The mass of the enemy does not show.

### The look

Proposal, not confirmed by Bruno. Only the dot of 2 pixels has his word (`docs/RULINGS.md`, round 15).

The code is in `src/shell/look/`, `src/shell/rig/` and `src/shell/feel.ts`. Each number below is in a table of that code.

The picture:

- A dot has 2 pixels in a picture of 720 lines. In a higher picture, it grows in whole pixels. The canvas has one pixel for each dot.
- A dot of 2 or 3 has hard edges. Only a dot of 1 has smooth edges.
- A standing fighter of 1.7 m has 40 percent of the picture height while the camera is at rest (`VIEW` in `feel.ts`).

The fighters:

- A body shows four flat tones: light, middle, shade and deep. The shade and the deep tone go toward violet, and no light of the scene changes the tones (`TONE_TABLE`).
- The stage pulls the tones a little toward its light color and its shade color.
- The outline is one dot wide, for each size of a dot. It has the hue of the deep tone of the color under it, with a dark value of its own (`OUTLINE` in `rig/toon.ts`).
- A texture shows at most 8 base colors (`PALETTE_RULE`).
- In a mirror match, the other fighter shows the second color set (`COLOR_SETS`). Each hue turns by 187 degrees. A grey main color becomes red.
- A dummy that is not equal to the player has one flat color.
- The shadow is one flat ellipse on the floor at the z of the body. It is 1.45 times as wide as the body. It is as deep as it is wide, but not deeper than 0.92 m (`SHADOW`).
- A body shows a new pose on each second tick. Its place changes on each tick. A new move and a hit show at once.

The planes (proposal, not confirmed by Bruno, tasks 1126 and 1127. The numbers are in `look/planes.ts`):

- The floor has one band for each plane. A band is one gap deep, with its plane in the middle. The back band and the front band are 6 percent darker than the middle one.
- The band of the player is lit: it is 8 percent lighter, and its two edge lines have the color of the player. It changes on the tick of `plane_changed`.
- A line of one dot divides two bands. In a hyper, the pattern replaces the bands and their lines.
- A fighter on another plane than the player is duller. Its shown tones go toward the shade color of the stage: 15 percent on the next plane, and 30 percent two planes away.
- The tone reads only the two z values. It has 4 equal steps for each plane, so it changes on each second tick of the travel. The dull tones do not go back to the 16 steps of a color channel.
- The outline of a duller body keeps its dark tone. The flash of a hit goes over the dull tone.
- The player has a flat ring on the floor around its shadow. The ring is one dot thick, 1.15 times as wide as the shadow, and it has the color of the player. It stays in a hyper.
- The view draws the floor, the lines of the bands, the shadows, the ring and then the bodies. The depth orders the bodies. The view adds no scale for a plane.

The effects, the shots and the beams:

- Each one is a group of flat shapes: a white or pale core, one light tone and one strong tone. No part is transparent.
- A drawing lasts 2 ticks. An effect does not fade: it ends small. Only the pool before a warp stays open.
- A beam has three bands with teeth, a round start and a burst at its far end. A look with a rim tone has a fourth band.
- In a hyper, a flat pattern of four tones replaces the stage: rays in the freeze, then lines of speed. Its hue is opposite to the hue that the fighter shows.
- One body gets at most 3 flashes in 64 ticks, and the hits in a hold give at most 2 of them (`FLASH_LIMIT`).

The signs of a low hit and of an overhead (proposal, not confirmed by Bruno, task 1122. The rules are in `look/levels.ts`, and the shapes are in `look/fx-shapes.ts`):

- A move with a `low` hit shows the low mark: a cold arrow head on the floor before the feet. It points at the facing.
- A move with an `over` hit shows the overhead mark: a warm triangle above the head. It points down.
- A mark shows from the first startup frame to the last active frame. A landing that ends the active part also ends the mark. A hit stop holds the mark.
- A mark is 0.5 m wide and covers less than 1 percent of the picture. The place and the form carry the meaning. The tone is the second sign.
- `guard_failed` shows the word `LOW` or `OVERHEAD` over the target for 30 ticks, with the mark of that level at its left. A new word replaces the old word of that body.
- There are three sounds. `low-sign` is a low tone, and `over-sign` is a high tone. They start with `move_started` of such a move. `guard-failed` starts with `guard_failed`.
- The start of a move gives no sound for a fighter in `locals` of `soundCues`. The default is the player only. A page with a second local player must pass the two fighters.

The settings `dot`, `twos` and `flashes` change this look (`docs/ARCADE.md`, section 23). They are in the part `look` of the settings record, and the two pages read them.

### URL options

| Option | Effect |
|---|---|
| `seed=N` | The seed of the game. Default 1. |
| `p1=<fighter id>` | The fighter of the player, an id of `content/fighters.json`. Default `fox`. A wrong id shows an error on the page and in the hook. |
| `p2=<fighter id>` | The fighter that is the dummy. Default `dummy`. A wrong id shows an error in the same way. |
| `mass=N` | The points of mass of the player at the start, with the command `set-mass` on the first tick. So a page with `pause=1` needs `skip=1` or more, and the growth cue ends after 12 ticks. A value above the maximum gives the maximum. It has no effect for a fighter with no mass data, and none with `bot=1`. A reset of the room gives the start points of the data. `main.ts` reads it. Proposal, not confirmed by Bruno (task 0748). |
| `skip=N` | Steps N ticks before the first frame. With no bot, the ticks have no input. With `bot=1`, the driver plays them. |
| `pause=1` | The clock stops after the skip. |
| `boxes=1` | The boxes show at the start. |
| `hud=0` | No training displays. |
| `bot=1` | The real-input driver (`src/drivers/keys.ts`) plays the training script in place of the keyboard. |
| `greybox=1` | Plain boxes for the fighters, and no model file. The grey room replaces the stage, and the tones have no stage color. The grey room shows the bands of the planes too, and a plain body on another plane is duller. |
| `dot=1`, `dot=2`, `dot=3` | The size of a dot of the 3D picture, in pixels at 720 lines. Default 2. The cabinet page reads it too. |
| `twos=0`, `twos=1` | With `twos=0`, a body shows a new pose on each tick. Default: on each second tick, `LOOK.twos`. It works on the two pages. |
| `flashes=0`, `flashes=1` | With `flashes=0`, there are no large flashes: no white body, no white first drawing of a spark, only small dust clouds, and a hyper keeps the stage. Default: with them, `LOOK.flashes`. It works on the two pages. |
| `shake=N` | The size of the shakes and of the camera move toward a hit, in percent (0 to 200). Default 100. With `shake=0` there are none, and the camera only follows the fighters. |
| `sound=0` | The sound is off at the start. Default: on. The V key turns it on. |
| `volume=N` | The volume of the sound in percent (0 to 100). Default 70. |

`dot`, `twos` and `flashes` win against the stored settings. With no option, a stored value replaces the default. With `bot=1`, the training page reads no stored value.

### The test hook

`window.__fb` has `ready`, `tick`, `statuses`, `frameMs` (the last 600 frame times), `sounds` and `errors`. Tools only read it.

`sounds` is the number of sound cues that the page played. A cue does not count while the browser blocks the sound or the sound is off. With `boxes=1`, the tick panel shows the number.

### Browser tools

- `pnpm fb shots` writes PNG files of the standard shots to a run folder. `--shot name 'query'` adds a shot.
- `--page arcade.html` of `pnpm fb shots` takes the pictures of that page. The default is `index.html`. Another page has no standard shots, so name each one with `--shot`.
- `--play 'steps'` after a `--shot` plays real key events before the picture. The codes are those of the layout `arrows`, and `wait` counts ticks. Example: `--play 'down:ArrowRight wait:40 up:ArrowRight tap:KeyA wait:10'`.
- `pnpm fb perf` runs the page in real time and judges the frame time.
- Both tools take the machine lock `browser`. They use headless Chrome at `/usr/bin/google-chrome` (`FB_CHROME` overrides).
- Usual times: `fb shots` with 2 shots takes about 10 s. `fb perf` takes its seconds plus about 10 s.
