---
id: 0790-content-small-body
title: Build mode - the body type small replaces the old name, with adult proportions
owns:
  - src/content/schema.ts
  - tests/helpers/bundle.ts
  - docs/PROJECT.md
  - README.md
  - content/rules.json
  - src/shell/rig/skeleton.ts
  - tests/*.test.ts
  - docs/GDD.md
  - docs/styles/ROSTER.md
depends: [0700-tests-speed]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm fb content-check
  - pnpm exec vitest run tests/determinism.test.ts tests/shell-rig.test.ts tests/shell-rig-quad.test.ts tests/content-roster.test.ts tests/core-armor.test.ts
---

## Goal

The body type `small` replaces the value `cub` in the data, the schema, the shell, the tests and the docs. The small body is a short adult with the proportions of the normal body.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `1`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `tests/helpers/bundle.ts`, `docs/PROJECT.md`, `README.md`.
- The task `0700-tests-speed` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0700-tests-speed/` (the newest folder, `builder-report.md`).

The files of this task: `src/content/schema.ts`, `tests/helpers/bundle.ts`, `docs/PROJECT.md`, `README.md`, `content/rules.json`, `src/shell/rig/skeleton.ts`, `tests/*.test.ts`, `docs/GDD.md`, `docs/styles/ROSTER.md`.

The acceptance items, from the design text:

- `BODY_TYPES` in `src/content/schema.ts` is `small`, `normal`, `large`.
- `content/rules.json` has the key `small` in `hit.armor` and in `bodyScalePermille`, with the old values: no armor, and 750.
- In `src/shell/rig/skeleton.ts`, the row `small` of `BODIES` has the values of the row `normal`. The body box gives the size.
- A test holds one rule for each row of `BODIES`. Against the torso, the head is not larger than on the normal body.
- The same test holds a second rule. Against the torso, the arms and the legs are not shorter by more than 10 percent.
- A test proves that the standing pose of the small body has the joint places of the normal body.
- The search `grep -rniw cub src content tests docs README.md` prints only lines of the rulings ledger and of files outside the list `owns`.
- The report lists each file that the search found before the change, and each file outside the list.
- `docs/GDD.md` says that each fighter is an adult, and that the small body is a short adult.
- No golden hash changes, because no stock fighter has this body type. The determinism test passes with the old golden file.
- `pnpm fb content-check` prints CLEAN.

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
- The lead gave the name `small` to the first body type on 2026-12-28 (rulings ledger, round 15). It is a short adult: the proportions of the normal body at a smaller scale. The name is a proposal until Bruno confirms it.
- A limit of the lead for the whole project (rulings ledger, round 15): each fighter is an adult. A body type changes the size only. No option gives a child-like body, a child-like face or the behavior of a child.
- Never change the rulings ledger. It holds the words of Bruno, and they stay as written.
- Old tests hold the old shape of the small body. Examples are the leg length and the hips height in the rig tests. Replace such a check by the new rule: the small body has the joint places of the normal body. This is a change of a rule on purpose, so say it in the report.
- The box scale 750 and the empty armor list keep their values. Only the name of the key changes.
- This task changes no golden hash and no file of the core, because no stock fighter has this body type. If a hash changes, stop and write the cause in the report.
- Search again before the commit. Other tasks merged after the design text, and one of them can name the old value. If the search finds it in a file outside the list `owns`, name the file under LEAD-REQUESTS.
- The lab code keeps the old row and the old name. It is lead-only reference code, and the lead decides.
- The old design text of the creator says `cub` in each place. Do not change that file.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `tests/helpers/bundle.ts`, `docs/PROJECT.md`, `README.md`.

## Open questions
