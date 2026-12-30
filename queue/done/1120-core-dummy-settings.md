---
id: 1120-core-dummy-settings
title: Lanes - the plane and the height of the dummy
owns:
  - src/core/contracts/types.ts
  - src/core/contracts/events.ts
  - src/core/game.ts
  - src/core/training.ts
  - src/content/schema.ts
  - content/rules.json
  - src/shell/hud.ts
  - src/shell/training-settings.ts
  - src/drivers/keys.ts
  - tests/helpers/bundle.ts
  - tests/core-training.test.ts
  - tests/drivers-keys.test.ts
  - tests/shell-training-settings.test.ts
  - tests/golden/hashes.json
  - docs/CONTRACT.md
  - tests/*.test.ts
depends: [1119-content-levels]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-training.test.ts tests/drivers-keys.test.ts tests/shell-training-settings.test.ts
  - pnpm fb content-check
  - pnpm fb run training --seeds 1..3
  - pnpm fb run training-keys --seeds 1..3
---

## Goal

The training room can put the dummy on a plane, make it follow the player, and set its height: `stand`, `crouch` or `match` (sections 3.8 and 8.5).

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `21`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/core/contracts/types.ts`, `src/core/contracts/events.ts`, `src/core/game.ts`, `src/content/schema.ts`, `tests/helpers/bundle.ts`, `docs/CONTRACT.md`.
- The task `1119-content-levels` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1119-content-levels/` (the newest folder, `builder-report.md`).

The files of this task: `src/core/contracts/types.ts`, `src/core/contracts/events.ts`, `src/core/game.ts`, `src/core/training.ts`, `src/content/schema.ts`, `content/rules.json`, `src/shell/hud.ts`, `src/shell/training-settings.ts`, `src/drivers/keys.ts`, `tests/helpers/bundle.ts`, `tests/core-training.test.ts`, `tests/drivers-keys.test.ts`, `tests/shell-training-settings.test.ts`, `tests/golden/hashes.json`, `docs/CONTRACT.md`, `tests/*.test.ts`.

The acceptance items, from the design text:

1. The training state has `dummyPlane` with the values `back`, `middle`, `front` and `follow`. The start value is `middle`.
2. A new command sets the plane of the dummy, as the command for the dummy mode does. The core emits the event of a setting change.
3. With a plane name, the dummy starts on that plane after each reset.
4. With a plane name, a free dummy on another plane starts a change toward its plane.
5. With `follow`, the training state counts the ticks in a row in which the player is on another plane than the dummy.
6. `planeOf` gives the plane of each of the two. The count is a new plain value of the training state.
7. At the count of `followTicks`, the dummy starts a change toward the player, and the count goes to 0. The value is 45, new in the training rules.
8. The dummy uses the plane change of each fighter: 17 ticks, and a hit ends it.
9. The dummy starts no change in a combo on it, in a hit stun or in a guard stun.
10. The training state has `dummyHeight` with the values `stand`, `crouch` and `match`. The start value is `stand`. A second new command sets it.
11. With `crouch`, the dummy holds Down while it is free. With a dummy mode that has no guard, its status is `crouch`.
12. With `match`, the dummy holds Down only while a low hit can come, as section 8.5 says. In each other tick it does not hold Down.
13. The height has no effect in the dummy mode `jump`. The four dummy modes stay.
14. No rule of the core reads a level yet. So the guard checks of the bots keep the height `stand` in this task.
15. The table of the training keys gets two keys. `BracketLeft` goes through the planes: `middle`, `front`, `back` and `follow`. `BracketRight` goes through the heights: `stand`, `crouch` and `match`.
16. On 2026-12-28 that table is in the key driver, and the page and the key bot both read it. If your `main` uses one of the two keys, take another free key, and write it under LEAD-REQUESTS.
17. A table with one row for each training setting gets the two new rows. Give it the smallest repair.
18. The state version goes up by 1, and each golden hash changes. Write them with `pnpm fb hashes --write`.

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
- The dummy changes its plane with the same rule as a player: it has no faster change and no safe change.
- The height setting replaces a dummy mode `crouch`. So the four dummy modes stay, and each mode works with each height.
- On 2026-12-28 each digit key of the training page has a use, and the queue takes `Minus` and `Equal` for the slime. So the proposal is the two bracket keys.
- The cabinet has a list of opponent modes. This task adds nothing to that list.
- This task changes golden hashes on purpose. Write them with `pnpm fb hashes --write` as the last step before the commit, and give the reason in the commit message (CLAUDE.md, rule 6). The report names each scenario whose hash changed.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The list `owns` has `tests/*.test.ts`, because an old test can break where your rule changes the base of the game: a time, a status, a place or a new row of a table. Change an old test only where your change breaks it, and keep the rule that it tests. Never make a test weaker. Name each such file in the report, with the reason in one sentence.
- The comment of `FighterStatus` in `src/core/contracts/types.ts` says that no rule sets the statuses `plane`, `jumpstart` and `crouch`. Correct it for your `main`.

## Open questions

## Runner report (2026-12-30T08:38:47.390Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-053625-verify-499547 (142.0 s, 343.1 CPU s))
- Run folder: runs/task-1120-core-dummy-settings/20261230-052026
- Time: 18.4 min. Tokens: 7.53 M.
