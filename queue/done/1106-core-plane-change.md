---
id: 1106-core-plane-change
title: Lanes - the plane change of 17 ticks, with its limits
owns:
  - src/core/movement.ts
  - src/core/training.ts
  - tests/core-plane-change.test.ts
  - src/core/moves.ts
  - tests/core-plane-limits.test.ts
  - tests/*.test.ts
  - docs/CONTRACT.md
depends:
  - 1105-core-plane-buttons
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-plane-change.test.ts tests/core-plane-limits.test.ts
  - pnpm fb run training --seed 1
  - pnpm fb run training-keys --seed 1
  - pnpm fb shots --shot plane-front 'p1=fox&p2=dummy&seed=1&skip=30' --play 'tap:KeyE wait:40'
  - pnpm fb shots --shot plane-back 'p1=fox&p2=dummy&seed=1&skip=30' --play 'tap:KeyE wait:40 tap:KeyQ wait:40 tap:KeyQ wait:40'
merge: authorized
requeued: 1
---

## Goal

A free fighter changes its plane with one of the two buttons: 3 ticks of startup, 8 ticks of travel and 6 ticks of recovery. The change has its limits: its start statuses, the buffer, a press toward no plane, and the guard press in the startup.

## Acceptance

Start:

- This is the second run of the task. The PC had too little memory, and the first run stopped in its last `pnpm verify`, after its pictures. No verify result and no report are there.
- Bring that work back with one command: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/bring_back.ts d6fa8a0`. It writes the 6 files of the commit `d6fa8a0`, and it names each file that has a newer change in `main`.
- Then read `git show d6fa8a0` and compare it with each acceptance item. Finish what is missing. Do not design the finished parts again.
- Then run each proof command again, and write the full report. The old pictures are in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1106-core-plane-change/shots/`.
- Start from `main`. The command above is the one way to bring the old work back.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as the two tasks `7` and `8`, and the sections before it give each rule and each table.
- The task `1105-core-plane-buttons` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1105-core-plane-buttons/` (the newest folder, `builder-report.md`).

The files of this task: `src/core/movement.ts`, `src/core/training.ts`, `tests/core-plane-change.test.ts` (new), `src/core/moves.ts`, `tests/core-plane-limits.test.ts` (new), `tests/*.test.ts`, `docs/CONTRACT.md`.

The acceptance items, from the design text. The lead joined two tasks to save time, so there are three lists. The report answers each item of each list.

Part 1 (task 7 of the design text):

1. This task builds the rules P1, P2, P9 to P11 and P14 of section 3.3, and the events of a change with the reason `done`.
2. A new press of `plane-back` from the status `neutral` or `guard` starts a change to the plane with the next lower number.
3. The status is `plane` for 17 ticks, and `planeTo` has the target. On tick 18 the fighter is free, and `planeTo` is -1.
4. From the middle plane to the front plane, the z is 15000 on the ticks 1 to 3.
5. On the ticks 4 to 11 it is 16250, 17500, 18750, 20000, 21250, 22500, 23750 and 25000.
6. A fighter that starts at a z of 14000 also arrives at exactly 25000 on tick 11.
7. `plane_change_started` comes on tick 1, `plane_changed` on tick 7, and `plane_change_ended` with `done` on tick 17.
8. In the 17 ticks, the stick does not move or turn the fighter. A held guard button gives no guard.
9. A press on tick 14 waits in the buffer. The second change starts on tick 18.
10. A hit in a change ends the status, as it ends a dash. `planeTo` is -1 on the next tick. Task 9 adds the snap to a plane.
11. A reset of the room in a change puts the fighter on the start plane, with `planeTo` -1.
12. The times come from the rules. A test with other times in a test bundle passes.
13. No golden hash changes: no bot presses the two buttons yet.

Part 2 (task 8 of the design text):

1. This task builds the rules P2 to P8, P12, P13, P15 and P16 of section 3.3.
2. A change starts from a dash and from a run. The dash ends, and the speed along the stage is 0.
3. A change starts from the status `crouch`. No rule sets that status before task 19, so the test sets it in the state.
4. No change starts in the air, in a flight, in a move, in a back dash or in the status `jumpstart`.
5. No change starts in a hit stun, a guard stun, a launch, a knockdown, a get-up or a throw.
6. A press in the last 6 ticks of a guard stun starts the change on the first free tick.
7. A press toward a plane that is not there gives `plane_change_refused` and no change. The press leaves the buffer.
8. The two buttons on the same tick give no change. The two presses leave the buffer.
9. A new press of the guard button on tick 1, 2 or 3 ends the change. The status is `guard`, and the event has the reason `guard`.
10. A guard press on tick 4 does not end the change.
11. A move can start from tick 12. A press of an attack button on tick 6 starts its move on tick 12.
12. The move ends the status `plane`. `plane_change_ended` comes with `done` on that tick.
13. A freeze of 30 ticks in a change adds 30 ticks to it.
14. No golden hash changes.

Part 3 (the page proof, from task 10 of the design text):

4. On the page, a tap of `KeyE` moves the fox to the front plane. Two taps of `KeyQ` then move it to the back plane.
5. Pictures: the fox on the front plane, and the fox on the back plane.
6. In each picture, the feet of the fox are on another floor line than the feet of the dummy. The report says it for each one.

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
- The walk in depth still works in this task. So a fighter can start a change between two planes, and rule P9 of the design text brings it exactly to its target.
- The plane of a fighter is always a result of its depth: use the function of the plane module, and store no plane number other than the target of a change.
- The times are canon: 17 ticks with no guard, and an attack from tick 12 (rulings ledger, round 24).
- This task changes no golden hash. If a hash changes, do not write it: find the cause, and name it in the report.
- A press of a plane button is a press record as each other one: the buffer, the hit stop and the freeze work for it with no new rule.
- The guard press of rule P15 serves the gamepad, where the guard is two buttons together. Do not make the window longer than the startup.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- This task gives Bruno the first thing that he can feel: the three planes on the keys `Q` and `E`. He asked for it two times. Look at the plane change on the page with the real keys, and say in the report how it looks: the fox must go in front of the dummy and behind it, with no jump of the camera.
- The list `owns` has `tests/*.test.ts`, because an old test can break where your rule changes the base of the game: a time, a status, a place or a new row of a table. Change an old test only where your change breaks it, and keep the rule that it tests. Never make a test weaker. Name each such file in the report, with the reason in one sentence.
- For this task only, the lead gives you `docs/CONTRACT.md`. The task `1101-core-plane-contract` wrote "core, not yet" in the column "Emitted by" for the events that no code sends yet. Your task sends `plane_change_started`, `plane_changed`, `plane_change_ended` and `plane_change_refused`: write the module there. Also add a row or a word for each new file of `src/core/` that this task makes.

## Open questions

## Runner report (2026-12-29T19:03:45.106Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-155951-verify-70807 (233.3 s, 366.0 CPU s))
- Run folder: runs/task-1106-core-plane-change/20261229-154427
- Time: 19.3 min. Tokens: 2.56 M.
