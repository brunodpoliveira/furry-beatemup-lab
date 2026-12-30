---
id: 0736-content-easy-special2
title: Third chord - the data of the chord special2 and its check rules
owns:
  - src/content/schema.ts
  - src/content/check.ts
  - content/rules.json
  - tests/helpers/bundle.ts
  - tests/content-easy.test.ts
  - tests/content-easy-tables.test.ts
  - docs/styles/EASY.md
  - tests/*.test.ts
depends: [0705-content-easy-schema, 0707-content-easy-tables, 0825-docs-look, 0728-content-hypers-c]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-easy.test.ts tests/content-easy-tables.test.ts
  - pnpm fb content-check
---

## Goal

The easy data knows a third chord, `special2`, and a second map of four slots. The content check proves the new rules.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/themes/THEMES.md`. Its part "Tasks" has this task as `736`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `src/content/check.ts`, `tests/helpers/bundle.ts`.
- The task `0705-content-easy-schema` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0705-content-easy-schema/` (the newest folder, `builder-report.md`).
- The task `0707-content-easy-tables` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0707-content-easy-tables/` (the newest folder, `builder-report.md`).

The files of this task: `src/content/schema.ts`, `src/content/check.ts`, `content/rules.json`, `tests/helpers/bundle.ts`, `tests/content-easy.test.ts`, `tests/content-easy-tables.test.ts`, `docs/styles/EASY.md`, `tests/*.test.ts`.

The acceptance items, from the design text:

1. The block `easy` of the rules gets a third chord with the name `special2`. `content/rules.json` gives it the buttons `mp` and `mk`.
2. Each part of an easy table can have a map `special2` with the four slots. A part with no such map counts as an empty map.
3. The easy rules 1 and 4 apply to the new map. Easy rule 2 wants the group `special` for each id of the map.
4. Easy rule 3 accepts a special family with an entry in `special` or in `special2`. A hyper family still needs the map `hyper`.
5. A new easy rule 10: no special family has an entry in the two maps. The problem names the family.
6. Easy rule 8 changes. Each chord has two different attack buttons, and `special` and `hyper` share no button.
7. The chord `special2` shares one button at most with each other chord. A test gives it the two buttons of `special`, and the problem comes.
8. Easy rule 9 covers the three chords. A test move with `mp` and `mk` in its input gives the problem.
9. Each message of the rules 1 to 9 stays. Each test of today stays true.
10. No style gets an entry in the new map in this task. The core does not read the chord yet. So no golden hash changes.
11. `docs/styles/EASY.md` gets the chord, the map and the changed rules, as a proposal. It says that a style has eight ground special families at most.
12. `pnpm fb content-check` passes.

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
- The six limits of the design text (section 1) bind this task. Limit 1: each fighter is an adult, and the body type `small` is a short adult with adult proportions. Limit 2: a theme shows in rules, poses, sizes, materials and effects, with no nudity and no sex act. Limit 3: a grab, a hold or an ailment is combat between fighters, and nothing frames it as sexual violence. Limit 4: no real person, and no real animal in a sexual frame. No theme is about a race or an ethnic group. Limit 5: each text has plain, neutral words, with no erotic text and no explicit detail. Limit 6: leave out a part that cannot meet these limits, and say so in the report.
- The design text is long. Read section 1 and these parts: the part "The easy mode and the third chord" of the part "Tasks". Read the notes at the start of the part "Tasks" too. Where another part of the design text and this task differ, this task is right.
- The design text has the facts of 2026-12-28 at 20:00. Many tasks merge before this one, so the code of your `main` can differ from the text. Read the code first, and trust the code when the two differ. Name each fact that you found stale in the report.
- A content that does not use the new key gives the same game as before. So each golden hash stays, if the task text does not say that the state changes. CLAUDE.md, rule 6, is for each hash that changes: the hash and the reason go into the same commit.
- Facts of this task that can be stale: The easy rules 1 to 9, their messages and their tests. On 2026-12-28 the rules have the chord `special` with MP and HP, and the chord `hyper` with MK and HK. The hyper task 0722 can change easy rule 3, so that it skips the parts of a series. Keep that case.
- The builder of `0722-core-hyper-series` asks for two sentences in `docs/styles/EASY.md`, section 3. Rule 1: an entry is not a part of a series. Rule 3: a part of a series is no family of its own. The content check has both rules since that task.

## Open questions

## Runner report (2026-12-30T14:20:54.898Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-111754-verify-598229 (180.4 s, 416.2 CPU s))
- Run folder: runs/task-0736-content-easy-special2/20261230-110717
- Time: 13.6 min. Tokens: 2.47 M.
