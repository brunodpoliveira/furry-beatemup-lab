---
id: 0692-shell-anim-clip-tools
title: Bodies and motion - a key pose can jump, sit some ticks before the contact, and stretch a limb
owns:
  - src/shell/rig/sampler.ts
  - src/shell/rig/model.ts
  - src/shell/anim/clip.ts
  - src/shell/anim/pose.ts
  - src/shell/anim/ground.ts
  - tests/shell-anim-tools.test.ts
  - tests/shell-anim.test.ts
  - tests/shell-rig.test.ts
  - docs/CONTRACT.md
depends: [0825-docs-look, 1123-shell-training-planes]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim-tools.test.ts tests/shell-anim.test.ts tests/shell-rig.test.ts
  - pnpm fb shots --shot stand 'p1=fox&p2=dummy&seed=1&skip=30&pause=1'
---

## Goal

A key pose can jump with no motion before it, can sit some ticks before the contact, and can stretch or enlarge one limb.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/anim/ANIM.md`. Its part "Tasks" has this task as `1`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `docs/CONTRACT.md`.
- The task `0825-docs-look` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0825-docs-look/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/rig/sampler.ts`, `src/shell/rig/model.ts`, `src/shell/anim/clip.ts`, `src/shell/anim/pose.ts`, `src/shell/anim/ground.ts`, `tests/shell-anim-tools.test.ts` (new), `tests/shell-anim.test.ts`, `tests/shell-rig.test.ts`, `docs/CONTRACT.md`.

The acceptance items, from the design text:

- A test: a key with the ease `step` shows its pose on each tick after the key before it. The first tick after frame 0 shows it.
- A test: a key at `at: 1, ticks: -2` of the startup is 2 ticks before the first active frame, for each startup from 3 to 29.
- A test: a pose with `size: { forearmL: [1.3, 0.8] }` gives these two values in the sample. Between two keys, the size goes from one to the other. A pose with no `size` gives an empty size.
- A test: with a stretched forearm, the paw is at the end of the longer forearm, and the scale of the paw is 1.
- A test: `feet(left, right)` puts each ankle 0.005 m or less from its point, if the leg is long enough.
- The key poses of now do not change. A test compares the samples of `jab`, `roundhouse` and `fox-fire-l` with stored numbers, on 5 ticks each.
- The test "have 4 to 8 different key poses" becomes "4 to 10", because a wind-up, a fast drawing and an overshoot are three more poses. The report names this change.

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
- This task comes before 0729, 0730 and 0731, because the hyper poses need these tools.
- The size of a limb changes only the vertices of that limb. Its children keep their size, and they move to its new end. The patch does this with the inverse matrix of the bone.
- Bruno did not answer question 3 (stretch) yet. The tools are necessary for each answer, because the paw grows at the contact in all three.
- This task has `docs/CONTRACT.md` in its list only for the rows of its new shell files in section 7.
- The core, the content and the golden hashes do not change. If a hash changes, stop and find the cause.
- Each fighter is an adult with adult proportions and behavior. No pose has a sexual frame. Copy no pose, name or drawing of another game.
- Look at each picture before you describe it. A pose that a test accepts and that looks broken is not done.
- The numbers of the design text are from `main` of 2026-12-29, between 09:22 and 10:42. Trust the code of your `main` when the two differ, and name each stale fact in the report.

## Open questions
