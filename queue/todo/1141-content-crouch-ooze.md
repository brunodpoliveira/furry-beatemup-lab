---
id: 1141-content-crouch-ooze
title: Lanes - the six crouch normals of the ooze
owns:
  - content/moves.json
  - content/styles.json
  - tests/content-ooze.test.ts
  - tests/content-roster.test.ts
  - tests/content-easy-tables.test.ts
  - src/shell/anim/slime-moves.ts
  - tests/shell-anim.test.ts
  - tests/shell-anim-slime.test.ts
  - tests/shell-rig-slime.test.ts
  - src/drivers/scenarios.ts
  - tests/golden/hashes.json
  - tests/*.test.ts
depends: [1140-content-crouch-feral, 1125-shell-poses-soft]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-ooze.test.ts tests/content-roster.test.ts tests/content-easy-tables.test.ts tests/shell-anim.test.ts tests/shell-anim-slime.test.ts tests/shell-rig-slime.test.ts
  - pnpm fb content-check
  - pnpm fb run training-keys-slime --seeds 1..3
  - pnpm fb run easy-keys --seeds 1..3
  - pnpm fb shots --shot crouch-hp 'p1=slime&p2=dummy&seed=1&skip=30&boxes=1' --play 'down:ArrowDown wait:10 tap:KeyD wait:11'
  - pnpm fb shots --shot crouch-hk 'p1=slime&p2=dummy&seed=1&skip=30&boxes=1' --play 'down:ArrowDown wait:10 tap:KeyC wait:13'
---

## Goal

The style `ooze` gets its six crouch normals of section 9.8, with their clips and its easy list `autoLow`.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `42`, and the sections before it give each rule and each table.
- The task `1140-content-crouch-feral` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1140-content-crouch-feral/` (the newest folder, `builder-report.md`).
- The task `1125-shell-poses-soft` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1125-shell-poses-soft/` (the newest folder, `builder-report.md`).

The files of this task: `content/moves.json`, `content/styles.json`, `tests/content-ooze.test.ts`, `tests/content-roster.test.ts`, `tests/content-easy-tables.test.ts`, `src/shell/anim/slime-moves.ts`, `tests/shell-anim.test.ts`, `tests/shell-anim-slime.test.ts`, `tests/shell-rig-slime.test.ts`, `src/drivers/scenarios.ts`, `tests/golden/hashes.json`, `tests/*.test.ts`.

The acceptance items, from the design text:

1. The style gets the six moves of its table in section 9.8: `nub-poke`, `rim-creep`, `dough-punch`, `floor-tongue`, `stalagmite`, `carpet-roll`. Each one has the name, the frames, the damage, the box and the level of the table, and a reach of 0.
2. Each move has the group `normal`, the stance `ground`, the motion `down`, one button, the mark `crouch` and the chain step of its button (rule N17).
3. The hit stun, the guard stun, the push, the strength and the meter gain are those of the stand normal of the same button (rule N12).
4. Down + HK has a knockdown and no cancel. Down + HP cancels on a hit only. The four others cancel as the stand normals of the style (rules N20 to N22).
5. The test of the level rule of task 20 passes for the six moves, with no new entry in its list.
6. The content test of the style has each proof of section 9.9.
7. The easy table of the style gets the list `autoLow` of section 12.2. If the sweep does not reach in the test of the easy tables, the list loses its third entry, and the report says so.
8. Each new id has a clip with the pose of its table line. Each clip starts from the crouch pose of task 26, and it ends in that pose.
9. The clip tests of the style pass: 4 to 8 key poses for each clip, and a part of the body in each hit box on each active frame.
10. If a test wants another part of the body in the box than the pose line names, keep the idea of the line and move a part that the test accepts. The report says so.
11. No new move has a projectile. So the table of the shot looks gets no row.
12. If the growth of the slime is in your `main`: at its top size, the low edge of the anti-air is at 0.70 m or less. If it is not, give the move a larger `down`, and say it.
13. The scenarios `training-keys-slime` and `easy-keys` are CLEAN for the seeds 1 to 3. A run keeps 300 quiet ticks after its script: raise the ticks of a scenario if it does not.
14. The golden hashes of these scenarios change. Write them with `pnpm fb hashes --write`. No other hash changes.
15. No new name is a move name of your `main`. If one is, stop and write the question in the report.
16. Pictures: Down + HP and Down + HK of the slime in an active frame, with the Boxes display. For each one, the report says where the part that hits is against the box.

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
- This task is a full builder run: six records, six clips, one easy list and their tests. Make the six records and their content tests first, then the clips, then the easy list and the scenarios. If the time is not enough, do not merge a part: write the state in the report.
- Take each picture with `pnpm fb shots`. A wait of a play step is not exact, so look at the picture and change the wait until the picture shows the moment that the item names.
- The proof commands use the keys of the layout `arrows`: the arrow keys, `KeyA KeyS KeyD` for the punches, `KeyZ KeyX KeyC` for the kicks, `KeyQ` and `KeyE` for the planes, and the two bracket keys for the dummy. If the keys of your `main` are different, use its keys and say it in the report.
- The bots know a crouch normal since task 1136, and the easy mode knows the second list since task 1138. So this task changes no bot and no rule of the core.
- The numbers of the table come from the stand normals of 2026-12-28. If a stand normal of your `main` has other frames or another damage, make the row again with the rules of section 9.5 of the design text, and say it in the report.
- The body plan of this style has its own rig. Its clip test reads the vertices of the model, so a part of the model must be in each hit box.
- This task changes golden hashes on purpose. Write them with `pnpm fb hashes --write` as the last step before the commit, and give the reason in the commit message (CLAUDE.md, rule 6). The report names each scenario whose hash changed.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The list `owns` has `tests/*.test.ts`, because an old test can break where your rule changes the base of the game: a time, a status, a place or a new row of a table. Change an old test only where your change breaks it, and keep the rule that it tests. Never make a test weaker. Name each such file in the report, with the reason in one sentence.

## Open questions
