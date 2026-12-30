---
id: 1121-core-guard-levels
title: Lanes - the stand guard, the crouch guard and the high hit
owns:
  - src/core/hits.ts
  - src/core/objects.ts
  - src/core/posture.ts
  - src/drivers/*.ts
  - tests/core-guard-levels.test.ts
  - tests/core-*.test.ts
  - tests/content-*.test.ts
  - tests/drivers-*.test.ts
  - tests/golden/hashes.json
  - tests/*.test.ts
  - docs/CONTRACT.md
depends: [1120-core-dummy-settings]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-guard-levels.test.ts
  - pnpm fb run training --seeds 1..3
  - pnpm fb run training-keys --seeds 1..3
  - pnpm fb run roster --seeds 1..5
  - pnpm fb run easy-keys --seeds 1..3
  - pnpm fb arcade --seeds 1..5
---

## Goal

The guard has two forms, and the level of a hit decides which form stops it. A high hit passes over a low body. The rules are G4 to G15 of the sections 8.2 and 8.3.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `22`, and the sections before it give each rule and each table.
- The task `1120-core-dummy-settings` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1120-core-dummy-settings/` (the newest folder, `builder-report.md`).

The files of this task: `src/core/hits.ts`, `src/core/objects.ts`, `src/core/posture.ts`, `src/drivers/*.ts`, `tests/core-guard-levels.test.ts` (new), `tests/core-*.test.ts`, `tests/content-*.test.ts`, `tests/drivers-*.test.ts`, `tests/golden/hashes.json`, `tests/*.test.ts`, `docs/CONTRACT.md`.

The acceptance items, from the design text:

1. `isLow` is true in two cases after this task. Case 1: the status `crouch`. Case 2: the status `guard` or a guard stun, with a stick z of 1.
2. A fighter that guards with Down has its crouch box.
3. A hit of the level `high` does not touch a low body. No `hit` event and no `guarded` event comes.
4. The stand guard stops a `high`, a `mid` and an `over` hit. It fails against a `low` hit.
5. The crouch guard stops a `mid` and a `low` hit. It fails against an `over` hit.
6. A guard that fails gives the full hit: the damage, the hit stun, the push, and the launch or the knockdown of the data. No chip rule applies.
7. The core emits `guard_failed` before that `hit` event, with the attacker, the target, the move id and the level.
8. The stick decides the form on the tick of each hit, also in a guard stun. A test: an `over` hit, then a `low` hit 10 ticks later. A target that changes its guard between them stops the two.
9. The table of section 8.3 also passes for the hit of a projectile and of a beam.
10. The guard comes before the armor, as before. When a guard fails, the armor rule applies to the full hit.
11. A test has each cell of the table of section 8.3, with one hit of each level from a test bundle.
12. The test of task 19 with the normals of the fox now expects a miss for each `high` normal on a crouching dummy.
13. Each guard check of a bot sets the dummy height `match`. Each scenario is CLEAN for the seeds 1 to 3.
14. An old test that guards a `low` hit now holds Down for it. The report names each changed test.
15. Each golden hash with a guard check can change. Write them with `pnpm fb hashes --write`.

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
- The high and the low guard are canon (rulings ledger, round 24). The four levels and the table of section 8.3 of the design text are a proposal.
- The guard stays one button. The stick decides its form on the tick of each hit: write no stored form.
- After this task a guard no longer stops each hit. A bot that guards a low hit must hold Down, so each guard check of a bot sets the dummy height `match` first.
- The enemies of the stage pack can use theme moves on the player. If your `main` has an enemy with a low hit or an overhead, name it in the report: the rules E14 to E20 of the design text are for that work, and this task does not build them.
- This task changes golden hashes on purpose. Write them with `pnpm fb hashes --write` as the last step before the commit, and give the reason in the commit message (CLAUDE.md, rule 6). The report names each scenario whose hash changed.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The list `owns` has `tests/*.test.ts`, because an old test can break where your rule changes the base of the game: a time, a status, a place or a new row of a table. Change an old test only where your change breaks it, and keep the rule that it tests. Never make a test weaker. Name each such file in the report, with the reason in one sentence.
- For this task only, the lead gives you `docs/CONTRACT.md`. The task `1101-core-plane-contract` wrote "core, not yet" in the column "Emitted by" for the events that no code sends yet. Your task sends `guard_failed`: write the module there. Also add a row or a word for each new file of `src/core/` that this task makes.
- `docs/CONTRACT.md` has three old places from the task `1108-core-plane-hits`. Correct them as its newest `builder-report.md` says under LEAD-REQUESTS (folder `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1108-core-plane-hits/`).
- `docs/CONTRACT.md`, section 6, also needs a line for `level`: take the proposed text from LEAD-REQUESTS of the newest `builder-report.md` in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1119-content-levels/`, and say that the core reads it now. Most `high` hits have a `reachDown` of 3500 to 5000, so they still touch a low body: a high hit must pass over it.

## Open questions

## Runner report (2026-12-30T08:57:24.672Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-055500-verify-504022 (143.7 s, 346.0 CPU s))
- Run folder: runs/task-1121-core-guard-levels/20261230-054048
- Time: 16.6 min. Tokens: 3.85 M.
