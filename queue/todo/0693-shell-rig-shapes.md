---
id: 0693-shell-rig-shapes
title: Bodies and motion - each biped species has its own proportions
owns:
  - src/shell/rig/shapes.ts
  - src/shell/rig/skeleton.ts
  - src/shell/rig/model.ts
  - src/shell/rig/registry.ts
  - src/shell/view.ts
  - src/shell/anim/animate.ts
  - src/shell/anim/bruiser-moves.ts
  - src/shell/anim/grappler-moves.ts
  - src/shell/anim/shadow-moves.ts
  - src/shell/anim/beamtech-moves.ts
  - src/shell/anim/leech-moves.ts
  - tests/shell-rig-shapes.test.ts
  - tests/shell-rig.test.ts
  - tests/shell-anim.test.ts
  - tests/shell-anim-bruiser.test.ts
  - tests/shell-anim-grappler.test.ts
  - tests/shell-anim-shadow.test.ts
  - tests/shell-anim-beamtech.test.ts
  - tests/shell-anim-leech.test.ts
  - docs/CONTRACT.md
depends: [0692-shell-anim-clip-tools]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-rig-shapes.test.ts tests/shell-rig.test.ts tests/shell-anim.test.ts tests/shell-anim-bruiser.test.ts tests/shell-anim-grappler.test.ts tests/shell-anim-shadow.test.ts tests/shell-anim-beamtech.test.ts tests/shell-anim-leech.test.ts
  - pnpm fb shots --shot fox 'p1=fox&p2=dummy&seed=1&skip=30&pause=1&boxes=1' --shot bear 'p1=bear&p2=dummy&seed=1&skip=30&pause=1&boxes=1' --shot sergal 'p1=sergal&p2=dummy&seed=1&skip=30&pause=1&boxes=1'
---

## Goal

Each biped species has its own proportions, and the page shows them (rules A1 to A7).

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/anim/ANIM.md`. Its part "Tasks" has this task as `2`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `docs/CONTRACT.md`.
- The task `0692-shell-anim-clip-tools` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0692-shell-anim-clip-tools/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/rig/shapes.ts` (new), `src/shell/rig/skeleton.ts`, `src/shell/rig/model.ts`, `src/shell/rig/registry.ts`, `src/shell/view.ts`, `src/shell/anim/animate.ts`, `src/shell/anim/bruiser-moves.ts`, `src/shell/anim/grappler-moves.ts`, `src/shell/anim/shadow-moves.ts`, `src/shell/anim/beamtech-moves.ts`, `src/shell/anim/leech-moves.ts`, `tests/shell-rig-shapes.test.ts` (new), `tests/shell-rig.test.ts`, `tests/shell-anim.test.ts`, `tests/shell-anim-bruiser.test.ts`, `tests/shell-anim-grappler.test.ts`, `tests/shell-anim-shadow.test.ts`, `tests/shell-anim-beamtech.test.ts`, `tests/shell-anim-leech.test.ts`, `docs/CONTRACT.md`.

The acceptance items, from the design text:

- `SHAPES` has the eight biped species of table A4.
- A test reads the table. Each value is in the range of rule A6, and each head is 0.92 to 1.15.
- A test: each body is 6 heads high or more, for each species and each body type.
- A test: the core imports nothing from `shapes.ts`, and the hashes of `tests/golden/hashes.json` do not change.
- The clip tests of the six biped styles pass with the shape of the fighter of each style.
- Pictures: each biped fighter in the standing pose, before and after, on the same place. The report names each part where the skin breaks, and the task lowers that value.
- Pictures with `boxes=1` of the fox and the bear: the trunk of each fighter is in its body box.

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
- This task comes before 0729, 0730 and 0731, because the reach of each pose depends on the length of the arm and the leg.
- The values of fox, bear, sergal, wolf, dragon and protogen were on the page. The values of tiger and rabbit are estimates: look at the two, and lower a value that breaks the skin.
- With the shapes of the patch, eight clip tests fail. Four come from the longer arm and leg: the three strengths of `bough-breaker`, and the hyper of the shadow. Four come from the larger hand and foot: the paw on the floor in `beacon-pillar-l`, the start and the end of the flight of the beamtech, and the limb of the leech in its hit box. Repair the clip, or lower the value of the species. Do not relax the test.
- The waiting task 1006 (body builds) uses the same girth table later. Keep the table easy to multiply.
- `src/shell/view.ts` has many tasks in the queue. Change only the lines that choose the body.
- This task has `docs/CONTRACT.md` in its list only for the rows of its new shell files in section 7.
- The core, the content and the golden hashes do not change. If a hash changes, stop and find the cause.
- Each fighter is an adult with adult proportions and behavior. No pose has a sexual frame. Copy no pose, name or drawing of another game.
- Look at each picture before you describe it. A pose that a test accepts and that looks broken is not done.
- The numbers of the design text are from `main` of 2026-12-29, between 09:22 and 10:42. Trust the code of your `main` when the two differ, and name each stale fact in the report.

## Open questions
