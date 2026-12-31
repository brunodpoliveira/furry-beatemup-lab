---
id: 0762-content-gunslinger
title: Gunslinger - the style, its 34 moves and the fighter hare
owns:
  - content/moves.json
  - content/styles.json
  - content/fighters.json
  - tests/content-gunslinger.test.ts
  - tests/content*.test.ts
  - docs/GDD.md
  - docs/styles/gunslinger.md
  - src/drivers/scenarios.ts
  - tests/golden/hashes.json
  - docs/styles/EASY.md
  - src/shell/look/hyper-back.ts
  - tests/shell-feel.test.ts
  - tests/shell-skins.test.ts
  - tests/drivers-roster.test.ts
  - tests/drivers-easy.test.ts
  - src/drivers/roster.ts
  - src/drivers/easy.ts
  - src/shell/anim/stances.ts
  - tests/shell-anim-stances.test.ts
  - tests/*.test.ts
  - content/arcade.json
  - tools/planes-data.ts
  - src/shell/anim/shot-looks.ts
  - src/shell/look/beam.ts
  - src/shell/anim/gunslinger-moves.ts
  - src/shell/anim/animate.ts
  - src/shell/move-list.ts
depends: [0760-core-shot, 0761-core-forms, 0751-arcade-move-list-room]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-gunslinger.test.ts
  - pnpm fb content-check
---

## Goal

The style `gunslinger` is in the content with its 34 moves and its three forms, and the fighter `hare` uses it. The combos of section 6 pass as tests with real inputs.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/gunslinger/gunslinger.md`. Its part "Tasks" has this task as `3`, and the sections before it give each rule and each table.
- The task `0760-core-shot` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0760-core-shot/` (the newest folder, `builder-report.md`).
- The task `0761-core-forms` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0761-core-forms/` (the newest folder, `builder-report.md`).

The files of this task: `content/moves.json`, `content/styles.json`, `content/fighters.json`, `tests/content-gunslinger.test.ts` (new), `tests/content*.test.ts`, `docs/GDD.md`, `docs/styles/gunslinger.md`, `src/drivers/scenarios.ts`, `tests/golden/hashes.json`, `docs/styles/EASY.md`, `src/shell/look/hyper-back.ts`, `tests/shell-feel.test.ts`, `tests/shell-skins.test.ts`, `tests/drivers-roster.test.ts`, `tests/drivers-easy.test.ts`, `src/drivers/roster.ts`, `src/drivers/easy.ts`, `src/shell/anim/stances.ts`, `tests/shell-anim-stances.test.ts`, `tests/*.test.ts`, `content/arcade.json`, `tools/planes-data.ts`, `src/shell/anim/shot-looks.ts`, `src/shell/look/beam.ts`, `src/shell/anim/gunslinger-moves.ts`, `src/shell/anim/animate.ts`, `src/shell/move-list.ts`.

The acceptance items, from the design text:

1. `pnpm fb content-check` is clean. The content has 17 fighters and the dummy, 10 styles and 316 moves.
2. The test plays the combos 1 to 5, the air route and the signature test of section 6. Each result line is equal to the event log.
3. If a combo drops, the builder changes a number inside the pattern of section 4. The copy of the design gets the new number and the reason.
4. Each move with a shot in section 4 has its mark. Each `shot_fired` event of the test has a box with the length of section 4.
5. No move name is one of the 186 names of before.
6. Each old golden hash stays.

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
- **The three planes come before this task** (Bruno, 2026-12-29). The design text of this task is older, so use the rules of your `main`: `docs/GDD.md`, `docs/CONTRACT.md` and `src/core/planes.ts`. Up on the stick is the jump, and Down is the crouch. `KeyQ` and `KeyE` change the plane, and no fighter walks in depth. The data has no `depth`, no `depthTmm` and no `walkSpeedZ`. Each box has `reach`: 2 in a hyper, 1 where the design text gives a depth of 0.50 m or more, and 0 for each other box. The grab of a hyper has `reach` 2. Each hit has a `level` by the rule of `tools/planes-data.ts`. In a test, put two fighters on the same plane when the plane is not its subject.
- The three planes read your data. Give each new hit box its true height from the floor, because the height gives the level of the hit. Give each new grab and each new hold its `pull` data, as each grab of the content has it.
- Bruno asked for this style on 2026-12-28: "a gunslinger archetype, gunkatas? the pistols don't use projectiles, but a large muzzle flash indicates the range instead" and "flowy".
- The counts of the acceptance item 1 are the counts of `main` on 2026-12-28 plus this style. Other tasks add moves too. Count from the content of your `main`: its fighters plus 1, its styles plus 1, its moves plus 34.
- A later design gives each style three hypers of chosen kinds. This task makes the three hypers of section 4 as the design text has them.
- The hypers design gives the form of the three hypers of this style: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hypers/HYPERS.md`, section 7.10. If the field `hyperKind` is in the schema of your `main`, write the three hypers in that form: the pair input, the kind and the cost. Use the damage totals of that section, not the totals of the gunslinger text.
- The tests `tests/content-easy-tables.test.ts` and `tests/drivers-easy.test.ts` want an easy table for each style of the content. So the new style needs its table in `content/styles.json` (`docs/styles/EASY.md`, sections 3 and 4). Give its special families to the slots `neutral`, `side`, `up` and `down`, and its three hypers to the slots `neutral`, `side` and `down`. The auto list of the ground can start with combo 1 of the design text. The test plays the ground list on each fighter from three places, so take the longest list that passes it.
- The scenario `easy-keys` plays each style with an easy table, so its golden hashes change with this task. Item 6 of the acceptance is for each other hash. Give the reason in the commit message (CLAUDE.md, rule 6).
- The scenario `easy-keys` plays each entry of each easy table. On 2026-12-28 its length is 13,500 ticks in `src/drivers/scenarios.ts`, and its script needs about 12,800. If your entries make the script longer, raise this length by the ticks that the script needs, and write the two numbers in the report. It is the length of one script, and not a limit of the judge.
- The lead tried this task on 2026-12-29 with a cloned fighter, style and moves, and ran all tests. These old tests need a change, and you own each file. (1) `tests/shell-feel.test.ts`: the table `MAIN_HUES` in `src/shell/look/hyper-back.ts` needs a row for `hare`. While it has the model of the rabbit, its hue is the hue of the rabbit. (2) `tests/drivers-roster.test.ts`: the content has one more kind of player, and the keys 5 and 6 go through one more fighter. (3) `tests/shell-skins.test.ts`: two tests count the loads over the whole list of fighters. (4) `tests/content-roster.test.ts` and `tests/content-leech.test.ts`: the counts. Change only the numbers and the lists. Keep what each test proves.
- Three scenarios play each fighter or each style: `roster`, `species` and `easy-keys`. So their golden hashes change, and no other old hash changes. Item 6 of the acceptance is for each other hash. The script of `roster` needs about 38,600 ticks for 45 pairs, and its length is 40,800. With one more kind of player it plays 50 pairs, so raise its length in `src/drivers/scenarios.ts` by the ticks that it needs. A run needs 300 quiet ticks after its script.
- The body and animation study (tasks `0692` to `0699`) gives tables with one row for each style or species. If `src/shell/anim/stances.ts` is in your `main`, the new style needs a first row there, or the tests of the stances fail. Take the row of the brawler. The task `0765-shell-poses-gunslinger` makes the real row.
- The task `0739-shell-hyper-flash` puts each hyper of the content in one flash test with the real camera (rule L17, limit 2.8 percent of the picture). The hypers of the hare are in that test as soon as they are in the content. Give each one a simple look that passes. The task `0764-shell-flash` makes the final look. Never change the limit.
- The state has version 16 or later: three planes, `reach` on each box, `level` on each hit (`high`, `mid`, `low`, `over`), and guard rules for each level. Give each new hit its `level` and each new box its `reach`, and run `pnpm fb content-check`.
- The counts in the acceptance items come from an older design text. Hypers, beatdowns and slime growth added moves since then. Take the count of your `main` before your change, add your new records, and write both numbers in the report. No old move, fighter or style goes away.
- A new fighter and a new style can change the hash of a run that reads the whole roster. Such a hash changes with `pnpm fb hashes --write`, and the report names each one with its cause. Each other golden hash stays.
- The bodies and stances of the tasks `0692` to `0695` wait for Bruno, so `src/shell/anim/stances.ts` and `src/shell/rig/shapes.ts` can be absent in your `main`. Then do not make them: use the stand pose and the mesh of today, and say so in the report.
- Lead note after `0761-core-forms` (2026-12-31): easy rule 7 of `src/content/check.ts` refuses a follow move of a form in an `auto` list, because no cancel starts such a move. Do not change the rule. Section 8 of the design text says that combo 1 "can be" the auto list. Take only the steps that a cancel starts: normal attacks, and as the last entry a move that `gives` a form, if a cancel can start it. In the form, a plain press of a button starts the follow move of that button by its own input. Add a test with real inputs in the easy mode for that: repeated presses of `A` play the list, and the test shows which move the next press starts. Write the result in the report.
- The state version is 18 now. The section "The forms of a style" in `docs/CONTRACT.md` has the exact rules of the forms. Read it before you write the data.

## Open questions

## Runner report (2026-12-31T13:45:01.705Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261231-104231-verify-373013 (149.5 s, 384.3 CPU s))
- Run folder: runs/task-0762-content-gunslinger/20261231-101415
- Time: 30.8 min. Tokens: 11.39 M.
