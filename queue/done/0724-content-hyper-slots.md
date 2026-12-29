---
id: 0724-content-hyper-slots
title: Hypers - each hyper of now becomes hyper 1 with the new input
owns:
  - content/moves.json
  - content/styles.json
  - tests/*.test.ts
  - src/drivers/scenarios.ts
  - docs/GDD.md
  - docs/styles/*.md
  - tests/golden/hashes.json
  - src/shell/anim/moves.ts
  - src/shell/anim/quad-moves.ts
  - src/shell/anim/slime-moves.ts
  - src/shell/anim/tentacle-moves.ts
  - src/shell/anim/bruiser-moves.ts
  - src/shell/anim/grappler-moves.ts
  - src/shell/anim/shadow-moves.ts
  - src/shell/anim/beamtech-moves.ts
  - src/shell/anim/leech-moves.ts
  - content/arcade.json
  - src/shell/anim/shot-looks.ts
depends: [0723-driver-hyper-ready]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm fb content-check
  - pnpm fb run training-keys --seeds 1..3
  - pnpm fb run roster --seeds 1..5
  - pnpm fb run species --seeds 1..5
  - pnpm fb arcade --seeds 1..5
---

## Goal

Each of the nine hypers of now becomes hyper 1 of its style: one record with the pair input and its cost. The six hypers that keep their form get their kind and their new damage.

## Acceptance

Start:

- This is the second run of the task. The first run finished the work, but one file was not in its list: `src/shell/anim/shot-looks.ts`. The lead forgot it. It is in the list now.
- Bring the work of the first run back with one command: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/bring_back.ts 1e84b98`. It writes the 49 files of the commit `1e84b98`, and it names each file that has a newer change in `main`. Do not design that work again. Read `git show --stat 1e84b98` and the report of the first run: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0724-content-hyper-slots/20261229-131257/builder-report.md`.
- Then finish the one open item. In `BEAM_LOOKS` of `src/shell/anim/shot-looks.ts`, replace the 12 rows of the old hyper ids (`nine-tail-flare`, `prism-flood`, `high-tide` and `six-line-squall`, each with `-l`, `-m` and `-h`) with four rows: `'nine-tail-flare': NINE_TAIL_FLARE`, `'prism-flood': PRISM_FLOOD`, `'high-tide': HIGH_TIDE` and `'six-line-squall': SIX_LINE_SQUALL`. Keep the rows of `lumen-lance`.
- Then run each proof command, take one picture of each of the four beam hypers, and look at the colors: no beam has the default color.
- Write the full report again, with the points of the first run that are still true.
- Start from `main`. The command above is the one way to bring the old work back.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hypers/HYPERS.md`. Its part "Tasks" has this task as `5`, and the sections before it give each rule and each table.
- The task `0723-driver-hyper-ready` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0723-driver-hyper-ready/` (the newest folder, `builder-report.md`).

The files of this task: `content/moves.json`, `content/styles.json`, `tests/*.test.ts`, `src/drivers/scenarios.ts`, `docs/GDD.md`, `docs/styles/*.md`, `tests/golden/hashes.json`, `src/shell/anim/moves.ts`, `src/shell/anim/quad-moves.ts`, `src/shell/anim/slime-moves.ts`, `src/shell/anim/tentacle-moves.ts`, `src/shell/anim/bruiser-moves.ts`, `src/shell/anim/grappler-moves.ts`, `src/shell/anim/shadow-moves.ts`, `src/shell/anim/beamtech-moves.ts`, `src/shell/anim/leech-moves.ts`, `content/arcade.json`.

The acceptance items, from the design text:

- Each of the nine styles has one hyper record. No hyper id ends with `-l`, `-m` or `-h`. `pnpm fb content-check` is clean.
- Each hyper 1 has the input, the cost and the freeze of this file. The six hypers that keep their form also have their kind.
- If a style has an easy table, the slot `neutral` of its `hyper` map names the new id.
- The four beams, Bedrock breaker and Heartwood crush do the damage of section 7. A content test for each one reads its `hit` events alone on the dummy.
- The run of each `training-keys` scenario with the seeds 1 to 3 is clean. In each one, the key driver starts hyper 1 with its pair.
- `pnpm fb run roster --seeds 1..5`, `pnpm fb run species --seeds 1..5` and `pnpm fb arcade --seeds 1..5` are clean.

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
- The change to three planes later reads your data. Give each new hit box its true height from the floor. Give each new grab and each new hold its `pull` data, as each grab of the content has it.
- Bruno wrote on 2026-12-28: each fighter has access to three hypers. Some are beatdowns (a rush that stops when it does not connect or when the enemy guards, and a flurry after a hit), some are grabs, some are large beams, and some are martial hypers. He also wrote that he cannot start a hyper by hand.
- Other tasks change `tests/golden/hashes.json` too. Write only the hashes of the runs that your change alters, and name each one in the commit message.
- The list `owns` has `tests/*.test.ts`, because old tests can name a move id or build a state by hand. Change an old test only where your change breaks it, and keep the rule that it tests. Name each such file in the report.
- In the nine clip tables of `src/shell/anim/`, change only the keys of the hyper clips.
- After this task, Bruno starts hyper 1 of each style with one quarter circle and the two light and medium punch buttons. Give the keys of the layout `arrows` for it in the report.
- If the style `gunslinger` is in your `main`, change its three hypers too, as section 7.10 of the design text says.
- The scenario `easy-keys` plays each entry of each easy table. On 2026-12-28 its length is 13,500 ticks in `src/drivers/scenarios.ts`, and its script needs about 12,800. If your entries make the script longer, raise this length by the ticks that the script needs, and write the two numbers in the report. It is the length of one script, and not a limit of the judge.
- The demo of the cabinet plays the key bot on the seeds of `demo.fighters` in `content/arcade.json`, and `tests/arcade-pilot.test.ts` wants a combo of 3 hits on each seed. Since the task `0723-driver-hyper-ready`, a demo starts with the combos of its fighter, so new moves alone break no seed. If a seed fails, find the cause first: a combo of that style can be broken. Change a seed only when the combo is right, and write the old and the new list in the report. Never lower the number 3.
- The task `0721-core-hyper-contact` changed the damage of the hypers: all hits of one hyper use the combo scale at its first hit. Its builder asks for a correction of the old numbers in `docs/styles/leech.md` (288, 405), `docs/styles/grappler.md` (411), `docs/styles/bruiser.md` (374), `docs/styles/shadow.md` (313, 404) and `docs/styles/beamtech.md` (301, 386, 397). Read the new numbers from the content tests of your `main`.

## Open questions

## Runner report (2026-12-29T17:06:56.745Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-140343-verify-1291691 (192.5 s, 368.3 CPU s))
- Run folder: runs/task-0724-content-hyper-slots/20261229-135026
- Time: 16.5 min. Tokens: 2.93 M.
