---
id: 1151-content-shoves-c
title: Lanes - the shoves of the shadow, the beamtech and the leech
owns:
  - content/moves.json
  - content/styles.json
  - tests/content-shadow.test.ts
  - tests/content-beamtech.test.ts
  - tests/content-leech.test.ts
  - src/shell/anim/shadow-moves.ts
  - src/shell/anim/beamtech-moves.ts
  - src/shell/anim/leech-moves.ts
  - tests/shell-anim.test.ts
  - tests/shell-anim-shadow.test.ts
  - tests/shell-anim-beamtech.test.ts
  - tests/shell-anim-leech.test.ts
  - src/drivers/scenarios.ts
  - tests/golden/hashes.json
  - tests/*.test.ts
depends: [1150-content-shoves-b]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-shadow.test.ts tests/content-beamtech.test.ts tests/content-leech.test.ts tests/shell-anim.test.ts tests/shell-anim-shadow.test.ts tests/shell-anim-beamtech.test.ts tests/shell-anim-leech.test.ts
  - pnpm fb content-check
  - pnpm fb run training-keys-sergal --seeds 1..3
  - pnpm fb run training-keys-protogen --seeds 1..3
  - pnpm fb run training-keys-wolf --seeds 1..3
  - pnpm fb shots --shot shove-shadow 'p1=sergal&p2=dummy&seed=1&skip=30&boxes=1' --play 'down:KeyQ down:KeyS wait:10'
  - pnpm fb shots --shot shove-beamtech 'p1=protogen&p2=dummy&seed=1&skip=30&boxes=1' --play 'down:KeyQ down:KeyS wait:12'
  - pnpm fb shots --shot shove-leech 'p1=wolf&p2=dummy&seed=1&skip=30&boxes=1' --play 'down:KeyQ down:KeyS wait:12'
---

## Goal

The shadow, the beamtech and the leech get their shove of section 11.6: two records for each style, with their clips.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `52`, and the sections before it give each rule and each table.
- The task `1150-content-shoves-b` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1150-content-shoves-b/` (the newest folder, `builder-report.md`).

The files of this task: `content/moves.json`, `content/styles.json`, `tests/content-shadow.test.ts`, `tests/content-beamtech.test.ts`, `tests/content-leech.test.ts`, `src/shell/anim/shadow-moves.ts`, `src/shell/anim/beamtech-moves.ts`, `src/shell/anim/leech-moves.ts`, `tests/shell-anim.test.ts`, `tests/shell-anim-shadow.test.ts`, `tests/shell-anim-beamtech.test.ts`, `tests/shell-anim-leech.test.ts`, `src/drivers/scenarios.ts`, `tests/golden/hashes.json`, `tests/*.test.ts`.

The acceptance items, from the design text:

1. Each of the three styles gets the two records of its row in section 11.6, with the data rules of the items 1 to 5 of task 50.
2. A test for each style: the box of the shove does not reach farther than the fastest ground normal of the style.
3. A test for each style plays the follow-up with real inputs, as item 8 of task 50.
4. A test for each style: a target on the last plane gets a knockdown, and a guarded shove moves no target.
5. A test: the shove of the shadow cancels into a hyper of the style on a hit, and the hyper hits the target on its new plane.
6. Each new id has a clip with the pose of its row, with the turn of the body for its side. The clip tests of the three styles pass.
7. The spark of the sideband is a part of its clip or of its effect. It adds no hit and no projectile.
8. The scenarios of the key bot for the sergal, the protogen and the wolf are CLEAN for the seeds 1 to 3.
9. The golden hashes of these scenarios change. Write them with `pnpm fb hashes --write`. No other hash changes.
10. After this task, each of the nine styles of 2026-12-28 has its shove. A test counts two records with `shove` for each of them.
11. Pictures: the shove of each of the three styles on its first active frame, with the Boxes display.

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
- This task changes golden hashes on purpose. Write them with `pnpm fb hashes --write` as the last step before the commit, and give the reason in the commit message (CLAUDE.md, rule 6). The report names each scenario whose hash changed.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The list `owns` has `tests/*.test.ts`, because an old test can break where your rule changes the base of the game: a time, a status, a place or a new row of a table. Change an old test only where your change breaks it, and keep the rule that it tests. Never make a test weaker. Name each such file in the report, with the reason in one sentence.

## Open questions
