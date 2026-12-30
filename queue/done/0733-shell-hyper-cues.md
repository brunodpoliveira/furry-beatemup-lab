---
id: 0733-shell-hyper-cues
title: Hypers - the cues of each hyper kind, and the hypers in the move list
owns:
  - src/shell/sound-cues.ts
  - src/shell/sound.ts
  - src/shell/feel.ts
  - src/shell/hud.ts
  - src/shell/move-list.ts
  - tests/shell-sound.test.ts
  - tests/shell-feel.test.ts
  - tests/shell-hud.test.ts
  - tests/shell-move-list.test.ts
  - tests/*.test.ts
depends: [0728-content-hypers-c, 0703-shell-move-list]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-sound.test.ts tests/shell-feel.test.ts tests/shell-hud.test.ts tests/shell-move-list.test.ts
  - pnpm fb shots --shot list 'p1=fox&seed=1&skip=30&pause=1'
---

## Goal

The player sees and hears why a hyper does not start, and each kind of hyper has its sounds and its feel cues. The move list shows each hyper with its kind, and it shows no part.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hypers/HYPERS.md`. Its part "Tasks" has this task as `14`, and the sections before it give each rule and each table.
- The task `0728-content-hypers-c` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0728-content-hypers-c/` (the newest folder, `builder-report.md`).
- The task `0703-shell-move-list` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0703-shell-move-list/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/sound-cues.ts`, `src/shell/sound.ts`, `src/shell/feel.ts`, `src/shell/hud.ts`, `src/shell/move-list.ts`, `tests/shell-sound.test.ts`, `tests/shell-feel.test.ts`, `tests/shell-hud.test.ts`, `tests/shell-move-list.test.ts`, `tests/*.test.ts`.

The acceptance items, from the design text:

- A test: `meter_short` gives the sound `meter-short` and a flash of the meter bar for 20 ticks.
- A test: each of the six new sounds of section 8 is in `SOUND_NAMES`, and an event of a hyper starts it.
- A test: a hold hit of a hyper gives the sound of its row in section 7.
- A test: the move list has one row for each hyper, with its kind from `hyperKind`, its pair and its bars. A part has no row.
- `pnpm fb shots` gives one picture of the move list. The builder looks at it.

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
- Bruno wrote on 2026-12-28: each fighter has access to three hypers. Some are beatdowns (a rush that stops when it does not connect or when the enemy guards, and a flurry after a hit), some are grabs, some are large beams, and some are martial hypers. He also wrote that he cannot start a hyper by hand.
- The player must see why a hyper does not start. Prove it with a picture of the page with an empty meter after a hyper input, and look at it.
- The display of the training room shows `combo.scalePermille` as the next damage scale (`src/shell/hud.ts`, near line 319). Since the task `0721-core-hyper-contact`, that is not the scale of the next normal after a hyper. Make the number right after a hyper too, with a test.
- The move list of Bracken in the training room has 15 rows now, and its last two help lines go behind the frame data bar (picture `list-quad.png` of the task 0726). Repair the panel in `src/shell/hud.ts`, so that the longest list of each fighter with three hypers ends above the bar. Prove it with a picture.
- From the task `0732-shell-hyper-looks` (in `main`): each pillar of Five wells and the crash of Summit collapse have no sound of their own. Give each one a sound in `src/shell/sound-cues.ts`, with a test.
- The calmer camera in a hyper is not in this task. The task `0739-shell-hyper-flash` does it.

## Open questions

## Runner report (2026-12-30T13:23:35.274Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-102043-verify-584548 (171.1 s, 396.6 CPU s))
- Run folder: runs/task-0733-shell-hyper-cues/20261230-100231
- Time: 21.1 min. Tokens: 5.57 M.
