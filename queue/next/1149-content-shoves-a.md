---
id: 1149-content-shoves-a
title: Lanes - the shoves of the brawler, the feral and the ooze
owns:
  - content/moves.json
  - content/styles.json
  - tests/content-brawler.test.ts
  - tests/content-feral.test.ts
  - tests/content-ooze.test.ts
  - src/shell/anim/moves.ts
  - src/shell/anim/quad-moves.ts
  - src/shell/anim/slime-moves.ts
  - tests/shell-anim.test.ts
  - tests/shell-anim-quad.test.ts
  - tests/shell-anim-slime.test.ts
  - tests/shell-rig-quad.test.ts
  - tests/shell-rig-slime.test.ts
  - src/drivers/*.ts
  - tests/drivers-*.test.ts
  - tests/golden/hashes.json
  - tests/*.test.ts
depends: [1148-core-shove, 1147-content-crouch-leech]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-brawler.test.ts tests/content-feral.test.ts tests/content-ooze.test.ts tests/shell-anim.test.ts tests/shell-anim-quad.test.ts tests/shell-anim-slime.test.ts tests/shell-rig-quad.test.ts tests/shell-rig-slime.test.ts
  - pnpm fb content-check
  - pnpm fb run training --seeds 1..3
  - pnpm fb run training-keys --seeds 1..3
  - pnpm fb run training-keys-quad --seeds 1..3
  - pnpm fb run training-keys-slime --seeds 1..3
  - pnpm fb shots --shot shove-brawler 'p1=fox&p2=dummy&seed=1&skip=30&boxes=1' --play 'down:KeyQ down:KeyS wait:12'
  - pnpm fb shots --shot shove-feral 'p1=quad&p2=dummy&seed=1&skip=30&boxes=1' --play 'down:KeyQ down:KeyS wait:11'
  - pnpm fb shots --shot shove-ooze 'p1=slime&p2=dummy&seed=1&skip=30&boxes=1' --play 'down:KeyQ down:KeyS wait:14'
---

## Goal

The brawler, the feral and the ooze get their shove of section 11.6: two records for each style, with their clips. The key bot plays a shove.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `50`, and the sections before it give each rule and each table.
- The task `1148-core-shove` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1148-core-shove/` (the newest folder, `builder-report.md`).
- The task `1147-content-crouch-leech` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1147-content-crouch-leech/` (the newest folder, `builder-report.md`).

The files of this task: `content/moves.json`, `content/styles.json`, `tests/content-brawler.test.ts`, `tests/content-feral.test.ts`, `tests/content-ooze.test.ts`, `src/shell/anim/moves.ts`, `src/shell/anim/quad-moves.ts`, `src/shell/anim/slime-moves.ts`, `tests/shell-anim.test.ts`, `tests/shell-anim-quad.test.ts`, `tests/shell-anim-slime.test.ts`, `tests/shell-rig-quad.test.ts`, `tests/shell-rig-slime.test.ts`, `src/drivers/*.ts`, `tests/drivers-*.test.ts`, `tests/golden/hashes.json`, `tests/*.test.ts`.

The acceptance items, from the design text:

1. Each of the three styles gets the two records of its row in section 11.6: the ids, the frames, the damage, the strength and the box of the row.
2. Each record has the group `command`, the stance `ground`, no motion, and two buttons: MP with `plane-back`, or MP with `plane-front`.
3. Its hit has `shove` for that side, the level `mid`, a reach of 0, no push on a hit, and the shove stun of the row.
4. On a guard, the stun is 14 and the push is 600. The shove cancels into a hyper on a hit.
5. The two records of a style have the same name and the same numbers.
6. The herd cut has its self motion of section 11.6.
7. A test for each style: the box of the shove does not reach farther than the fastest ground normal of the style.
8. A test for each style plays the follow-up with real inputs: the shove, the same plane button after its last frame, then the fastest ground normal. That normal hits in the shove stun, and the combo count goes on.
9. The test of the brawler has the ticks of the table in section 11.7. If a number of the table is wrong, the report has the true number.
10. A test for each style: a target on the last plane gets a knockdown, and a guarded shove moves no target.
11. A test: the shove of the brawler does not move the bear, because its body armor takes a medium hit. The damage stays.
12. Each new id has a clip with the pose of its row. In the record for the back plane the body turns its back to the camera, and in the other record it turns its chest.
13. The clip tests of the three styles pass. If a test wants another part of the body in the box than the pose line names, move a part that the test accepts, and say so.
14. The key bot plays the two records of a style: the two keys on one tick. After a shove it waits until the dummy is on its plane again.
15. Each scenario that plays a move of the three styles is CLEAN for the seeds 1 to 3. Raise the ticks of a scenario if its 300 quiet ticks are in danger.
16. The golden hashes of each scenario that plays a shove change. Write them with `pnpm fb hashes --write`. The report names each one. No other hash changes.
17. Pictures: the shove of each of the three styles on its first active frame, with the Boxes display.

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
- The clip tests want one clip for each move id of a style, with 4 to 8 key poses, and a part of the body in each hit box on each active frame. So the content and the clips of this task merge together. Read the clip test of the style before you make a pose: it names the parts that it accepts.
- Each name and each pose of the design text is our own, and each one is a proposal. Before you add a move, search the content, the docs and the queue of your `main` for its id and its name. If one is there, stop and write the question in the report.
- Take each picture with `pnpm fb shots`. A wait of a play step is not exact, so look at the picture and change the wait until the picture shows the moment that the item names.
- The proof commands use the keys of the layout `arrows`: the arrow keys, `KeyA KeyS KeyD` for the punches, `KeyZ KeyX KeyC` for the kicks, `KeyQ` and `KeyE` for the planes, and the two bracket keys for the dummy. If the keys of your `main` are different, use its keys and say it in the report.
- The rule of the shove is in the core since task 1148. This task adds data, clips and tests. It changes no rule of the core.
- A shove is a command move. So the easy table of a style needs no entry for it, and the map `special2` of the task `0736-content-easy-special2` needs none.
- The shove stun of a row is a sum that section 11.5 of the design text gives. If the fastest ground normal of a style has another startup in your `main`, compute the sum again, and say it in the report.
- This is the first pack of shoves. It teaches the key bot to play a shove and to wait for the dummy after it. The two other packs change no bot.
- This task changes golden hashes on purpose. Write them with `pnpm fb hashes --write` as the last step before the commit, and give the reason in the commit message (CLAUDE.md, rule 6). The report names each scenario whose hash changed.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The list `owns` has `tests/*.test.ts`, because an old test can break where your rule changes the base of the game: a time, a status, a place or a new row of a table. Change an old test only where your change breaks it, and keep the rule that it tests. Never make a test weaker. Name each such file in the report, with the reason in one sentence.

## Open questions
