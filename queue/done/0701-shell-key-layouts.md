---
id: 0701-shell-key-layouts
title: Hands - the key layout with the arrow keys in the training room
owns:
  - src/shell/input.ts
  - src/shell/main.ts
  - src/shell/hud.ts
  - tests/shell-input.test.ts
  - tests/shell-hud.test.ts
  - docs/GDD.md
depends: [0700-tests-speed]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-input.test.ts tests/shell-hud.test.ts
  - pnpm fb shots --shot stand 'p1=fox&seed=1&skip=30&pause=1'
---

## Goal

The training room plays with the layout `arrows`, and the key `0` changes the layout. Each key name of the key line comes from the layout of now.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T01`, and the sections before it give each rule and each table.
- The task `0700-tests-speed` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0700-tests-speed/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/input.ts`, `src/shell/main.ts`, `src/shell/hud.ts`, `tests/shell-input.test.ts`, `tests/shell-hud.test.ts`, `docs/GDD.md`.

The acceptance items, from the design text:

1. `LAYOUTS.classic` is `KEYMAP`. Each old test of the two test files passes with no change.
2. Each preset has 12 keys, one for each input. No preset has a key of `RESERVED_KEYS`.
3. `inputFromKeys` with `ArrowRight`, `KeyA` and the layout `arrows` gives `x: 1` and `lp`.
4. The same keys with no layout give `x: -1` and no button.
5. `keyLabel` gives each name of the table of section 2.3.
6. `keyLines` with each preset has the name of each of its 12 keys, and the key `0`.
7. Page proof with `p1=fox&sound=0` and `--play 'down:ArrowRight wait:40 up:ArrowRight tap:KeyA wait:4'`.
8. That picture shows the fox to the right of its start point, in its jab. The key line shows the arrow names.
9. Page proof: after `tap:Digit0`, the keys `KeyD` and `KeyU` give the same picture. The key line shows the names of `classic`.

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
- Bruno asked for this layout in his own words on 2026-12-28: "i feel that arrow keys + asd zxc are more intuitive to me".
- The layout `arrows` is the default of the page after this task. The bots and the old tests keep `KEYMAP`, so no golden hash changes.
- Put `Minus` and `Equal` in `RESERVED_KEYS` too. A later task gives them to the training room: they change the mass of a slime.

## Open questions

## Runner report (2026-12-28T21:15:12.490Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-181205-verify-584962 (186.8 s, 306.3 CPU s))
- Run folder: runs/task-0701-shell-key-layouts/20261228-180137
- Time: 13.6 min. Tokens: 1.68 M.
