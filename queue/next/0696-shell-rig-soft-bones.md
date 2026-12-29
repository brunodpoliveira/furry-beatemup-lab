---
id: 0696-shell-rig-soft-bones
title: Bodies and motion - the tails and the ears of the biped files move
owns:
  - src/shell/rig/soft-bones.ts
  - src/shell/rig/model.ts
  - src/shell/rig/registry.ts
  - src/shell/rig/sampler.ts
  - tests/shell-rig-soft.test.ts
  - tests/shell-rig.test.ts
  - docs/CONTRACT.md
depends: [0693-shell-rig-shapes, 0731-shell-hyper-poses-c]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-rig-soft.test.ts tests/shell-rig.test.ts
  - pnpm fb perf --seconds 10 --query 'p1=fox&p2=sergal&seed=1'
  - pnpm fb shots --shot fox 'p1=fox&p2=dummy&seed=1&skip=30&pause=1' --shot wolf 'p1=wolf&p2=dummy&seed=1&skip=30&pause=1' --shot dragon 'p1=dragon&p2=dummy&seed=1&skip=30&pause=1'
---

## Goal

The tails and the ears of the biped files move (rules A32 to A36).

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/anim/ANIM.md`. Its part "Tasks" has this task as `3`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `docs/CONTRACT.md`.
- The task `0693-shell-rig-shapes` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0693-shell-rig-shapes/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/rig/soft-bones.ts` (new), `src/shell/rig/model.ts`, `src/shell/rig/registry.ts`, `src/shell/rig/sampler.ts`, `tests/shell-rig-soft.test.ts` (new), `tests/shell-rig.test.ts`, `docs/CONTRACT.md`.

The acceptance items, from the design text:

- `SOFT_PARTS` has the tails of fox, sergal, wolf, tiger, dragon and protogen, and the ears of each biped species that has ears.
- A test: for each vertex, the weights have a sum of 1, and at most 4 bones move it.
- A test with a small mesh of its own: a leg vertex next to the tail keeps the weights of its file.
- A test: the direction of an ear at tick t is the direction of the head at tick t - 3, plus the swing of 1.4.
- Pictures: each species in its idle, on two ticks with the tail on its two sides. No triangle goes from a leg to a tail.
- Pictures: the dragon with the wings. If the wings need a bone, the report gives the points for a later task.
- `pnpm fb perf` runs before and after the change. The report gives the two frame times.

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
- The files are not changed. The bones are made when the file loads.
- The patch has the points of the fox tail, the fox ears and the sergal tail. Measure the points of the other files from their vertices.
- In the first version of the patch, vertices of the calf moved with the tail. The line `behind` in the table keeps them out. Test each species for this fault.
- The frame time of the new bones was not measured. Give the two numbers of `pnpm fb perf`.
- This task has `docs/CONTRACT.md` in its list only for the rows of its new shell files in section 7.
- The core, the content and the golden hashes do not change. If a hash changes, stop and find the cause.
- Each fighter is an adult with adult proportions and behavior. No pose has a sexual frame. Copy no pose, name or drawing of another game.
- Look at each picture before you describe it. A pose that a test accepts and that looks broken is not done.
- The numbers of the design text are from `main` of 2026-12-29, between 09:22 and 10:42. Trust the code of your `main` when the two differ, and name each stale fact in the report.

## Open questions
