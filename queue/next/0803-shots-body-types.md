---
id: 0803-shots-body-types
title: Build mode - a sheet of each model in each body type
owns:
  - docs/creator/BODY-TYPES.md
depends: [0802-shell-creator-screens]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm fb shots --shot small-wolf 'p1=custom-1&custom=biped.wolf.small.brawler&seed=1&skip=30&pause=1&boxes=1' --shot large-wolf 'p1=custom-1&custom=biped.wolf.large.brawler&seed=1&skip=30&pause=1&boxes=1'
---

## Goal

One document shows each model of the build mode in each of its body types. It lists the faults of each picture. The lead and Bruno then know which pairs need art work.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `14`, and the sections before it give each rule and each table.
- The task `0802-shell-creator-screens` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0802-shell-creator-screens/` (the newest folder, `builder-report.md`).

The files of this task: `docs/creator/BODY-TYPES.md` (new).

The acceptance items, from the design text:

- The builder makes one picture for each pair of a model and a body type that the build mode offers.
- With the content of 2026-12-28, that is 42 pictures: 24 of bipeds, 9 of quadrupeds, 3 of slimes and 6 of tentacle creatures.
- Each picture comes from `pnpm fb shots` with a `custom=` option. The fighter stands next to the dummy, with its boxes.
- The builder looks at each picture. `docs/creator/BODY-TYPES.md` has one table row for each one.
- A row has the model, the body type, the run folder and the faults.
- A fault is one of these: a wrong tail, wrong clothes, or a limb that is too thick or too thin. A foot under the floor and a body outside its box are faults too.
- The document says for each small body if it has the proportions of its normal body.
- The document lists each model that reads as a child in a picture. Each fighter must read as an adult.
- The document has the mark "Proposal, not confirmed by Bruno". It has no picture file: the pictures stay in the run folders.
- The task changes no code and no data. Each fault goes to the lead under OPEN.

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
- A limit of the lead for the whole project (rulings ledger, round 15): each fighter is an adult. A body type changes the size only. No option gives a child-like body, a child-like face or the behavior of a child. List each model that reads as a child in a picture. Do not judge by the size: the small body is a short adult.
- Start no job of the paid art service. A fault of a model is a note for the lead.
- Bruno wants models with more style (rulings ledger, round 15). A later study looks at them, and this document gives it facts.
- The look tasks change the picture. Say in the document which look your `main` has.
- `pnpm fb shots` takes more than one `--shot` option in one call. Use one call for each body plan, and name each run folder in the document.
- A call for the training page also makes the standard pictures. The option `--only` with a name that no standard picture has leaves them out.
- Your `main` can have more models than the design text counts, for example the hare. Then the count of pictures is larger.

## Open questions
