---
id: 0408-content-tendril
title: Body plans 8 - the move list and the move data of the style `tendril`
owns:
  - content/moves.json
  - content/styles.json
  - content/fighters.json
  - content/rules.json
  - tests/content*.test.ts
  - tests/golden/hashes.json
  - tests/determinism.test.ts
  - src/drivers/scenarios.ts
  - tests/drivers-roster.test.ts
  - tests/core-roster.test.ts
  - docs/GDD.md
depends: [0407-content-ooze]
timeout_min: 120
merge: authorized
proof:
  - pnpm verify
  - pnpm fb content-check
  - pnpm exec vitest run tests/content-tendril.test.ts
  - pnpm fb run roster --seeds 1..10
---

## Goal

The fighter `tentacle` gets its full moveset: about 30 move records in the style `tendril`. It fights at range with six limbs: long pokes, whips and sweeps, and it controls where the opponent is.

## Acceptance

- First write the move list in `docs/GDD.md`, in a new section for this style, in the format of section 8 (the brawler): a name of its own for each move, its input, its type and one line that says what the body does.
- The list has the shape of the brawler list: 6 ground normals (LP, LK, MP, MK, HP, HK) that chain in that order, 6 air normals, 2 command normals (one launcher with a jump cancel, one move that knocks down), 4 specials with 3 strengths each, 1 throw on LP + LK, and 1 hyper with 3 records.
- The signature of this style: the grab at range: a special grabs from far with a pull, also against a target in the air for one strength, and its three strengths end in a different way: a pull to close range, a slam on the floor with a bounce, and a throw away.
- Each special uses a motion of the parser: `qcf`, `qcb`, `rise`, or `forward`. The hyper uses `qcf-qcf` and one bar. Each move uses a move type that the core has: strike, rush, projectile, beam or grab, with the rules of task 0402.
- The heavy air normals have a spike. The air normals cancel into a jump on hit. The launcher works with the follow jump. So the air combo rules of round 6 work for this fighter too.
- The boxes of each move fit the body of this fighter: its reach, its height and its limbs. A low body hits low. The first active frame of the fastest normal is not below 4.
- Balance against the brawler: the same total damage for the full chain within 15 percent, and frame advantages in the same range. The style has clear strong points and weak points: say them in the design section.
- `content/moves.json` has each record, `content/styles.json` lists them, and `pnpm fb content-check` is CLEAN.
- A new test file `tests/content-tendril.test.ts`, in the manner of `tests/content-brawler.test.ts`: the counts of the list, the chain order, each input is free of a conflict, the signature data.
- The golden hashes change only if an old scenario changes. If they change, say why.

## Notes

This is run 3. The work of this task is finished and good: 30 moves, GDD section 19, 169 tests, a PASS of the critic. Two times the `unit-tests` step of a verify of the runner failed while a second heavy job ran on the PC. The lead found the probable cause: the one test "matches the stored golden hashes" of `tests/determinism.test.ts` takes 16.4 s on this branch with a low load, and its limit is 30 s. With a high load it goes over the limit. Do these steps in order:

1. Apply the work of the runs before: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0408-content-tendril/run2.patch`. If that command is not permitted, read the patch and write its files again.
2. Change `tests/determinism.test.ts`: make the test "matches the stored golden hashes" one test for each scenario and seed. Use `it.each` on `SCENARIOS` of `src/drivers/index.ts` with the seeds `scenario.goldenSeeds ?? GOLDEN_SEEDS` (`tools/fb.ts`), and `runScenario` for each one. Each test compares its hash with the stored hash, so each check stays.
3. Add one test: the stored file has a hash for each such pair, and for no other key.
4. Run `pnpm verify`, `pnpm fb content-check` and `pnpm fb run roster --seeds 1..10`. Each must be CLEAN.
5. Commit. Write the report from the facts of the runs before and of this run. Give the time of the slowest test of `tests/determinism.test.ts` in the report.

- The new moves make the scripts of the old scenarios longer. Task 0407 had this problem. You own three files for it, with these rules:
  - `src/drivers/scenarios.ts`: change only the `ticks` of the scenario `roster`, and only if its script needs more time. Add `30 * TICK_HZ` at a time. Then run `pnpm fb hashes --write`: only the hashes of `roster` change. Give the reason in the commit message.
  - `tests/drivers-roster.test.ts`: only the tick count that the test gives to a run of a slow fighter. Change no `expect`, and do not change the scenario `training-keys` itself.
  - `tests/core-roster.test.ts`: the test "gives a player with no moves no move for a button" uses a copy of the content with an empty move list (task 0407). Keep it so.
- `tests/shell-anim.test.ts` asks for a pose clip only for the moves of the styles in its list at the top (`STYLES_WITH_CLIPS`). This style is not in that list, so the test does not need a change. You do not own that file.
- GDD section 8 and `tests/content-brawler.test.ts` are the model for the format.
- The move ids are kebab-case and new: no id of the brawler.
- Bruno did not read this move list yet. Write at the top of the new section: "Proposal, not confirmed by Bruno".
- Bruno decided on 2026-12-27 (docs/RULINGS.md, round 7): the quadruped, the slime and the tentacle creature are playable fighters with full movesets of about 30 moves. The signature rules of this version are the slime devour, the tentacle grab at range and the feral quadruped. The slime mass rule comes later.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T06:49:49.501Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-034747-verify-138692 (121.3 s))
- Run folder: runs/task-0408-content-tendril/20261228-033700
- Time: 12.8 min. Tokens: 0.97 M.
