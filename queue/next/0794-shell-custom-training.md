---
id: 0794-shell-custom-training
title: Build mode - a custom fighter in the training room
owns:
  - src/shell/custom-store.ts
  - src/shell/main.ts
  - src/shell/hook.ts
  - docs/CONTRACT.md
  - tests/shell-custom-store.test.ts
  - tests/shell-*.test.ts
  - tests/lint-pure-modules.test.ts
depends: [0793-arcade-creator-data]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-custom-store.test.ts tests/lint-pure-modules.test.ts
  - pnpm fb shots --shot large-wolf 'p1=custom-1&custom=biped.wolf.large.brawler&seed=1&skip=30&pause=1&boxes=1' --shot small-rabbit 'p1=custom-1&custom=biped.rabbit.small.brawler&p2=rabbit&seed=1&skip=30&pause=1' --shot bot-large-wolf 'p1=custom-1&custom=biped.wolf.large.brawler&seed=1&bot=1&skip=600&pause=1'
---

## Goal

The training page plays a custom fighter from the URL or from the store of the browser. Then each later task can prove a custom fighter with a picture.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `5`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/shell/hook.ts`, `docs/CONTRACT.md`.
- The task `0793-arcade-creator-data` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0793-arcade-creator-data/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/custom-store.ts` (new), `src/shell/main.ts`, `src/shell/hook.ts`, `docs/CONTRACT.md`, `tests/shell-custom-store.test.ts` (new), `tests/shell-*.test.ts`, `tests/lint-pure-modules.test.ts`.

The acceptance items, from the design text:

- The URL option `custom=biped.wolf.large.brawler` gives the fighter `custom-1`, in memory only. Each more `custom=` gives the next slot.
- With a `custom=` option, the page reads no store.
- With no `custom=` option, the page reads the key `fb.fighters.v1`. The option `store=0` stops this.
- The training page never writes that key.
- `p1=custom-1` and `p2=custom-1` take the custom fighter. The error text for a wrong id lists each custom id too.
- The fighter keys of the training room reach each custom fighter after the stock fighters.
- A bad `custom=` text shows as an error of the page, with the bad part.
- `src/shell/custom-store.ts` reads and writes the record through a store object that the caller gives.
- That module is pure. A lint scan in `tests/lint-pure-modules.test.ts` proves it.
- Tests with a made store prove five cases: a good record, a slot with a bad recipe and a higher version. The two other cases are a text that is not JSON, and no store.
- A slot with a bad recipe stays in the record with no change, and it gives no fighter.
- With a higher version in the store, the module reads no slot and writes none.
- With a text that is not JSON, the write function first copies the text to the key `fb.fighters.bad`.
- The test hook lists the ids of the custom fighters and the numbers of the bad slots.
- Picture `large-wolf`: the large wolf stands next to the dummy, and its body box is taller than the box of the dummy.
- Picture `small-rabbit`: the small rabbit stands next to the stock rabbit. The two have the same head against the body.
- Picture `bot-large-wolf`: the training bot plays the custom fighter, and the page shows no error.
- `docs/CONTRACT.md`, section 7, has the two URL options, the store key and the id prefix `custom-`.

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
- The words of Bruno that this task serves (rulings ledger, round 10): Bruno listed what the hand test did not show, and the list ends with "nor the build mode". The build mode is the character creator.
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its sections 5.5 and 6. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`.
- The hands design keeps the settings under their own store key. The fighters get a third key. Do not put the fighters into the settings record.
- The training page only reads the fighters. The cabinet page writes them in a later task.
- The page can import the creator data and its checks from the cabinet layer.
- No task changes the lint config file. Prove that the new module is pure with a scan in `tests/lint-pure-modules.test.ts`, and ask for the lint row under LEAD-REQUESTS.
- The view shows the model by the species and the body plan of the fighter record. If a custom fighter shows a wrong model, write the cause in the report. The view file is not in this task.
- Look at the picture of the small body. It must read as a short adult (rulings ledger, round 15). If it does not, say so under OPEN.
- For this task only, the lead gives you these lead-only paths: `src/shell/hook.ts`, `docs/CONTRACT.md`.

## Open questions
