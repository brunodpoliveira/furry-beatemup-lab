---
id: 0727-content-hypers-b
title: Hypers - hyper 2 and hyper 3 of the tendril, the bruiser and the grappler
owns:
  - content/moves.json
  - content/styles.json
  - tests/content-tendril.test.ts
  - tests/content-bruiser.test.ts
  - tests/content-grappler.test.ts
  - src/shell/anim/tentacle-moves.ts
  - src/shell/anim/bruiser-moves.ts
  - src/shell/anim/grappler-moves.ts
  - tests/shell-anim-tentacle.test.ts
  - tests/shell-anim-bruiser.test.ts
  - tests/shell-anim-grappler.test.ts
  - src/drivers/scenarios.ts
  - docs/GDD.md
  - docs/styles/bruiser.md
  - docs/styles/grappler.md
  - tests/golden/hashes.json
  - tests/*.test.ts
  - src/shell/anim/shot-looks.ts
  - content/arcade.json
  - docs/styles/EASY.md
depends: [0726-content-hypers-a]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-tendril.test.ts tests/content-bruiser.test.ts tests/content-grappler.test.ts tests/shell-anim-tentacle.test.ts tests/shell-anim-bruiser.test.ts tests/shell-anim-grappler.test.ts
  - pnpm fb content-check
  - pnpm fb run training-keys-tentacle --seeds 1..3
  - pnpm fb run training-keys-dragon --seeds 1..3
  - pnpm fb run training-keys-bear --seeds 1..3
---

## Goal

The three styles get hyper 2 and hyper 3 as data, with the numbers of the sections 7.4 to 7.6. The grappler gets its cancels into a hyper.

## Acceptance

Start:

- This is the second run of the task. The six hypers of the first run work and its verify was CLEAN. The builder stopped for one item only: the full ground combo of the grappler with Sawmill spin takes 245 ticks, and the judge permits 240.
- Bring that work back with one command: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/bring_back.ts 1651dfb`. It writes the files of that commit, and it names each file that has a newer change in `main`.
- Read the report of the first run: the newest `builder-report.md` in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0727-content-hypers-b/`, from 2026-12-30 08:18.
- Correct `docs/styles/EASY.md`: add the six new hypers to the easy tables (`side` and `down`), and correct the line that says which styles have hyper 2 and hyper 3.
- Do not build the hypers again. Take the pictures of the six hypers one more time and look at each one. Then run each proof command, make the commit, and write a full new report for all items.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hypers/HYPERS.md`. Its part "Tasks" has this task as `8`, and the sections before it give each rule and each table.
- The task `0726-content-hypers-a` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0726-content-hypers-a/` (the newest folder, `builder-report.md`).

The files of this task: `content/moves.json`, `content/styles.json`, `tests/content-tendril.test.ts`, `tests/content-bruiser.test.ts`, `tests/content-grappler.test.ts`, `src/shell/anim/tentacle-moves.ts`, `src/shell/anim/bruiser-moves.ts`, `src/shell/anim/grappler-moves.ts`, `tests/shell-anim-tentacle.test.ts`, `tests/shell-anim-bruiser.test.ts`, `tests/shell-anim-grappler.test.ts`, `src/drivers/scenarios.ts`, `docs/GDD.md`, `docs/styles/bruiser.md`, `docs/styles/grappler.md`, `tests/golden/hashes.json`, `tests/*.test.ts`, `src/shell/anim/shot-looks.ts`, `content/arcade.json`, `docs/styles/EASY.md`.

The acceptance items, from the design text:

- The first five items of task 7, for these three styles.
- A light hit on the dragon in Caldera vent does not end the beam.
- All three hits of Summit collapse connect on a dummy that stands at 0.6 m.
- The ring of Summit collapse hits a target 3.5 m behind the dragon. The same target at the top of a jump takes no hit.
- Cordwood stack connects on a standing quadruped.
- The dragon shows the full ground combo with Caldera vent, and its `cannot` entry goes away.
- The grappler keeps its `cannot` entry, with the measured cause (decision of the lead, 2026-12-30: the first run proved that the full form cannot fit in 240 ticks with the numbers of the design). The bot shows the two shorter forms, as in `main`. Change no limit of the judge, no driver and no number of Long haul or Sawmill spin. The question stays open for Bruno: name it under OPEN, not under QUESTIONS.
- The status of each new hyper is under 240 ticks, and not longer than the ticks of section 7.11 plus 10.
- `pnpm fb run training-keys-tentacle --seeds 1..3` and the same for `dragon` and `bear` are clean.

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
- The three planes read your data. Give each new hit box its true height from the floor, because the height gives the level of the hit. Give each new grab and each new hold its `pull` data, as each grab of the content has it.
- Bruno wrote on 2026-12-28: each fighter has access to three hypers. Some are beatdowns (a rush that stops when it does not connect or when the enemy guards, and a flurry after a hit), some are grabs, some are large beams, and some are martial hypers. He also wrote that he cannot start a hyper by hand.
- Other tasks change `tests/golden/hashes.json` too. Write only the hashes of the runs that your change alters, and name each one in the commit message.
- A content task cannot add a move with no clip: the clip tests ask for one. Make a first clip for each new id from the key poses of a similar move of the style. A later task makes the real clip.
- The acceptance says "The first five items of task 7". Read them in the design text, in the task `content-hypers-a`.
- If a style has an easy table in `content/styles.json`, give the new hypers to the slots `side` and `down` of its `hyper` map.
- The scenario `easy-keys` plays each entry of each easy table. On 2026-12-28 its length is 13,500 ticks in `src/drivers/scenarios.ts`, and its script needs about 12,800. If your entries make the script longer, raise this length by the ticks that the script needs, and write the two numbers in the report. It is the length of one script, and not a limit of the judge.
- The lead tried more hypers on 2026-12-29 with cloned moves, and ran all tests. Old tests broke in `tests/drivers-*.test.ts` (keys, training, holds, roster, styles), `tests/arcade-run.test.ts`, `tests/shell-arcade-*.test.ts` (hud, moves, setup), `tests/shell-move-list.test.ts` and the tests of the clips. The causes were a longer script than the fixed `ticks` of a test, a count, a list of rows, or a seed of a bot. So the list `owns` has `tests/*.test.ts`. Change an old test only where your change breaks it, and keep the rule that it tests. Name each such file in the report.
- Each hit box and each grab of a hyper has `reach: 2` in the content: a hyper touches all three planes. A box of a move has no `depth` since the task `1104-content-drop-depth`. Each hit also has a level since `1119-content-levels`: read the script `tools/planes-data.ts` and the check of your `main`.
- The script cannot calculate a reach any more: write `reach` in the data by hand. A new move with `reach: 1` also needs its id in the list `WIDE` of `tests/content.test.ts`.

## Open questions

## Runner report (2026-12-30T11:34:24.258Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-083147-verify-553301 (156.4 s, 367.8 CPU s))
- Run folder: runs/task-0727-content-hypers-b/20261230-082035
- Time: 13.8 min. Tokens: 4.32 M.
