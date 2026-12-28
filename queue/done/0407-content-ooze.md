---
id: 0407-content-ooze
title: Body plans 7 - the move list and the move data of the style `ooze`
owns:
  - content/moves.json
  - content/styles.json
  - content/fighters.json
  - content/rules.json
  - tests/content*.test.ts
  - tests/golden/hashes.json
  - src/drivers/scenarios.ts
  - tests/drivers-roster.test.ts
  - tests/core-roster.test.ts
  - docs/GDD.md
depends: [0406-content-feral]
timeout_min: 120
merge: authorized
proof:
  - pnpm verify
  - pnpm fb content-check
  - pnpm exec vitest run tests/content-ooze.test.ts
  - pnpm fb run roster --seeds 1..10
---

## Goal

The fighter `slime` gets its full moveset: about 30 move records in the style `ooze`. It fights as a soft body: slow and heavy, with pseudopods that reach far, body slams and a low profile.

## Acceptance

- First write the move list in `docs/GDD.md`, in a new section for this style, in the format of section 8 (the brawler): a name of its own for each move, its input, its type and one line that says what the body does.
- The list has the shape of the brawler list: 6 ground normals (LP, LK, MP, MK, HP, HK) that chain in that order, 6 air normals, 2 command normals (one launcher with a jump cancel, one move that knocks down), 4 specials with 3 strengths each, 1 throw on LP + LK, and 1 hyper with 3 records.
- The signature of this style: the devour: its throw and at least one special take the target inside the body (the hide flag), do hits during the hold, and spit the target out. The slime mass rule is not in this version.
- Each special uses a motion of the parser: `qcf`, `qcb`, `rise`, or `forward`. The hyper uses `qcf-qcf` and one bar. Each move uses a move type that the core has: strike, rush, projectile, beam or grab, with the rules of task 0402.
- The heavy air normals have a spike. The air normals cancel into a jump on hit. The launcher works with the follow jump. So the air combo rules of round 6 work for this fighter too.
- The boxes of each move fit the body of this fighter: its reach, its height and its limbs. A low body hits low. The first active frame of the fastest normal is not below 4.
- Balance against the brawler: the same total damage for the full chain within 15 percent, and frame advantages in the same range. The style has clear strong points and weak points: say them in the design section.
- `content/moves.json` has each record, `content/styles.json` lists them, and `pnpm fb content-check` is CLEAN.
- A new test file `tests/content-ooze.test.ts`, in the manner of `tests/content-brawler.test.ts`: the counts of the list, the chain order, each input is free of a conflict, the signature data.
- The golden hashes change only if an old scenario changes. If they change, say why.

## Notes

This is run 2. Run 1 wrote the 30 moves, GDD section 18 and 158 tests. It stopped because three files outside `owns` needed a change. You own them now. Do these steps in order:

1. Apply the work of run 1: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0407-content-ooze/uncommitted-2026-12-28T05-30-15-042Z.patch`. If that command is not permitted, read the patch and write its files again.
2. `src/drivers/scenarios.ts`: change only the `ticks` of the scenario `roster`, to `360 * TICK_HZ`, and its comment. The slime now attacks, so the script needs more time (run 1 measured the last input at tick 18,676).
3. `tests/drivers-roster.test.ts`: the test that runs `training-keys` with each fighter gives the run of a slow fighter 7,500 ticks or more. Do not change the scenario `training-keys` itself: that changes its golden hashes. Change no `expect`.
4. `tests/core-roster.test.ts`, the test "gives a player with no moves no move for a button": it must not use a real fighter that has no moves, because each fighter gets moves. Make a copy of the content in which the style of the test fighter has an empty move list, and make the context of that test from it.
5. Run `pnpm fb hashes --write`. Only the hashes of `roster` change. Give the reason in the commit message.
6. Run `pnpm verify` and `pnpm fb run roster --seeds 1..10`. Commit only when both are CLEAN.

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

## Runner report (2026-12-28T05:44:09.468Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-024217-verify-87524 (111.9 s))
- Run folder: runs/task-0407-content-ooze/20261228-023215
- Time: 11.9 min. Tokens: 1.21 M.
