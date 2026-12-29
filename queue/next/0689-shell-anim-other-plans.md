---
id: 0689-shell-anim-other-plans
title: Bodies and motion - the stance, the idle and the hits of the feral, the ooze and the tendril
owns:
  - src/shell/anim/quad-statuses.ts
  - src/shell/anim/quad-animate.ts
  - src/shell/anim/slime-statuses.ts
  - src/shell/anim/slime-animate.ts
  - src/shell/anim/tentacle-statuses.ts
  - src/shell/anim/tentacle-animate.ts
  - src/shell/rig/registry.ts
  - tests/shell-anim-quad.test.ts
  - tests/shell-anim-slime.test.ts
  - tests/shell-anim-tentacle.test.ts
depends: [0699-shell-anim-falls, 0729-shell-hyper-poses-a, 0730-shell-hyper-poses-b]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim-quad.test.ts tests/shell-anim-slime.test.ts tests/shell-anim-tentacle.test.ts
  - pnpm fb shots --shot quad 'p1=quad&p2=dummy&seed=1&skip=30&pause=1' --shot slime 'p1=slime&p2=dummy&seed=1&skip=30&pause=1' --shot tentacle 'p1=tentacle&p2=dummy&seed=1&skip=30&pause=1'
---

## Goal

The feral, the ooze and the tendril get their stance, their idle and their hit poses (rules A8, A9 and A28).

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/anim/ANIM.md`. Its part "Tasks" has this task as `11`, and the sections before it give each rule and each table.
- The task `0699-shell-anim-falls` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0699-shell-anim-falls/` (the newest folder, `builder-report.md`).
- The task `0729-shell-hyper-poses-a` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0729-shell-hyper-poses-a/` (the newest folder, `builder-report.md`).
- The task `0730-shell-hyper-poses-b` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0730-shell-hyper-poses-b/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/anim/quad-statuses.ts`, `src/shell/anim/quad-animate.ts`, `src/shell/anim/slime-statuses.ts`, `src/shell/anim/slime-animate.ts`, `src/shell/anim/tentacle-statuses.ts`, `src/shell/anim/tentacle-animate.ts`, `src/shell/rig/registry.ts`, `tests/shell-anim-quad.test.ts`, `tests/shell-anim-slime.test.ts`, `tests/shell-anim-tentacle.test.ts`.

The acceptance items, from the design text:

- A test: the idle of each plan has the loop time of table A9, and an even number of ticks.
- A test: the slime keeps its volume in each frame, with an error of 5 percent or less.
- A test: a hit to the high, the middle and the low part gives three different poses, for each plan.
- A test: the first pose of a hit is the strongest one, and it stays for the hit stop.
- The clip tests of the reach pass with no change.
- Pictures: three ticks of each idle and the three hit poses of each plan, in one sheet.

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
- The prototype has nothing for these three body plans. All values are estimates.
- The task 1124 adds statuses to the quadruped later.
- The three plans have samplers of their own. If one of them cannot do a rule, say which one and why, and do the rest.
- The three samplers have a sway of 60 frames (`SWAY_FRAMES`, `SLIME_SWAY_FRAMES`, `TENTACLE_SWAY_FRAMES`). The tests want a loop that is a multiple of it, or the sway 0. The loops of table A9 for the feral (44) and the ooze (36) need the sway 0.
- The core, the content and the golden hashes do not change. If a hash changes, stop and find the cause.
- Each fighter is an adult with adult proportions and behavior. No pose has a sexual frame. Copy no pose, name or drawing of another game.
- Look at each picture before you describe it. A pose that a test accepts and that looks broken is not done.
- The numbers of the design text are from `main` of 2026-12-29, between 09:22 and 10:42. Trust the code of your `main` when the two differ, and name each stale fact in the report.

## Open questions
