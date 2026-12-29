---
id: 0786-shell-hit-flash
title: Look - a fast combo obeys the flash limit, and a beam does not make the picture vibrate
owns:
  - src/shell/feel.ts
  - src/shell/effects.ts
  - src/shell/look/fx-shapes.ts
  - tests/shell-feel.test.ts
  - tests/shell-effects.test.ts
depends: [0785-shell-beam-flash]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-feel.test.ts tests/shell-effects.test.ts
  - pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/tools/flash-page.ts 'p1=fox&p2=dummy&seed=1&bot=1&from=1530&ticks=72' 'p1=quad&p2=dummy&seed=1&bot=1&from=715&ticks=80' 'p1=bear&p2=dummy&seed=1&bot=1&from=820&ticks=140' 'p1=fox&p2=dummy&seed=1&bot=1&from=1160&ticks=120' 'p1=protogen&p2=dummy&seed=1&bot=1&from=120&ticks=110'
---

## Goal

A fast combo is loud and safe. The strong hits get the large white flash, and at most 3 large flashes come in one second (rule L17). A beam pushes the picture one time and holds it. It does not make the picture vibrate.

## This is the second run

The first run did almost all of the work. Its commit is `5f28458` (the lead keeps it as `refs/lead/0786-first`). The critic failed it for one point. Do this:

1. Bring the five files back from that commit: `git show 5f28458:<path>` gives each file. The files are `src/shell/feel.ts`, `src/shell/effects.ts`, `src/shell/look/fx-shapes.ts`, `tests/shell-feel.test.ts` and `tests/shell-effects.test.ts`. Then `git diff 5f28458 -- <the five files>` is empty.
2. Repair the open point. In a fast series of one move, for example the bramble frenzy of the quad with a hit each 5 ticks, a hit gets a white body 15 ticks after the last flash. But its star is small and has no white first drawing, because the flag `repeat` wins over the flash decision in `isSmall` and in `fxSize`.
   - One decision counts for one blow. A blow with a flash has the white body and the full star with its white first drawing, also when `repeat` is true. A blow with no flash has the small star, and the body keeps its tones.
   - A beam is the one exception. Its star burns with one size and one angle (task `0785`), and only the body gets the later flashes.
3. Add a test for that series: for each hit of the bramble frenzy, the body flash, the white first drawing and the full size are all there, or none of them is there. The test has at least one hit with `repeat` that gets a flash.
4. The smaller dust is for a fall only. The dust of a landing, a jump, a dash and a bounce has the size and the growth of `main`, if the five cases of the tool still pass. If a case does not pass, keep the smaller dust and write the number in the report.
5. Run the tool on its five cases again. Each case has 3 large flashes or fewer.
6. Change nothing else. The report says what is new in this run.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read rule L17 and the line after it in the design text: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`.
- Read the head of the tool `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/tools/flash-page.ts`. It plays the real page tick by tick and counts the large flashes. A large flash is 25 percent or more of a field of 10 degrees that gets lighter together, or darker together. It needs 10 to 25 s for one case.
- Read the trial of the lead: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/flash-try.patch`. It is a trial and not the final code. Its switches `old` and `noflash` must not go into the game.

What the lead measured on the real page on 2026-12-29:

| Case | Large flashes in the worst second (limit 3) | Cause |
|---|---|---|
| Dash kicks of the fox, tick 1530 | 4 | 4 hits in 54 ticks, each with a white body and a full star |
| Dash kicks with the trial | 4 | The 4th star is small, but the dust cloud of the fall is large and light |
| Bramble frenzy of the quad, tick 715 | 4 in one count, 3 in another | Fast hits with full stars |
| Beam of the fox and beam of the protogen | 3 or fewer | No fault in this count |

A second fault: a beam hits each 3 ticks, and each hit starts the shake again. So the picture moves to both sides by about 0.1 m, 20 times in one second, for the whole beam. The web rule counts each edge that moves by more than 0.1 degree. With the shake, 74 to 84 percent of the worst field flashes more than 3 times. With `shake=0`, it is far less.

The acceptance items:

1. One body gets at most 3 full flashes in each 60 ticks. A full flash is a white body with a white first drawing of the star. A heavy, special or hyper hit gets a full flash when the last one is 12 ticks old or older. A light or medium hit gets one only when the last one is 40 ticks old or older. The numbers are in one table in `feel.ts`.
2. Each other hit has a small star: no white first drawing, and about 0.6 of the size. The body keeps its tones. The player still sees each hit.
3. The tool of the proof line gives 3 large flashes or fewer for each of its five cases. If the dust cloud of a fall adds a flash, change its size, its growth or its light tone. Do not remove it.
4. In a beam, the first hit gives one move of the picture in the direction of the blow, and the picture comes back slowly. The later hits give no new move. The body in the beam leans away from the beam by about 0.04 m, and it stays there while the beam hits.
5. The shake of a normal hit stays as it is. Bruno decides about it later.
6. Tests with the real `feel` and the real cues, with no browser:
   - Four strong hits with 18 ticks between them: at most 3 full flashes, and the first hit has one.
   - A chain of light, medium, heavy and launcher with 12 ticks between them: the heavy hit and the launcher have full flashes.
   - A beam of 17 hits: the picture and the body change their side at most one time. With `shake=0`, nothing moves.
7. The report has the output of the tool, and two pictures: the third and the fourth hit of the dash kicks (ticks 1573 and 1592, `p1=fox&p2=dummy&seed=1&bot=1`).

## Notes

- The lead made this task on 2026-12-29. It has a merge marker by the word of Bruno for that night (`docs/RULINGS.md`, round 28).
- Never make the limit of the tool or of the old tests weaker. If a case cannot meet the limit, stop and write the number in the report.
- The ticks of the cases are for `main` at `4158b59`. If a later task moves the combos of the bot, find the new ticks and write them in the report.
- Each number of the look is a proposal that Bruno did not confirm.
- Change only the files of the list `owns`. If the task needs one more file, write it under LEAD-REQUESTS and do not change it.
- An old test in a file of `owns` can fail because of your change. Repair that test so that it still tests its own rule, and say the change in the report.
- Never weaken an old test, and never change a golden hash that the task does not name.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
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
- A tick number of the design text is from the `main` of 2026-12-28 at 17:00. Other tasks change the bot, so the same moment can have another tick in your `main`. Find it in the `events.jsonl` of `pnpm fb run training --seed 1`, and give each new number in the report.

## Open questions

## Runner report (2026-12-29T12:03:17.061Z)

- Result: FAILED
- Reason: the critic failed it: Acceptance items 1 and 2 are not met for fast hits of one move: in Bramble frenzy (hits each 5 ticks) the hyper hit 15 ticks after the last flash gets a white body but a small star with no white first drawing, because `repeat` overrides the flash decision in `isSmall` and `fxSize`, and no test covers it.
- Run folder: runs/task-0786-shell-hit-flash/20261229-084628
- Time: 16.8 min. Tokens: 3.70 M.
- The branch task/0786-shell-hit-flash stays for review.

## Runner report (2026-12-29T12:34:18.498Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-093202-verify-1059829 (135.4 s, 325.2 CPU s))
- Run folder: runs/task-0786-shell-hit-flash/20261229-092036
- Time: 13.7 min. Tokens: 2.06 M.
