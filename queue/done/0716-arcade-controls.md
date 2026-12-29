---
id: 0716-arcade-controls
title: Hands - the page CONTROLS of the service menu (the remap)
owns:
  - src/arcade/types.ts
  - src/arcade/cabinet.ts
  - src/arcade/settings.ts
  - src/arcade/run.ts
  - src/arcade/data.ts
  - content/arcade.json
  - src/shell/arcade/keys.ts
  - src/shell/arcade/service-model.ts
  - src/shell/arcade/screen-model.ts
  - src/shell/arcade/main.ts
  - tests/arcade*.test.ts
  - tests/shell-arcade*.test.ts
  - docs/ARCADE.md
depends: [0715-arcade-game-settings]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm fb arcade --seeds 1..5
  - pnpm fb shots --page arcade.html --shot service 'skip=700&store=0&sound=0' --play 'tap:F2 wait:20'
---

## Goal

The service menu gets the page CONTROLS, with the layout row and one row for each of the 12 inputs. The player gives a key to an input, and the choice stays in the browser.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T16`, and the sections before it give each rule and each table.
- The task `0715-arcade-game-settings` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0715-arcade-game-settings/` (the newest folder, `builder-report.md`).

The files of this task: `src/arcade/types.ts`, `src/arcade/cabinet.ts`, `src/arcade/settings.ts`, `src/arcade/run.ts`, `src/arcade/data.ts`, `content/arcade.json`, `src/shell/arcade/keys.ts`, `src/shell/arcade/service-model.ts`, `src/shell/arcade/screen-model.ts`, `src/shell/arcade/main.ts`, `tests/arcade*.test.ts`, `tests/shell-arcade*.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

1. One test for each of the nine rules of section 2.5.
2. A reserved key emits `service_row` with the value `refused`, and the layout has no change.
3. After 200 random keys from a seeded generator, the custom layout has 12 different keys and no reserved key.
4. After a change of the layout, the cabinet reads no press until the player releases each input.
5. A replay of a run with `key` values gives the same hash.
6. The key feed of the page gives the first new key of a tick. It gives no repeat of a held key.
7. The model of the page passes the frame test with the names `R SHIFT` and `NUM 4`.
8. Page proof: on the row LP, an attack press and then `tap:KeyQ` show `Q` in that row and CUSTOM in row 1.
9. `pnpm fb arcade --seeds 1..5` is CLEAN.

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
- Look at each picture before you describe it. Name the run folder of each picture in the report.
- `main` moves while you work, because other tasks merge. Do not merge and do not rebase: the runner makes the trial merge.
- Make one commit with your work, only with a CLEAN `pnpm verify`. Change no file outside your worktree.
- The task `0701-shell-key-layouts` changes the keys of a new browser page to the layout `arrows`: the four arrow keys, `KeyA KeyS KeyD` for the punches, `KeyZ KeyX KeyC` for the kicks, `Space` and `ShiftLeft`. Read `LAYOUTS` in `src/shell/input.ts` of your `main`. If it is there, each `--play` step of yours uses those codes. If it is not there, use the codes of `KEYMAP`.
- Bruno asked for three fixed planes in place of the free depth, after the other tasks (2026-12-28). So put two fighters at the same `z` in a test when the depth is not its subject. Write no new test that expects a `depth` number, if the task does not ask for one.
- Bruno asked for "a way to remap the controls" on 2026-12-28. Prove one remap with pictures: the page before, the wait for a key, and the page after.
- Make the rows of the page from the list of the inputs, not from the number 12. Bruno asked for three fixed planes in place of the free depth, after the other tasks (the ledger, round 18). Then the game has two more inputs.

## Open questions

## Runner report (2026-12-29T02:23:05.549Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-231703-verify-739460 (360.8 s, 353.0 CPU s))
- Run folder: runs/task-0716-arcade-controls/20261228-225831
- Time: 24.6 min. Tokens: 4.69 M.
