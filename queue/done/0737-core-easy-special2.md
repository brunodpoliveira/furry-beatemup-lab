---
id: 0737-core-easy-special2
title: Third chord - the core starts the moves of special2, and the easy bot plays them
owns:
  - src/core/easy.ts
  - src/core/moves.ts
  - tests/core-easy-inputs.test.ts
  - src/drivers/easy.ts
  - tests/drivers-easy.test.ts
  - src/drivers/scenarios.ts
  - tests/golden/hashes.json
  - docs/styles/EASY.md
  - docs/GDD.md
  - tests/*.test.ts
depends: [0736-content-easy-special2, 0708-core-easy-inputs, 0710-core-easy-auto, 0711-driver-easy-keys, 0720-core-hyper-input]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-easy-inputs.test.ts tests/drivers-easy.test.ts
  - pnpm fb content-check
  - pnpm fb run easy-keys --seeds 1..10
---

## Goal

In easy mode, MP + MK with a direction starts each move of the map `special2`. The easy key bot plays each entry of that map.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/themes/THEMES.md`. Its part "Tasks" has this task as `737`, and the sections before it give each rule and each table.
- The task `0736-content-easy-special2` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0736-content-easy-special2/` (the newest folder, `builder-report.md`).
- The task `0708-core-easy-inputs` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0708-core-easy-inputs/` (the newest folder, `builder-report.md`).
- The task `0710-core-easy-auto` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0710-core-easy-auto/` (the newest folder, `builder-report.md`).
- The task `0711-driver-easy-keys` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0711-driver-easy-keys/` (the newest folder, `builder-report.md`).
- The task `0720-core-hyper-input` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0720-core-hyper-input/` (the newest folder, `builder-report.md`).

The files of this task: `src/core/easy.ts`, `src/core/moves.ts`, `tests/core-easy-inputs.test.ts`, `src/drivers/easy.ts`, `tests/drivers-easy.test.ts`, `src/drivers/scenarios.ts`, `tests/golden/hashes.json`, `docs/styles/EASY.md`, `docs/GDD.md`, `tests/*.test.ts`.

The acceptance items, from the design text:

1. The chord `special2` starts the move that its map names for the stance and the slot. The event `move_started` has `easy` with the value `special2`.
2. An empty slot gives the move of `neutral`. A part with no entry in the map starts no move with this chord.
3. The order of the chords is `hyper`, `special`, `special2`. When the fresh presses fit two chords, the first one whose move can start gives the move.
4. Tests with three buttons on one tick: MP, HP and MK give the move of `special`. MP, MK and HK give the hyper.
5. With an empty meter, MP, MK and HK on one tick give the move of `special2`.
6. The second button can come 1, 2 or 3 ticks late, as for the old chords. MP and then MK give the move of `special2`. MK and then MP give it too.
7. A test: MP comes first, and HP and MK come together one tick later. The move of `special` starts.
8. A chord never replaces a special or a hyper. So MP with HP, and MK one tick later, start one move only.
9. The manual input of a hyper keeps the window of the hyper pack for its second button.
10. In a cancel, a chord button waits for each chord with an entry in the stance of now. A part with no entry in `special2` makes no button wait for it.
11. A manual fighter keeps each result of before. A style with no entry in the map keeps each result too. The tests of today prove it.
12. The tests use a copy of the content. In the copy, one special family of a style moves from `special` to `special2`.
13. The easy key bot presses MP with MK in each slot for a style with an entry. Its check wants `easy` with the value `special2` on that tick.
14. A test runs the bot with the copy, with an easy table in one style only. The check passes.
15. The scenario `easy-keys` gets 5,400 ticks more. That is 36 chord parts of 150 ticks: four slots in each of nine styles.
16. The report gives the ticks of one chord part in the test run. If a part needs more than 150 ticks, the length uses that number.
17. Only the golden hashes of `easy-keys` change, because of its length. They are in the commit with the reason (rule 6).
18. `docs/styles/EASY.md`, section 5, gets the order of the chords, the cases of three buttons and the wait.
19. The section on the easy mode in `docs/GDD.md` gets the third chord, as a proposal.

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
- The six limits of the design text (section 1) bind this task. Limit 1: each fighter is an adult, and the body type `small` is a short adult with adult proportions. Limit 2: a theme shows in rules, poses, sizes, materials and effects, with no nudity and no sex act. Limit 3: a grab, a hold or an ailment is combat between fighters, and nothing frames it as sexual violence. Limit 4: no real person, and no real animal in a sexual frame. No theme is about a race or an ethnic group. Limit 5: each text has plain, neutral words, with no erotic text and no explicit detail. Limit 6: leave out a part that cannot meet these limits, and say so in the report.
- The design text is long. Read section 1 and these parts: the part "The easy mode and the third chord" of the part "Tasks". Read the notes at the start of the part "Tasks" too. Where another part of the design text and this task differ, this task is right.
- The design text has the facts of 2026-12-28 at 20:00. Many tasks merge before this one, so the code of your `main` can differ from the text. Read the code first, and trust the code when the two differ. Name each fact that you found stale in the report.
- This task changes golden hashes only through the length of the scenario `easy-keys`. CLAUDE.md, rule 6: update each changed hash with `pnpm fb hashes --write` in the same commit. Write the reason in the commit message. If the hash of another scenario changes, stop and find the cause.
- Facts of this task that can be stale: The easy code of the core, the easy key bot and their tests. On 2026-12-28 four files have a list of the two chords. They are the easy module of the core, the bot and two tests. On that day an easy input replaces a normal or a command move only. The hyper task 0720 makes the window for a second button general for a manual input. The scenario has 13,500 ticks on that day, and its script needs about 12,800. Another pack can raise the length before this task. Add the 5,400 ticks to the length of your `main`.

## Open questions

## Runner report (2026-12-30T14:39:18.235Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-113616-verify-602506 (181.1 s, 417.8 CPU s))
- Run folder: runs/task-0737-core-easy-special2/20261230-112256
- Time: 16.4 min. Tokens: 2.52 M.
