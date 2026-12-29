---
id: 1148-core-shove
title: Lanes - the rule of the shove
owns:
  - src/content/schema.ts
  - src/content/check.ts
  - src/core/hits.ts
  - src/core/moves.ts
  - src/core/movement.ts
  - tests/helpers/bundle.ts
  - tests/core-shove.test.ts
  - tests/content.test.ts
  - tests/*.test.ts
  - docs/CONTRACT.md
depends: [1138-core-easy-low]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-shove.test.ts tests/content.test.ts
  - pnpm fb content-check
  - pnpm fb run training --seeds 1..3
  - pnpm fb run training-keys --seeds 1..3
---

## Goal

A hit with the field `shove` sends a target on the ground to the next plane, and one plane button with an attack button can be the input of a move. The rules are V1 to V19 of part 11. No style has such a move yet.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `49`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `src/content/check.ts`, `tests/helpers/bundle.ts`.
- The task `1138-core-easy-low` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1138-core-easy-low/` (the newest folder, `builder-report.md`).

The files of this task: `src/content/schema.ts`, `src/content/check.ts`, `src/core/hits.ts`, `src/core/moves.ts`, `src/core/movement.ts`, `tests/helpers/bundle.ts`, `tests/core-shove.test.ts` (new), `tests/content.test.ts`, `tests/*.test.ts`, `docs/CONTRACT.md`.

The acceptance items, from the design text:

1. A hit window can have the field `shove` with the value `back` or `front`.
2. The check wants for such a hit: the level `mid`, a reach of 0, and the plane button of that side in the input of its move.
3. The test helper gets a test style with the two records of one shove. The tests of this task use it.
4. The two buttons on one tick start the shove. No plane change starts.
5. MP first, and the plane button 2 ticks later: the shove replaces the normal, by the window for a second button.
6. The plane button first, and MP 2 ticks later: the plane change ends with the reason `move`, and the shove starts. The fighter kept its z.
7. MP 4 ticks after the plane button: the change goes on, and no shove starts.
8. For item 6, the core reads a plane press that is at most `multiPressTicks` old, also when a plane change used it or a press toward no plane lost it.
9. A target that stands on the ground gets the hit stun of the data. After the hit stop it slides to the next plane on that side in 8 ticks, with the steps of rule P9.
10. The status of the target is `hitstun` for the whole time. `planeTo` and `shoveTicks` hold the slide, and they are -1 and 0 after it.
11. The core emits `shoved` on the tick of the hit, with the detail of rule V17. It emits `plane_changed` for the target on the tick when its plane number changes.
12. A new hit in the slide ends the slide. The target goes to the nearer plane on that tick, and then the new hit applies.
13. A target on the last plane of that side gets a knockdown and no slide. `shoved` has the word `edge`.
14. A second shove in one combo gives a knockdown and no slide. `shoved` has the word `combo`. The count `shoves` of the combo state is 0 again after the combo.
15. A guarded hit gives no slide and no `shoved` event. The guard stun and the push come from the data.
16. When the armor of a body or of a move takes the stun of the hit, no slide and no `shoved` event come. The damage stays.
17. A target in the air gets the air hit of before, with no slide. A target in a plane change first goes to the nearer plane, and then it slides.
18. Another fighter at the place of arrival does not stop the slide. The push of two bodies moves them apart, as before.
19. A reset of the room in a slide puts the target on its start plane, with `planeTo` -1 and `shoveTicks` 0.
20. No move of the content has `shove`. No golden hash changes.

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
- The shove is canon: each style gets one move that sends a target on the ground to the next plane (rulings ledger, round 24). Its input and each number are a proposal.
- The rule reads the field `shove` of a hit. It names no move and no style. No style has a shove after this task.
- The slide of a target uses the travel rule of a plane change, with the status of a hit stun. Write no second travel.
- A shove is a command move with no motion. So a special with a complete motion and the same button wins over it, as it wins over a normal.
- This task changes no golden hash. If a hash changes, do not write it: find the cause, and name it in the report.
- The easy mode has three chords on that day: MP + HP, MK + HK and MP + MK (round 25 of the rulings, the task `0737-core-easy-special2`). Each rule of the design text about an easy chord covers the three. When the two buttons of a chord and a plane button come on one tick, the chord starts its move. The reason is the order of the groups: a special comes before a command move, and the shove is a command move.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The list `owns` has `tests/*.test.ts`, because an old test can break where your rule changes the base of the game: a time, a status, a place or a new row of a table. Change an old test only where your change breaks it, and keep the rule that it tests. Never make a test weaker. Name each such file in the report, with the reason in one sentence.
- For this task only, the lead gives you `docs/CONTRACT.md`. The task `1101-core-plane-contract` wrote "core, not yet" in the column "Emitted by" for the events that no code sends yet. Your task sends `shoved`: write the module there. Also add a row or a word for each new file of `src/core/` that this task makes.

## Open questions
