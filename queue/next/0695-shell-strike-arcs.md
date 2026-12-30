---
id: 0695-shell-strike-arcs
title: Bodies and motion - one flat arc along the path of a strong strike
owns:
  - src/shell/anim/arcs.ts
  - src/shell/arc-mesh.ts
  - src/shell/rig/registry.ts
  - tests/shell-anim-arcs.test.ts
  - docs/CONTRACT.md
depends: [0693-shell-rig-shapes, 0824-arcade-service-look]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim-arcs.test.ts
  - pnpm exec vitest run tests/shell-anim-arcs.test.ts tests/lint-pure-modules.test.ts
  - pnpm fb perf --seconds 10 --query 'p1=fox&p2=bear&seed=1&bot=1'
  - pnpm fb shots --shot arc 'p1=fox&p2=dummy&seed=1&bot=1&skip=1352&pause=1'
---

## Goal

A medium, a heavy, a special and a hyper strike show one flat arc along the path of the limb (rule A25, and rule L22 of the look study).

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/anim/ANIM.md`. Its part "Tasks" has this task as `12`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `docs/CONTRACT.md`.
- The task `0693-shell-rig-shapes` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0693-shell-rig-shapes/` (the newest folder, `builder-report.md`).
- The task `0824-arcade-service-look` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0824-arcade-service-look/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/anim/arcs.ts` (new), `src/shell/arc-mesh.ts` (new), `src/shell/rig/registry.ts`, `tests/shell-anim-arcs.test.ts` (new), `docs/CONTRACT.md`.

The acceptance items, from the design text:

- A test: a light strike, a shot, a beam and a grab give no arc.
- A test: the arc is there from 2 ticks before each hit window to its last frame, and on no other frame.
- A test: on the first active frame, the end of the arc is 0.02 m or less from the tip of the limb.
- A test: in the active frames, the arc gets shorter on each second tick, and it never gets longer.
- A test: if the path comes 0.3 m or less from the head, the arc is behind the body.
- A test: a path of the tip under 0.5 m gives no arc. The report names these strikes.
- A test: a straight arc is 1.2 m long or less. The picture of the log swing of the bear shows its chest.
- A test: the arc is the same for the same state. It keeps no memory, so a replay gives the same picture.
- The flash rule L17 stays: the arc does not change its color.
- Pictures: the first active frame and the third active frame of one heavy strike of each biped style, in one sheet.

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
- Rule L22 of `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md` asks for this arc. No other task of the queue builds it.
- The patch draws the arc for the biped plan only. With the clips of now, 97 of the 108 biped strikes that are medium or stronger get an arc, and 11 have a path that is too short. The other body plans need the names of their own tips. If their sampler gives a tip, add them. If not, say so in the report.
- The arc is a child of the figure, so the mirror of the facing and the size of the body are correct with no more code.
- This task has `docs/CONTRACT.md` in its list only for the rows of its new shell files in section 7.
- The core, the content and the golden hashes do not change. If a hash changes, stop and find the cause.
- Each fighter is an adult with adult proportions and behavior. No pose has a sexual frame. Copy no pose, name or drawing of another game.
- Look at each picture before you describe it. A pose that a test accepts and that looks broken is not done.
- The numbers of the design text are from `main` of 2026-12-29, between 09:22 and 10:42. Trust the code of your `main` when the two differ, and name each stale fact in the report.
- The flash limit (rule L17) counts the arc too: it has a white core. The limit is 3 large flashes in one second on the real page. A hit gets its large flash from `getsFlash` in `src/shell/feel.ts`, at most 3 in 64 ticks. The lead counted the prototype with arcs on 2026-12-29: 3, 3, 1 and 1 flashes in these cases, the same as with no arc. If a case goes above 3, the arc of a strike whose hit gets no flash has no white core. Count on the page, 3 or fewer in each case: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/tools/flash-page.ts 'p1=fox&p2=dummy&seed=1&bot=1&from=1530&ticks=72' 'p1=sergal&p2=dummy&seed=1&bot=1&from=2132&ticks=76' 'p1=dragon&p2=dummy&seed=1&bot=1&from=2230&ticks=110' 'p1=bear&p2=dummy&seed=1&bot=1&from=820&ticks=140'`.

## Open questions
