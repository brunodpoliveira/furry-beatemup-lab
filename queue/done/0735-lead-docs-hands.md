---
id: 0735-lead-docs-hands
title: Hands - the contract, the lint lists and the exports after the hands pack
owns:
  - docs/CONTRACT.md
  - eslint.config.js
  - docs/PROJECT.md
  - tools/browser.ts
  - tools/fb.ts
  - src/content/schema.ts
  - src/core/contracts/types.ts
  - src/arcade/index.ts
  - src/shell/arcade/service-model.ts
  - src/shell/arcade/screen-model.ts
  - src/shell/arcade/cabinet-sounds.ts
  - docs/styles/EASY.md
  - tests/lint-boundaries.test.ts
  - tests/lint-pure-modules.test.ts
  - tests/arcade-game-settings.test.ts
  - tests/arcade-setup.test.ts
  - tests/shell-arcade-settings.test.ts
depends: [0718-arcade-move-list, 0690-core-follow-beside, 0691-core-turn-first]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/lint-boundaries.test.ts tests/lint-pure-modules.test.ts tests/arcade-game-settings.test.ts tests/arcade-setup.test.ts tests/shell-arcade-settings.test.ts
  - pnpm fb arcade --seeds 1..3
---

## Goal

The contract text, the docs and the help texts say what the pages and the core do after the hands pack. The lint rules know the new pure modules. The arcade layer exports each name that the shell uses.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T19`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `docs/CONTRACT.md`, `eslint.config.js`, `docs/PROJECT.md`, `tools/browser.ts`, `tools/fb.ts`, `src/content/schema.ts`, `src/core/contracts/types.ts`.
- The task `0718-arcade-move-list` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0718-arcade-move-list/` (the newest folder, `builder-report.md`).
- The task `0690-core-follow-beside` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0690-core-follow-beside/` (the newest folder, `builder-report.md`).
- The task `0691-core-turn-first` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0691-core-turn-first/` (the newest folder, `builder-report.md`).
- Read the part LEAD-REQUESTS of the newest report of `0718-arcade-move-list`. Do each request for a file of `owns` too, and write the other requests in your report.

The files of this task: `docs/CONTRACT.md`, `eslint.config.js`, `docs/PROJECT.md`, `tools/browser.ts`, `tools/fb.ts`, `src/content/schema.ts`, `src/core/contracts/types.ts`, `src/arcade/index.ts`, `src/shell/arcade/service-model.ts`, `src/shell/arcade/screen-model.ts`, `src/shell/arcade/cabinet-sounds.ts`, `docs/styles/EASY.md`, `tests/lint-boundaries.test.ts`, `tests/lint-pure-modules.test.ts`, `tests/arcade-game-settings.test.ts`, `tests/arcade-setup.test.ts`, `tests/shell-arcade-settings.test.ts`.

The acceptance items, from the design text:

1. `docs/CONTRACT.md`, section 1: `easy.ts` is in the row "core: rules".
2. `docs/CONTRACT.md`, section 3: the event `move_started` has the key `easy` with its three values (`special`, `hyper` and `auto`), as the code writes it. The row of `facing_changed` says that a free fighter also turns before a new move.
3. `docs/CONTRACT.md`, "The input mode and the start meter": the sentence "No rule of the core reads it yet" is gone. The text says which rules read the mode. The comment of `InputMode` in `src/core/contracts/types.ts` says the same.
4. `docs/CONTRACT.md`, section 7: the module table has `move-list.ts`, `settings-store.ts`, `training-settings.ts` and `speed.ts`. The rules have the keys `0`, `7`, `8` and `9`, the start in the easy mode with the meter mode `refill`, and the scaled frame time. They say that `0`, `7` and `8` save their value in `fb.settings.v1`.
5. `docs/CONTRACT.md`, section 7, and the help text of `tools/fb.ts` have one `--play` example with the codes of the layout `arrows`. The error text of `--play` in `tools/browser.ts` has the same codes. No other line of the two tools changes.
6. `eslint.config.js`: `src/shell/move-list.ts` and `src/shell/settings-store.ts` have the pure rules. `src/shell/training-settings.ts` and `src/shell/speed.ts` have the pure rules too, and they can import `src/arcade/index.ts`. The drivers cannot import these two files. `loop-speed.ts` is in `PURE_ARCADE_SHELL`. No old rule gets weaker.
7. The lint tests prove item 6: one faulty line in each new kind of module gives a lint error.
8. `src/arcade/index.ts` exports `ROW_SETTINGS`, `withChoice`, `ChoiceRow`, `SETTING_ROWS`, `SettingRow`, `SETUP_ROWS`, `SetupRow`, `setupTicks`, `setupCountLeft` and `GameChoice`. The shell and the tests of the list "Files" import these names only from `src/arcade/index.ts`.
9. `docs/styles/EASY.md`, section 4: the measurement of task 0711 replaces the sentence "No measurement shows how far the air lists go from other places". Read the part "The lists from farther places" in the newest builder report of `runs/task-0711-driver-easy-keys/`.
10. `docs/styles/EASY.md`: the sentence "The core chooses the move before it turns the fighter" is gone. A free fighter on the ground turns to the side of the stick, and then its move starts. A run and a dash keep the old side.
11. `src/content/schema.ts`: the comment of `followJump` says the rule of `docs/GDD.md`, section 5, in place of "Nothing steers it after that".
12. No golden hash changes, and no rule of the core, of the content or of the pages changes.
13. `docs/PROJECT.md`: the title of the game is FUR & IRON, the subtitle is REPRISAL, and there is no tagline. The words of Bruno are the rounds 19 and 20 of `docs/RULINGS.md`. No other line of that file changes.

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
- In task 0715, three CLEAN runs had a picture with a scene that is cut or 2 times too large. The cause is not known. If you see it, make the picture again and say so in the report.
- Look at each picture before you describe it. Name the run folder of each picture in the report.
- `main` moves while you work, because other tasks merge. Do not merge and do not rebase: the runner makes the trial merge.
- Make one commit with your work, only with a CLEAN `pnpm verify`. Change no file outside your worktree.
- The task `0701-shell-key-layouts` changes the keys of a new browser page to the layout `arrows`: the four arrow keys, `KeyA KeyS KeyD` for the punches, `KeyZ KeyX KeyC` for the kicks, `Space` and `ShiftLeft`. Read `LAYOUTS` in `src/shell/input.ts` of your `main`. If it is there, each `--play` step of yours uses those codes. If it is not there, use the codes of `KEYMAP`.
- Bruno asked for three fixed planes in place of the free depth, after the other tasks (2026-12-28). So put two fighters at the same `z` in a test when the depth is not its subject. Write no new test that expects a `depth` number, if the task does not ask for one.
- The word of Bruno for this task is round 28 of `docs/RULINGS.md` (2026-12-29).
- The design text has `T20` after this task. Do nothing of `T20`: it waits for Bruno.
- The test `tests/lint-pure-modules.test.ts` needed 46 s at a load of 14 and failed by time on 2026-12-28. Do not make it longer: check the new modules in the same ESLint run as the old ones.
- Read the code before you write a sentence of the contract. The contract says what the code does today.

## Open questions

## Runner report (2026-12-29T05:04:35.498Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-020055-verify-824708 (219.8 s, 361.2 CPU s))
- Run folder: runs/task-0735-lead-docs-hands/20261229-014226
- Time: 22.2 min. Tokens: 2.75 M.
