---
id: 0715-arcade-game-settings
title: Hands - the page GAME SETTINGS of the service menu
owns:
  - src/arcade/types.ts
  - src/arcade/cabinet.ts
  - src/arcade/data.ts
  - src/arcade/settings.ts
  - src/arcade/check.ts
  - content/arcade.json
  - src/shell/arcade/loop-speed.ts
  - src/shell/arcade/service-model.ts
  - src/shell/arcade/screen-model.ts
  - src/shell/arcade/main.ts
  - tests/arcade*.test.ts
  - tests/shell-arcade*.test.ts
  - docs/ARCADE.md
depends: [0706-core-input-mode, 0712-shell-speeds, 0714-arcade-settings-state]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm fb arcade --seeds 1..5
  - pnpm fb shots --page arcade.html --shot service 'skip=700&store=0&sound=0' --play 'tap:F2 wait:20'
---

## Goal

The service menu gets the page GAME SETTINGS with the rows of section 6.4. Each change stays in the browser, and the next game uses it.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T15`, and the sections before it give each rule and each table.
- The task `0706-core-input-mode` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0706-core-input-mode/` (the newest folder, `builder-report.md`).
- The task `0712-shell-speeds` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0712-shell-speeds/` (the newest folder, `builder-report.md`).
- The task `0714-arcade-settings-state` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0714-arcade-settings-state/` (the newest folder, `builder-report.md`).

The files of this task: `src/arcade/types.ts`, `src/arcade/cabinet.ts`, `src/arcade/data.ts`, `src/arcade/settings.ts`, `src/arcade/check.ts`, `content/arcade.json`, `src/shell/arcade/loop-speed.ts` (new), `src/shell/arcade/service-model.ts`, `src/shell/arcade/screen-model.ts`, `src/shell/arcade/main.ts`, `tests/arcade*.test.ts`, `tests/shell-arcade*.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

1. The top level has the nine rows of section 6.4 in that order.
2. For each row of the page: stick right, stick left and an attack button go through each choice.
3. Each change emits `settings_changed` and `service_row`.
4. FACTORY SETTINGS needs two presses. Then `play` and `game` are empty, and `keys` has no change.
5. SERVICE closes the page. CLEAR DATA keeps the settings.
6. A game after a change has the chosen opponent, input mode and meter in its first state.
7. After its first tick, that game has the chosen dummy mode and meter mode. It ends at the chosen time.
8. The demo keeps the opponent of `demo.opponent` with each setting.
9. `loopTicks` gives the ticks of the game speed while the clock of a game counts, and 60 in each other case.
10. The model of the page passes the frame test with the longest choice of each row.
11. Page proof: the top level with nine rows, and the page GAME SETTINGS after two changes.
12. `pnpm fb arcade --seeds 1..5` is CLEAN.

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
- Bruno asked for this page on 2026-12-28: "add a service menu if you haven't done so so i may alter configurations without needing a rebuild". Each row must change the game with no rebuild. Prove one row with two pictures: before and after.
- `docs/ARCADE.md`, section 21, has the old sentence "The pages do not read the record yet". The training room reads the record since the task `0713-shell-training-settings`, and this task gives the cabinet its page. Write what is true after your change.

## Open questions

## Runner report (2026-12-29T01:58:30.163Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-225530-verify-720621 (178.8 s, 310.8 CPU s))
- Run folder: runs/task-0715-arcade-game-settings/20261228-223021
- Time: 28.1 min. Tokens: 7.29 M.
