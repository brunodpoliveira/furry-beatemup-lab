---
id: 1102-content-reach-data
title: Lanes - a script gives each box of a move its reach
owns:
  - tools/planes-data.ts
  - src/content/schema.ts
  - content/moves.json
  - tests/helpers/bundle.ts
  - tests/*.test.ts
depends: [1128-shell-plane-fx]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec tsx tools/planes-data.ts reach
  - pnpm fb content-check
  - pnpm fb run training-keys --seed 1
---

## Goal

A script gives each box of a move the field `reach`, from its `depth`, the group of its move and one rule. The `depth` stays for now, and the core does not read `reach` yet.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `3`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `tools/planes-data.ts`, `src/content/schema.ts`, `tests/helpers/bundle.ts`.
- The task `1114-driver-jump-startup` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1114-driver-jump-startup/` (the newest folder, `builder-report.md`).

The files of this task: `tools/planes-data.ts` (new), `src/content/schema.ts`, `content/moves.json`, `tests/helpers/bundle.ts`, `tests/*.test.ts`.

The acceptance items, from the design text:

1. The script has the mode `reach` of section 6.2. With no flag it prints its counts. With `--write` it changes the files.
2. The rule of section 3.4: a box of a move of the group `hyper` gets `reach` 2. Each other box with a `depth` of 5000 or more gets 1. Each other box gets 0.
3. The script changes the box of each hit window, of each projectile and of each beam. The grab of a move of the group `hyper` gets `reach` 2, and no other grab gets the field.
4. It also changes each box of a move in the test helper and in the test files. Only a box with `x` and `y` gets `reach`. A body box gets none.
5. A box that a test builds in code gets its `reach` by hand, with the same rule.
6. The report has the counts of your `main`. For 2026-12-28: 329 boxes, with 234 of reach 0, 23 of reach 1 and 72 of reach 2. 3 grabs get reach 2.
7. A test proves on the moves of the content: each box of a hyper has reach 2, and each other box has reach 1 exactly when its `depth` is 5000 or more.
8. The box schema has `reach` with the values 0, 1 and 2, and it is necessary. The grab schema has an optional `reach` with the same values. The schema still has `depth`.
9. A second run of the script changes no file.
10. The diff of the data has only the new field. The format of the file stays.
11. No golden hash changes. `pnpm fb content-check` passes.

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
- Bruno asked for this change on 2026-12-28 (rulings ledger, round 18), and he answered five questions about it on the same day (round 24). Section 1.2 of the design text has his words and each canon point.
- Bruno answered the two questions of the design text with the first way, (a) (round 26 of the ledger). An attack from the air beats the crouch guard. The launcher stays on forward + HP, and the sweep stays on forward + HK. Each other rule and each number of the design text is a proposal that Bruno did not confirm. The part "Questions for Bruno" also has a list of open points. This task builds the choice that each open point names.
- Read the notes at the start of the part "Tasks" of the design text: they are for each task. The table "The facts that can be stale" names each fact that you must take from your `main`.
- The design text is from 2026-12-28, and about 200 tasks merge before the first task of its list. When a fact of the text is not true in your `main`, use the fact of your `main`, and say the difference in the report.
- Use our own terms: plane, plane change, band, reach, wide move, level, high hit, overhead, stand guard, crouch guard, low body, crouch normal, shove. Known games have rules of this kind. Take no term, no name, no pose and no effect of another game.
- The data script is the one way to change these values. Do not change a value of the data by hand. A critic runs the same mode on the commit before yours, and it compares the result with your commit.
- The script keeps the format of each file that it changes: the same order of keys, the same indent and the same line ends. Make the diff of one move by hand first, and compare.
- The later tasks add the modes `drop`, `walk`, `crouch` and `level` to this script. Give it a shape that takes a new mode with one function.
- The rule reads the group of a move: each box and the grab of a hyper get a reach of 2 (rulings ledger, round 24). The script has no list of move names.
- This task changes no golden hash. If a hash changes, do not write it: find the cause, and name it in the report.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The file `tools/planes-data.ts` is in your `main` since the task `1111-core-no-depth-walk`, with the modes `walk` and `crouch`. Add the mode `reach` to it. The fighters already have a box `crouch`: it gets no `reach`.
- The order changed one more time on 2026-12-29: the jump startup (`1113`, `1114`) comes before the tones and the effects (`1127`, `1128`), because Up now starts a jump before a special with Up. This replaces the order of these five tasks in the note about the pack.

## Open questions

## Runner report (2026-12-30T01:20:19.953Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-221114-verify-321628 (543.9 s, 487.3 CPU s))
- Run folder: runs/task-1102-content-reach-data/20261229-215320
- Time: 27.0 min. Tokens: 4.89 M.
