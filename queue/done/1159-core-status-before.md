---
id: 1159-core-status-before
title: Lanes - the state keeps the status before this one, and the poses read it
owns:
  - src/core/contracts/types.ts
  - src/core/status.ts
  - src/core/game.ts
  - src/core/training.ts
  - src/shell/anim/animate.ts
  - src/shell/anim/quad-animate.ts
  - src/shell/anim/slime-animate.ts
  - src/shell/anim/tentacle-animate.ts
  - docs/CONTRACT.md
  - tests/golden/hashes.json
  - tests/*.test.ts
depends: [1114-driver-jump-startup]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim.test.ts tests/shell-anim-quad.test.ts tests/shell-anim-slime.test.ts tests/shell-anim-tentacle.test.ts
  - pnpm fb run training --seeds 1..3
  - pnpm fb run training-keys --seeds 1..3
---

## Goal

The picture never jumps from the crouch to the stand. The core keeps the status before the status of now, and the poses read it.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the newest report and the newest verdict of `1158-shell-poses-low` first: the newest folder in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1158-shell-poses-low/` (`builder-report.md`, `critic-report.md`). This task is its LEAD-REQUEST 1.
- `lowAtStart` in `src/shell/anim/animate.ts` plays the input history again to infer how low the body was. It is wrong in 5 of 42 cases with the bot script, and in about half of the cases with two attacking fighters and random keys.

The acceptance items:

1. `FighterState` has two new integer or enum fields: the status before the status of now, and the `statusTicks` that it had at its end. Give them short, clear names.
2. `setStatus` in `src/core/status.ts` writes both, only when the status changes. No other rule writes them, but the start of a game and the reset of the room set them to a fixed start value.
3. No rule of the core reads the two fields. A test or a text search proves it.
4. The state version goes up by 1, in the type, in the start of the game and in each test that names it.
5. `lowAtStart` reads the two fields. Remove the replay of the input history and each helper that only the replay used. The file gets shorter.
6. A change in a row still looks right: a crouch that ends after 2 ticks starts the next pose from a body that is only half down. When a short status comes between the crouch and the status of now, take the low part from what the state holds, and write the limit of it in the report.
7. A test with the bot script: 0 lost ways out of a held crouch (it was 5 of 42). A test with two attacking fighters and seeded random keys: also 0 when the crouch is the status directly before.
8. After a hit on a crouching fighter, the hit pose shows at once, as in the first version.
9. Each golden hash changes, because the state has new fields. Prove first that the rules did not change: with the two fields left out of the hash input, or with a copy of the old and the new events of `training` and `training-keys`, the result is the same. Then write the hashes with `pnpm fb hashes --write`, and give the reason in the commit message.
10. `docs/CONTRACT.md`: name the two fields. Section 3 says that `crouch` shows the clip of `neutral` and that `plane` shows the clip of `dash`. That is wrong since `1158-shell-poses-low`. Correct it.
11. Three pictures of a way out of the crouch in a fight with attacks, at exact ticks (`bot=1`, `skip=N`, `pause=1`): the last tick of the crouch, and the ticks 1 and 3 of the next status.

## Notes

- For this task only, the lead gives you these lead-only paths: `src/core/contracts/types.ts`, `src/core/status.ts`, `src/core/game.ts` and `docs/CONTRACT.md`.
- Shots of the page with an exact tick: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/bot_plane.ts` shows how to find a tick in the bot script.
- This task has the merge marker of Bruno (2026-12-28): its branch goes to `main` when the builder, the critic and verify pass.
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
- The graphics card of this PC has 2 GB, and other programs use it. A run of pictures can fail with `A WebGL context could not be created`. A CLEAN run can also have an empty picture of one color, or a scene that is cut or 2 times too large. This is not a fault of your code. Wait 2 minutes, make the picture again, and say so in the report. Never accept such a picture as a proof.
- `main` moves while you work, because other tasks merge. Do not merge and do not rebase: the runner makes the trial merge.
- Make one commit with your work, only with a CLEAN `pnpm verify`. Change no file outside your worktree.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- Two requests of the task `1113-core-jump-startup` belong to files of this task. (1) `src/core/contracts/types.ts`: the comment of `moveFromRun` needs one more line: in the status `jumpstart`, 1 means that the jump started from a run. (2) `docs/CONTRACT.md`, section 3: a new part "The jump startup" with "Proposal, not confirmed by Bruno" at its top, with the rules J9 to J15. Take the four readings from the newest `builder-report.md` in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1113-core-jump-startup/`.

## Open questions

## Runner report (2026-12-30T00:06:29.638Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-210218-verify-280827 (250.3 s, 426.4 CPU s))
- Run folder: runs/task-1159-core-status-before/20261229-203445
- Time: 31.7 min. Tokens: 4.52 M.
