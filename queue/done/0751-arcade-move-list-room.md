---
id: 0751-arcade-move-list-room
title: Themes - the move list of the cabinet holds 20 rows
owns:
  - src/shell/arcade/moves-model.ts
  - src/shell/arcade/screen-model.ts
  - src/shell/move-list.ts
  - tests/shell-arcade*.test.ts
  - tests/shell-move-list.test.ts
  - docs/ARCADE.md
  - tests/*.test.ts
  - src/shell/arcade/screen-parts.ts
  - src/shell/arcade/screens.ts
  - src/shell/arcade/main.ts
  - src/arcade/cabinet.ts
  - src/arcade/types.ts
  - src/arcade/data.ts
  - content/arcade.json
depends: [0738-shell-easy-special2, 0718-arcade-move-list]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-move-list.test.ts
  - pnpm fb arcade --seeds 1..5
  - pnpm fb shots --page arcade.html --shot title 'skip=700&store=0&sound=0'
---

## Goal

The move list of the cabinet holds each style after the theme tasks. A list of 20 rows fits the frame.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/themes/THEMES.md`. Its part "Tasks" has this task as `10`, and the sections before it give each rule and each table.
- The task `0738-shell-easy-special2` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0738-shell-easy-special2/` (the newest folder, `builder-report.md`).
- The task `0718-arcade-move-list` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0718-arcade-move-list/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/arcade/moves-model.ts`, `src/shell/arcade/screen-model.ts`, `src/shell/move-list.ts`, `tests/shell-arcade*.test.ts`, `tests/shell-move-list.test.ts`, `docs/ARCADE.md`, `tests/*.test.ts`, `src/shell/arcade/screen-parts.ts`, `src/shell/arcade/screens.ts`, `src/shell/arcade/main.ts`, `src/arcade/cabinet.ts`, `src/arcade/types.ts`, `src/arcade/data.ts`, `content/arcade.json`.

The acceptance items, from the design text:

1. A frame test gives the list a sample style with 20 rows. Each row is inside the frame of 320 x 240 dots.
2. If 20 rows do not fit, the list gets a second page with a page mark. The test covers both pages.
3. In easy mode, the row of a family in `special2` shows the third chord with its direction. The frame test has such a row.
4. A row of a theme move shows the same name with its group on or off.
5. One picture of the longest list of the content of that day. The report gives its count of rows.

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
- The six limits of the design text (section 1) bind this task. Limit 1: each fighter is an adult, and the body type `small` is a short adult with adult proportions. Limit 2: a theme shows in rules, poses, sizes, materials and effects, with no nudity and no sex act. Limit 3: a grab, a hold or an ailment is combat between fighters, and nothing frames it as sexual violence. Limit 4: no real person, and no real animal in a sexual frame. No theme is about a race or an ethnic group. Limit 5: each text has plain, neutral words, with no erotic text and no explicit detail. Limit 6: leave out a part that cannot meet these limits, and say so in the report.
- The design text is long. Read section 1 and these parts: the part "The inputs and the rows of each style". Read the notes at the start of the part "Tasks" too. Where another part of the design text and this task differ, this task is right.
- The design text has the facts of 2026-12-28 at 20:00. Many tasks merge before this one, so the code of your `main` can differ from the text. Read the code first, and trust the code when the two differ. Name each fact that you found stale in the report.
- This task changes only what the shell draws and plays. The core, the rules of the content and the drivers stay the same. So no golden hash changes. If one changes, stop and find the cause.
- Facts of this task that can be stale: The move list of the cabinet is a file of the hands task 0718. Its design gives a name column of 16 letters and a row step of 9 dots. It says that the longest list has 14 rows with three hypers.
- The lead moved this task before the theme tasks on 2026-12-29 (its old id was `0909`). The reason: with its three hypers, `feral` has 14 rows, and the gunslinger of the task `0762` has more. The list of now holds 14 rows. The theme switch is not in your `main` yet, so skip item 4. The task `0905-shell-theme-switch` proves it.
- An old test can break because of a count, a seed or the state version: `owns` has `tests/*.test.ts` for that. Repair such a test so that it still tests its rule, and name it in the report.
- One more item for the cabinet: the player must see why a hyper does not start. The training page has it since the task `0733-shell-hyper-cues`: on the event `meter_short`, its meter bar flashes for 20 ticks and a text says how many bars the hyper needs. Give the cabinet the same cue near its meter, with the words in `content/arcade.json`. Add a test and one picture, and look at it.
- `docs/ARCADE.md`, "The bars of a fight", has no text about the mass yet. Add the boxes of the mass, the three size words and the lower place of the score for a slime. Read the report of `0748-shell-mass-hud`.

## Open questions

## Runner report (2026-12-31T12:38:50.850Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261231-093625-verify-356151 (145.2 s, 372.3 CPU s))
- Run folder: runs/task-0751-arcade-move-list-room/20261231-092359
- Time: 14.9 min. Tokens: 4.83 M.
