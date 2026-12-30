---
id: 1135-core-crouch-normals
title: Lanes - Down with an attack button starts a crouch normal
owns:
  - src/content/schema.ts
  - src/content/check.ts
  - src/core/input.ts
  - src/core/context.ts
  - src/core/posture.ts
  - src/drivers/keys.ts
  - src/drivers/training.ts
  - src/shell/move-list.ts
  - src/shell/move-panel.ts
  - src/shell/hud.ts
  - tests/helpers/bundle.ts
  - tests/core-crouch-normals.test.ts
  - tests/core-*.test.ts
  - tests/content.test.ts
  - tests/shell-move-list.test.ts
  - tests/golden/hashes.json
  - tests/content*.test.ts
  - tests/drivers-*.test.ts
  - tests/arcade*.test.ts
depends: [1121-core-guard-levels]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-crouch-normals.test.ts tests/content.test.ts tests/shell-move-list.test.ts
  - pnpm fb content-check
  - pnpm fb run training --seeds 1..3
  - pnpm fb run training-keys --seeds 1..3
  - pnpm fb run roster --seeds 1..5
  - pnpm fb run easy-keys --seeds 1..3
---

## Goal

Down with one attack button can start a crouch normal. The rules are N1 to N10 of the sections 9.1 and 9.2. No style has such a move yet.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `36`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `src/content/check.ts`, `src/core/context.ts`, `tests/helpers/bundle.ts`.
- The task `1121-core-guard-levels` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1121-core-guard-levels/` (the newest folder, `builder-report.md`).

The files of this task: `src/content/schema.ts`, `src/content/check.ts`, `src/core/input.ts`, `src/core/context.ts`, `src/core/posture.ts`, `src/drivers/keys.ts`, `src/drivers/training.ts`, `src/shell/move-list.ts`, `src/shell/move-panel.ts`, `src/shell/hud.ts`, `tests/helpers/bundle.ts`, `tests/core-crouch-normals.test.ts` (new), `tests/core-*.test.ts`, `tests/content.test.ts`, `tests/shell-move-list.test.ts`, `tests/golden/hashes.json`, `tests/content*.test.ts`, `tests/drivers-*.test.ts`, `tests/arcade*.test.ts`.

The acceptance items, from the design text:

1. The list of the motions has `down`. It is true when the newest stick sample has a z of 1. Down-forward and down-back count.
2. The motion `forward` is true when the newest stick sample has forward and a z of 0.
3. A move can have the mark `crouch` with the value true. `isLow` is true for a fighter in such a move, so its body box is the crouch box.
4. The check refuses a normal with the motion `down` and no mark. It refuses the mark on an air move.
5. In the group `normal`, a move with the motion `down` comes before a move with no motion in the input priority.
6. The test helper gets a test style with two stand normals and two crouch normals on the same two buttons. The tests of this task and of the next tasks use it.
7. Down with a button starts the crouch normal. Down-forward and down-back start it too. With no Down, the stand normal starts.
8. Down-forward with HP starts the crouch normal, and not a command move with the motion `forward`. Forward with HP starts the command move.
9. A chain mixes the two kinds: a stand normal of step 1, then a crouch normal of step 2. Two normals of the same step give no chain.
10. With Down held, the throw, a hyper pair and an easy chord replace a crouch normal in its first 3 ticks, as they replace a stand normal.
11. A special with a complete motion wins over a crouch normal on the same press. A test has the motion `rise`, which ends at down-forward.
12. A `high` hit passes over a fighter in a move with the mark.
13. Each table with one row for each motion gets the row `down`. For 2026-12-28 they are five: the two motion plans of the drivers, the input text of the move list, the motion names of the HUD, and the motion steps of one core test.
14. The motion plan of `down` is one step with Down. The input text is one arrow down.
15. The move panel lists the stand normals before the crouch normals.
16. A rule of the content check that counts the ground normals of a style counts only the moves with no mark, if such a rule is in your `main`.
17. No move of the content has the motion `down` yet. A golden hash changes only if a bot pressed a button with forward and Up or Down on one tick. Then name the bot, and write the hash.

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
- The six crouch normals of each style are canon (rulings ledger, round 24). This task builds the rule only. No style has such a move yet, so a fight plays as before.
- A crouch normal has the stance `ground` and the group `normal`. So the throw, a hyper pair, an easy chord, the taunt of the theme pack and the shove replace it in its first ticks with no new rule.
- A new value in the list of the motions breaks each table with one row for each motion. The type check of your `main` names each one.
- The motion `forward` gets strict: forward with no Up and no Down. The theme pack of the queue adds moves with this motion. If a bot or a test of your `main` presses such a move with a diagonal, repair the press and name it in the report.
- This task can change a golden hash for one cause only, and its list names that cause. If a hash changes for that cause, write it with `pnpm fb hashes --write` as the last step before the commit, give the reason in the commit message (CLAUDE.md, rule 6), and name the scenario in the report. If a hash changes for another cause, do not write it: find the cause, and name it in the report.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The list `owns` has the tests of the core, the content, the drivers and the cabinet, because an old test can break where your rule changes the base of the game: a time, a status, a place or a new row of a table. Change an old test only where your change breaks it, and keep the rule that it tests. Never make a test weaker. Name each such file in the report, with the reason in one sentence.

## Open questions
