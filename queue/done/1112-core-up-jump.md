---
id: 1112-core-up-jump
title: Lanes - Up on the stick is the jump
owns:
  - src/core/input.ts
  - src/core/movement.ts
  - src/core/moves.ts
  - src/core/buff.ts
  - tests/core-up-jump.test.ts
  - tests/core-input.test.ts
  - tests/*.test.ts
  - src/arcade/player.ts
depends: [1111-core-no-depth-walk]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-up-jump.test.ts tests/core-input.test.ts
  - pnpm fb run training --seed 1
  - pnpm fb run training-keys --seeds 1..3
  - pnpm fb run roster --seeds 1..3
---

## Goal

A push of the stick to Up is a jump press, by the rules J1 to J8 of section 4.1.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `13`, and the sections before it give each rule and each table.
- The task `1111-core-no-depth-walk` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1111-core-no-depth-walk/` (the newest folder, `builder-report.md`).

The files of this task: `src/core/input.ts`, `src/core/movement.ts`, `src/core/moves.ts`, `src/core/buff.ts`, `tests/core-up-jump.test.ts` (new), `tests/core-input.test.ts`, `tests/*.test.ts`, `src/arcade/player.ts`.

The acceptance items, from the design text:

1. A change of the stick z to -1 makes one `jump` press. A free fighter on the ground jumps on that tick.
2. Up with left or right gives a jump to that side.
3. With the guard button held at that change, no press comes, and the fighter does not jump.
4. The full turn with the guard button reads as before. The old test of it passes with no change.
5. In a flight, the change makes no press. The fighter goes up, and the flight does not end.
6. A `jump` press does not leave the buffer while the stick stays at Up.
7. A fighter that holds Up through a hit stun of 30 ticks jumps on its first free tick.
8. A fighter that holds Up from the ground to the landing jumps one time. It makes no air jump.
9. A new push of Up in the air gives the air jump.
10. In the window of a `jump` cancel, a held Up gives the follow jump on the first tick of the window.
11. The jump key gives each result of before. The old tests of the jump pass with no change.
12. No golden hash changes: the test of task 11 proves that no bot pushes Up outside a flight.
13. If a hash changes, do not write it. Name the bot and its scenario under LEAD-REQUESTS.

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
- The core makes the jump press from the stick. The shell sends no jump bit for Up, so each menu of the cabinet reads Up as before.
- The jump key stays, with each result of before. That is canon (rulings ledger, round 24). The bots press it.
- This task changes no golden hash. If a hash changes, do not write it: find the cause, and name it in the report.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The list `owns` has `tests/*.test.ts`, because an old test can break where your rule changes the base of the game: a time, a status, a place or a new row of a table. Change an old test only where your change breaks it, and keep the rule that it tests. Never make a test weaker. Name each such file in the report, with the reason in one sentence.
- The task `1110-driver-plane-walk` found that the cabinet player walks in depth in `backToDummy` of `src/arcade/player.ts`, and that it can push Up with no guard button there. The task `1111-core-no-depth-walk` owns that file and should repair it. Check it in your `main`: when that player can still push Up, repair it with the plane buttons. The file is in your list for this case only.

## Open questions

## Runner report (2026-12-29T20:27:43.137Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-172411-verify-132893 (211.5 s, 407.3 CPU s))
- Run folder: runs/task-1112-core-up-jump/20261229-170338
- Time: 24.1 min. Tokens: 2.25 M.
