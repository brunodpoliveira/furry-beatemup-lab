---
id: 0995-driver-route-rule
title: Themes - a bot plays a route, and the route K5
owns:
  - src/drivers/routes.ts
  - src/drivers/keys.ts
  - src/drivers/index.ts
  - src/drivers/scenarios.ts
  - tests/drivers-routes.test.ts
  - content/moves.json
  - tests/content*.test.ts
  - tests/golden/hashes.json
  - docs/GDD.md
depends: [0919-content-pack-order, 0927-content-heel-line, 0979-driver-theme-keys-second, 0734-driver-hyper-proof]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/drivers-routes.test.ts
  - pnpm fb content-check
  - pnpm fb run route-k5 --seeds 1..20
---

## Goal

A route is data: a list of steps that a bot plays with real inputs. The first route is K5, Short Lead.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/themes/THEMES.md`. Its part "Tasks" has this task as `96`, and the sections before it give each rule and each table.
- The task `0919-content-pack-order` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0919-content-pack-order/` (the newest folder, `builder-report.md`).
- The task `0927-content-heel-line` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0927-content-heel-line/` (the newest folder, `builder-report.md`).
- The task `0979-driver-theme-keys-second` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0979-driver-theme-keys-second/` (the newest folder, `builder-report.md`).
- The task `0734-driver-hyper-proof` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0734-driver-hyper-proof/` (the newest folder, `builder-report.md`).

The files of this task: `src/drivers/routes.ts` (new), `src/drivers/keys.ts`, `src/drivers/index.ts`, `src/drivers/scenarios.ts`, `tests/drivers-routes.test.ts` (new), `content/moves.json`, `tests/content*.test.ts`, `tests/golden/hashes.json`, `docs/GDD.md`.

The acceptance items, from the design text:

1. A new pure module of the drivers has the type `Route`. A route has the fighter, the fighter of the dummy, and a list of steps.
2. A step is a move id, a walk, a dash or a jump, with a wait rule. A wait rule is a count of ticks, the first cancel tick of the move, or a status end.
3. The route bot makes its inputs with the input code of the key bot. Its code names no move.
4. `checkRoute` reads the events. Each step started in its order, and each hit that the route names touched its target.
5. The combo counter did not go back to 0 between the first and the last hit of the route.
6. The first route is K5 for the leech. Its steps are light Heel Line, a chain of three normals, Pack Order, and a hyper of the style.
7. A new scenario `route-k5` plays it. `pnpm fb run route-k5 --seeds 1..20` is CLEAN.
8. If the route does not connect, the task can change the numbers of its theme moves. It changes no other move. The report gives each old number and each new number.
9. Each changed golden hash is in the commit, with the reason in the commit message (rule 6).

## Notes

- This task has the merge marker of Bruno (2026-12-28): its branch goes to `main` when the builder, the critic and verify pass.
- Each rule and each value of the design text is a proposal that Bruno did not confirm. Write "Proposal, not confirmed by Bruno" at the top of each new section of a doc.
- Change only the files of the list `owns`. If the task needs one more file, write it under LEAD-REQUESTS and do not change it.
- An old test in a file of `owns` can fail because of your change. Repair that test so that it still tests its own rule, and say the change in the report.
- Never weaken an old test, and never change a golden hash that the task does not name.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule of the core is general (CLAUDE.md, rule 8): no move id, style id or fighter id in a rule. A table of the shell (poses, looks, sounds) can have such an id as its key.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5.
- This PC always has other jobs. If verify is DIRTY only for its time or its CPU budget, write each number and the load (`cat /proc/loadavg`) in the report, wait 2 minutes and run verify one more time. Never change a limit, a budget or a time.
- If a test fails only with "Test timed out" at a high load, run it one more time. It is not a fault of the code.
- The folder `runs/` of your worktree is empty at the start. Each run folder that you make is in your worktree, and the lead keeps a copy of each picture folder.
- `pnpm fb shots` takes the browser lock: wait for it. The waits of `--play` are in ticks and are not exact. The tool stops the clock for the picture, so do not send the pause key.
- All shots of one `pnpm fb shots` run share the stored settings of the page. A tap of `0`, `7` or `8` in one shot changes the start of each later shot of that run. Put such a shot last, or give it a run of its own.
- The graphics card of this PC has 2 GB, and other programs use it. A run of pictures can fail with `A WebGL context could not be created`. A CLEAN run can also have an empty picture of one color, or a scene that is cut or 2 times too large. This is not a fault of your code. Wait 2 minutes, make the picture again, and say so in the report. Never accept such a picture as a proof.
- While other programs use the graphics card, the page draws on the processor. Then one picture run takes up to 2 minutes, and one frame can have 10 ticks. So the steps of `--play` are less exact. For an exact tick, use `bot=1` with `skip=N` and `pause=1`.
- Look at each picture before you describe it. Name the run folder of each picture in the report.
- `main` moves while you work, because other tasks merge. Do not merge and do not rebase: the runner makes the trial merge.
- Make one commit with your work, only with a CLEAN `pnpm verify`. Change no file outside your worktree.
- The task `0701-shell-key-layouts` changes the keys of a new browser page to the layout `arrows`: the four arrow keys, `KeyA KeyS KeyD` for the punches, `KeyZ KeyX KeyC` for the kicks, `Space` and `ShiftLeft`. Read `LAYOUTS` in `src/shell/input.ts` of your `main`. If it is there, each `--play` step of yours uses those codes. If it is not there, use the codes of `KEYMAP`.
- **The three planes come before this task** (Bruno, 2026-12-29). The design text of this task is older, so use the rules of your `main`: `docs/GDD.md`, `docs/CONTRACT.md` and `src/core/planes.ts`. Up on the stick is the jump, and Down is the crouch. `KeyQ` and `KeyE` change the plane, and no fighter walks in depth. The data has no `depth`, no `depthTmm` and no `walkSpeedZ`. Each box has `reach`: 2 in a hyper, 1 where the design text gives a depth of 0.50 m or more, and 0 for each other box. The grab of a hyper has `reach` 2. Each hit has a `level` by the rule of `tools/planes-data.ts`. In a test, put two fighters on the same plane when the plane is not its subject.
- The three planes read your data. Give each new hit box its true height from the floor, because the height gives the level of the hit. Give each new grab and each new hold its `pull` data, as each grab of the content has it.
- The six limits of the design text (section 1) bind this task. Limit 1: each fighter is an adult, and the body type `small` is a short adult with adult proportions. Limit 2: a theme shows in rules, poses, sizes, materials and effects, with no nudity and no sex act. Limit 3: a grab, a hold or an ailment is combat between fighters, and nothing frames it as sexual violence. Limit 4: no real person, and no real animal in a sexual frame. No theme is about a race or an ethnic group. Limit 5: each text has plain, neutral words, with no erotic text and no explicit detail. Limit 6: leave out a part that cannot meet these limits, and say so in the report.
- The design text is long. Read section 1 and these parts: combo K5 in section 6, and the part "The routes of the combos". Read the notes at the start of the part "Tasks" too. Where another part of the design text and this task differ, this task is right.
- The design text has the facts of 2026-12-28 at 20:00. Many tasks merge before this one, so the code of your `main` can differ from the text. Read the code first, and trust the code when the two differ. Name each fact that you found stale in the report.
- A new move in a style, or a new rule value on a move, changes golden hashes. CLAUDE.md, rule 6: update each changed hash with `pnpm fb hashes --write` in the same commit. Write the reason in the commit message. Name each scenario with a new hash in the report.
- The task text gives lengths in metres and times in ticks. The data has tenths of a millimetre (CLAUDE.md, rule 7). A speed or a launch value has the unit of the same key in the moves of your `main`. Each number is a first value: tune it only if a proof of the task needs it, and say so.
- Facts of this task that can be stale: The drivers. On 2026-12-28 the key bot reads a style and plays each move. A module gives the forms of a ground combo. The cap of one status is 240 ticks. The hyper pack adds a proof of each hyper.

## Open questions
