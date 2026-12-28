---
id: 0407-content-ooze
title: Body plans 7 - the move list and the move data of the style `ooze`
owns:
  - content/moves.json
  - content/styles.json
  - content/fighters.json
  - content/rules.json
  - tests/content*.test.ts
  - tests/shell-anim.test.ts
  - tests/golden/hashes.json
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

- `tests/shell-anim.test.ts` asks for a pose clip only for the moves of the styles in its list at the top. Do not add this style to that list: the task for its poses does that. Change that file only if the test fails for this cause.
- GDD section 8 and `tests/content-brawler.test.ts` are the model for the format.
- The move ids are kebab-case and new: no id of the brawler.
- Bruno did not read this move list yet. Write at the top of the new section: "Proposal, not confirmed by Bruno".
- Bruno decided on 2026-12-27 (docs/RULINGS.md, round 7): the quadruped, the slime and the tentacle creature are playable fighters with full movesets of about 30 moves. The signature rules of this version are the slime devour, the tentacle grab at range and the feral quadruped. The slime mass rule comes later.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T05:30:15.217Z)

- Result: FAILED
- Reason: the builder reported STATUS: blocked
- Run folder: runs/task-0407-content-ooze/20261228-021036
- Time: 19.6 min. Tokens: 6.26 M.
- The branch task/0407-content-ooze stays for review.
