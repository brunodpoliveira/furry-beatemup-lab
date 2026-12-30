---
id: 1157-docs-planes-styles
title: Lanes - the style texts and the contract text with the planes
owns:
  - docs/styles/*.md
  - docs/CONTRACT.md
depends: [1156-docs-planes-gdd]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - python3 ~/.claude/skills/ste-writing/ste-lint.py --fail-over 2.5 docs/CONTRACT.md
  - for f in docs/styles/*.md; do python3 ~/.claude/skills/ste-writing/ste-lint.py --fail-over 2.5 "$f" || exit 1; done
---

## Goal

The style texts and the contract text have the words of the change.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `58`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `docs/CONTRACT.md`.
- The task `1156-docs-planes-gdd` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1156-docs-planes-gdd/` (the newest folder, `builder-report.md`).

The files of this task: `docs/styles/*.md`, `docs/CONTRACT.md`.

The acceptance items, from the design text:

1. Each style text gives the reach of a move where it gave a depth number: "own plane", "next plane" or "each plane".
2. Each style text names the level of each move that is not `mid`.
3. Each style text has the table of its six crouch normals and the row of its shove, with the numbers of the data of your `main`.
4. A style that has no text in the styles folder gets no new file. The report names each such style.
5. The text of the core rules in the styles folder has the plane in place of the depth: the warp, the flight and the grab.
6. The text of the easy inputs has a note for the slot `up`: it works on the tick of Up and in the 4 ticks of the jump startup.
7. The contract text says in its units section: z is a plane value outside a plane change and outside the slide of a shove.
8. The contract text says in the life of an input: a push of Up makes a jump press, and Down with a button can start a crouch normal.
9. The contract text has one row for each new file of the shell of this list.
10. A search of the two places finds no depth number of a move.
11. The lint score of each changed file is 2.5 or less.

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
- This task changes docs only. Read the reports of the tasks 1122, 1126 to 1130, 1134 and 1152: each one names its new files of the shell under LEAD-REQUESTS.
- Take each number of a table from the data of your `main`, not from the design text of the lanes room.
- Write in ASD-STE100 Simplified Technical English: active voice, simple tenses, short sentences.
- This task changes no golden hash. If a hash changes, do not write it: find the cause, and name it in the report.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The row "Walk in depth" is still in `docs/styles/beamtech.md`, `bruiser.md`, `grappler.md`, `leech.md` and `shadow.md`. The speed is gone since the task `1111-core-no-depth-walk`. Remove each row.
- `docs/CONTRACT.md`, section 7, "The look": add the dust and the arc of a plane change, the sounds `plane-change` and `plane-refused`, and the camera distance of the front plane, with "Proposal, not confirmed by Bruno". The task `1128-shell-plane-fx` made them: read its newest `builder-report.md` in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1128-shell-plane-fx/`.
- `docs/CONTRACT.md`, section 6: the row about a box of a move does not name `reach`. Add it: how many planes the box touches past its own plane, 0, 1 or 2, and `tools/planes-data.ts reach` writes it. Say if the core reads it in your `main`. Proposal, not confirmed by Bruno.
- These lines still name the removed depth of a box: `docs/CONTRACT.md` near line 342 (`depth` and `depthTmm`), and "The value depth is the half width in the belt" in `docs/styles/leech.md`, `grappler.md`, `bruiser.md`, `shadow.md` and `beamtech.md`. Replace them with the `reach`.

## Open questions
