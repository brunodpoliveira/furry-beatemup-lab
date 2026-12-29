---
id: 0691-core-turn-first
title: Hands - the stick turns the fighter before a new move starts
owns:
  - src/core/moves.ts
  - src/core/movement.ts
  - src/drivers/*.ts
  - tests/core-turn-forward.test.ts
  - tests/core-moves.test.ts
  - tests/core-easy-inputs.test.ts
  - tests/drivers-*.test.ts
  - tests/arcade-*.test.ts
  - tests/golden/hashes.json
  - docs/GDD.md
depends: [0690-core-follow-beside]
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-turn-forward.test.ts tests/core-moves.test.ts tests/core-easy-inputs.test.ts
  - pnpm exec vitest run tests/determinism.test.ts
---

## Goal

The stick turns a free fighter. But the core selects a move before it turns the fighter. With fast presses, the next move starts on the first free tick, so the fighter never turns. After this task, a free fighter first turns to the side of the stick, and then the move starts.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- The lead proved one repair in a scratch copy on 2026-12-28. Read the patch as an example: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/evidence/0691-turn-first.patch`. You own the final form.
- The measurement of the lead is `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/turn_mash.ts`. It changes no file. Copy it to `runs/design/lead/` of your worktree to run it there.

The cause:

- The player holds the stick to the other side and presses LP one time each 6 or 7 ticks. No style turns in 600 ticks. With one press each 8 ticks, 7 of the 9 styles do not turn.
- With the repair, each style turns after its first move, in 13 to 18 ticks, at each press speed from 6 to 20 ticks.

The acceptance items:

1. A fighter is free on the ground, the stick is on its other side, and an attack press is fresh. On that tick it turns first, and the move goes to the side of the stick. `facing_changed` comes before `move_started`.
2. The held guard button locks the facing, as before.
3. A run, a dash and a back dash keep their rules of today.
4. A move that plays never turns the fighter. A cancel, a step of the auto list and a normal that a chord replaces keep the facing.
5. The stick that made the turn reads as forward, as before. So the stick to the other side with HP on one tick gives the move of "forward + HP" to that side.
6. In the easy mode, a chord with the stick on the other side gives the move of the slot `side`, and it goes to the side of the stick.
7. A test has each style, with the stick on the other side and one press each 6, 8, 10, 12 and 14 ticks. The fighter turns on its first free tick.
8. The tests have the two facings.
9. Each motion of `tests/core-turn-forward.test.ts` gives the result of before.
10. A golden hash changes only where a bot presses an attack with the stick on the other side. The lead saw a change for the key driver with the seeds 1 to 3. The report names each changed scenario, and for one of them the first event that differs.
11. `docs/GDD.md`, part "Facing": the new rule replaces the sentence "a button on the same tick as the turn press still reads the old facing".

## Notes

- This task has no merge marker: its branch waits for the word of Bruno. If the marker `merge: authorized` is in the head of this file, Bruno gave that word.
- Each rule of this file is a proposal of the lead. Write "Proposal, not confirmed by Bruno" at each new rule of a doc.
- Change only the files of the list `owns`. If the task needs one more file, write it under LEAD-REQUESTS and do not change it.
- An old test in a file of `owns` can fail because of your change. Repair that test so that it still tests its own rule, and say the change in the report.
- Never weaken an old test, and never change a golden hash that the task does not name.
- A move is data, and each rule of the core is general (CLAUDE.md, rule 8): no move id, style id or fighter id in a rule.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5.
- This PC always has other jobs. If verify is DIRTY only for its time or its CPU budget, write each number and the load (`cat /proc/loadavg`) in the report, wait 2 minutes and run verify one more time. Never change a limit, a budget or a time.
- If a test fails only with "Test timed out" at a high load, run it one more time. It is not a fault of the code.
- `main` moves while you work, because other tasks merge. Do not merge and do not rebase: the runner makes the trial merge.
- Make one commit with your work, only with a CLEAN `pnpm verify`. Change no file outside your worktree.
- The keys of the training room and of the cabinet stay as they are. No picture is necessary for this task.
- Bruno chose "Stick turns, button locks" for the facing. This task keeps that rule: only the stick turns the fighter, and no rule turns it to an enemy.

## Open questions

## Runner report (2026-12-29T03:45:32.647Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main 2993bf8 is CLEAN (CLEAN runs/20261229-004036-verify-786281 (295.2 s, 354.0 CPU s)). Not merged: the branch task/0691-core-turn-first waits for Bruno (pnpm runner merge 0691-core-turn-first).
- Run folder: runs/task-0691-core-turn-first/20261229-002222
- Time: 23.2 min. Tokens: 2.00 M.

## Runner report (2026-12-29T03:54:18.697Z)

- Result: DONE (merged by Bruno)
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-004756-verify-790966 (381.9 s, 360.1 CPU s))
- Run folder: runs/task-0691-core-turn-first/20261229-004733-merge
