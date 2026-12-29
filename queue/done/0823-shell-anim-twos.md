---
id: 0823-shell-anim-twos
title: Look - a body shows a new pose on each second tick
owns:
  - src/shell/view.ts
  - src/shell/anim/pose-clock.ts
  - src/shell/look/settings.ts
  - tests/shell-anim.test.ts
  - tests/shell-look.test.ts
  - src/shell/hook.ts
  - src/shell/main.ts
  - src/shell/arcade/options.ts
  - src/shell/arcade/main.ts
  - tests/shell-input.test.ts
  - tests/shell-arcade.test.ts
depends: [0819-shell-stage-flat]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim.test.ts tests/shell-look.test.ts
  - pnpm fb run training --seed 1
  - pnpm fb shots --shot twos 'p1=fox&p2=dummy&seed=1&bot=1&skip=1352&pause=1'
---

## Goal

A body shows a new pose on each second tick only, and its place still changes on each tick (L21). One setting turns this off.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`. Its part "Tasks" has this task as `14`, and the sections before it give each rule and each table.
- For this task only, the lead gives you this lead-only path: `src/shell/hook.ts`.
- The task `0819-shell-stage-flat` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0819-shell-stage-flat/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/view.ts`, `src/shell/anim/pose-clock.ts` (new), `src/shell/look/settings.ts`, `tests/shell-anim.test.ts`, `tests/shell-look.test.ts`, `src/shell/hook.ts`, `src/shell/main.ts`, `src/shell/arcade/options.ts`, `src/shell/arcade/main.ts`, `tests/shell-input.test.ts`, `tests/shell-arcade.test.ts`.

The acceptance items, from the design text:

1. A test: the pose at tick 2k + 1 of a move is the pose at tick 2k.
2. A test: the first pose of a new move shows on its first tick. A hit shows on its tick.
3. A test: the pose stays in a freeze and in a hit stop.
4. No outcome changes: `pnpm fb replay` of one run gives the same hash.
5. A still picture cannot prove this rule. The report says how Bruno turns it on and off to see it.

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
- Bruno asked for three fixed planes in place of the free depth, after the other tasks (2026-12-28). So put two fighters at the same `z` in a test when the depth is not its subject. Write no new test that expects a `depth` number, if the task does not ask for one.
- Bruno wrote on 2026-12-28 about the look: "it is too sauceless", and he asked for "bold colors, shadows" and high energy, as the sprite art of the arcade tag fighters has. The design text has the measured rules for this.
- The operating word of Bruno for the whole game is "high-energy" (round 15). When two ways obey the rules of the design text, take the louder one: larger shapes, stronger poses, harder contrast.
- Read the notes at the start of the part "Tasks" of the design text: they are for each task. The test pictures in `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/sheets/` and `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/proto/` show the aim.
- Do not open the folder `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/refs/`. Its pictures are for the study only, and a builder does not need them. The rules of the sections 2 and 6 of the design text have each fact.
- This task changes only how the shell draws. The core, the content and the drivers stay the same, and no golden hash changes.
- A tick number of the design text is from the `main` of 2026-12-28 at 17:00. Other tasks change the bot, so the same moment can have another tick in your `main`. Find it in the `events.jsonl` of `pnpm fb run training --seed 1`, and give each new number in the report.
- Each new file of the shell needs a row in `docs/CONTRACT.md`, section 7. That file is lead-only: write the request under LEAD-REQUESTS.
- `src/shell/anim/pose-clock.ts` is in a pure folder of the shell: no `three`, no DOM, no clock.
- Rule 9 of CLAUDE.md: animation never decides an outcome. This task changes only which pose the view shows. The core gets no new input.
- The game has three speeds if the hands design is in your `main` (60, 72 and 84 ticks in a second). The rule counts ticks of the core, so it is the same at each speed. Say in the report how it looks at each speed, if you can see it.
- Bruno must see this rule in motion. Say in the report how he turns it on and off: the setting, and the URL option if task 3 made one for it.
- The setting is in `src/shell/look/settings.ts`, as the dot of task `0812`. It also has an option in the address, `twos=0`, on the two pages. Read how `0812` added `dot=`: `src/shell/hook.ts` reads it, and `tests/shell-input.test.ts` compares all options.

## Open questions

## Runner report (2026-12-29T13:35:35.499Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-103219-verify-1112958 (196.2 s, 353.0 CPU s))
- Run folder: runs/task-0823-shell-anim-twos/20261229-100531
- Time: 30.1 min. Tokens: 6.77 M.
