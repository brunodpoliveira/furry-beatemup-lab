---
id: 0960-shell-thimble-ray-look
title: Themes - Thimble Ray, the look
owns:
  - src/shell/anim/beamtech-moves.ts
  - tests/shell-anim-beamtech.test.ts
  - src/shell/anim/theme-looks.ts
  - tests/shell-theme-looks.test.ts
  - src/shell/anim/shot-looks.ts
  - tests/shell-anim-shots.test.ts
  - src/shell/look/beam.ts
  - src/shell/effects.ts
  - src/shell/look/fx-shapes.ts
  - src/shell/view.ts
  - src/shell/feel.ts
  - src/shell/sound-cues.ts
  - tests/shell-effects.test.ts
  - tests/shell-feel.test.ts
  - tests/shell-sound.test.ts
depends: [0906-shell-theme-word, 0908-arcade-theme-plain, 0911-shell-throw-lift, 0945-shell-ailment-cue, 0959-content-thimble-ray, 0816-shell-fx-styles, 0747-shell-mass-scale, 0817-shell-fx-beam]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim-beamtech.test.ts tests/shell-theme-looks.test.ts tests/shell-anim-shots.test.ts tests/shell-effects.test.ts tests/shell-feel.test.ts tests/shell-sound.test.ts
  - pnpm fb shots --shot stand 'p1=protogen&p2=dummy&seed=1&skip=30&pause=1'
---

## Goal

Thimble Ray shows a cone of rings, and a target that shrinks with a pop. The plain form shows the glow of the ailment cue.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/themes/THEMES.md`. Its part "Tasks" has this task as `61`, and the sections before it give each rule and each table.
- The task `0906-shell-theme-word` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0906-shell-theme-word/` (the newest folder, `builder-report.md`).
- The task `0908-arcade-theme-plain` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0908-arcade-theme-plain/` (the newest folder, `builder-report.md`).
- The task `0911-shell-throw-lift` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0911-shell-throw-lift/` (the newest folder, `builder-report.md`).
- The task `0945-shell-ailment-cue` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0945-shell-ailment-cue/` (the newest folder, `builder-report.md`).
- The task `0959-content-thimble-ray` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0959-content-thimble-ray/` (the newest folder, `builder-report.md`).
- The task `0816-shell-fx-styles` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0816-shell-fx-styles/` (the newest folder, `builder-report.md`).
- The task `0747-shell-mass-scale` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0747-shell-mass-scale/` (the newest folder, `builder-report.md`).
- The task `0817-shell-fx-beam` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0817-shell-fx-beam/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/anim/beamtech-moves.ts`, `tests/shell-anim-beamtech.test.ts`, `src/shell/anim/theme-looks.ts`, `tests/shell-theme-looks.test.ts`, `src/shell/anim/shot-looks.ts`, `tests/shell-anim-shots.test.ts`, `src/shell/look/beam.ts`, `src/shell/effects.ts`, `src/shell/look/fx-shapes.ts`, `src/shell/view.ts`, `src/shell/feel.ts`, `src/shell/sound-cues.ts`, `tests/shell-effects.test.ts`, `tests/shell-feel.test.ts`, `tests/shell-sound.test.ts`.

The acceptance items, from the design text:

1. The real clip of each record has 4 to 8 key poses. The ray is a cone of rings that get smaller toward the target.
2. Theme form: the target shrinks in 12 ticks with a pop. The figure follows its body box, and the whole figure scales by one value.
3. A large arrow in the color of the target points at the small body for the time of the ailment.
4. The screen shows the word SHRUNK at `ailment_started`. At the end, the figure pops back in 12 ticks.
5. Plain form: the glow and the clock of the ailment cue. The figure keeps its size, because the plain content has a scale of 1,000.
6. A test: a throw on the small target picks the `lift` set of the throws.
7. Two pictures of the same tick: the theme form, and the plain form with `plain=size`. The report describes each one after the builder looks at it.
8. A test of the look table: the entry of the move has both forms. The look changes no box and no result (rule 9).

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
- The design text is long. Read section 1 and these parts: card C03 in section 5.3, and section 7.3. Read the notes at the start of the part "Tasks" too. Where another part of the design text and this task differ, this task is right.
- This task has one more test for each picture, each pose and each sound. A person who does not know the theme sees a cartoon attack and no more.
- The rulings, round 23 (canon): a clear cue. Each theme special has a named look, a pose and a screen word. Only a hyper and a Closing Look make the theme the center of the picture. So a special gets no close view and no freeze of its own.
- The operating word of Bruno for the whole game is "high-energy" (round 15). When two ways obey the rules of the design text, take the louder one: larger shapes, stronger poses, harder contrast.
- The design text has the facts of 2026-12-28 at 20:00. Many tasks merge before this one, so the code of your `main` can differ from the text. Read the code first, and trust the code when the two differ. Name each fact that you found stale in the report.
- This task changes only what the shell draws and plays. The core, the rules of the content and the drivers stay the same. So no golden hash changes. If one changes, stop and find the cause.
- A theme look obeys the switch of its group. Read it with the code of the task `0905-shell-theme-switch`. With the group off, the move shows its plain form, and no theme word shows.
- For a picture of one moment, find its tick in the `events.jsonl` of `pnpm fb run <scenario> --seed 1`. Then use `bot=1` with `skip=<tick>` and `pause=1`, or `--play` steps with the keys of the input. Make the picture of the plain form at the same tick with the option `plain`.
- The look table and the pose table of the themes are pure modules in the folder of the clips. A module with `three` or with the DOM goes into the folder of the look modules. A table of the shell can have a move id as its key. A rule of the core cannot.
- Facts of this task that can be stale: The file names of the look pack, the form of a clip table, and the tick of each moment. The page bot can play another script than the scenario of the style.

## Open questions
