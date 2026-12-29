---
id: 0719-arcade-title-name
title: Story - the title of the game on the cabinet, and the ampersand in the font
owns:
  - src/shell/arcade/pixel-font.ts
  - tests/shell-arcade-font.test.ts
  - content/arcade.json
  - src/shell/arcade/screen-model.ts
  - tests/shell-arcade.test.ts
  - docs/ARCADE.md
depends: []
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-arcade-font.test.ts tests/shell-arcade.test.ts
  - pnpm fb content-check
  - pnpm fb shots --page arcade.html --shot title 'skip=700&store=0&sound=0'
---

## Goal

The cabinet shows the title of Bruno in two lines: `FUR & IRON`, and under it `REPRISAL`.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/story/TITLE.md`. Its part "Tasks" has this task as `1`, and the sections before it give each rule and each table.

The files of this task: `src/shell/arcade/pixel-font.ts`, `tests/shell-arcade-font.test.ts`, `content/arcade.json`, `src/shell/arcade/screen-model.ts`, `tests/shell-arcade.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

1. `GLYPHS` has the sign `&` in 5 x 7 dots, and `hasGlyph('&')` is true. Part 3.4 has a proposal for its dots.
2. A test: the sign `&` is as wide as a letter, and its dots are not the dots of the question mark.
3. `words.title` is `FUR & IRON`, and `words.subtitle` is `REPRISAL`. The schema does not change.
4. The test of the title page (line 214) expects the text `FUR & IRON`, in one line at size 5.
5. The subtitle line takes the largest size of 3 and 2 in which it is one line. A longer text keeps size 1.
6. A test: the subtitle line has the text `REPRISAL` at size 3. It is below the name, and the two lines do not touch.
7. A test: no text of the title page is out of the picture. The subtitle does not touch the maker line or the coin line.
8. The test "no character with no glyph" (line 384) passes with no change to it.
9. `docs/ARCADE.md`: the row "The title" (line 120) has `FUR & IRON`, and under it `REPRISAL`.
10. `words.year` and `words.notice` do not change. The names of the repo, of the package and of the pages do not change.
11. `pnpm fb content-check` is clean. One picture of the title page. The report shows it.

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
- Bruno wrote in round 19 (`docs/RULINGS.md`): "the game is name Fur & Iron", and in round 20: "REPRISAL, no tagline". The title `FUR & IRON: REPRISAL` is canon. The game has no tagline.
- Part 3.4 of the design text has the facts of the font and of the layout of the two lines.
- The schema does not change: `words.title` and `words.subtitle` are the two lines, and `subtitle` stays required.
- `words.year` and `words.notice` keep the true year. No task writes a made-up year.
- The names of the repo, of the package and of the pages do not change (round 19, the notes of the lead).
- Look tasks change the same cabinet files: `0820-arcade-font-bold` and the look task of the title screen. Keep each screen and each test of them.
- The old font and each old test of it stay. Add the sign, and change no other glyph.

## Open questions

## Runner report (2026-12-29T04:14:31.567Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-010728-verify-800507 (423.0 s, 370.4 CPU s))
- Run folder: runs/task-0719-arcade-title-name/20261229-004535
- Time: 28.9 min. Tokens: 1.48 M.
