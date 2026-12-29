---
id: 1115-shell-plane-pad
title: Lanes - the gamepad table with the plane buttons
owns:
  - src/shell/input.ts
  - src/shell/gamepad.ts
  - src/shell/arcade/pad.ts
  - src/shell/arcade/keys.ts
  - tests/shell-input.test.ts
  - tests/shell-gamepad.test.ts
  - src/shell/move-list.ts
  - src/shell/arcade/*.ts
  - src/shell/main.ts
  - tests/shell-move-list.test.ts
  - tests/shell-arcade*.test.ts
  - tests/arcade*.test.ts
  - tests/*.test.ts
  - src/shell/view.ts
  - src/shell/anim/tentacle-animate.ts
depends: [1158-shell-poses-low]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-input.test.ts tests/shell-gamepad.test.ts
  - pnpm fb arcade --seeds 1..5
---

## Goal

The gamepad has the table of section 4.4. LB and RB change the plane, LT and RT are the heavy attacks, and LB with RB is the guard.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `16`, and the sections before it give each rule and each table.
- The task `1117-content-crouch-box` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1117-content-crouch-box/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/input.ts`, `src/shell/gamepad.ts`, `src/shell/arcade/pad.ts`, `src/shell/arcade/keys.ts`, `tests/shell-input.test.ts`, `tests/shell-gamepad.test.ts` (new), `src/shell/move-list.ts`, `src/shell/arcade/*.ts`, `src/shell/main.ts`, `tests/shell-move-list.test.ts`, `tests/shell-arcade*.test.ts`, `tests/arcade*.test.ts`, `tests/*.test.ts`, `src/shell/view.ts`, `src/shell/anim/tentacle-animate.ts`.

The acceptance items, from the design text:

1. The table: X is LP, Y is MP, A is LK, B is MK, LT is HP and RT is HK.
2. LB alone gives `plane-back`. RB alone gives `plane-front`.
3. LB and RB down together give the guard bit and no plane bit.
4. After the two were down together, one of them gives a plane bit only after its release.
5. LB down, then RB 2 ticks later: the shell sends the plane bit, then the guard bit. Rule P15 of the core then gives the guard.
6. Up on the left stick or on the D-pad gives a stick z of -1. The click of the left stick gives the `jump` bit, and LB gives none.
7. The layout text of the gamepad names the new table.
8. A test with a fake controller covers each row of the table and the items 3, 4 and 5.
9. START and COIN of the cabinet keep their buttons.
10. No golden hash changes.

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
- This task changes only the shell. The core, the content and the drivers stay the same.
- The two shoulder buttons are canon as the plane buttons (rulings ledger, round 24). Each other row of the table is a proposal: the chat did not show the table to Bruno.
- Nobody tested a real controller. The tests of this task use a fake controller record. Say in the report that a test with a real controller is still open.
- The standard gamepad of a browser has the two shoulder buttons at the places 4 and 5, the two triggers at 6 and 7, and the click of the left stick at 10. Read the numbers of your `main` before you change the table.
- This task changes no golden hash. If a hash changes, do not write it: find the cause, and name it in the report.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The jump startup comes later, in the tasks `1113` and `1114`.
- The lead tried the new table on 2026-12-29. The names of the pad buttons come from `PADMAP` in two more places: `PAD_NAMES` in `src/shell/move-list.ts` and `src/shell/arcade/controls-model.ts`. The guard has no single button now, so both places give the text `?` for it. Give the chord one name for each place: `LB+RB`. The jump button has the name `LS` (the click of the left stick).
- Old tests that name the old table and need a repair: `tests/shell-input.test.ts`, `tests/shell-move-list.test.ts` (2 tests), `tests/shell-arcade-moves.test.ts` (1), `tests/shell-arcade-service.test.ts` (the how to play page and the input test). The task `1116-arcade-plane-inputs` comes next and changes the words and the pictures of the cabinet pages. So change here only what the new table breaks.
- The list `owns` has `tests/*.test.ts`, because an old test can break where your rule changes the base of the game: a time, a status, a place or a new row of a table. Change an old test only where your change breaks it, and keep the rule that it tests. Never make a test weaker. Name each such file in the report, with the reason in one sentence.
- A small repair from the report of `1117-content-crouch-box`, in this task because it is the next one: `buildFigure` in `src/shell/view.ts` reads the size of the body from the box of now. A model that loads while its fighter crouches keeps the crouch height. Read the box with `{ ...f, grounded: true, status: 'neutral' }`, so the size always comes from the stand box. Do the same in `poseScale` of `src/shell/anim/tentacle-animate.ts`, if your `main` still needs it. A test: a figure that is built from a crouching fighter has the size of a figure from a standing one.

## Open questions

## Runner report (2026-12-29T22:12:17.379Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-190820-verify-218240 (236.0 s, 425.4 CPU s))
- Run folder: runs/task-1115-shell-plane-pad/20261229-185255
- Time: 19.4 min. Tokens: 2.80 M.
