---
id: 1122-shell-level-signs
title: Lanes - the signs of a low hit and of an overhead
owns:
  - src/shell/effects.ts
  - src/shell/sound-cues.ts
  - src/shell/hud.ts
  - src/shell/look/levels.ts
  - tests/shell-look-levels.test.ts
  - tests/shell-sound.test.ts
  - tests/shell-hud.test.ts
  - src/shell/look/fx-shapes.ts
  - tests/shell-effects.test.ts
depends: [1121-core-guard-levels]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-look-levels.test.ts tests/shell-sound.test.ts tests/shell-hud.test.ts tests/shell-effects.test.ts
  - pnpm fb shots --shot low-mark 'p1=fox&p2=dummy&seed=1&skip=30' --play 'down:ArrowRight wait:2 tap:KeyC wait:6'
  - pnpm fb shots --shot over-mark 'p1=fox&p2=dummy&seed=1&skip=30' --play 'tap:ArrowUp wait:14 tap:KeyC wait:4'
  - pnpm fb shots --shot guard-failed 'p1=fox&p2=dummy&seed=1&skip=30' --play 'tap:Digit3 wait:5 down:ArrowRight wait:40 up:ArrowRight tap:KeyZ wait:12'
  - pnpm fb perf --seconds 10 --query 'p1=fox&p2=wolf&seed=1'
---

## Goal

The player sees and hears each low hit and each overhead before it hits, and it learns why a guard failed. The rules are S24 to S32 of section 8.6.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `23`, and the sections before it give each rule and each table.
- The task `1121-core-guard-levels` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1121-core-guard-levels/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/effects.ts`, `src/shell/sound-cues.ts`, `src/shell/hud.ts`, `src/shell/look/levels.ts` (new), `tests/shell-look-levels.test.ts` (new), `tests/shell-sound.test.ts`, `tests/shell-hud.test.ts`, `src/shell/look/fx-shapes.ts`, `tests/shell-effects.test.ts`.

The acceptance items, from the design text:

1. A move with a `low` hit shows the low mark: one flat wedge on the floor at the feet of its fighter. The wedge points at the facing.
2. A move with an `over` hit shows the overhead mark: one flat wedge above the head of its fighter. The wedge points down. An air normal shows it.
3. A mark shows from the first startup tick to the last active tick of the move. It follows the frame of the move, so a hit stop does not end it.
4. A mark is 0.5 m wide. It has three tones and no transparent tone. It changes on each second tick, and it ends small with no fade.
5. The low mark has a cold tone, and the overhead mark has a warm tone. A test proves that the two marks differ in place and in form, not only in tone.
6. The first startup tick of such a move gives one short sound: a low tone for a low hit, and a high tone for an overhead.
7. The move of a fighter that a person of this page controls gives no such sound.
8. `guard_failed` shows one word over the target for 30 ticks: `LOW` or `OVERHEAD`. The mark of that level shows beside the word. One sound comes with it.
9. Each mark covers less than 1 percent of the picture. No mark alters the tone of the stage. A test: 6 marks in 60 ticks give no cue for a large flash.
10. The training HUD shows `guard` or `low guard` for a fighter that guards.
11. `src/shell/look/levels.ts` is pure. It gives the mark of a move from its data: `low`, `over` or none.
12. Each sound is our own, made by the sound code of the shell. No sample of another game.
13. Pictures: the fox in the startup of its sweep with the low mark, the fox in an air normal with the overhead mark, and the dummy after a failed guard with the word `LOW`.
14. `pnpm fb perf` is CLEAN. No golden hash changes.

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
- Bruno asked for this change on 2026-12-28 (rulings ledger, round 18), and he answered five questions about it on the same day (round 24). Section 1.2 of the design text has his words and each canon point.
- Bruno answered the two questions of the design text with the first way, (a) (round 26 of the ledger). An attack from the air beats the crouch guard. The launcher stays on forward + HP, and the sweep stays on forward + HK. Each other rule and each number of the design text is a proposal that Bruno did not confirm. The part "Questions for Bruno" also has a list of open points. This task builds the choice that each open point names.
- Read the notes at the start of the part "Tasks" of the design text: they are for each task. The table "The facts that can be stale" names each fact that you must take from your `main`.
- The design text is from 2026-12-28, and about 200 tasks merge before the first task of its list. When a fact of the text is not true in your `main`, use the fact of your `main`, and say the difference in the report.
- Use our own terms: plane, plane change, band, reach, wide move, level, high hit, overhead, stand guard, crouch guard, low body, crouch normal, shove. Known games have rules of this kind. Take no term, no name, no pose and no effect of another game.
- This task changes only the shell. The core, the content and the drivers stay the same.
- Some files of this task come from the look pack of the queue. If one of them is not in your `main`, do not make it: stop, and write the question in the report.
- Take each picture with `pnpm fb shots`. A wait of a play step is not exact, so look at the picture and change the wait until the picture shows the moment that the item names.
- The proof commands use the keys of the layout `arrows`: the arrow keys, `KeyA KeyS KeyD` for the punches, `KeyZ KeyX KeyC` for the kicks, `KeyQ` and `KeyE` for the planes, and the two bracket keys for the dummy. If the keys of your `main` are different, use its keys and say it in the report.
- Pillar 4 of the design wants a fair fight against a crowd. These signs are the reason that two guards stay readable: the place and the form of a mark carry its meaning, and the tone is the second sign.
- Rule L17 of the look study limits large flashes. A mark is small and steady, so it is no large flash.
- This task changes no golden hash. If a hash changes, do not write it: find the cause, and name it in the report.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.

## Open questions

## Runner report (2026-12-30T09:17:57.639Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-061531-verify-511070 (146.1 s, 351.0 CPU s))
- Run folder: runs/task-1122-shell-level-signs/20261230-055925
- Time: 18.5 min. Tokens: 4.04 M.
