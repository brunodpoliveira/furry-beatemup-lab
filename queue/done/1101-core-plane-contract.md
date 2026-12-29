---
id: 1101-core-plane-contract
title: Lanes - the contract names of the plane change, the jump startup, the crouch, the guard levels and the shove
owns:
  - src/core/contracts/types.ts
  - src/core/contracts/events.ts
  - src/core/game.ts
  - src/core/status.ts
  - src/content/schema.ts
  - content/rules.json
  - tests/helpers/bundle.ts
  - src/shell/anim/*.ts
  - tests/core-snapshot.test.ts
  - tests/core-planes.test.ts
  - tests/golden/hashes.json
  - docs/CONTRACT.md
  - tests/shell-anim*.test.ts
  - src/core/training.ts
  - src/core/hits.ts
  - tests/*.test.ts
depends: [1100-core-plane-table]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-snapshot.test.ts tests/core-planes.test.ts
  - pnpm fb content-check
  - pnpm fb run training --seed 1
  - pnpm fb run training-keys --seeds 1..3
---

## Goal

The contracts get each name that the change needs: three statuses, two fields of a fighter, one count of the combo state, seven events and one rule value. No rule sets them yet.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `2`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/core/contracts/types.ts`, `src/core/contracts/events.ts`, `src/core/game.ts`, `src/core/status.ts`, `src/content/schema.ts`, `tests/helpers/bundle.ts`, `docs/CONTRACT.md`.
- The task `1100-core-plane-table` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1100-core-plane-table/` (the newest folder, `builder-report.md`).

The files of this task: `src/core/contracts/types.ts`, `src/core/contracts/events.ts`, `src/core/game.ts`, `src/core/status.ts`, `src/content/schema.ts`, `content/rules.json`, `tests/helpers/bundle.ts`, `src/shell/anim/*.ts`, `tests/core-snapshot.test.ts`, `tests/core-planes.test.ts`, `tests/golden/hashes.json`, `docs/CONTRACT.md`, `tests/shell-anim*.test.ts`, `src/core/training.ts`, `src/core/hits.ts`, `tests/*.test.ts`.

The acceptance items, from the design text:

1. The status type has three new values: `plane`, `jumpstart` and `crouch`.
2. The state of a fighter has `planeTo` and `shoveTicks`. A new fighter has -1 and 0. The combo state has the count `shoves`, with 0 at the start of a combo.
3. The event list has `plane_change_started`, `plane_changed`, `plane_change_ended`, `plane_change_refused`, `plane_miss`, `guard_failed` and `shoved`.
4. The contract text has one row for each of the seven events, with the detail of the sections 3.3, 3.4, 8.3 and 11.2. The reason list of `plane_change_ended` has `move`.
5. The contract text names the new state version. Its row of the core rules names the module of task 1.
6. The movement rules have `jumpStartTicks` with the value 0. The schema permits 0 to 10.
7. `isFree` is true for the status `crouch`.
8. Each pose table of the shell has a row for each new status. On 2026-12-28 they are four tables.
9. In each table, `crouch` and `jumpstart` use the clip of `neutral`, and `plane` uses the clip of `dash`.
10. If a table outside your list has one row for each status, the build breaks. Then name the file under LEAD-REQUESTS.
11. The state version goes up by 1. For 2026-12-28 it goes from 11 to 12. The type and `createGame` have the same number.
12. Each golden hash changes, because the state has a new version and new fields. Write the hashes with `pnpm fb hashes --write`.
13. A test runs the scenario `training` for 600 ticks. No fighter has one of the three statuses. `planeTo` is -1 and `shoveTicks` is 0 on each tick.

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
- This task changes the contracts one time for the whole change, so that the later tasks need few lead-only paths. Add each name exactly as the design text gives it.
- No rule sets a new status or emits a new event in this task. The state version is the only cause of the new hashes.
- Two names are for late tasks: `guard_failed` is for task 1121, and `shoved` with the field `shoveTicks` and the count `shoves` is for task 1148.
- This task changes golden hashes on purpose. Write them with `pnpm fb hashes --write` as the last step before the commit, and give the reason in the commit message (CLAUDE.md, rule 6). The report names each scenario whose hash changed.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- Four test files have a table with one row for each status, so the type check breaks there too: `tests/shell-anim.test.ts`, `tests/shell-anim-quad.test.ts`, `tests/shell-anim-slime.test.ts` and `tests/shell-anim-tentacle.test.ts`. They are in your list.
- The combo state is written by hand in three places of the core: `src/core/game.ts`, `src/core/training.ts` (the reset) and `src/core/hits.ts` (the end of a combo). Tests also write it: `tests/core-armor.test.ts`, `tests/core-grab.test.ts`, `tests/core-hits.test.ts` and `tests/core-hyper-series.test.ts`. Each one needs the count `shoves` with 0. All these files are in your list.
- The list `owns` has `tests/*.test.ts`, because an old test can build a state or a table by hand. Change an old test only where the new fields break it, and keep the rule that it tests. Name each such file in the report.

## Open questions

## Runner report (2026-12-29T17:21:53.916Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-141843-verify-1297346 (190.2 s, 381.9 CPU s))
- Run folder: runs/task-1101-core-plane-contract/20261229-140658
- Time: 14.9 min. Tokens: 3.47 M.
