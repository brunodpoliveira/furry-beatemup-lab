---
id: 0821-arcade-hud-bars
title: Look - life bars, a meter and a hit counter on the cabinet
owns:
  - src/shell/arcade/screen-model.ts
  - src/shell/arcade/screen-parts.ts
  - src/shell/arcade/screens.ts
  - src/shell/arcade/main.ts
  - arcade.html
  - tests/shell-arcade*.test.ts
depends: [0820-arcade-font-bold, 0717-arcade-setup-step, 0718-arcade-move-list]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm fb arcade --seeds 1..5
  - pnpm fb shots --page arcade.html --shot fight 'skip=1800&store=0&sound=0&bot=1'
---

## Goal

In a fight, the cabinet shows a life bar and a meter for the player, a life bar for the enemy of the last hit, and a hit counter (L24 to L27).

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`. Its part "Tasks" has this task as `12`, and the sections before it give each rule and each table.
- The task `0820-arcade-font-bold` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0820-arcade-font-bold/` (the newest folder, `builder-report.md`).
- The task `0717-arcade-setup-step` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0717-arcade-setup-step/` (the newest folder, `builder-report.md`).
- The task `0718-arcade-move-list` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0718-arcade-move-list/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/arcade/screen-model.ts`, `src/shell/arcade/screen-parts.ts`, `src/shell/arcade/screens.ts`, `src/shell/arcade/main.ts`, `arcade.html`, `tests/shell-arcade*.test.ts`.

The acceptance items, from the design text:

1. A test: the bar of 166 dots shows 166, 83, 1 and 0 dots for full, half, one point and no health.
2. A test: no part of the HUD leaves the picture or covers a text.
3. The hit counter shows from 2 hits, in the bold font.
4. The meter shows three segments and the level as one digit.
5. Pictures of the cabinet: a fight at its start, after a hit, and in a combo of 5 hits.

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
- Other tasks change the same cabinet files (the setup step and the move list of the hands design). Keep each screen and each test of them.
- If the proof picture does not show a fight at tick 1800, find the tick of a fight with the bot player and change the picture step. Say the new tick in the report.
- The acceptance asks for three pictures: the start of a fight, after a hit, and a combo of 5 hits. Take each one and look at it.
- The report of `0718-arcade-move-list` says that no text on the game screen tells the player about the list. So the game screen also shows one small line that says that START opens the moves, for example `START - MOVES`. It touches no other text, and it does not show on the page MOVE LIST, in the attract game and while TIME UP shows. This is a request of the lead, and Bruno did not confirm it.
- The stage is a light city now (task `0819`). On the cabinet page, the small orange words SCORE, TIME and BEST are weak over the orange and pink sky. Give each word of the cabinet a dark outline or a dark band, so that a player reads it over each part of the stage. Prove it with one picture of the cabinet page.

## Open questions

## Runner report (2026-12-29T12:20:35.496Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-091831-verify-1053605 (124.0 s, 315.5 CPU s))
- Run folder: runs/task-0821-arcade-hud-bars/20261229-090318
- Time: 17.3 min. Tokens: 5.01 M.
