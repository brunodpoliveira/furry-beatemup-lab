---
id: 0810-shell-look-tones
title: Look - four flat tones with a hue shift in the toon material
owns:
  - src/shell/rig/toon.ts
  - src/shell/rig/tones.ts
  - tests/shell-rig-tones.test.ts
depends: []
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-rig-tones.test.ts
  - pnpm fb shots --shot fox 'p1=fox&p2=dummy&seed=1&skip=30&pause=1'
  - pnpm fb perf --seconds 10 --query 'p1=fox&p2=wolf&seed=1'
---

## Goal

The toon material shows each color as four flat tones with a hue shift (L1 to L8). A pure module holds the numbers, so a test checks each one.

## Acceptance

Start:

- This is the third run of the task. The first run made the complete work, and its verify is CLEAN. It ended as `partial` only because its shell refused `python3`. The second run passed each item, and then a proof picture of the runner failed: the graphics card had no free memory. The lead repaired that: the page now draws on the processor when the card is in use. The lead measured item 5 on its picture `fox.png`: a mean saturation of 63 percent, and 100 percent for the light dots. So item 5 passes.
- Start from `main`, and bring back the three files of the first run. They are in the commit `0e06720` of this repo: `git show 0e06720:src/shell/rig/tones.ts`, `git show 0e06720:src/shell/rig/toon.ts` and `git show 0e06720:tests/shell-rig-tones.test.ts`. Write each file with the same text. Do not design the work again.
- Its report is `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0810-shell-look-tones/20261229-020437/builder-report.md`. Check that `git diff 0e06720 -- src/shell/rig tests/shell-rig-tones.test.ts` is empty, and then run the proofs again: verify, the pictures and `fb perf`.
- The pictures of all 17 fighters of the first run are in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0810-shell-look-tones/shots/`, in the folders `20261229-021829-shots-833449` and `20261229-021712-shots-832473`. They show the same code. So name them in the report for item 4, and take only the pictures of the fox and of the flash again.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`. Its part "Tasks" has this task as `1`, and the sections before it give each rule and each table.

The files of this task: `src/shell/rig/toon.ts`, `src/shell/rig/tones.ts` (new), `tests/shell-rig-tones.test.ts` (new).

The acceptance items, from the design text:

1. A test gives the four tones of orange, white, grey, blue and dark brown. It checks each number of L2 to L5.
2. One table of numbers feeds the pure function and the shader text. A test proves it.
3. The flash of a hit still shows as one flat color.
4. Pictures of the 16 models in idle (`p1=<id>&skip=30&pause=1`). The report lists each one.
5. `fighter_stats.py` on the fox: mean saturation of 55 percent or more (now 47). The value of its light dots is 90 percent or more (now 71).
6. `pnpm fb perf --seconds 10` is CLEAN, or its p95 is below 16.7 ms.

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
- Your shell refuses `python3`, so use the same measurements in TypeScript: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/tools/measure.ts`, with no other command before it on the line. `stats full FILES...` is `stats.py` (a whole frame). `fighter FILE x0,y0,x1,y1 0.27` is `fighter_stats.py` (one body, the box in dots). `edge FILE row INDEX FROM TO` or `edge FILE col INDEX FROM TO` is `edge.py` (a line). The lead compared them with the Python scripts on real pictures: the numbers are the same. If your shell refuses this command too, write the path of the picture and the box in the report: the lead measures it, and the task is not `partial` for that reason.
- The frame budget does not change: `pnpm fb perf` must be CLEAN.
- `src/shell/rig/tones.ts` is in a pure folder of the shell: no `three`, no DOM, no clock. `src/shell/rig/toon.ts` is not pure, and it can use `three`.
- The design text says 16 models. Your `main` can have more fighters. Take a picture of each fighter id of `content/fighters.json`.

## Open questions

## Runner report (2026-12-29T06:43:15.759Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-033928-verify-868812 (226.5 s, 350.9 CPU s))
- Run folder: runs/task-0810-shell-look-tones/20261229-032527
- Time: 17.8 min. Tokens: 1.77 M.
