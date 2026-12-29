---
id: 0767-shell-skin-hare
title: Gunslinger - the colors of the hare on the rabbit mesh
owns:
  - art/species/recolor_texture.py
  - art/species/hare/hare.glb
  - art/species/README.md
  - src/shell/rig/skins.ts
  - content/fighters.json
  - tests/shell-skins.test.ts
depends: [0762-content-gunslinger]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-skins.test.ts
  - pnpm fb content-check
  - pnpm fb shots --shot stand 'p1=hare&p2=rabbit&seed=1&skip=30&pause=1'
---

## Goal

The fighter `hare` gets its own colors on the mesh of the rabbit, at no cost. Then the player sees at once that it is not the rabbit.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/gunslinger/gunslinger.md`. Its part "Tasks" has this task as `8`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `art/species/recolor_texture.py`, `art/species/hare/hare.glb`, `art/species/README.md`.
- The task `0762-content-gunslinger` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0762-content-gunslinger/` (the newest folder, `builder-report.md`).

The files of this task: `art/species/recolor_texture.py` (new), `art/species/hare/hare.glb` (new), `art/species/README.md`, `src/shell/rig/skins.ts`, `content/fighters.json`, `tests/shell-skins.test.ts`.

The acceptance items, from the design text:

1. The script runs with `python3 -I` and with no network. The task makes no RFab call and spends no token.
2. The new file has the mesh and the 23 bones of the rabbit file. Its base color picture is 2048 dots wide.
3. The size of the new file is at most 10 percent more than the size of the rabbit file.
4. The script prints the mean color of each range before and after. The fur moves to red-brown, and the clothes move to slate grey.
5. The mean color of the white parts changes by less than 5 percent.
6. Each fighter has a row in `SKINS`, and each row has a fighter.
7. `pnpm fb shots` gives a picture of the hare next to the rabbit. The builder looks at it, and the report says what it shows.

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
- This task spends no RFab token and makes no call to a paid service. Paid art needs the word of Bruno for each job.
- Read `art/species/rabbit/rabbit.glb` and do not change it.

## Open questions
