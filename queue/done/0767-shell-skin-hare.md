---
id: 0767-shell-skin-hare
title: Gunslinger - the colors of the hare on the rabbit mesh
owns:
  - src/shell/rig/skins.ts
  - content/fighters.json
  - tests/shell-skins.test.ts
  - src/shell/rig/shapes.ts
  - tests/shell-rig-shapes.test.ts
  - tests/*.test.ts
depends: [0762-content-gunslinger]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-skins.test.ts
  - pnpm fb content-check
  - pnpm fb shots --shot stand 'p1=hare&p2=rabbit&seed=1&skip=30&pause=1'
---

## Goal

The fighter `hare` gets its own colors on the mesh of the rabbit, at no cost. Then the player sees at once that it is not the rabbit.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/gunslinger/gunslinger.md`. Its part "Tasks" has this task as `8`, and the sections before it give each rule and each table.
- The lead made the art part of this task, because your shell refuses `python3`. The file `art/species/hare/hare.glb`, the script `art/species/recolor_texture.py` and the text in `art/species/README.md` are in `main`. Do not change them. The items 1 to 5 below are complete.
- The task `0762-content-gunslinger` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0762-content-gunslinger/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/rig/skins.ts`, `content/fighters.json`, `tests/shell-skins.test.ts`, `src/shell/rig/shapes.ts`, `tests/shell-rig-shapes.test.ts`, `tests/*.test.ts`.

The acceptance items, from the design text:

1. The script runs with `python3 -I` and with no network. The task makes no RFab call and spends no token.
2. The new file has the mesh and the 23 bones of the rabbit file. Its base color picture is 2048 dots wide.
3. The size of the new file is at most 10 percent more than the size of the rabbit file.
4. The script prints the mean color of each range before and after. The fur moves to red-brown, and the clothes move to slate grey.
5. The mean color of the white parts changes by less than 5 percent.
6. Each fighter has a row in `SKINS`, and each row has a fighter.
7. `pnpm fb shots` gives a picture of the hare next to the rabbit. The builder looks at it, and the report says what it shows.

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
- This task spends no RFab token and makes no call to a paid service. Paid art needs the word of Bruno for each job.
- Read `art/species/rabbit/rabbit.glb` and `art/species/hare/hare.glb`, and do not change them.
- The lead looked at the hare in the game: bold rust-red fur, slate shorts, white hands and white feet. The values of the script are in `art/species/README.md`.
- The body and animation study (tasks `0692` to `0699`) gives tables with one row for each style or species. If `src/shell/rig/shapes.ts` is in your `main`, the species `hare` needs a row there. Take the row of the rabbit, with longer ears.
- The bodies and stances of the tasks `0692` to `0695` wait for Bruno, so `src/shell/anim/stances.ts` and `src/shell/rig/shapes.ts` can be absent in your `main`. Then do not make them: use the stand pose and the mesh of today, and say so in the report.

## Open questions

## Runner report (2026-12-31T15:32:44.284Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261231-123008-verify-403897 (155.4 s, 398.1 CPU s))
- Run folder: runs/task-0767-shell-skin-hare/20261231-122208
- Time: 10.6 min. Tokens: 2.04 M.
