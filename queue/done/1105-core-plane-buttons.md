---
id: 1105-core-plane-buttons
title: Lanes - the two plane buttons in the input, with the keys Q and E and the key line
owns:
  - src/content/schema.ts
  - src/content/check.ts
  - src/core/contracts/types.ts
  - src/core/input.ts
  - src/shell/input.ts
  - src/shell/hud.ts
  - src/shell/arcade/*.ts
  - src/arcade/*.ts
  - content/arcade.json
  - tests/core-input.test.ts
  - tests/content.test.ts
  - tests/shell-input.test.ts
  - tests/shell-hud.test.ts
  - tests/shell-arcade*.test.ts
  - tests/arcade*.test.ts
  - src/shell/main.ts
  - src/shell/training-settings.ts
  - tests/shell-training-settings.test.ts
  - tests/*.test.ts
  - src/core/easy.ts
  - src/core/moves.ts
  - docs/CONTRACT.md
  - docs/GDD.md
  - docs/ARCADE.md
depends:
  - 1101-core-plane-contract
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-input.test.ts tests/content.test.ts tests/shell-input.test.ts tests/shell-hud.test.ts
  - pnpm fb content-check
  - pnpm fb run training-keys --seed 1
  - pnpm fb arcade --seeds 1..5
merge: authorized
requeued: 1
---

## Goal

The input has two new buttons, `plane-back` and `plane-front`, with the keys `Q` and `E`. A press makes a press record, and the training page names the two keys. No rule reads the buttons yet.

## Acceptance

Start:

- This is the third run of the task. The second run finished each item, and its verify is CLEAN. Only a fault in `src/core/easy.ts` was open, because the lead did not give that file. The list has it now.
- Bring the work back with one command: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/bring_back.ts 03968d0`. It names each file that has a newer change in `main`. Do not design that work again. The report of the second run is `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1105-core-plane-buttons/20261229-143624/builder-report.md`.
- Then do these four open points:
  1. `autoStep` in `src/core/easy.ts`: only a button of `ATTACK_BUTTONS` starts the next step of the auto list. A test in `tests/core-easy-auto.test.ts`: a press of each plane button in the easy mode starts no step.
  2. `turnsFirst` in `src/core/moves.ts`: the same condition, with a test. A plane press with the stick to the other side starts no turn there.
  3. The input test of the cabinet: the text `PLANE FRONT` has a clear space to the two edges of its button.
  4. The docs: `docs/CONTRACT.md` (bit 8 is `plane-back`, bit 9 is `plane-front`), `docs/GDD.md` (ten buttons and 14 inputs) and `docs/ARCADE.md` (ten game buttons in INPUT TEST, 14 inputs in a custom layout).
- Then run each proof command again and write the full report, with the points of the second run that are still true. The status is `done` when these points are complete: the gamepad (`1115`) and the how to play page (`1116`) are later tasks, and they are not open points of this one.
- Start from `main`. The command above is the one way to bring the old work back.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as the two tasks `6` and `10`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `src/content/check.ts`, `src/core/contracts/types.ts`.
- The task `1101-core-plane-contract` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1101-core-plane-contract/` (the newest folder, `builder-report.md`).

The files of this task: `src/content/schema.ts`, `src/content/check.ts`, `src/core/contracts/types.ts`, `src/core/input.ts`, `src/shell/input.ts`, `src/shell/hud.ts`, `src/shell/arcade/*.ts`, `src/arcade/*.ts`, `content/arcade.json`, `tests/core-input.test.ts`, `tests/content.test.ts`, `tests/shell-input.test.ts`, `tests/shell-hud.test.ts`, `tests/shell-arcade*.test.ts`, `tests/arcade*.test.ts`, `src/shell/main.ts`, `src/shell/training-settings.ts`, `tests/shell-training-settings.test.ts`, `tests/*.test.ts`, `src/core/easy.ts`, `src/core/moves.ts`, `docs/CONTRACT.md`, `docs/GDD.md`, `docs/ARCADE.md`.

The acceptance items, from the design text. The lead joined two tasks to save time, so there are two lists. The report answers each item of the two lists.

Part 1 (task 6 of the design text):

1. The two button lists have ten names. The two new names are last: bit 8 is `plane-back`, and bit 9 is `plane-front`.
2. The bits 0 to 7 keep their buttons. A test proves that a button mask of an old run reads as before.
3. An input command with bit 8 gives one press record of `plane-back`. The record leaves the buffer after the buffer ticks of the rules.
4. The content check permits one of the two names in the input of a move only together with one attack button. It refuses the two names together. No move of the content has one yet.
5. `KeyQ` gives `plane-back` and `KeyE` gives `plane-front` in the presets `arrows` and `classic`. `Space` stays the key of the jump.
6. The two keys are not reserved keys. If a page of your `main` uses one of them, stop and name it in the report.
7. A test: the input for the key `KeyQ` alone has bit 8 and no other bit.
8. The HUD names of the two buttons are `PLB` and `PLF`.
9. The words of the cabinet name the two buttons `PLANE BACK` and `PLANE FRONT`. The input test of the service menu shows ten buttons and passes its frame test.
10. A custom key layout needs 14 inputs. A stored layout with the 12 old inputs gets the two preset keys when they are free.
11. When one of the two keys is not free, the plane input gets the first free key of the short list in the notes. The 12 keys of the player do not change. A test covers the two cases.
12. Another table or page with one row for each button can break the build or a test. Give it the smallest repair, and name it in the report.
13. No golden hash changes. The state version stays.

Part 2 (task 10 of the design text):

1. The key line of the training page has the text `plane Q E`. The text comes from the layout of the page.
2. With the layout `classic`, the key line names the same two keys.
3. With a custom layout, the key line names the keys of that layout, if your `main` has custom layouts on this page.
7. No golden hash changes.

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
- The list of the inputs of a key layout comes from the list of the buttons. So this task changes the layout rule and the stored layouts in the same commit as the buttons.
- The two buttons are not attack buttons, and the easy inputs do not read them. No move of the content reads them in this task. The shove of task 1148 is the first move with one.
- This task owns many files of the cabinet only for the small repairs of its list. Task 1116 makes the pages of the cabinet complete.
- This task changes no golden hash. If a hash changes, do not write it: find the cause, and name it in the report.
- The page CONTROLS is in `main` since the task `0716-arcade-controls`. So a player can have `KeyQ` or `KeyE` on another input. Then the plane input gets the first free key of a short list (PROPOSED: `KeyF`, `KeyT`, `KeyG`, `KeyH`, `KeyY`), and the page CONTROLS shows it. `KeyR` is a reserved key, so it is not in the list. A stored custom layout with the 12 old inputs never becomes invalid, and none of its 12 keys changes. A test has the case with the two keys in use.
- Take each picture with `pnpm fb shots`. A wait of a play step is not exact, so look at the picture and change the wait until the picture shows the moment that the item names.
- The proof commands use the keys of the layout `arrows`: the arrow keys, `KeyA KeyS KeyD` for the punches, `KeyZ KeyX KeyC` for the kicks, `KeyQ` and `KeyE` for the planes, and the two bracket keys for the dummy. If the keys of your `main` are different, use its keys and say it in the report.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The lead tried this change on 2026-12-29 with only the lists, the two presets and the words. The type check stops only in `BUTTON_NAMES` of `src/shell/hud.ts`. Then 18 tests fail, and each one has a hand-written list of 12 inputs or uses `KeyQ` as a free key: `tests/arcade-controls.test.ts` (3), `tests/arcade-settings.test.ts` (1), `tests/shell-input.test.ts` (5), `tests/shell-training-settings.test.ts` (3), `tests/shell-arcade-page.test.ts` (1), `tests/shell-arcade-service.test.ts` (4) and `tests/shell-arcade-settings.test.ts` (1). A test that needs a free key can use `KeyT`. The input test of the service menu needs a place for ten buttons.
- The gamepad gets no plane button in this task: the task `1115-shell-plane-pad` changes the pad. The test "has one button for each stick direction and each game button" can leave out the two plane buttons until then, with a comment that names the task.
- The list `owns` has `tests/*.test.ts`, because an old test can break where your rule changes the base of the game: a time, a status, a place or a new row of a table. Change an old test only where your change breaks it, and keep the rule that it tests. Never make a test weaker. Name each such file in the report, with the reason in one sentence.

## Open questions

## Runner report (2026-12-29T18:32:54.132Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-152659-verify-45473 (354.2 s, 387.4 CPU s))
- Run folder: runs/task-1105-core-plane-buttons/20261229-145407
- Time: 38.8 min. Tokens: 3.42 M.
