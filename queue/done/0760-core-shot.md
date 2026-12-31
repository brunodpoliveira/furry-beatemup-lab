---
id: 0760-core-shot
title: Gunslinger - a shot is a hit window with a range mark
owns:
  - src/content/schema.ts
  - src/content/check.ts
  - src/core/contracts/events.ts
  - docs/CONTRACT.md
  - tests/helpers/bundle.ts
  - src/core/moves.ts
  - tests/core-shot.test.ts
  - docs/GDD.md
  - tests/*.test.ts
depends: [0700-tests-speed]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-shot.test.ts
  - pnpm fb content-check
---

## Goal

The data can mark a hit window as a shot, and the core emits `shot_fired` for it. Then the shell and the tests know the range of each shot, with no object in the room.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/gunslinger/gunslinger.md`. Its part "Tasks" has this task as `1`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `src/content/check.ts`, `src/core/contracts/events.ts`, `docs/CONTRACT.md`, `tests/helpers/bundle.ts`.
- The task `0700-tests-speed` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0700-tests-speed/` (the newest folder, `builder-report.md`).

The files of this task: `src/content/schema.ts`, `src/content/check.ts`, `src/core/contracts/events.ts`, `docs/CONTRACT.md`, `tests/helpers/bundle.ts`, `src/core/moves.ts`, `tests/core-shot.test.ts` (new), `docs/GDD.md`, `tests/*.test.ts`.

The acceptance items, from the design text:

1. The tests 1 to 10 of section 5.1 pass in `tests/core-shot.test.ts`.
2. `pnpm fb content-check` is clean with the content of today.
3. `tests/golden/hashes.json` does not change.
4. No file in `content/` changes.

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
- Bruno asked for this style on 2026-12-28: "a gunslinger archetype, gunkatas? the pistols don't use projectiles, but a large muzzle flash indicates the range instead" and "flowy".
- The tasks of the hands design also change `docs/GDD.md` and `docs/CONTRACT.md`. Add your part, and change no other part of those files.
- Keep the depth numbers of the shot test in one place of the test file. Bruno asked for three fixed planes in place of the free depth, after the other tasks (the ledger, round 18).
- The state has version 16 or later: three planes, `reach` on each box, `level` on each hit (`high`, `mid`, `low`, `over`), and guard rules for each level. Give each new hit its `level` and each new box its `reach`, and run `pnpm fb content-check`.

## Open questions

## Runner report (2026-12-31T12:52:54.816Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261231-095029-verify-359637 (144.7 s, 372.1 CPU s))
- Run folder: runs/task-0760-core-shot/20261231-094051
- Time: 12.0 min. Tokens: 3.35 M.
