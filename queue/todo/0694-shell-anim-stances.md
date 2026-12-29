---
id: 0694-shell-anim-stances
title: Bodies and motion - each biped style has its own stance and idle
owns:
  - src/shell/anim/stances.ts
  - src/shell/anim/animate.ts
  - src/shell/anim/pose.ts
  - src/shell/anim/moves.ts
  - src/shell/anim/bruiser-moves.ts
  - src/shell/anim/grappler-moves.ts
  - src/shell/anim/shadow-moves.ts
  - src/shell/anim/beamtech-moves.ts
  - src/shell/anim/leech-moves.ts
  - tests/shell-anim-stances.test.ts
  - tests/shell-anim.test.ts
  - tests/shell-anim-bruiser.test.ts
  - tests/shell-anim-grappler.test.ts
  - tests/shell-anim-shadow.test.ts
  - tests/shell-anim-beamtech.test.ts
  - tests/shell-anim-leech.test.ts
  - tests/shell-anim-shots.test.ts
  - docs/CONTRACT.md
depends: [0693-shell-rig-shapes]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim-stances.test.ts tests/shell-anim.test.ts tests/shell-anim-bruiser.test.ts tests/shell-anim-grappler.test.ts tests/shell-anim-shadow.test.ts tests/shell-anim-beamtech.test.ts tests/shell-anim-leech.test.ts tests/shell-anim-shots.test.ts
  - pnpm fb shots --shot fox 'p1=fox&p2=dummy&seed=1&skip=30&pause=1' --shot bear 'p1=bear&p2=dummy&seed=1&skip=30&pause=1' --shot sergal 'p1=sergal&p2=dummy&seed=1&skip=30&pause=1' --shot dragon 'p1=dragon&p2=dummy&seed=1&skip=30&pause=1' --shot protogen 'p1=protogen&p2=dummy&seed=1&skip=30&pause=1' --shot wolf 'p1=wolf&p2=dummy&seed=1&skip=30&pause=1'
---

## Goal

Each of the six biped styles has its own stance and idle (rules A9 to A11).

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/anim/ANIM.md`. Its part "Tasks" has this task as `4`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `docs/CONTRACT.md`.
- The task `0693-shell-rig-shapes` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0693-shell-rig-shapes/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/anim/stances.ts` (new), `src/shell/anim/animate.ts`, `src/shell/anim/pose.ts`, `src/shell/anim/moves.ts`, `src/shell/anim/bruiser-moves.ts`, `src/shell/anim/grappler-moves.ts`, `src/shell/anim/shadow-moves.ts`, `src/shell/anim/beamtech-moves.ts`, `src/shell/anim/leech-moves.ts`, `tests/shell-anim-stances.test.ts` (new), `tests/shell-anim.test.ts`, `tests/shell-anim-bruiser.test.ts`, `tests/shell-anim-grappler.test.ts`, `tests/shell-anim-shadow.test.ts`, `tests/shell-anim-beamtech.test.ts`, `tests/shell-anim-leech.test.ts`, `tests/shell-anim-shots.test.ts`, `docs/CONTRACT.md`.

The acceptance items, from the design text:

- A test checks each limit of table A10, for each style and each frame of its idle.
- A test: the six stances are different. For each two styles, one joint is 0.15 m or more away.
- A test: each move of a style starts and ends in the stance of that style.
- A test: no two styles have the same loop time, and each loop is an even number from 32 to 64.
- A test: a wolf with the style `grappler` has the stance of the style `grappler`.
- Pictures: each of the six fighters, three ticks of its idle, in one sheet.
- A sheet of the six outlines in one flat color. The report gives the shared area of each pair (rule A7).

## Notes

- This task has the merge marker of Bruno (2026-12-29): its branch goes to `main` when the builder, the critic and verify pass.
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
- Bruno wrote about the bodies and the motion: "we'll also need more stylized/high energy references for the 3d models, they're too stock/generic, as well as for the animations [...] the operating word here is high-energy".
- Working test code is in `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/anim/prototype.patch`. It is an example, not a base: read it, take what obeys the tests, and write the tests first. The films and sheets in `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/anim/img/` show the aim.
- This task comes before 0729, 0730 and 0731, because each hyper starts and ends in the stance.
- The stance belongs to the style, and not to the species or to the fighter. The build mode gives any style to any species.
- All six stances of the patch were on the page. Table A9 has their numbers, and `roster.png` shows them.
- The key poses `P()` and `R()` with no argument mean "the stance". The patch puts the stance of the style in their place, so most clips need no change.
- With the stances of the patch, two hold tests of the leech fail by 0.01 to 0.03 m (`sheepskin-l` and `rag-shake`), because the middle of the feet moves by 0.05 m. Repair the clips of the holds, and do not relax the test.
- One test of `tests/shell-anim-shots.test.ts` wants the same object for a lent move and for the move of the fox. The stance of the style makes a copy of the motion. Change this test to compare the key poses.
- The poses on twos belong to `src/shell/anim/pose-clock.ts` (task 0823). The pose module gives a pose for each tick, and it has no twos of its own.
- This task has `docs/CONTRACT.md` in its list only for the rows of its new shell files in section 7.
- The core, the content and the golden hashes do not change. If a hash changes, stop and find the cause.
- Each fighter is an adult with adult proportions and behavior. No pose has a sexual frame. Copy no pose, name or drawing of another game.
- Look at each picture before you describe it. A pose that a test accepts and that looks broken is not done.
- The numbers of the design text are from `main` of 2026-12-29, between 09:22 and 10:42. Trust the code of your `main` when the two differ, and name each stale fact in the report.

## Open questions
