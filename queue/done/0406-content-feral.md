---
id: 0406-content-feral
title: Body plans 6 - the move list and the move data of the style `feral`
owns:
  - content/moves.json
  - content/styles.json
  - content/fighters.json
  - content/rules.json
  - tests/content*.test.ts
  - tests/shell-anim.test.ts
  - tests/golden/hashes.json
  - docs/GDD.md
depends:
  - 0402-core-plan-rules
timeout_min: 120
proof:
  - pnpm verify
  - pnpm fb content-check
  - pnpm exec vitest run tests/content-feral.test.ts
  - pnpm fb run roster --seeds 1..10
merge: authorized
requeued: 1
---

## Goal

The fighter `quad` gets its full moveset: about 30 move records in the style `feral`. It fights as an animal on four legs: fast, low and direct, with bites, claws, body checks and its tail.

## Acceptance

- First write the move list in `docs/GDD.md`, in a new section for this style, in the format of section 8 (the brawler): a name of its own for each move, its input, its type and one line that says what the body does.
- The list has the shape of the brawler list: 6 ground normals (LP, LK, MP, MK, HP, HK) that chain in that order, 6 air normals, 2 command normals (one launcher with a jump cancel, one move that knocks down), 4 specials with 3 strengths each, 1 throw on LP + LK, and 1 hyper with 3 records.
- The signature of this style: the run in place of the dash, moves that work only from the run, a pounce (a rush that starts a grab on hit and pins the target on the floor, with bite hits during the hold), and bites.
- Each special uses a motion of the parser: `qcf`, `qcb`, `rise`, or `forward`. The hyper uses `qcf-qcf` and one bar. Each move uses a move type that the core has: strike, rush, projectile, beam or grab, with the rules of task 0402.
- The heavy air normals have a spike. The air normals cancel into a jump on hit. The launcher works with the follow jump. So the air combo rules of round 6 work for this fighter too.
- The boxes of each move fit the body of this fighter: its reach, its height and its limbs. A low body hits low. The first active frame of the fastest normal is not below 4.
- Balance against the brawler: the same total damage for the full chain within 15 percent, and frame advantages in the same range. The style has clear strong points and weak points: say them in the design section.
- `content/moves.json` has each record, `content/styles.json` lists them, and `pnpm fb content-check` is CLEAN.
- A new test file `tests/content-feral.test.ts`, in the manner of `tests/content-brawler.test.ts`: the counts of the list, the chain order, each input is free of a conflict, the signature data.
- The golden hashes change only if an old scenario changes. If they change, say why.

## Notes

Run 3 (2026-12-27). Run 2 wrote the full move list and its data: 33 moves, 158 new tests, content-check CLEAN. It stopped as blocked for one cause: an old test in `tests/shell-anim.test.ts` asks for a pose clip for each move of the content, and the feral moves get their clips in a later task. You own that test file now. Do this:

1. Apply the work of run 2: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0406-content-feral/uncommitted-2026-12-28T02-20-53-670Z.patch`. If that command is not permitted, read the patch and write each file.
2. Do not write the move list again. Read the diff, and change only what is wrong.
3. In `tests/shell-anim.test.ts`, the test of the move clips must cover the moves of each style that has clips. Put the list of those styles in one constant at the top of the test (`brawler` now). The task for the poses of a style adds its style to the list. Do not weaken the test for the brawler.
4. Run `pnpm verify`, and commit on the task branch.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- The report of run 2 is in `runs/task-0406-content-feral/20261227-230442/builder-report.md`. Copy its METRICS and OPEN points into your report.

- GDD section 8 and `tests/content-brawler.test.ts` are the model for the format.
- The move ids are kebab-case and new: no id of the brawler.
- Bruno did not read this move list yet. Write at the top of the new section: "Proposal, not confirmed by Bruno".
- Bruno decided on 2026-12-27 (docs/RULINGS.md, round 7): the quadruped, the slime and the tentacle creature are playable fighters with full movesets of about 30 moves. The signature rules of this version are the slime devour, the tentacle grab at range and the feral quadruped. The slime mass rule comes later.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T05:10:35.644Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-020910-verify-67428 (85.2 s))
- Run folder: runs/task-0406-content-feral/20261228-020359
- Time: 6.6 min. Tokens: 1.02 M.
