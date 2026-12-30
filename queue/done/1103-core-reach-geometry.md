---
id: 1103-core-reach-geometry
title: Lanes - the core makes each depth band from the plane table and the reach
owns:
  - src/core/geometry.ts
  - src/core/hits.ts
  - src/core/objects.ts
  - src/drivers/*.ts
  - tests/core-reach.test.ts
  - tests/core-*.test.ts
  - tests/drivers-*.test.ts
  - tests/golden/hashes.json
  - src/shell/view.ts
  - src/shell/effects.ts
  - src/shell/feel.ts
  - src/shell/sound-cues.ts
  - tests/shell-effects.test.ts
  - tests/shell-anim-shots.test.ts
  - tests/shell-anim-slime.test.ts
  - tests/core.test.ts
  - docs/CONTRACT.md
depends:
  - 1102-content-reach-data
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-reach.test.ts
  - pnpm fb run training --seeds 1..3
  - pnpm fb run training-keys --seeds 1..3
  - pnpm fb run roster --seeds 1..5
  - pnpm fb shots --shot bands 'p1=slime&p2=dummy&seed=1&skip=30&pause=1&boxes=1'
merge: authorized
---

## Goal

The core makes the z band of each body and of each hit from the plane table and from `reach`. A thin hit touches its own plane, and a wide hit touches the next plane too.

## Acceptance

Start:

- This is a new run of the task. The last run made the whole rule, and all 14 scenarios were CLEAN. It stopped, because files outside its list needed `ctx` as a new last argument. Those files are in `owns` now.
- Bring that work back with one command: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/bring_back.ts 547e69e`. It writes 9 files.
- Read `builder-report.md` in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1103-core-reach-geometry/20261229-231149/`. Make the changes 1 to 6 of its LEAD-REQUESTS. Do not build the rule again.
- The lead accepts the new ball size of a devoured target (change 5).
- Then make the picture of an active hit that the last run could not make, run `pnpm verify`, and write a full new report for all items.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `4`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/core/geometry.ts`.
- The task `1102-content-reach-data` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1102-content-reach-data/` (the newest folder, `builder-report.md`).

The files of this task: `src/core/geometry.ts`, `src/core/hits.ts`, `src/core/objects.ts`, `src/drivers/*.ts`, `tests/core-reach.test.ts` (new), `tests/core-*.test.ts`, `tests/drivers-*.test.ts`, `tests/golden/hashes.json`, `src/shell/view.ts`, `src/shell/effects.ts`, `src/shell/feel.ts`, `src/shell/sound-cues.ts`, `tests/shell-effects.test.ts`, `tests/shell-anim-shots.test.ts`, `tests/shell-anim-slime.test.ts`, `tests/core.test.ts`, `docs/CONTRACT.md`.

The acceptance items, from the design text:

1. The body box and the push box have the z of the fighter with the body band to each side. The body scale and the depth of the data do not change them.
2. The box of a hit has the z of its owner with `reachHalf` of its `reach` to each side. The body scale does not change it.
3. A move of the type `grab` takes a target by the z band of a hit with the `reach` of the grab. A grab with no `reach` has 0. It does not read `depthTmm`.
4. A hit of reach 0: a z distance of 4999 gives 1 hit, and 5000 gives 0.
5. A hit of reach 1: 14999 gives 1 hit, and 15000 gives 0. A hit of reach 2: 24999 gives 1 hit.
6. The numbers of the items 4 and 5 also pass for the box of a projectile and of a beam.
7. A grab with no `reach` connects at a z distance of 4999. At 5000 it gives `grab_missed`. A grab with a `reach` of 2 connects at 24999. Of two targets at the same distance along the stage, a grab takes the one on the nearer plane.
8. A cub, a normal body, a large body and a slime have the same z band of 5000.
9. Two bodies at the same x with a z distance of 5000 do not push.
10. If the growth of the slime is in your `main`: a step of it changes no z value of a box. A test proves it.
11. A test of the queue can expect a depth number: the growth of the slime, or the thin shot of the gunslinger. Repair it with planes: a target on the next plane takes no thin hit.
12. After this task, no file of the core reads the `depth` of a box or of a body, or the `depthTmm` of a grab. The report has the search command and its 0 lines.
13. Each golden hash can change. Write them with `pnpm fb hashes --write`. Each scenario stays CLEAN for the seeds 1 to 3.
14. Change a driver only if a scenario check fails because of the new bands. Name each such change in the report.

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
- The box test stays the one hit test. Change how the core makes the depth part of a box, and change nothing in the test of two boxes.
- The walk in depth still works after this task. A fighter can stand between two planes, and the bands apply to its real depth.
- The view, the shadow and the Boxes display read the boxes of the core. The picture of the proof shows the boxes of the slime: say in the report what the bands and the shadow show. Task 1126 gives the shadow its own size rule.
- After this task each hyper reaches the whole depth of the room. That is canon (rulings ledger, round 24).
- This task changes golden hashes on purpose. Write them with `pnpm fb hashes --write` as the last step before the commit, and give the reason in the commit message (CLAUDE.md, rule 6). The report names each scenario whose hash changed.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- With the new order, no fighter walks in depth in your `main`. So a fighter is between two planes only in a plane change.

## Open questions

## Runner report (2026-12-30T03:21:51.625Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-001638-verify-375883 (312.2 s, 430.1 CPU s))
- Run folder: runs/task-1103-core-reach-geometry/20261229-235826
- Time: 23.4 min. Tokens: 2.18 M.
