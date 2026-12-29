---
id: 0690-core-follow-beside
title: Hands - the jump after the launcher does not pass its target
owns:
  - src/core/contracts/types.ts
  - src/core/game.ts
  - src/core/movement.ts
  - src/core/moves.ts
  - src/core/hits.ts
  - src/core/buff.ts
  - src/core/training.ts
  - tests/core-follow-jump.test.ts
  - tests/core-air.test.ts
  - tests/core-easy-auto.test.ts
  - tests/core-input-mode.test.ts
  - tests/golden/hashes.json
  - docs/GDD.md
  - docs/CONTRACT.md
  - docs/styles/EASY.md
depends: [0715-arcade-game-settings]
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-follow-jump.test.ts tests/core-air.test.ts tests/core-easy-auto.test.ts
  - pnpm exec vitest run tests/determinism.test.ts
  - pnpm fb run easy-keys --seeds 1..3
---

## Goal

After a launcher, the follow jump brings the fighter to its target in the air. When the next press comes late, the fighter flies past the target. The combo goes on from behind, and the fighter lands with its back to the target. In the easy mode, each later press then hits the air. After this task, the fighter stays beside its target.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- The lead proved the cause and one repair in a scratch copy on 2026-12-28. Read the patch as an example: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/evidence/0690-follow-beside.patch`. You own the final form.
- The measurement of the lead is `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/easy_mash.ts`. It changes no file. Copy it to `runs/design/lead/` of your worktree to run it there.

The cause:

- After 10 ticks (`followJump.ticks`), the fighter is 0.35 m from the target. Then it keeps its x speed, about 920 to 990 for each tick. The target moves at 300 for each tick. So the fighter passes the target about 5 ticks later.
- The example is the fox with one press each 14 ticks. The air jab starts 11 ticks after the jump. On its hit, the fighter is at x 82,502 and the target is at x 82,270. The fighter lands at x 70,316 with the facing 1, and the dummy lies at x 65,816.
- Each of the nine styles has such a press speed between 10 and 20 ticks. Then the fighter looks away from the dummy for 82 to 94 percent of 30 seconds.

The acceptance items:

1. The core sets the rule one time, at the start of the follow jump. From the tick on which the fighter is `gapTmm` or less from its target along the stage, the fighter has the x speed of the target.
2. A target at a wall does not move along the stage. The fighter does not pass it there, also when the target reaches the wall during the jump. A test has the two walls, with a normal body and a large body.
3. Each of these ends the rule: a hit that the fighter makes in the air, a spike, an air dash, a double jump, a flight, a landing, a hit on the fighter, and a reset of the room.
4. A new test plays the auto combo of each style in the easy mode from the contact, with one press each 8, 10, 12, 14, 15, 16 and 18 ticks. After each landing, the fighter is on its first side and looks at the dummy. The combo has its full number of hits: 13 for the feral and 11 for each other style.
5. The report says which cells of that test fail on the `main` of today. So the test proves the fault too.
6. The air combos of the style tests pass, and no press time of them changes.
7. The result does not depend on the place of a fighter in `state.fighters`.
8. With `followJump.ticks` 0, the rule is off, as before.
9. The state has new fields. So the state version goes up by one, and each golden hash changes. Write them with `pnpm fb hashes --write`. The commit message gives the reason.
10. `docs/GDD.md`, section 5, has the new rule in place of "Nothing steers the fighter after that". `docs/CONTRACT.md` has the new fields and the state version. `docs/styles/EASY.md` has the slowest press speed that plays each full auto list, from your measurement.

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

## Open questions

## Runner report (2026-12-29T02:46:35.463Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main cbef8d9 is CLEAN (CLEAN runs/20261228-234324-verify-755726 (190.9 s, 335.9 CPU s)). Not merged: the branch task/0690-core-follow-beside waits for Bruno (pnpm runner merge 0690-core-follow-beside).
- Run folder: runs/task-0690-core-follow-beside/20261228-232309
- Time: 23.4 min. Tokens: 5.55 M.

## Runner report (2026-12-29T03:14:29.581Z)

- Result: DONE (merged by Bruno)
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-000904-verify-773186 (324.8 s, 358.3 CPU s))
- Run folder: runs/task-0690-core-follow-beside/20261229-000843-merge
