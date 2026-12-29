---
id: 0686-shell-anim-strikes-brawler
title: Bodies and motion - the normal moves and the special moves of the brawler
owns:
  - src/shell/anim/moves.ts
  - src/shell/anim/pose-clock.ts
  - src/shell/main.ts
  - src/shell/arcade/main.ts
  - tests/shell-anim-strikes.test.ts
  - tests/shell-anim.test.ts
  - docs/CONTRACT.md
depends: [0692-shell-anim-clip-tools, 0694-shell-anim-stances, 0729-shell-hyper-poses-a, 0731-shell-hyper-poses-c]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim-strikes.test.ts tests/shell-anim.test.ts
  - pnpm fb shots --shot strike 'p1=fox&p2=dummy&seed=1&bot=1&skip=1352&pause=1'
---

## Goal

Each normal move and special move of the brawler obeys the rules A15 to A24 and A26.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/anim/ANIM.md`. Its part "Tasks" has this task as `8`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `docs/CONTRACT.md`.
- The task `0692-shell-anim-clip-tools` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0692-shell-anim-clip-tools/` (the newest folder, `builder-report.md`).
- The task `0694-shell-anim-stances` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0694-shell-anim-stances/` (the newest folder, `builder-report.md`).
- The task `0729-shell-hyper-poses-a` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0729-shell-hyper-poses-a/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/anim/moves.ts`, `src/shell/anim/pose-clock.ts`, `src/shell/main.ts`, `src/shell/arcade/main.ts`, `tests/shell-anim-strikes.test.ts` (new), `tests/shell-anim.test.ts`, `docs/CONTRACT.md`.

The acceptance items, from the design text:

- The new test reads the frame data of each move and checks these items. It takes the style as a parameter, so the tasks 9 and 10 use it too.
- Frame 1 shows the wind-up: the limb is 0.15 m or more from its place in the stance.
- The path of the limb before the contact has the value of rule A17 for its strength.
- The tip of the limb obeys rule A19 on the first active frame.
- The fast drawing has the stretch of rule A20, and no other frame has it.
- On the first active frame, the limb has the size of rule A21.
- In the active frames, the hips and the tip move 0.03 m or less. A move that travels has its own row in the test, with the reason.
- No two moves have the same contact pose: one joint is 0.10 m or more away.
- A test of the clock: the pose of the first active frame shows on its tick, with a hit and with a miss. The drawing before it shows for 2 ticks.
- Pictures: the wind-up, the fast drawing, the contact and the overshoot of each move, in one sheet.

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
- The clips of the hypers belong to task 0729. Do not change them.
- The patch has the jab, the cross, the roundhouse and the three strengths of the fox fire. The first version of them went 0.39 to 0.58 m past the hit box. Rule A19 comes from this fault, so write its test first.
- The pose clock counts from frame 1 of a move. 94 of the 216 moves with a hit window have an even first active frame, and the roundhouse is one. When such a strike misses, its contact drawing comes 1 tick late. Let the count start one tick later for these moves. The test `shows the pose of tick 2k on tick 2k + 1` of `tests/shell-anim.test.ts` changes with it.
- Tiger and rabbit have the style `brawler` too. The reach test must pass with their shapes.
- This task has `docs/CONTRACT.md` in its list only for the rows of its new shell files in section 7.
- The core, the content and the golden hashes do not change. If a hash changes, stop and find the cause.
- Each fighter is an adult with adult proportions and behavior. No pose has a sexual frame. Copy no pose, name or drawing of another game.
- Look at each picture before you describe it. A pose that a test accepts and that looks broken is not done.
- The numbers of the design text are from `main` of 2026-12-29, between 09:22 and 10:42. Trust the code of your `main` when the two differ, and name each stale fact in the report.

## Open questions
