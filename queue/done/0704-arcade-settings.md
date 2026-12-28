---
id: 0704-arcade-settings
title: Hands - the settings record that changes values with no rebuild
owns:
  - src/arcade/settings.ts
  - src/arcade/data.ts
  - src/arcade/index.ts
  - content/arcade.json
  - src/shell/settings-store.ts
  - tests/arcade*.test.ts
  - tests/shell-settings-store.test.ts
  - docs/ARCADE.md
depends: [0700-tests-speed]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-settings-store.test.ts
  - pnpm fb arcade --seeds 1..5
---

## Goal

A pure module holds the settings record, its check and the overlay on the arcade data. A store module reads and writes the record in the browser.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T04`, and the sections before it give each rule and each table.
- The task `0700-tests-speed` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0700-tests-speed/` (the newest folder, `builder-report.md`).

The files of this task: `src/arcade/settings.ts` (new), `src/arcade/data.ts`, `src/arcade/index.ts`, `content/arcade.json`, `src/shell/settings-store.ts` (new), `tests/arcade*.test.ts`, `tests/shell-settings-store.test.ts` (new), `docs/ARCADE.md`.

The acceptance items, from the design text:

1. `content/arcade.json` has each key of the table of section 6.1, and `checkArcade` gives no problem.
2. `effectiveData` with the empty record gives the data with no change.
3. Each choice of the record changes its one value of the data, and no other value.
4. A key of `locked` keeps the value of the data.
5. `checkSettings` gives the empty record for a wrong version and for a value that is not an object.
6. A bad value in one part empties that part only.
7. A custom layout passes only with 12 inputs, 12 different keys and no reserved key.
8. `withKey` gives a layout with 12 different keys after each change. A taken key changes places with the old key.
9. `load` gives the empty record for no text and for bad JSON.
10. `savePart` keeps the two other parts of the stored text, also when another page changed them after the load.
11. With no store, `savePart` writes nothing and throws nothing.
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
- Bruno asked for this on 2026-12-28: "add a service menu if you haven't done so so i may alter configurations without needing a rebuild". This task makes the record and its store. Later tasks add the two pages of the service menu.

## Open questions

## Runner report (2026-12-28T22:00:30.418Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-185741-verify-604994 (168.6 s, 270.6 CPU s))
- Run folder: runs/task-0704-arcade-settings/20261228-184601
- Time: 14.5 min. Tokens: 1.88 M.
