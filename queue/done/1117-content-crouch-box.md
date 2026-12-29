---
id: 1117-content-crouch-box
title: Lanes - a crouch box for each fighter, and Down on the stick is the crouch
owns:
  - tools/planes-data.ts
  - src/content/schema.ts
  - src/content/check.ts
  - content/fighters.json
  - content/rules.json
  - tests/helpers/bundle.ts
  - tests/content.test.ts
  - src/core/movement.ts
  - src/core/geometry.ts
  - src/core/posture.ts
  - src/core/index.ts
  - src/core/input.ts
  - src/drivers/*.ts
  - tests/core-crouch.test.ts
  - tests/drivers-*.test.ts
  - tests/golden/hashes.json
  - src/core/moves.ts
  - src/shell/anim/animate.ts
  - tests/*.test.ts
depends: [1112-core-up-jump]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content.test.ts tests/core-crouch.test.ts
  - pnpm exec tsx tools/planes-data.ts crouch
  - pnpm fb content-check
  - pnpm fb run training --seeds 1..3
  - pnpm fb run training-keys --seeds 1..3
  - pnpm fb run roster --seeds 1..5
  - pnpm fb run easy-keys --seeds 1..3
---

## Goal

Each fighter gets a crouch box by one rule. Down on the stick is the crouch: a status with that lower body box. The rules are C1 to C6 of section 4.2.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as the two tasks `18` and `19`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `tools/planes-data.ts`, `src/content/schema.ts`, `src/content/check.ts`, `tests/helpers/bundle.ts`, `src/core/geometry.ts`, `src/core/index.ts`.
- The task `1112-core-up-jump` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1112-core-up-jump/` (the newest folder, `builder-report.md`).

The files of this task: `tools/planes-data.ts`, `src/content/schema.ts`, `src/content/check.ts`, `content/fighters.json`, `content/rules.json`, `tests/helpers/bundle.ts`, `tests/content.test.ts`, `src/core/movement.ts`, `src/core/geometry.ts`, `src/core/posture.ts` (new), `src/core/index.ts`, `src/core/input.ts`, `src/drivers/*.ts`, `tests/core-crouch.test.ts` (new), `tests/drivers-*.test.ts`, `tests/golden/hashes.json`, `src/core/moves.ts`, `src/shell/anim/animate.ts`, `tests/*.test.ts`.

The acceptance items, from the design text. The lead joined two tasks to save time, so there are two lists. The report answers each item of the two lists.

Part 1 (task 18 of the design text):

1. The script has the mode `crouch` of section 6.2. Each fighter gets the box `crouch` with `w` and `h`.
2. The rule: `w` is the `w` of the stand box. `h` is 62 percent of the stand height, rounded down to 100.
3. If that `h` is under 7000 after the body scale, the script raises it to 7000 after the scale, but not above the stand height.
4. For 2026-12-28: a biped gets 10500, a quadruped 7000, a tentacle body 7100 and a slime 7000.
5. The rules have `crouch.minHeightTmm` with the value 7000.
6. The check refuses a crouch box that is higher than the stand box.
7. The check refuses a crouch box under the least height after the body scale, when the stand box is above that height.
8. The report has a table with each fighter, its stand height and its crouch height.
9. No golden hash changes. `pnpm fb content-check` passes.

Part 2 (task 19 of the design text):

1. A free fighter on the ground with a stick z of 1 and no guard button has the status `crouch`. Down-forward and down-back also give it.
2. With the guard button held, the status is `guard`.
3. In a crouch, the speed along the stage is 0. The stick x turns the fighter.
4. The new module `src/core/posture.ts` is pure. Its function `isLow` is true for a fighter with the status `crouch`. The index of the core exports it.
5. The body box of a fighter with a low body has the height of its box `crouch`. The push box stays. The body box asks `isLow`, and no other place decides it.
6. A normal, a special, a jump, a dash and a plane change start from a crouch on the tick of the press.
7. A hit on a crouching fighter gives the hit stun of a standing fighter.
8. A quarter circle with no guard button: the status is `crouch` in the first two steps, and the special starts.
9. The charge motion also counts a hold of down-back. A change between back and down-back does not break the hold. A hold of up-back does not count.
10. Each ground normal of the fox hits a crouching dummy from a place where it hits a standing dummy. The lower box alone avoids no hit of today.
11. A fighter does not crouch in the air, in a move or in a stun.
12. Each golden hash but those of `idle` can change: a bot crouches in a motion. Each scenario is CLEAN for the seeds 1 to 3.
13. Change a driver only if a scenario check fails because of the crouch. Name each such change in the report.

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
- The queue adds fighters and body types before this task. The rule of the script applies to each fighter of your `main`, with its body scale.
- A motion with Down now puts the fighter in the status of the crouch for some ticks. Each move starts from that status as from a stand, so each motion of a bot still works.
- The function `isLow` of the new module is the one place that says which body is low. In this task it knows the status `crouch` only. Task 1121 adds the crouch guard, and task 1135 adds a move with the mark `crouch`.
- The theme pack of the queue adds charge moves. The hold of a charge counts back and down-back as one hold: a change between the two does not break it.
- This task changes golden hashes on purpose. Write them with `pnpm fb hashes --write` as the last step before the commit, and give the reason in the commit message (CLAUDE.md, rule 6). The report names each scenario whose hash changed.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The file `tools/planes-data.ts` is in your `main` since the task `1111-core-no-depth-walk`, with the mode `walk`. Add the mode `crouch` to it. The jump has no startup yet: the tasks `1113` and `1114` come later.
- The function `turnsFirst` in `src/core/moves.ts` names the statuses `neutral` and `guard`. A crouching fighter also turns before a new move, so add the status `crouch` there. A test: the stick goes from down-forward to down-back with an attack press on the same tick, and the move starts to the new side.
- The poses of the crouch come in the next task, `1158-shell-poses-low`. Until then the crouch uses the clip of the stand. The function `statusClip` in `src/shell/anim/animate.ts` gives the walk clip to a fighter that moves with the status `neutral`: a crouching fighter has no speed, so it needs no change there. The file is in your list only for the case that a test shows a fault.
- The list `owns` has `tests/*.test.ts`, because an old test can break where your rule changes the base of the game: a time, a status, a place or a new row of a table. Change an old test only where your change breaks it, and keep the rule that it tests. Never make a test weaker. Name each such file in the report, with the reason in one sentence.

## Open questions

## Runner report (2026-12-29T20:48:46.270Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-174625-verify-145581 (140.8 s, 352.7 CPU s))
- Run folder: runs/task-1117-content-crouch-box/20261229-172745
- Time: 21.0 min. Tokens: 4.91 M.
