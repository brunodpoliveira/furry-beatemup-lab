---
id: 0988-content-taunt
title: Themes - one taunt for each style, the data
owns:
  - content/moves.json
  - content/styles.json
  - tests/content*.test.ts
  - src/shell/anim/moves.ts
  - src/shell/anim/*-moves.ts
  - tests/shell-anim*.test.ts
  - tests/shell-move-list.test.ts
  - tests/drivers*.test.ts
  - src/drivers/scenarios.ts
  - tests/golden/hashes.json
  - docs/GDD.md
  - docs/styles/EASY.md
depends: [0900-content-theme-keys, 0979-driver-theme-keys-second, 0729-shell-hyper-poses-a, 0730-shell-hyper-poses-b, 0731-shell-hyper-poses-c, 0762-content-gunslinger, 0765-shell-poses-gunslinger]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-move-list.test.ts
  - pnpm fb content-check
  - pnpm fb run training-keys --seeds 1..20
  - pnpm fb run roster --seeds 1..10
---

## Goal

Each style gets one taunt: a move with no hit that gives a small damage buff when it ends.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/themes/THEMES.md`. Its part "Tasks" has this task as `89`, and the sections before it give each rule and each table.
- The task `0900-content-theme-keys` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0900-content-theme-keys/` (the newest folder, `builder-report.md`).
- The task `0979-driver-theme-keys-second` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0979-driver-theme-keys-second/` (the newest folder, `builder-report.md`).
- The task `0729-shell-hyper-poses-a` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0729-shell-hyper-poses-a/` (the newest folder, `builder-report.md`).
- The task `0730-shell-hyper-poses-b` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0730-shell-hyper-poses-b/` (the newest folder, `builder-report.md`).
- The task `0731-shell-hyper-poses-c` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0731-shell-hyper-poses-c/` (the newest folder, `builder-report.md`).
- The task `0762-content-gunslinger` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0762-content-gunslinger/` (the newest folder, `builder-report.md`).
- The task `0765-shell-poses-gunslinger` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0765-shell-poses-gunslinger/` (the newest folder, `builder-report.md`).

The files of this task: `content/moves.json`, `content/styles.json`, `tests/content*.test.ts`, `src/shell/anim/moves.ts`, `src/shell/anim/*-moves.ts`, `tests/shell-anim*.test.ts`, `tests/shell-move-list.test.ts`, `tests/drivers*.test.ts`, `src/drivers/scenarios.ts`, `tests/golden/hashes.json`, `docs/GDD.md`, `docs/styles/EASY.md`.

The acceptance items, from the design text:

1. One new record in each style of `main`, with the id `taunt-` and the id of the style. The group is `command`, and the type is `self`.
2. The input is LP with HP and no motion. The name is "Taunt", and `theme` is `power`.
3. Frames: 49/1/6. The buff starts on the active frame: a damage of 1,100 permille for 300 ticks.
4. A test: a hit on the fighter in the startup stops the taunt, and no buff starts.
5. LP with HP is no chord of the easy rules, and no other move of a style has this input. The content check proves it.
6. Each new id has a first clip of 4 to 8 key poses. The move list of each style has one new row.
7. `pnpm fb content-check` passes. The key bot of each style shows the taunt, or one `cannot` entry gives the cause.
8. Each changed golden hash is in the commit, with the reason in the commit message (rule 6).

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
- The six limits of the design text (section 1) bind this task. Limit 1: each fighter is an adult, and the body type `small` is a short adult with adult proportions. Limit 2: a theme shows in rules, poses, sizes, materials and effects, with no nudity and no sex act. Limit 3: a grab, a hold or an ailment is combat between fighters, and nothing frames it as sexual violence. Limit 4: no real person, and no real animal in a sexual frame. No theme is about a race or an ethnic group. Limit 5: each text has plain, neutral words, with no erotic text and no explicit detail. Limit 6: leave out a part that cannot meet these limits, and say so in the report.
- The design text is long. Read section 1 and these parts: card C27 in section 5.3. Read the notes at the start of the part "Tasks" too. Where another part of the design text and this task differ, this task is right.
- The design text has the facts of 2026-12-28 at 20:00. Many tasks merge before this one, so the code of your `main` can differ from the text. Read the code first, and trust the code when the two differ. Name each fact that you found stale in the report.
- A new move in a style, or a new rule value on a move, changes golden hashes. CLAUDE.md, rule 6: update each changed hash with `pnpm fb hashes --write` in the same commit. Write the reason in the commit message. Name each scenario with a new hash in the report.
- A content task cannot add a move with no clip. The clip tests ask for one clip for each move of a style. Make a first clip for each new id from the key poses of a similar move of the style. The look task of the move makes the real clip.
- The move list gets one row for the family. A name has 16 letters or fewer, because the cabinet list has a name column of 16 letters.
- The task text gives lengths in metres and times in ticks. The data has tenths of a millimetre (CLAUDE.md, rule 7). A speed or a launch value has the unit of the same key in the moves of your `main`. Each number is a first value: tune it only if a proof of the task needs it, and say so.
- Facts of this task that can be stale: The styles of `main`: nine on 2026-12-28, and the gunslinger pack adds one. The easy chords are MP with HP, MK with HK and MP with MK. The throw is LP with LK. On that day the core asks for each button of an input. So two buttons with no motion work as the throw does. A normal can have a cancel into the group `command`. Check what the combo bots do with a command move that has no hit.

## Open questions
