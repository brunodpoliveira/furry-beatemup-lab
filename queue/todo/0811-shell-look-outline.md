---
id: 0811-shell-look-outline
title: Look - an outline in the deep tone with a width in dots
owns:
  - src/shell/rig/toon.ts
  - src/shell/rig/model.ts
  - src/shell/rig/quad-model.ts
  - src/shell/rig/slime-model.ts
  - src/shell/rig/tentacle-model.ts
  - src/shell/rig/mesh-file.ts
  - tests/shell-rig*.test.ts
depends: [0810-shell-look-tones]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm fb shots --shot fox 'p1=fox&p2=quad&seed=1&skip=30&pause=1'
  - pnpm fb shots --shot slime 'p1=slime&p2=tentacle&seed=1&skip=30&pause=1'
---

## Goal

The outline takes the deep tone of the color under it (L9). Its width is a count of dots, and it is the same for each body plan.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`. Its part "Tasks" has this task as `2`, and the sections before it give each rule and each table.
- The task `0810-shell-look-tones` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0810-shell-look-tones/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/rig/toon.ts`, `src/shell/rig/model.ts`, `src/shell/rig/quad-model.ts`, `src/shell/rig/slime-model.ts`, `src/shell/rig/tentacle-model.ts`, `src/shell/rig/mesh-file.ts`, `tests/shell-rig*.test.ts`.

The acceptance items, from the design text:

1. The width does not change with the distance of the camera or with the size of a body.
2. Pictures of one fighter of each body plan. `edge.py` gives the width at three places: each is 1 to 2 dots.
3. A slime at its smallest size and at its largest size has the same line width.
4. A body with one flat color gets the deep tone of that color.
5. A test checks the color of the line for five base colors.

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
- In task 0715, three CLEAN runs had a picture with a scene that is cut or 2 times too large. The cause is not known. If you see it, make the picture again and say so in the report.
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
- The measure scripts are `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/tools/stats.py` (a whole frame), `fighter_stats.py` (one body) and `edge.py` (a line). Run each one with `python3` and the full path.
- If the slime growth is in your `main` (the mass steps of a slime), use its smallest and its largest step for acceptance item 3. If it is not, use the swell of a devour.

## Open questions
