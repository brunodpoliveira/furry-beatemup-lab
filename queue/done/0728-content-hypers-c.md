---
id: 0728-content-hypers-c
title: Hypers - hyper 2 and hyper 3 of the shadow, the tech and the leech
owns:
  - content/moves.json
  - content/styles.json
  - tests/content-shadow.test.ts
  - tests/content-beamtech.test.ts
  - tests/content-leech.test.ts
  - tests/content-roster.test.ts
  - src/shell/anim/shadow-moves.ts
  - src/shell/anim/beamtech-moves.ts
  - src/shell/anim/leech-moves.ts
  - tests/shell-anim-shadow.test.ts
  - tests/shell-anim-beamtech.test.ts
  - tests/shell-anim-leech.test.ts
  - src/drivers/scenarios.ts
  - docs/GDD.md
  - docs/styles/shadow.md
  - docs/styles/beamtech.md
  - docs/styles/leech.md
  - tests/golden/hashes.json
  - tests/*.test.ts
  - src/shell/anim/shot-looks.ts
  - content/arcade.json
  - docs/styles/EASY.md
depends: [0727-content-hypers-b]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-shadow.test.ts tests/content-beamtech.test.ts tests/content-leech.test.ts tests/content-roster.test.ts tests/shell-anim-shadow.test.ts tests/shell-anim-beamtech.test.ts tests/shell-anim-leech.test.ts
  - pnpm fb content-check
  - pnpm fb run training-keys-sergal --seeds 1..3
  - pnpm fb run training-keys-protogen --seeds 1..3
  - pnpm fb run training-keys-wolf --seeds 1..3
---

## Goal

The three styles get hyper 2 and hyper 3 as data, with the numbers of the sections 7.7 to 7.9. After this task, each style has three hypers of two kinds or more.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hypers/HYPERS.md`. Its part "Tasks" has this task as `9`, and the sections before it give each rule and each table.
- The task `0727-content-hypers-b` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0727-content-hypers-b/` (the newest folder, `builder-report.md`).

The files of this task: `content/moves.json`, `content/styles.json`, `tests/content-shadow.test.ts`, `tests/content-beamtech.test.ts`, `tests/content-leech.test.ts`, `tests/content-roster.test.ts`, `src/shell/anim/shadow-moves.ts`, `src/shell/anim/beamtech-moves.ts`, `src/shell/anim/leech-moves.ts`, `tests/shell-anim-shadow.test.ts`, `tests/shell-anim-beamtech.test.ts`, `tests/shell-anim-leech.test.ts`, `src/drivers/scenarios.ts`, `docs/GDD.md`, `docs/styles/shadow.md`, `docs/styles/beamtech.md`, `docs/styles/leech.md`, `tests/golden/hashes.json`, `tests/*.test.ts`, `src/shell/anim/shot-looks.ts`, `content/arcade.json`, `docs/styles/EASY.md`.

The acceptance items, from the design text:

- The first five items of task 7, for these three styles.
- Owl-light volley gives 10 `projectile_spawned`.
- A standing dummy takes 15 hits of Raster sweep. The third beam hits a dummy at the top of its jump.
- Flashover ring hits a target at 2.5 m in front and a target at 2.5 m behind.
- Moonless hour connects on a standing quadruped.
- The two new drain hypers of the leech give `drained` at each hit.
- `tests/content-roster.test.ts` has a new rule: each style has three hypers, one for each pair, and two kinds or more.
- The status of each new hyper is under 240 ticks, and not longer than the ticks of section 7.11 plus 10.
- `pnpm fb run training-keys-sergal --seeds 1..3` and the same for `protogen` and `wolf` are clean.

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
- Bruno wrote on 2026-12-28: each fighter has access to three hypers. Some are beatdowns (a rush that stops when it does not connect or when the enemy guards, and a flurry after a hit), some are grabs, some are large beams, and some are martial hypers. He also wrote that he cannot start a hyper by hand.
- Other tasks change `tests/golden/hashes.json` too. Write only the hashes of the runs that your change alters, and name each one in the commit message.
- A content task cannot add a move with no clip: the clip tests ask for one. Make a first clip for each new id from the key poses of a similar move of the style. A later task makes the real clip.
- The acceptance says "The first five items of task 7". Read them in the design text, in the task `content-hypers-a`.
- If a style has an easy table in `content/styles.json`, give the new hypers to the slots `side` and `down` of its `hyper` map.
- If the style `gunslinger` is in your `main`, the new rule of `tests/content-roster.test.ts` must pass for it too.
- The scenario `easy-keys` plays each entry of each easy table. On 2026-12-28 its length is 13,500 ticks in `src/drivers/scenarios.ts`, and its script needs about 12,800. If your entries make the script longer, raise this length by the ticks that the script needs, and write the two numbers in the report. It is the length of one script, and not a limit of the judge.
- The lead tried more hypers on 2026-12-29 with cloned moves, and ran all tests. Old tests broke in `tests/drivers-*.test.ts` (keys, training, holds, roster, styles), `tests/arcade-run.test.ts`, `tests/shell-arcade-*.test.ts` (hud, moves, setup), `tests/shell-move-list.test.ts` and the tests of the clips. The causes were a longer script than the fixed `ticks` of a test, a count, a list of rows, or a seed of a bot. So the list `owns` has `tests/*.test.ts`. Change an old test only where your change breaks it, and keep the rule that it tests. Name each such file in the report.
- `tests/shell-anim-shots.test.ts` wants a row in `SHOT_LOOKS` (`src/shell/anim/shot-looks.ts`) for each move with an object of the five styles that came later. So Owl-light volley needs a first row: take the row of a similar shot of its style. The task `0732-shell-hyper-looks` makes the real look.
- Each hit box and each grab of a hyper has `reach: 2` in the content: a hyper touches all three planes. A box of a move has no `depth` since the task `1104-content-drop-depth`. Each hit also has a level since `1119-content-levels`: read the script `tools/planes-data.ts` and the check of your `main`.
- The script cannot calculate a reach any more: write `reach` in the data by hand. A new move with `reach: 1` also needs its id in the list `WIDE` of `tests/content.test.ts`.

## Open questions

## Runner report (2026-12-30T12:01:25.870Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-085846-verify-562391 (159.0 s, 373.8 CPU s))
- Run folder: runs/task-0728-content-hypers-c/20261230-083626
- Time: 25.0 min. Tokens: 11.03 M.
